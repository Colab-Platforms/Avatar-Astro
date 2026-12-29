import { authRequest } from "@/lib/authClient";
import type { BirthPlace } from "@/features/profile/profile";
import type { GiftStatus } from "./api";
import type { OfferGift } from "./offer";

export interface BirthDetails { name: string; dateOfBirth: string | null; birthTime: string | null; birthTimeUnknown: boolean; birthPlace: BirthPlace | null }
export interface MemberInput extends BirthDetails { relationship: string }
export interface Member extends MemberInput { id: string }
export interface Address { name: string; line1: string; line2: string; pincode: string; city: string; state: string; country: string }
export interface Shipping extends Address { phone: string; landmark: string }

/** GET /subscriptions/orders/:id/gifts. The server decides what is needed, what is missing and whether it can still change. */
export interface GiftDetails {
  orderId: string; orderNumber: string; offerTitle: string; status: GiftStatus; revision: number; editable: boolean; clarification: string | null;
  needs: { subscriberBirth: boolean; family: number };
  missing: Record<"subscriber" | "shipping" | "billing", string[]>;
  items: OfferGift[];
  subscriber: BirthDetails | null; members: Member[]; shipping: Shipping | null; billing: Address | null;
  contact: { name: string; phone: string };
  submittedAt: string | null; requestedKundalis: number | null;
  /** Once the parcel has left. */
  shipment: { courier: string; trackingNumber: string; trackingUrl: string | null } | null;
}

/** The same list as the server's RELATIONSHIPS. */
export const RELATIONSHIPS = ["Self", "Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Grandchild", "Other"];

export const giftDetailsKey = (orderId: string) => ["subscription-gift-details", orderId] as const;

const send = (orderId: string, path: string, method?: string, body?: object) =>
  authRequest<{ gift: GiftDetails }>(`/subscriptions/orders/${encodeURIComponent(orderId)}/gifts${path}`, method ? { method, ...(body ? { body } : {}) } : {}).then((d) => d.gift);

export const giftDetailsApi = {
  get: (orderId: string) => send(orderId, ""),
  save: (orderId: string, body: { revision: number; subscriber?: BirthDetails; shipping?: Shipping; billing?: Address | null }) => send(orderId, "", "PATCH", body),
  add: (orderId: string, member: MemberInput) => send(orderId, "/family", "POST", member),
  change: (orderId: string, memberId: string, revision: number, member: MemberInput) => send(orderId, `/family/${encodeURIComponent(memberId)}`, "PATCH", { revision, ...member }),
  remove: (orderId: string, memberId: string) => send(orderId, `/family/${encodeURIComponent(memberId)}`, "DELETE"),
  submit: (orderId: string, body: { revision: number; kundaliCount: number; familyConsent: boolean; acceptFewer: boolean }) => send(orderId, "/submit", "POST", body),
  reopen: (orderId: string) => send(orderId, "/reopen", "POST"),
};

const LABELS: Record<string, string> = { name: "name", dateOfBirth: "date of birth", birthTime: "birth time", birthPlace: "birthplace", phone: "mobile number", line1: "house and street", pincode: "PIN code", city: "city", state: "state" };
export const missingWords = (keys: string[], prefix = "") => keys.map((k) => prefix + (LABELS[k] ?? k));

export const kundaliCount = (n: number) => (n === 1 ? "1 printed Kundali" : `${n} printed Kundalis`);
export const placeText = (p: BirthPlace) => [p.name, p.admin1, p.country].filter(Boolean).join(", ");
/** The calendar date as it was entered; never moved by a time zone. */
export const dateText = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
