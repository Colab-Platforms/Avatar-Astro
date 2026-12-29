// The rules of an offer, as pure functions: what is on sale at a given moment, what stops a draft being published, and what a
// new version changes. No database and no clock, so every caller (banner, checkout, order creation) gets the same answer.
import type { OfferGiftRequirement, OfferVersionState } from "@prisma/client";
import { formatRupees } from "./money.js";

export interface RuleGift {
  code: string;
  title: string;
  description: string;
  quantity: number;
  imageUrl: string | null;
  requirement: OfferGiftRequirement;
}

export interface RuleVersion {
  versionNumber: number;
  state: OfferVersionState;
  title: string;
  description: string;
  planId: string | null;
  planName: string | null;
  planDurationDays: number | null;
  pricePaise: number | null;
  compareAtPaise: number | null;
  purchaseLimit: number;
  startsAt: Date | null;
  endsAt: Date | null;
  terms: string;
  shippingPolicy: string;
  effectiveFrom: Date | null;
  gifts: RuleGift[];
}

export interface OfferSwitches { disabledAt: Date | null; archivedAt: Date | null }
export type OfferStatus = "DRAFT" | "LIVE" | "SCHEDULED" | "ENDED" | "DISABLED" | "ARCHIVED";

type Timed = Pick<RuleVersion, "versionNumber" | "state" | "effectiveFrom" | "endsAt">;

/**
 * `governing` is the published version that started most recently. It is `live` unless its end has passed or the offer is off;
 * an older version never comes back. `scheduled` is a published version that has not started, and does not affect `live`.
 */
export function resolveVersions<V extends Timed>(offer: OfferSwitches, versions: V[], now: Date): { live: V | null; scheduled: V | null; governing: V | null } {
  let governing: V | null = null;
  let scheduled: V | null = null;
  const later = (a: V, b: V | null) =>
    !b || a.effectiveFrom! > b.effectiveFrom! || (a.effectiveFrom!.getTime() === b.effectiveFrom!.getTime() && a.versionNumber > b.versionNumber);
  for (const v of versions) {
    if (v.state !== "PUBLISHED" || !v.effectiveFrom) continue;
    if (v.effectiveFrom <= now) { if (later(v, governing)) governing = v; }
    else if (!scheduled || !later(v, scheduled)) scheduled = v;
  }
  const off = Boolean(offer.disabledAt || offer.archivedAt);
  const live = governing && !off && !(governing.endsAt && governing.endsAt <= now) ? governing : null;
  return { live, scheduled, governing };
}

export function offerStatus(offer: OfferSwitches, versions: Timed[], now: Date): OfferStatus {
  if (offer.archivedAt) return "ARCHIVED";
  const { live, scheduled, governing } = resolveVersions(offer, versions, now);
  if (!governing && !scheduled) return "DRAFT";
  if (offer.disabledAt) return "DISABLED";
  if (live) return "LIVE";
  return scheduled ? "SCHEDULED" : "ENDED";
}

/** Why a draft cannot be published yet, by form field. Empty means it can. */
export function publishProblems(draft: RuleVersion, now: Date): Record<string, string> {
  const p: Record<string, string> = {};
  if (draft.pricePaise === null) p.price = "Set a price before publishing.";
  if (!draft.planId) p.planId = "Choose the subscription plan this offer sells.";
  if (draft.gifts.length === 0) p.gifts = "Add at least one gift.";
  if (!draft.terms.trim()) p.terms = "Add the terms customers agree to.";
  if (!draft.shippingPolicy.trim()) p.shippingPolicy = "Say how and when gifts are delivered.";
  if (draft.endsAt && draft.endsAt <= now) p.endsAt = "The end time has already passed.";
  return p;
}

const IST = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
export const formatIst = (d: Date): string => `${IST.format(d)} IST`;

const NEEDS: Record<OfferGiftRequirement, string> = {
  SHIPPING_ONLY: "delivery details only",
  SUBSCRIBER_BIRTH: "the subscriber's birth details",
  FAMILY_BIRTH: "family members' birth details",
};
const money = (p: number | null) => (p === null ? "none" : formatRupees(p));
const plan = (v: RuleVersion) => (v.planName ? `${v.planName} (${v.planDurationDays} days)` : "none");

/** What publishing `to` would change compared with `from`, in words an admin can check before confirming. */
export function describeChanges(from: RuleVersion | null, to: RuleVersion): string[] {
  if (!from) {
    return [
      `Price ${money(to.pricePaise)}`,
      ...(to.compareAtPaise !== null ? [`Original price ${money(to.compareAtPaise)}`] : []),
      `Plan ${plan(to)}`,
      `Purchases per customer ${to.purchaseLimit}`,
      ...(to.endsAt ? [`Ends ${formatIst(to.endsAt)}`] : []),
      ...to.gifts.map((g) => `Gift: ${g.title} × ${g.quantity}`),
    ];
  }
  const out: string[] = [];
  if (from.pricePaise !== to.pricePaise) out.push(`Price ${money(from.pricePaise)} → ${money(to.pricePaise)}`);
  if (from.compareAtPaise !== to.compareAtPaise) out.push(`Original price ${money(from.compareAtPaise)} → ${money(to.compareAtPaise)}`);
  if (from.planId !== to.planId || plan(from) !== plan(to)) out.push(`Plan ${plan(from)} → ${plan(to)}`);
  if (from.purchaseLimit !== to.purchaseLimit) out.push(`Purchases per customer ${from.purchaseLimit} → ${to.purchaseLimit}`);
  if (from.endsAt?.getTime() !== to.endsAt?.getTime()) out.push(`Ends ${from.endsAt ? formatIst(from.endsAt) : "never"} → ${to.endsAt ? formatIst(to.endsAt) : "never"}`);

  const before = new Map(from.gifts.map((g) => [g.code, g]));
  const after = new Map(to.gifts.map((g) => [g.code, g]));
  for (const g of to.gifts) if (!before.has(g.code)) out.push(`Added gift: ${g.title} × ${g.quantity}`);
  for (const g of from.gifts) if (!after.has(g.code)) out.push(`Removed gift: ${g.title}`);
  for (const g of to.gifts) {
    const old = before.get(g.code);
    if (!old) continue;
    if (old.title !== g.title) out.push(`${old.title} renamed to ${g.title}`);
    if (old.quantity !== g.quantity) out.push(`${g.title} quantity ${old.quantity} → ${g.quantity}`);
    if (old.requirement !== g.requirement) out.push(`${g.title} now needs ${NEEDS[g.requirement]}`);
    if (old.description !== g.description) out.push(`${g.title} description changed`);
    if (old.imageUrl !== g.imageUrl) out.push(`${g.title} picture changed`);
  }
  const shared = (list: RuleGift[], other: Map<string, RuleGift>) => list.filter((g) => other.has(g.code)).map((g) => g.code).join();
  if (shared(from.gifts, after) !== shared(to.gifts, before)) out.push("Gift order changed");

  if (from.title !== to.title) out.push(`Title "${from.title}" → "${to.title}"`);
  if (from.description !== to.description) out.push("Description changed");
  if (from.terms !== to.terms) out.push("Terms changed");
  if (from.shippingPolicy !== to.shippingPolicy) out.push("Shipping text changed");
  return out;
}
