import { Router, type NextFunction, type Request, type Response } from "express";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { createRateLimiter } from "@/utils/rateLimit.js";
import { listOffersOnSale } from "./offer.service.js";

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch((err) => {
    if (err instanceof ApiError) return next(err);
    console.error("[subscription-offers] unexpected error:", err);
    next(new ApiError("Offers are not available right now.", STATUS_CODES.SERVICE_UNAVAILABLE));
  });

/** Public, read-only: what can be bought now. An empty list means show nothing; there is no fallback offer or price. */
export function createSubscriptionOffersRouter(): Router {
  const router = Router();
  router.use(createRateLimiter({ windowMs: 60_000, max: 120, envelope: true }));
  router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-cache"); next(); });

  router.get("/", wrap(async (_req, res) => sendResponse(res, true, { offers: await listOffersOnSale() })));
  router.get("/:slug", wrap(async (req, res) => {
    const offer = (await listOffersOnSale()).find((o) => o.slug === req.params.slug);
    if (!offer) throw new ApiError("This offer is not available.", STATUS_CODES.NOT_FOUND);
    sendResponse(res, true, { offer });
  }));
  return router;
}
