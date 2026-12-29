import { Router, type NextFunction, type Request, type Response } from "express";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { parsePage } from "@/modules/admin/adminPanel.validation.js";
import { parseDraft, parsePlan } from "./offer.validation.js";
import { createPlan, listPlans } from "./plan.service.js";
import * as offers from "./offer.service.js";

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch((err) => {
    if (err instanceof ApiError) return next(err);
    console.error("[admin.subscriptions] unexpected error:", err);
    next(new ApiError("Something went wrong. Please try again.", STATUS_CODES.SERVER_ERROR));
  });

/** Mounted inside admin.route.ts, so already SUPERADMIN-only (auth("ADMIN") + requireMainAdmin) and no-store. */
export function createSubscriptionsAdminRouter(): Router {
  const router = Router();

  // Minimal, until the Subscription Plans screen exists: an offer cannot be published without a plan.
  router.get("/plans", wrap(async (_req, res) => sendResponse(res, true, { items: await listPlans() })));
  router.post("/plans", wrap(async (req, res) => sendResponse(res, true, await createPlan(req, parsePlan(req.body)), "Plan created", STATUS_CODES.CREATED)));

  router.get("/offers", wrap(async (req, res) => sendResponse(res, true, await offers.listOffers(req.query, parsePage(req.query)))));
  router.post("/offers", wrap(async (req, res) => sendResponse(res, true, await offers.createOffer(req, parseDraft(req.body)), "Draft created", STATUS_CODES.CREATED)));
  router.get("/offers/:id", wrap(async (req, res) => sendResponse(res, true, await offers.getOfferDetail(req.params.id))));
  router.get("/offers/:id/audit", wrap(async (req, res) => sendResponse(res, true, await offers.listOfferAudit(req.params.id, parsePage(req.query)))));
  router.put("/offers/:id/draft", wrap(async (req, res) => sendResponse(res, true, await offers.saveDraft(req, req.params.id, req.body?.revision, parseDraft(req.body)), "Draft saved")));
  router.post("/offers/:id/publish", wrap(async (req, res) => sendResponse(res, true, await offers.publishOffer(req, req.params.id, req.body?.revision, req.body?.reason), "Published")));

  const action = (path: string, run: (req: Request, id: string, revision: unknown) => Promise<unknown>, message: string) =>
    router.post(`/offers/:id/${path}`, wrap(async (req, res) => sendResponse(res, true, await run(req, req.params.id, req.body?.revision), message)));
  action("cancel-schedule", offers.cancelSchedule, "Schedule cancelled");
  action("disable", offers.disableOffer, "Offer turned off");
  action("enable", offers.enableOffer, "Offer turned on");
  action("archive", offers.archiveOffer, "Offer archived");

  return router;
}
