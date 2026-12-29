import prisma from "@root/prisma.js";
import type { Prisma, PromoOffer, PromoOfferGift } from "@prisma/client";
import { getSubscriptionPlanProvider, type SubscriptionPlanSummary } from "./subscriptionPlan.provider.js";
import { isLiveNow } from "./promoOffer.validation.js";

export interface SnapshotGift {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  quantity: number;
  giftType: string;
  displayOrder: number;
  fulfilmentInstructions: string | null;
}

/** Frozen at publish time. This is also the shape a purchase snapshot should copy (offerId + version + gifts). */
export interface OfferSnapshot {
  offerId: string;
  version: number;
  subscriptionPlanId: string;
  headline: string;
  subtitle: string | null;
  autoGiftCount: boolean;
  ctaText: string;
  ctaDestination: string | null;
  backgroundImageUrl: string | null;
  displayLocation: string;
  gifts: SnapshotGift[];
}

export type OfferWithGifts = PromoOffer & { gifts: PromoOfferGift[] };

export function buildSnapshot(o: OfferWithGifts, version: number): OfferSnapshot {
  const gifts = o.gifts
    .filter((g) => g.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((g) => ({
      id: g.id, name: g.name, description: g.description, imageUrl: g.imageUrl, quantity: g.quantity,
      giftType: g.giftType, displayOrder: g.displayOrder, fulfilmentInstructions: g.fulfilmentInstructions,
    }));
  return {
    offerId: o.id, version, subscriptionPlanId: o.subscriptionPlanId, headline: o.headline, subtitle: o.subtitle,
    autoGiftCount: o.autoGiftCount, ctaText: o.ctaText, ctaDestination: o.ctaDestination,
    backgroundImageUrl: o.backgroundImageUrl, displayLocation: o.displayLocation, gifts,
  };
}

export interface PublicOffer extends Omit<OfferSnapshot, "gifts" | "subscriptionPlanId" | "offerId"> {
  id: string;
  giftCount: number;
  gifts: Omit<SnapshotGift, "fulfilmentInstructions" | "displayOrder">[];
  plan: Pick<SubscriptionPlanSummary, "id" | "name" | "price" | "currency" | "validityDays" | "checkoutPath">;
}

/** Public projection: no fulfilment instructions, no admin fields. The price always comes from the plan provider. */
export async function toPublicOffer(snapshot: OfferSnapshot): Promise<PublicOffer | null> {
  const plan = await getSubscriptionPlanProvider().getPlan(snapshot.subscriptionPlanId);
  if (!plan || !plan.isActive) return null; // cannot show a price we cannot confirm
  const { gifts, subscriptionPlanId: _p, offerId, ...rest } = snapshot;
  return {
    ...rest,
    id: offerId,
    giftCount: gifts.length,
    gifts: gifts.map(({ fulfilmentInstructions: _f, displayOrder: _d, ...g }) => g),
    plan: { id: plan.id, name: plan.name, price: plan.price, currency: plan.currency, validityDays: plan.validityDays, checkoutPath: plan.checkoutPath },
  };
}

export async function findActiveOffer(location: string, now = new Date()): Promise<PublicOffer | null> {
  const candidates = await prisma.promoOffer.findMany({
    where: {
      status: "PUBLISHED", isActive: true, displayLocation: location, publishedSnapshot: { not: null as never },
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
    },
    orderBy: { publishedAt: "desc" },
    take: 5,
  });
  for (const o of candidates) {
    if (!isLiveNow(o, now)) continue;
    const pub = await toPublicOffer(o.publishedSnapshot as unknown as OfferSnapshot);
    if (pub) return pub;
  }
  return null;
}

export async function findLiveOfferById(id: string, now = new Date()): Promise<PublicOffer | null> {
  const o = await prisma.promoOffer.findUnique({ where: { id } });
  if (!o || !o.publishedSnapshot || !isLiveNow(o, now)) return null;
  return toPublicOffer(o.publishedSnapshot as unknown as OfferSnapshot);
}

export const OFFER_INCLUDE = { gifts: { orderBy: { displayOrder: "asc" as const } } } satisfies Prisma.PromoOfferInclude;
