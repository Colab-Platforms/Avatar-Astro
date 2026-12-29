// The only place that decides what a payment means for an order. The browser callback, webhooks and reconciliation all end here.
//
// Two transactions on purpose. Recording says "this money arrived" and must not depend on anything else. Allocation says "it is
// within the purchase limit" and activates the purchase. It can fail or be repeated without ever making a real payment look unpaid.
import type { Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import type { FetchPaymentResult } from "@/modules/payment/payment.provider.js";
import { activate, cancelActivation } from "./activation.js";
import { lockOrder, lockPurchases, type Tx } from "./locks.js";
import type { OrderSnapshot } from "./order.service.js";
import { isFullyRefunded, isStepBack, mainPayment, openExtras, refundTotals } from "./refunds.js";
import { jobDue } from "./scheduler.js";

export type Outcome = "recorded" | "already" | "duplicate" | "mismatch" | "not_captured";
export type VerifiedPayment = Pick<FetchPaymentResult, "id" | "providerOrderId" | "amountPaise" | "currency" | "status">;

const ACTIVATION_LEASE_MS = 60_000;

/**
 * Takes a payment that Razorpay itself confirmed: read from its API, or delivered in a webhook with a valid signature.
 * Safe to call any number of times, from anywhere, for the same payment.
 */
export async function finalizeVerifiedSubscriptionPayment({ paymentRowId, payment }: { paymentRowId: string; payment: VerifiedPayment }): Promise<{ outcome: Outcome; orderId: string }> {
  const result = await prisma.$transaction((tx) => recordPayment(tx, paymentRowId, payment));
  await allocateNow(result.orderId);
  return result;
}

/** Allocates if that is what the order is waiting for. A failure is left to the worker, because the payment is already safe. */
export async function allocateNow(orderId: string): Promise<void> {
  try {
    await allocateOrder(orderId);
  } catch (err) {
    console.error("[subscriptions] could not allocate paid order, the worker will retry:", orderId, err instanceof Error ? err.message : "");
    jobDue(new Date(Date.now() + ACTIVATION_LEASE_MS));
  }
}

export async function recordPayment(tx: Tx, paymentRowId: string, p: VerifiedPayment): Promise<{ outcome: Outcome; orderId: string }> {
  const { subscriptionOrderId: orderId } = await tx.paymentOrder.findFirstOrThrow({ where: { id: paymentRowId, purpose: "SUBSCRIPTION_OFFER" }, select: { subscriptionOrderId: true } }) as { subscriptionOrderId: string };
  await lockOrder(tx, orderId);
  const order = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: orderId }, include: { payments: true } });
  const row = mainPayment(order);
  const now = new Date();
  const unpaid = order.paymentState === "AWAITING";
  const done = (outcome: Outcome) => ({ outcome, orderId });

  if (p.status !== "captured" && p.status !== "refunded") {
    if (unpaid && p.status === "authorized") await tx.subscriptionOrder.update({ where: { id: orderId }, data: { verifyingSince: order.verifyingSince ?? now, attemptFailedAt: null } });
    if (unpaid && p.status === "failed") await tx.subscriptionOrder.update({ where: { id: orderId }, data: { attemptFailedAt: now, verifyingSince: null } });
    return done("not_captured");
  }
  if (await tx.paymentOrder.findUnique({ where: { providerPaymentId: p.id }, select: { id: true } })) return done("already");

  if (p.amountPaise !== row.amountPaise || p.currency !== "INR" || p.providerOrderId !== row.providerOrderId) {
    await tx.subscriptionOrder.update({
      where: { id: orderId },
      data: { reviewReason: "PAYMENT_MISMATCH", reviewDetail: `Payment ${p.id} on ${p.providerOrderId}: ${p.amountPaise} ${p.currency}. Expected ${row.amountPaise} INR on ${row.providerOrderId}.` },
    });
    return done("mismatch");
  }

  if (row.status === "SUCCESS") {
    await tx.paymentOrder.create({
      data: { userId: row.userId, amountPaise: p.amountPaise, provider: row.provider, status: "SUCCESS", purpose: "SUBSCRIPTION_OFFER", subscriptionOrderId: orderId, providerPaymentId: p.id, providerOrderRef: p.providerOrderId, duplicateOfId: row.id, completedAt: now },
    });
    await refreshReview(tx, orderId);
    return done("duplicate");
  }

  const refunded = p.status === "refunded"; // Razorpay uses this only for a payment given back in full
  await tx.paymentOrder.update({ where: { id: row.id }, data: { status: "SUCCESS", providerPaymentId: p.id, completedAt: now } });
  await tx.subscriptionOrder.update({
    where: { id: orderId },
    data: {
      paymentState: "PAID", paidAt: now, activationState: refunded ? "CANCELLED" : "PENDING", verifyingSince: null, attemptFailedAt: null, checkAttempts: 0,
      // If we stop right here, the worker picks the order up and finishes it.
      nextCheckAt: refunded ? null : new Date(now.getTime() + ACTIVATION_LEASE_MS),
    },
  });
  await refreshReview(tx, orderId);
  return done("recorded");
}

/** Counts this purchase against the customer's limit for the offer, under the same lock that creates orders, and activates it. */
export async function allocateOrder(orderId: string): Promise<void> {
  const seen = await prisma.subscriptionOrder.findUnique({ where: { id: orderId }, select: { userId: true, offerId: true, activationState: true } });
  if (seen?.activationState !== "PENDING") return;
  await prisma.$transaction(async (tx) => {
    await lockPurchases(tx, seen.userId, seen.offerId);
    await lockOrder(tx, orderId);
    const order = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: orderId } });
    if (order.activationState !== "PENDING") return;
    const taken = await tx.subscriptionOrder.count({ where: { id: { not: orderId }, userId: order.userId, offerId: order.offerId, allocatedAt: { not: null }, activationState: { in: ["PENDING", "ACTIVE"] } } });
    const within = taken < (order.snapshot as unknown as OrderSnapshot).purchaseLimit;
    if (within) await activate(tx, order);
    await tx.subscriptionOrder.update({ where: { id: orderId }, data: { nextCheckAt: null, checkAttempts: 0, ...(within ? { activationState: "ACTIVE", allocatedAt: new Date() } : { activationState: "DUPLICATE_REVIEW" }) } });
    await refreshReview(tx, orderId);
  });
}

export interface RefundFact { kind: "REFUND" | "DISPUTE"; id: string; paymentId: string; amountPaise: number; status: string }

/**
 * Stores a refund or dispute against the exact payment it belongs to, never against "the order's payment": an order can have an
 * extra payment, and refunding that one must leave the purchase alone. Returns null if we do not know the payment.
 */
export async function recordRefund(tx: Tx, fact: RefundFact): Promise<string | null> {
  const found = await tx.paymentOrder.findFirst({ where: { providerPaymentId: fact.paymentId, purpose: "SUBSCRIPTION_OFFER" }, select: { id: true, subscriptionOrderId: true } });
  if (!found?.subscriptionOrderId) return null;
  const orderId = found.subscriptionOrderId;
  await lockOrder(tx, orderId);
  const key = fact.kind === "REFUND" ? { providerRefundId: fact.id } : { providerDisputeId: fact.id };
  const known = await tx.paymentRefund.findUnique({ where: key as Prisma.PaymentRefundWhereUniqueInput });
  if (!known) await tx.paymentRefund.create({ data: { ...key, paymentOrderId: found.id, kind: fact.kind, amountPaise: fact.amountPaise, providerStatus: fact.status } });
  else if (!isStepBack(known.providerStatus, fact.status)) await tx.paymentRefund.update({ where: { id: known.id }, data: { providerStatus: fact.status } });

  const order = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: orderId }, include: { payments: { include: { refunds: true } } } });
  // Once the parcel has left, a refund alone does not say what should happen, so refreshReview asks a person.
  if (isFullyRefunded(mainPayment(order)) && order.paymentState === "PAID" && order.activationState !== "CANCELLED" && (await cancelActivation(tx, orderId))) {
    await tx.subscriptionOrder.update({ where: { id: orderId }, data: { activationState: "CANCELLED", nextCheckAt: null } });
  }
  await refreshReview(tx, orderId);
  return orderId;
}

/** Works out from the stored facts whether a person needs to look at this order, so a solved problem clears by itself. */
export async function refreshReview(tx: Tx, orderId: string): Promise<void> {
  const o = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: orderId }, include: { payments: { include: { refunds: true } } } });
  if (o.reviewReason === "PAYMENT_MISMATCH") return; // money we could not place: only a person can clear it
  const main = mainPayment(o);
  const extras = openExtras(o);
  const { processedPaise } = refundTotals(main);
  const full = isFullyRefunded(main);
  const open = o.payments.flatMap((p) => p.refunds).filter((r) => r.handling === "ACTION_REQUIRED");
  const dispute = open.find((r) => r.kind === "DISPUTE" && !["won", "closed"].includes(r.providerStatus));

  let reason: string | null = null;
  let detail: string | null = null;
  if (extras.length) { reason = "DUPLICATE_PAYMENT"; detail = `Extra payment: ${extras.map((p) => p.providerPaymentId).join(", ")}`; }
  else if (o.activationState === "DUPLICATE_REVIEW") reason = "OVER_PURCHASE_LIMIT";
  else if (dispute) { reason = "DISPUTE"; detail = `Dispute ${dispute.providerDisputeId}`; }
  else if (full && o.activationState === "ACTIVE") reason = "REFUND_AFTER_DISPATCH";
  else if (!full && processedPaise > 0) { reason = "PARTIAL_REFUND"; detail = `${processedPaise} of ${main.amountPaise} paise refunded`; }
  else if (!full && open.some((r) => r.kind === "REFUND" && r.providerStatus === "failed")) reason = "REFUND_FAILED";
  else if (o.paymentState === "AWAITING") { reason = o.reviewReason; detail = o.reviewDetail; }
  await tx.subscriptionOrder.update({ where: { id: orderId }, data: { reviewReason: reason, reviewDetail: detail } });
}
