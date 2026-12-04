import { Router, type NextFunction, type Request, type Response } from "express";
import express from "express";
import { auth } from "../middleware/authMiddleware.js";
import { feature } from "../utils/usage.js";
import { createRateLimiter } from "../utils/rateLimit.js";
import { validateObservation, generateStandardReport } from "../modules/palmistry/index.js";

const router = Router();

function localPreviewOnly(req: Request, res: Response, next: NextFunction) {
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "");
  if (process.env.NODE_ENV !== "development" || process.env.PALMISTRY_LOCAL_PREVIEW !== "1" || !loopback) {
    return res.status(404).json({ success: false, code: "PALMISTRY_PREVIEW_DISABLED" });
  }
  next();
}

// /check carries no image and does no analysis: the page calls it first purely to consume one use of the
// admin's per-24h "palm-reading" limit before running the free, client-side analysis.
router.post("/api/palm-reading/check", ...feature("palm-reading"), auth("USER"), (_req: Request, res: Response) => {
  res.json({ success: true });
});

// ASTRO-CP6A — DETERMINISTIC standard Palmistry report (Engine B). Internal only: `feature("palm-reading")`
// enforces the feature flag (OFF in public config) so this is NOT publicly reachable until release.
//   • strict runtime validation of the client-submitted observation (schema validity ≠ proof of a real photo);
//   • NO LLM / NO paid AI (Engine C premium is a separate, later route);
//   • no image upload — the browser sends the structured observation; no palm image is persisted here;
//   • no billing settlement (the standard report is free in the approved product model; no price activated).
router.post(
  "/api/palm-reading/standard-report",
  localPreviewOnly,
  express.json({ limit: "120kb" }),
  createRateLimiter({ windowMs: 60_000, max: 20 }),
  ...feature("palm-reading"),
  auth("USER"),
  (req: Request, res: Response) => {
    const v = validateObservation(req.body?.observation);
    if (!v.ok) return res.status(400).json({ success: false, error: "Invalid palm observation", details: v.errors });
    const report = generateStandardReport(v.value!);
    return res.json({ success: true, data: report, warnings: v.warnings });
  },
);

export default router;
