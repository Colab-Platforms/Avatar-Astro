import type { RequestHandler } from "express";

/**
 * For endpoints the app no longer calls whose replies are not checked (invented dates, scores or chart facts, or
 * canned text served as a real reading). They answer 410 unless LEGACY_AI_ROUTES=true.
 */
export const retiredRoute: RequestHandler = (_req, res, next) => {
  if (process.env.LEGACY_AI_ROUTES === "true") return next();
  return res.status(410).json({ error: "This endpoint has been retired" });
};
