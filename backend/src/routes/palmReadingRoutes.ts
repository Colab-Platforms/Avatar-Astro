import { Router, type NextFunction, type Request, type Response } from "express";
import express from "express";
import { auth } from "../middleware/authMiddleware.js";
import { feature, featureGate, trackFeature } from "../utils/usage.js";
import { createRateLimiter } from "../utils/rateLimit.js";
import { validateObservation, generateStandardReport } from "../modules/palmistry/index.js";
import { toolLimitGate } from "../services/toolLimits.js";
import type { PalmObservation } from "../modules/palmistry/observation.js";
import { buildNarrativePrompt, parseNarrative, narrativeStubAllowed } from "../modules/palmistry/narrative.js";
import { TOOL_KEYS } from "../modules/payment/toolKeys.js";
import { getExecutionId, getActiveToolPrice, reserveToolExecution, settleToolExecution, releaseToolExecution } from "../modules/payment/toolBilling.service.js";
import { getOrCreateWallet } from "../modules/payment/wallet.service.js";
import { generateInLanguage, languageRule, requestLanguage, tokenBudget, WrongLanguageError } from "../utils/responseLanguage.js";
import { OPENROUTER_MODEL } from "../config/aiModels.js";
import { ApiError } from "../utils/ApiError.js";

class ProviderDown extends Error {}

const router = Router();

const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/**
 * FAIL-CLOSED Palmistry release gate. Access is granted in exactly two ways, and ANY missing/failed config
 * DENIES (returns false) — the gate never silently enables Palmistry:
 *   1. Production opt-in: the operator explicitly set PALMISTRY_PUBLIC_ENABLED=1. This is the deliberate,
 *      documented way to serve Palmistry publicly. It is independent of NODE_ENV and loopback. It is OFF unless
 *      the value is exactly "1", so a missing/empty/other value keeps Palmistry disabled.
 *   2. Local dev preview: NODE_ENV is development AND PALMISTRY_LOCAL_PREVIEW=1 AND the caller is loopback.
 *
 * Note: the platform feature system fails OPEN (a missing admin key defaults to enabled, a DB error is
 * swallowed), so `featureGate("palm-reading")` ALONE cannot control Palmistry — this predicate is the decisive,
 * config-independent gate. With PALMISTRY_PUBLIC_ENABLED unset, production is denied by construction.
 */
export function palmPreviewAllowed(env: NodeJS.ProcessEnv, remoteAddress: string | undefined): boolean {
  if (env.PALMISTRY_PUBLIC_ENABLED === "1") return true;
  return env.NODE_ENV === "development" && env.PALMISTRY_LOCAL_PREVIEW === "1" && LOOPBACK.includes(remoteAddress ?? "");
}

function localPreviewOnly(req: Request, res: Response, next: NextFunction) {
  if (!palmPreviewAllowed(process.env, req.socket.remoteAddress)) {
    return res.status(404).json({ success: false, code: "PALMISTRY_PREVIEW_DISABLED" });
  }
  next();
}

// §8: the app mounts a GLOBAL express.json({ limit: "200kb" }) (src/app.ts) BEFORE the routers, and express.json
// skips an already-parsed body — so a route-level express.json({ limit: "120kb" }) is a no-op and the tighter
// limit would NOT be enforced. This Content-Length guard enforces the route's intended cap independently, before
// the handler runs. A well-formed observation is a few KB; 120kb is already generous.
const MAX_OBSERVATION_BYTES = 120 * 1024;
function limitObservationBody(req: Request, res: Response, next: NextFunction) {
  const len = Number(req.headers["content-length"] ?? 0);
  if (Number.isFinite(len) && len > MAX_OBSERVATION_BYTES) {
    return res.status(413).json({ success: false, error: "Observation payload too large", code: "PAYLOAD_TOO_LARGE" });
  }
  next();
}

// Legacy usage-check stub. The live workflow does NOT use it; it is gated behind the same §5 fail-closed preview
// gate so NO Palmistry endpoint is reachable in production while the admin feature system fails open.
router.post("/api/palm-reading/check", localPreviewOnly, ...feature("palm-reading"), auth("USER"), (_req: Request, res: Response) => {
  res.json({ success: true });
});

// ASTRO-CP6A — Deterministic standard Palmistry report (Engine B).
//   • strict runtime validation of the client-submitted observation (schema validity ≠ proof of a real photo);
//   • NO LLM / NO paid AI (Engine C premium is a separate, later route);
//   • no image upload — the browser sends the structured observation; no palm image is persisted here;
//   • no billing settlement (the standard report is free in the approved product model; no price activated).
router.post(
  "/api/palm-reading/standard-report",
  localPreviewOnly,
  limitObservationBody,
  createRateLimiter({ windowMs: 60_000, max: 20 }),
  trackFeature("palm-reading"),
  featureGate("palm-reading"),
  auth("USER"),
  express.json({ limit: "120kb" }),
  (req: Request, res: Response, next: NextFunction) => {
    const v = validateObservation(req.body?.observation);
    if (!v.ok || !v.value) return res.status(400).json({ success: false, error: "Invalid palm observation", details: v.errors });
    res.locals.observation = v.value;
    res.locals.warnings = v.warnings;
    next();
  },
  toolLimitGate("palm-reading"),
  (_req: Request, res: Response<unknown, { observation: PalmObservation; warnings: string[] }>) => {
    const report = generateStandardReport(res.locals.observation);
    return res.json({ success: true, data: report, warnings: res.locals.warnings });
  },
);

// ── Palmistry AI narrative (opt-in, coin-billed) ──────────────────────────────────────────────────
// A SEPARATE endpoint from /standard-report (which stays usedLLM:false). The client sends the validated
// observation; the server re-computes the deterministic report and feeds ONLY that to the LLM, so the AI can
// never be fed client-injected text. Billing uses the reserve/settle/release pattern: no active ToolPrice ⇒
// skip (free); a failed/unconfigured provider releases the hold and never charges. Grounding/safety live in
// modules/palmistry/narrative.ts.

// Reports the coin cost + the user's balance so the report UI can label the button before charging.
router.get(
  "/api/palm-reading/ai-narrative/price",
  localPreviewOnly,
  featureGate("palm-reading"),
  auth("USER"),
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false });
    const price = await getActiveToolPrice(TOOL_KEYS.PALM_NARRATIVE);
    const wallet = await getOrCreateWallet(userId);
    const coins = price ? price.coinPriceSubunits / 100 : null;
    const canAfford = !price || wallet.balancePaise >= price.coinPriceSubunits;
    return res.json({ success: true, data: { priced: Boolean(price), coins, walletCoins: wallet.balancePaise / 100, canAfford } });
  },
);

router.post(
  "/api/palm-reading/ai-narrative",
  localPreviewOnly,
  limitObservationBody,
  createRateLimiter({ windowMs: 60_000, max: 20 }),
  trackFeature("palm-reading"),
  featureGate("palm-reading"),
  auth("USER"),
  express.json({ limit: "120kb" }),
  (req: Request, res: Response, next: NextFunction) => {
    const v = validateObservation(req.body?.observation);
    if (!v.ok || !v.value) return res.status(400).json({ success: false, error: "Invalid palm observation", details: v.errors });
    res.locals.observation = v.value;
    next();
  },
  async (req: Request, res: Response<unknown, { observation: PalmObservation }>) => {
    const userId = req.user?.id;
    const executionId = getExecutionId(req);
    let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
    const release = async () => { if (userId && billed && !billed.skip) await releaseToolExecution(executionId, "RELEASED").catch(() => {}); };
    try {
      if (userId) {
        billed = await reserveToolExecution(userId, TOOL_KEYS.PALM_NARRATIVE, executionId);
        if (billed.alreadySettled) return res.json({ success: true, data: billed.execution!.resultPayload });
      }
      // DEVELOPMENT-ONLY test seam: a canned narrative so the money path can be exercised without a live LLM.
      // narrativeStubAllowed is gated on NODE_ENV==="development", so it can never fire in production.
      const stub = narrativeStubAllowed(process.env, req.headers["x-palm-narrative-stub"]);
      const apiKey = process.env.OPENROUTER_API_KEY;
      if (!apiKey && !stub) { await release(); return res.status(503).json({ success: false, code: "NARRATIVE_UNAVAILABLE" }); }

      const report = generateStandardReport(res.locals.observation);
      const prompt = buildNarrativePrompt(report);

      let raw: string;
      if (stub) {
        raw = JSON.stringify({ overview: "A grounded reflective overview of your reading.", sections: [{ title: "Mind", body: "Your head line suggests a focused, practical turn of thought." }], closing: "Hold these reflections gently." });
      } else {
        const lang = requestLanguage(req);
        try {
          raw = await generateInLanguage(lang, async (retryNote) => {
            const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}`, "X-Title": "Palm AI Reading" },
              body: JSON.stringify({ model: OPENROUTER_MODEL, max_tokens: tokenBudget(900, lang), messages: [{ role: "user", content: prompt + languageRule(lang, "") + retryNote }] }),
            });
            const data = (await response.json()) as any;
            if (data.error) throw new ProviderDown();
            return data.choices?.[0]?.message?.content || "";
          });
        } catch (e) {
          if (e instanceof WrongLanguageError || e instanceof ProviderDown) { await release(); return res.status(502).json({ success: false, error: "The AI reading is unavailable right now" }); }
          throw e;
        }
      }

      const parsed = parseNarrative(raw);
      if (!parsed.ok) { await release(); return res.status(502).json({ success: false, error: "The AI reading is unavailable right now" }); }
      const data = { usedLLM: true as const, narrative: parsed.value };
      if (userId && billed && !billed.skip) await settleToolExecution(executionId, data);
      return res.json({ success: true, data });
    } catch (err) {
      await release();
      if (err instanceof ApiError) return res.status(err.statusCode).json({ success: false, error: err.message });
      return res.status(500).json({ success: false, error: "Failed to generate the AI reading" });
    }
  },
);

export default router;
