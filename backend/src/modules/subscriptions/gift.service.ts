// What a customer sees of their subscriptions and parcels. Every query is limited to the caller's user id.
import type { GiftOrder, GiftOrderItem } from "@prisma/client";
import prisma from "@root/prisma.js";
import type { OrderSnapshot } from "./order.service.js";

/** Subscriptions running right now. There can be several, each from its own purchase. */
export async function currentSubscriptions(userId: string) {
  const now = new Date();
  return prisma.userSubscription.findMany({
    where: { userId, cancelledAt: null, startsAt: { lte: now }, endsAt: { gt: now } }, orderBy: { endsAt: "asc" }, take: 50,
    select: { orderId: true, planName: true, startsAt: true, endsAt: true },
  });
}

export type GiftStatus = "NEEDS_DETAILS" | "NEEDS_CLARIFICATION" | "DETAILS_SENT" | "PREPARING" | "SHIPPED" | "DELIVERED" | "DELAYED" | "CANCELLED";

export function giftStatus({ formStatus, fulfilmentStatus }: Pick<GiftOrder, "formStatus" | "fulfilmentStatus">): GiftStatus {
  switch (fulfilmentStatus) {
    case "AWAITING_DETAILS": return formStatus === "DRAFT" ? "NEEDS_DETAILS" : formStatus === "NEEDS_CLARIFICATION" ? "NEEDS_CLARIFICATION" : "DETAILS_SENT";
    case "PREPARING": case "READY": return "PREPARING";
    case "EXCEPTION": case "RETURNED": return "DELAYED";
    default: return fulfilmentStatus;
  }
}

export const publicItem = (i: GiftOrderItem) => ({ code: i.code, title: i.title, description: i.description, quantity: i.quantity, imageUrl: i.imageUrl, requirement: i.requirement });

/** How many family members have been added, out of the printed Kundalis bought. Null when there are none in the parcel. */
const familyOf = (items: GiftOrderItem[], added: number) => {
  const max = items.find((i) => i.requirement === "FAMILY_BIRTH")?.quantity;
  return max ? { added, max } : null;
};

/** Every parcel this customer has bought, newest first, including those of ended subscriptions. */
export async function listGifts(userId: string) {
  const rows = await prisma.giftOrder.findMany({
    where: { order: { userId } }, orderBy: { createdAt: "desc" }, take: 50,
    include: { _count: { select: { members: true } }, items: { orderBy: { sortOrder: "asc" } }, order: { select: { id: true, orderNumber: true, createdAt: true, snapshot: true, subscription: { select: { startsAt: true, endsAt: true, cancelledAt: true } } } } },
  });
  return rows.map(({ order, items, _count, ...gift }) => ({
    orderId: order.id, orderNumber: order.orderNumber, purchasedAt: order.createdAt, offerTitle: (order.snapshot as unknown as OrderSnapshot).title,
    subscription: order.subscription && !order.subscription.cancelledAt ? { startsAt: order.subscription.startsAt, endsAt: order.subscription.endsAt } : null,
    status: giftStatus(gift),
    family: familyOf(items, _count.members),
    items: items.map(publicItem),
  }));
}
