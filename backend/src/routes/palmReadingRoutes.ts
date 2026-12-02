import { Router, type Request, type Response } from "express";
import { auth } from "../middleware/authMiddleware.js";
import { feature } from "../utils/usage.js";

const router = Router();

// The live page analyses the photo in the browser (real MediaPipe hand-landmark detection,
// fixed narrative text per hand shape) and never calls a server AI route — it's fully free.
// A paid-vision-model endpoint used to exist here (forwarding the photo to Claude 3.5 Sonnet for
// a fabricated-precision "reading") but was never called by the frontend and has been removed;
// see git history if it's ever worth rebuilding properly on top of the real landmark data instead.
// /check carries no image and does no analysis: the page calls it first purely to consume one use
// of the admin's per-24h "palm-reading" limit before running the free, client-side analysis.
router.post("/api/palm-reading/check", ...feature("palm-reading"), auth("USER"), (_req: Request, res: Response) => {
  res.json({ success: true });
});

export default router;
