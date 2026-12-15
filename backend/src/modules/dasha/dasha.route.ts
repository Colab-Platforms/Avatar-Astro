import { Router, type Request, type Response, type NextFunction } from "express";
import { auth, type AuthRequest } from "@/middleware/authMiddleware.js";
import { noStore } from "@/middleware/noStore.js";
import { createRateLimiter } from "@/utils/rateLimit.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { BirthTimeError } from "../gemstone/birth.time.js";
import { ValidationError } from "../gemstone/gemstone.service.js";
import { buildReport, resolveDasha } from "./dasha.service.js";

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req as AuthRequest, res).catch((err) => {
      if (err instanceof ApiError) return next(err);
      if (err instanceof ValidationError || err instanceof BirthTimeError || (err instanceof Error && /coordinates|latitude/i.test(err.message))) {
        return next(new ApiError(err.message, STATUS_CODES.BAD_REQUEST));
      }
      console.error("[dasha] unexpected error:", err);
      next(new ApiError("Something went wrong. Please try again.", STATUS_CODES.SERVER_ERROR));
    });

/**
 * Mounted at /api/dasha. The report is free but still needs a signed-in user. The birth details are re-validated and everything
 * (Moon longitude, Nakshatra, every date) is recomputed on the server; nothing calculated is ever taken from the client.
 * (The one-time payment endpoints were removed from the router; the payment/entitlement code in modules/payment stays dormant.)
 */
export function createDashaRouter(): Router {
  const router = Router();
  router.use(noStore, createRateLimiter({ windowMs: 60_000, max: 40 }), auth("USER"));

  router.post("/report", wrap(async (req, res) => {
    sendResponse(res, true, buildReport(resolveDasha(req.body)), "Calculated");
  }));

  return router;
}

export default createDashaRouter;
