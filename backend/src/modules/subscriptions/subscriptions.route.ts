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

const wrap = (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as AuthRequest, res).catch((err) => {
    if (err instanceof ApiError) return next(err);
    console.error("[subscriptions] unexpected error:", err);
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
  return router;
}
