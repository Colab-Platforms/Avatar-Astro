import { Router, type Request } from "express";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { parsePage } from "@/modules/admin/adminPanel.validation.js";
import { parseDraft, parsePlan } from "./offer.validation.js";
import { createPlan, listPlans } from "./plan.service.js";
import * as offers from "./offer.service.js";
import * as parcels from "./fulfilment.service.js";
import { retryEmail } from "./email.worker.js";
import { exportParcels, listAdminOrders, openAdminOrder } from "./orders.admin.service.js";
import { wrapFor } from "./wrap.js";

const wrap = wrapFor("admin.subscriptions");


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

  router.get("/orders", wrap(async (req, res) => sendResponse(res, true, await listAdminOrders(req.query, parsePage(req.query)))));
  router.get("/orders/export", wrap(async (req, res) => {
    const { csv, stage } = await exportParcels(req, req.query.stage);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="mybhagya-parcels-${stage.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.status(STATUS_CODES.OK).send("\ufeff" + csv);
  }));
  router.get("/orders/:id", wrap(async (req, res) => sendResponse(res, true, await openAdminOrder(req, req.params.id))));
  router.post("/orders/:id/check-payment", wrap(async (req, res) => sendResponse(res, true, await parcels.checkPayment(req, req.params.id))));
  router.patch("/orders/:id/items/:itemId", wrap(async (req, res) => sendResponse(res, true, await parcels.countPrepared(req, req.params.id, req.params.itemId), "Count saved")));

  router.post("/orders/:id/emails/:emailId/retry", wrap(async (req, res) => sendResponse(res, true, await retryEmail(req, req.params.id, req.params.emailId), "Email will be sent again")));

  const step = (method: "post" | "patch", path: string, run: (req: Request, id: string) => Promise<unknown>, message: string) =>
    router[method](`/orders/:id/${path}`, wrap(async (req, res) => sendResponse(res, true, await run(req, req.params.id), message)));
  step("post", "details/verify", parcels.verifyDetails, "Details checked");
  step("post", "details/clarify", parcels.askForDetails, "Question sent to the customer");
  step("post", "details/reopen", parcels.reopenDetails, "Details opened again");
  step("post", "fulfilment", parcels.moveParcel, "Parcel updated");
  step("patch", "shipment", parcels.correctShipment, "Tracking corrected");
  step("post", "notes", parcels.addNote, "Note added");
  step("post", "close-flag", parcels.closeFlag, "Flag closed");

  return router;
}
