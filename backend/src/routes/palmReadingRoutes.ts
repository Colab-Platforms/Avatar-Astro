import { Router, type NextFunction, type Request, type Response } from "express";
import express from "express";
import { auth } from "../middleware/authMiddleware.js";
import { feature, featureGate, trackFeature } from "../utils/usage.js";
import { createRateLimiter } from "../utils/rateLimit.js";
import { validateObservation, generateStandardReport } from "../modules/palmistry/index.js";
import { toolLimitGate } from "../services/toolLimits.js";
import type { PalmObservation } from "../modules/palmistry/observation.js";

const router = Router();

const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/**
 * §5 FAIL-CLOSED Palmistry release gate. Palmistry is PUBLICLY DISABLED. The platform feature system fails
 * OPEN (a missing admin key defaults to enabled, and a DB error is swallowed), so `featureGate("palm-reading")`
 * ALONE cannot keep Palmistry off. This predicate makes the decision independently of that config: access is
 * granted ONLY when all three hold — NODE_ENV is development, the operator set PALMISTRY_LOCAL_PREVIEW=1
 * explicitly, and the request is from loopback. Any missing/failed config therefore DENIES (returns false), it
 * never silently enables public Palmistry. Production (NODE_ENV !== "development") is always denied.
 */
export function palmPreviewAllowed(env: NodeJS.ProcessEnv, remoteAddress: string | undefined): boolean {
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

export default router;
