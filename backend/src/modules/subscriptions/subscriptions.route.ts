import { Router, type NextFunction, type Request, type Response } from "express";
import { auth, type AuthRequest } from "@/middleware/authMiddleware.js";
import { noStore } from "@/middleware/noStore.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { createRateLimiter } from "@/utils/rateLimit.js";
import { parseCheckoutProof, parseCreateOrder } from "./order.validation.js";
import * as orders from "./order.service.js";
import { currentSubscriptions, listGifts } from "./gift.service.js";
import * as gifts from "./gift.details.js";
import { parseConfirmation, parseMember, parseMemberChange, parseSections } from "./gift.validation.js";

const wrap = (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as AuthRequest, res).catch((err) => {
    if (err instanceof ApiError) return next(err);
    // Never the whole error: a database error can quote the row, and these rows hold birth details and addresses.
    console.error("[subscriptions] unexpected error:", req.method, req.path, (err as { code?: string })?.code ?? "", err instanceof Error ? err.name : "", err instanceof Error ? err.stack?.split("\n").filter((l) => /^\s+at /.test(l)).slice(0, 4).join("\n") : "");
    next(new ApiError("Something went wrong. Please try again.", STATUS_CODES.SERVER_ERROR));
  });

/** A signed-in customer's own purchases. Every query is limited to the caller's user id; anything else answers 404. */
export function createSubscriptionsRouter({ createLimit = 20, perMinute = 120 }: { createLimit?: number; perMinute?: number } = {}): Router {
  const router = Router();
  router.use(noStore, createRateLimiter({ windowMs: 60_000, max: perMinute, envelope: true }), auth("USER"));
  // Each of these can call Razorpay.
  const starts = createRateLimiter({ windowMs: 15 * 60_000, max: createLimit, message: "Too many attempts. Please wait a few minutes and try again.", envelope: true });

  router.get("/current", wrap(async (req, res) => sendResponse(res, true, { subscriptions: await currentSubscriptions(req.user!.id) })));
  router.get("/gifts", wrap(async (req, res) => sendResponse(res, true, { gifts: await listGifts(req.user!.id) })));
  router.get("/orders", wrap(async (req, res) => sendResponse(res, true, { orders: await orders.listOrders(req.user!.id) })));
  router.get("/orders/:id", wrap(async (req, res) => sendResponse(res, true, { order: await orders.getOrder(req.user!.id, req.params.id) })));
  router.post("/orders", starts, wrap(async (req, res) => {
    const { created, ...result } = await orders.createOrder(req.user!.id, parseCreateOrder(req.body));
    sendResponse(res, true, result, created ? "Order created" : "Order reopened", created ? STATUS_CODES.CREATED : STATUS_CODES.OK);
  }));
  router.post("/orders/:id/resume", starts, wrap(async (req, res) => sendResponse(res, true, await orders.resumeOrder(req.user!.id, req.params.id))));
  router.post("/orders/:id/verify", wrap(async (req, res) => sendResponse(res, true, { order: await orders.verifyOrder(req.user!.id, req.params.id, parseCheckoutProof(req.body)) })));
  router.post("/orders/:id/check", wrap(async (req, res) => sendResponse(res, true, { order: await orders.checkOrder(req.user!.id, req.params.id) })));

  const own = (req: AuthRequest) => [req.user!.id, req.params.id] as const;
  const sendGift = (res: Response, gift: gifts.GiftDetails, status = STATUS_CODES.OK) => sendResponse(res, true, { gift }, "Success", status);
  router.get("/orders/:id/gifts", wrap(async (req, res) => sendGift(res, await gifts.getDetails(...own(req)))));
  router.patch("/orders/:id/gifts", wrap(async (req, res) => sendGift(res, await gifts.saveSections(...own(req), parseSections(req.body)))));
  router.post("/orders/:id/gifts/family", wrap(async (req, res) => {
    const { added, gift } = await gifts.addMember(...own(req), parseMember(req.body));
    sendGift(res, gift, added ? STATUS_CODES.CREATED : STATUS_CODES.OK);
  }));
  router.patch("/orders/:id/gifts/family/:memberId", wrap(async (req, res) => {
    const { revision, member } = parseMemberChange(req.body);
    sendGift(res, await gifts.changeMember(...own(req), req.params.memberId, revision, member));
  }));
  router.delete("/orders/:id/gifts/family/:memberId", wrap(async (req, res) => sendGift(res, await gifts.removeMember(...own(req), req.params.memberId))));
  router.post("/orders/:id/gifts/submit", wrap(async (req, res) => sendGift(res, await gifts.submitDetails(...own(req), parseConfirmation(req.body)))));
  router.post("/orders/:id/gifts/reopen", wrap(async (req, res) => sendGift(res, await gifts.reopenDetails(...own(req)))));
  return router;
}
