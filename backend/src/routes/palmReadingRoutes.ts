import { Router, type NextFunction, type Request, type Response } from "express";
import express from "express";
import { auth } from "../middleware/authMiddleware.js";
import { feature, featureGate, trackFeature } from "../utils/usage.js";
import { createRateLimiter } from "../utils/rateLimit.js";
import { validateObservation, generateStandardReport } from "../modules/palmistry/index.js";
import { toolLimitGate } from "../services/toolLimits.js";
import type { PalmObservation } from "../modules/palmistry/observation.js";

const router = Router();

function localPreviewOnly(req: Request, res: Response, next: NextFunction) {
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "");
  if (process.env.NODE_ENV !== "development" || process.env.PALMISTRY_LOCAL_PREVIEW !== "1" || !loopback) {
    return res.status(404).json({ success: false, code: "PALMISTRY_PREVIEW_DISABLED" });
  }
  next();
}

// Legacy clients can still use the original usage check.
router.post("/api/palm-reading/check", ...feature("palm-reading"), auth("USER"), (_req: Request, res: Response) => {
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
