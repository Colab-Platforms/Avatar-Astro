// Asking Razorpay what happened to an order's payments, and the timetable for asking again.
import prisma from "@root/prisma.js";
import { queueEmail } from "./email.queue.js";
import { inTime, paymentGateway } from "./gateway.js";
import { allocateOrder, finalizeVerifiedSubscriptionPayment } from "./payment.finalize.js";
import { mainPayment } from "./refunds.js";
import { jobDue } from "./scheduler.js";

const MINUTE = 60_000;
export const FIRST_CHECK_MS = 2 * MINUTE;
/** After the first check: 5, 15 and 60 minutes, then 6, 24 and 72 hours. Then it stops, and the team can still check by hand. */
const GAPS_MS = [5, 15, 60, 6 * 60, 24 * 60, 72 * 60].map((m) => m * MINUTE);
const LEASE_MS = 2 * MINUTE;
const NOT_CAPTURED_AFTER_MS = 24 * 60 * MINUTE;

/**
 * "unknown" means Razorpay could not be asked, and must never be read as "none".
 * "started" is an attempt the customer may still finish, such as an open UPI request.
 */
export type PaymentAnswer = "paid" | "authorized" | "started" | "none" | "unknown";

/** Records whatever Razorpay reports for this order, and says what the situation is. Holds no lock while asking. */
export async function askAboutOrder(orderId: string): Promise<PaymentAnswer> {
  const order = await prisma.subscriptionOrder.findUniqueOrThrow({ where: { id: orderId }, include: { payments: true } });
  if (order.paymentState === "PAID") return "paid";
  const row = mainPayment(order);
  // The customer was never given a provider order, or it is the mock gateway: there is nothing to ask about.
  if (!row.providerOrderId || row.provider === "MOCK") return "none";
  let payments;
  try {
    payments = await inTime(paymentGateway().api.readOrderPayments(row.providerOrderId));
  } catch (err) {
    console.warn("[subscriptions] could not check payments for order", orderId, err instanceof Error ? err.message : "");
    return "unknown";
  }
  const settled = payments.filter((p) => p.status === "captured" || p.status === "refunded");
  for (const payment of settled) await finalizeVerifiedSubscriptionPayment({ paymentRowId: row.id, payment });
  if (settled.length) return "paid";
  const open = payments.find((p) => p.status === "authorized") ?? payments.find((p) => p.status === "created");
  const latest = open ?? payments[0];
  if (latest) await finalizeVerifiedSubscriptionPayment({ paymentRowId: row.id, payment: latest });
  return open ? (open.status === "authorized" ? "authorized" : "started") : "none";
}

/** One due job for one order. Returns false if another pass already took it. */
export async function workOnOrder(orderId: string): Promise<boolean> {
  const now = new Date();
  // Moving the time forward is the claim: a second pass finds nothing due, and a crash is retried when it comes round again.
  const [order] = await prisma.subscriptionOrder.updateManyAndReturn({ where: { id: orderId, nextCheckAt: { lte: now } }, data: { nextCheckAt: new Date(now.getTime() + LEASE_MS), checkAttempts: { increment: 1 }, lastCheckedAt: now } });
  if (!order) return false;
  const gap = GAPS_MS[order.checkAttempts - 1];
  const nextCheckAt = gap ? new Date(Date.now() + gap) : null;

  if (order.paymentState === "PAID") {
    try {
      await allocateOrder(orderId);
      await prisma.subscriptionOrder.updateMany({ where: { id: orderId, activationState: { not: "PENDING" } }, data: { nextCheckAt: null } });
    } catch (err) {
      console.error("[subscriptions] activation failed again:", orderId, err instanceof Error ? err.message : "");
      await prisma.subscriptionOrder.update({ where: { id: orderId }, data: { nextCheckAt, ...(nextCheckAt ? {} : { reviewReason: "ACTIVATION_FAILED" }) } });
      await queueEmail(prisma, order, "ACTIVATION_DELAYED", orderId, 10 * MINUTE); // dropped if it succeeds meanwhile
    }
    return true;
  }

  const answer = await askAboutOrder(orderId);
  if (answer === "paid") return true;
  const stuck = answer === "authorized" && order.verifyingSince && now.getTime() - order.verifyingSince.getTime() > NOT_CAPTURED_AFTER_MS;
  const review = stuck || (!nextCheckAt && answer === "authorized") ? "PAYMENT_NOT_CAPTURED" : !nextCheckAt && answer === "unknown" ? "CHECK_FAILED" : null;
  await prisma.subscriptionOrder.updateMany({ where: { id: orderId, paymentState: "AWAITING" }, data: { nextCheckAt } });
  // Never over a payment that could not be placed: that flag is the only record of it.
  if (review) await prisma.subscriptionOrder.updateMany({ where: { id: orderId, paymentState: "AWAITING", OR: [{ reviewReason: null }, { reviewReason: { not: "PAYMENT_MISMATCH" } }] }, data: { reviewReason: review, reviewDetail: null } });
  return true;
}

/** (Re)starts the timetable, because the customer has just been given a way to pay or says they did. */
export const checkSoon = () => {
  const nextCheckAt = new Date(Date.now() + FIRST_CHECK_MS);
  jobDue(nextCheckAt);
  return { nextCheckAt, checkAttempts: 0 };
};
