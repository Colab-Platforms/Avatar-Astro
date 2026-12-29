import { Router, Request, Response, NextFunction } from "express";
import { sendResponse } from "@/utils/responseUtils.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { DISPLAY_LOCATIONS } from "./promoOffer.validation.js";
import { findActiveOffer, findLiveOfferById } from "./promoOffer.service.js";

// Mounted at /api/promo-offers. Read-only, no auth. Only published, switched-on, in-window offers are returned.
const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

export function createPromoOfferPublicRouter(): Router {
  const router = Router();

  router.get("/active", wrap(async (req, res) => {
    const loc = typeof req.query.location === "string" ? req.query.location : "HOME_BELOW_HERO";
    if (!DISPLAY_LOCATIONS.includes(loc as never)) throw new ApiError("Unknown location", STATUS_CODES.BAD_REQUEST);
    const offer = await findActiveOffer(loc);
    // Short cache only: a publish or unpublish is visible within seconds, with no shared state to invalidate.
    res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=30");
    sendResponse(res, true, offer);
  }));

  router.get("/:id", wrap(async (req, res) => {
    const offer = await findLiveOfferById(req.params.id);
    if (!offer) throw new ApiError("Offer not found", STATUS_CODES.NOT_FOUND);
    res.setHeader("Cache-Control", "public, max-age=30");
    sendResponse(res, true, offer);
  }));

  return router;
}
