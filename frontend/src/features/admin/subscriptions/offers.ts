import type { GiftRequirement, OfferGift } from "@/features/subscription/offer";
import { istInputToIso, isoToIstInput } from "./ist";

export type OfferStatus = "DRAFT" | "LIVE" | "SCHEDULED" | "ENDED" | "DISABLED" | "ARCHIVED";

export interface OfferVersion {
  id: string; versionNumber: number; state: "DRAFT" | "PUBLISHED" | "WITHDRAWN"; title: string; description: string;
  planId: string | null; planName: string | null; planDurationDays: number | null; pricePaise: number | null; compareAtPaise: number | null; purchaseLimit: number;
  startsAt: string | null; endsAt: string | null; terms: string; shippingPolicy: string; effectiveFrom: string | null; publishedAt: string | null; changeReason: string | null; gifts: OfferGift[];
}
export interface OfferDetail {
  id: string; slug: string; revision: number; status: OfferStatus; disabledAt: string | null; archivedAt: string | null;
  live: OfferVersion | null; scheduled: OfferVersion | null; draft: OfferVersion | null; changes: string[]; problems: Record<string, string>; history: OfferVersion[];
}
export interface OfferRow {
  id: string; slug: string; title: string; status: OfferStatus; hasDraft: boolean; updatedAt: string;
  live: { versionNumber: number; pricePaise: number; endsAt: string | null } | null;
  scheduled: { versionNumber: number; pricePaise: number; effectiveFrom: string } | null;
}
export interface Plan { id: string; name: string; durationDays: number; isActive: boolean }
export interface Paged<T> { items: T[]; page: number; total: number; totalPages: number }

export const STATUS_LABEL: Record<OfferStatus, string> = { DRAFT: "Draft", LIVE: "On sale", SCHEDULED: "Scheduled", ENDED: "Ended", DISABLED: "Turned off", ARCHIVED: "Archived" };
export const STATUS_TONE = { DRAFT: "neutral", LIVE: "good", SCHEDULED: "warn", ENDED: "neutral", DISABLED: "bad", ARCHIVED: "neutral" } as const;
export const REQUIREMENT_LABEL: Record<GiftRequirement, string> = {
  SHIPPING_ONLY: "Delivery details only",
  SUBSCRIBER_BIRTH: "Subscriber's birth details",
  FAMILY_BIRTH: "Family members' birth details",
};

// ── the form: everything stays as typed text, and the server decides what is valid ──

export interface GiftForm { key: string; code: string; title: string; description: string; quantity: string; imageUrl: string; requirement: GiftRequirement }
export interface OfferForm {
  title: string; description: string; planId: string; price: string; compareAt: string; purchaseLimit: string;
  startsAt: string; endsAt: string; terms: string; shippingPolicy: string; gifts: GiftForm[];
}

let lastKey = 0;
export const newGift = (): GiftForm => ({ key: `g${++lastKey}`, code: "", title: "", description: "", quantity: "1", imageUrl: "", requirement: "SHIPPING_ONLY" });
export const EMPTY_FORM: OfferForm = { title: "", description: "", planId: "", price: "", compareAt: "", purchaseLimit: "1", startsAt: "", endsAt: "", terms: "", shippingPolicy: "", gifts: [] };

const rupees = (paise: number | null) => (paise === null ? "" : (paise / 100).toFixed(paise % 100 ? 2 : 0));

/** The published version that started most recently, whether or not the offer is switched on or has ended. */
export const latestStarted = (offer: OfferDetail, now = Date.now()): OfferVersion | null =>
  offer.history
    .filter((v) => v.state === "PUBLISHED" && v.effectiveFrom && Date.parse(v.effectiveFrom) <= now)
    .sort((a, b) => Date.parse(b.effectiveFrom!) - Date.parse(a.effectiveFrom!) || b.versionNumber - a.versionNumber)[0] ?? null;

/** Editing continues the draft if there is one, and otherwise starts from what customers see (or last saw). */
export function formFrom(offer: OfferDetail): OfferForm {
  const v = offer.draft ?? offer.live ?? latestStarted(offer) ?? offer.scheduled ?? offer.history[0];
  if (!v) return EMPTY_FORM;
  return {
    title: v.title, description: v.description, planId: v.planId ?? "", price: rupees(v.pricePaise), compareAt: rupees(v.compareAtPaise), purchaseLimit: String(v.purchaseLimit),
    // A published start time is history. Copying it into a new draft would only suggest that it still matters.
    startsAt: v.state === "DRAFT" ? isoToIstInput(v.startsAt) : "", endsAt: isoToIstInput(v.endsAt), terms: v.terms, shippingPolicy: v.shippingPolicy,
    gifts: v.gifts.map((g) => ({ ...newGift(), code: g.code, title: g.title, description: g.description, quantity: String(g.quantity), imageUrl: g.imageUrl ?? "", requirement: g.requirement })),
  };
}

const count = (text: string): number | null => (text.trim() === "" ? null : Number(text));

export const toRequest = (f: OfferForm) => ({
  title: f.title, description: f.description, planId: f.planId || null, price: f.price, compareAt: f.compareAt, purchaseLimit: count(f.purchaseLimit),
  startsAt: istInputToIso(f.startsAt), endsAt: istInputToIso(f.endsAt), terms: f.terms, shippingPolicy: f.shippingPolicy,
  gifts: f.gifts.map((g) => ({ ...(g.code ? { code: g.code } : {}), title: g.title, description: g.description, quantity: count(g.quantity), imageUrl: g.imageUrl || null, requirement: g.requirement })),
});

/** Same content, ignoring the keys React uses for the gift rows. */
export const sameForm = (a: OfferForm, b: OfferForm) => JSON.stringify(toRequest(a)) === JSON.stringify(toRequest(b));

/** For the preview only. The server parses the typed price again and has the last word. */
export function previewPaise(text: string): number | null {
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(text.trim().replace(/^₹\s*/, "").replace(/,/g, ""));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
