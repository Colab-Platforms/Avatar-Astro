// What a paid purchase turns into: one subscription, one parcel and one confirmation email. All of it, or none of it.
import type { GiftFulfilmentStatus, SubscriptionOrder } from "@prisma/client";
import type { Tx } from "./locks.js";
import type { OrderSnapshot } from "./order.service.js";

const DAY_MS = 86_400_000;
/** Nothing has left yet, so a full refund can still cancel the parcel. Anything else needs a person. */
const NOT_SENT: GiftFulfilmentStatus[] = ["AWAITING_DETAILS", "PREPARING", "READY"];

/**
 * Call with the purchase and order locks held, in the transaction that sets the order ACTIVE. Quantities and days come only from
 * what the customer agreed to. The unique order id on each row makes a second run impossible rather than merely unlikely.
 */
export async function activate(tx: Tx, order: SubscriptionOrder): Promise<void> {
  const { plan, gifts } = order.snapshot as unknown as OrderSnapshot;
  const { planId } = await tx.promotionalOfferVersion.findUniqueOrThrow({ where: { id: order.offerVersionId }, select: { planId: true } });
  if (!planId || !order.paidAt) throw new Error("order has no plan or no payment time");
  await tx.userSubscription.create({
    data: { userId: order.userId, orderId: order.id, planId, planName: plan.name, startsAt: order.paidAt, endsAt: new Date(order.paidAt.getTime() + plan.durationDays * DAY_MS) },
  });
  if (gifts.length) {
    await tx.giftOrder.create({
      data: { orderId: order.id, items: { create: gifts.map((g, i) => ({ code: g.code, title: g.title, description: g.description, quantity: g.quantity, imageUrl: g.imageUrl, requirement: g.requirement, sortOrder: i })) } },
    });
  }
  await tx.emailOutbox.create({ data: { dedupeKey: `subscription-active:${order.id}`, type: "SUBSCRIPTION_ACTIVE", recipient: order.contactEmail, orderId: order.id, nextAttemptAt: new Date() } });
}

/** After a full refund. Returns false, having changed nothing, if the parcel has already left. Call with the order lock held. */
export async function cancelActivation(tx: Tx, orderId: string): Promise<boolean> {
  const parcel = await tx.giftOrder.findUnique({ where: { orderId }, select: { fulfilmentStatus: true } });
  if (parcel && !NOT_SENT.includes(parcel.fulfilmentStatus)) return false;
  await tx.userSubscription.updateMany({ where: { orderId, cancelledAt: null }, data: { cancelledAt: new Date() } });
  await tx.giftOrder.updateMany({ where: { orderId }, data: { fulfilmentStatus: "CANCELLED", revision: { increment: 1 } } });
  await tx.emailOutbox.updateMany({ where: { orderId, type: "SUBSCRIPTION_ACTIVE", state: "PENDING" }, data: { state: "CANCELLED", nextAttemptAt: null } });
  return true;
}
