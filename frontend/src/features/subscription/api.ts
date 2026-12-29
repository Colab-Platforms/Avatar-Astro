import { authRequest } from "@/lib/authClient";
import type { OfferGift } from "./offer";

/** GET /api/subscription-offers. What can be bought right now; there is no other source for a price. */
export interface PublicOffer {
  id: string;
  slug: string;
  versionId: string;
  title: string;
  description: string;
  pricePaise: number;
  compareAtPaise: number | null;
  purchaseLimit: number;
  plan: { name: string; durationDays: number };
  gifts: OfferGift[];
  endsAt: string | null;
  terms: string;
  shippingPolicy: string;
}

export interface Contact { name: string; email: string; phone: string }

export type OrderState = "AWAITING_PAYMENT" | "ATTEMPT_FAILED" | "VERIFYING" | "UNDER_REVIEW" | "ABANDONED" | "PAID_ACTIVATING" | "ACTIVE" | "DUPLICATE_REVIEW" | "REFUNDED";

export interface Period { startsAt: string; endsAt: string }

/** A subscription that is running now. A customer can have several, each from its own purchase. */
export interface CurrentSubscription extends Period { orderId: string; planName: string }

export type GiftStatus = "NEEDS_DETAILS" | "NEEDS_CLARIFICATION" | "DETAILS_SENT" | "PREPARING" | "SHIPPED" | "DELIVERED" | "DELAYED" | "CANCELLED";

/** The one parcel that belongs to a purchase. */
export interface GiftPackage { orderId: string; orderNumber: string; offerTitle: string; purchasedAt: string; subscription: Period | null; status: GiftStatus; family: { added: number; max: number } | null; items: OfferGift[] }

/** What was agreed when the order was made. It does not follow later changes to the offer. */
export interface CustomerOrder {
  id: string;
  orderNumber: string;
  state: OrderState;
  /** Null until activated, and after a full refund. */
  subscription: Period | null;
  /** Null when the purchase has no gifts, or is not active yet. */
  giftStatus: GiftStatus | null;
  /** A second payment arrived for this order. The purchase itself is fine. */
  extraPaymentUnderReview: boolean;
  amountPaise: number;
  currency: string;
  createdAt: string;
  contact: Contact;
  offer: Pick<PublicOffer, "id" | "title" | "description" | "plan" | "gifts" | "terms" | "shippingPolicy">;
}

export interface CheckoutSession {
  provider: "RAZORPAY" | "MOCK";
  keyId: string | null;
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  timeoutSeconds: number;
}

/** What Razorpay hands to the page when the customer has paid. Only the server can tell whether it is genuine. */
export interface PaymentProof { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }

/** `checkout` is null when the order is already paid. */
export interface CheckoutStart { order: CustomerOrder; checkout: CheckoutSession | null }

export const OFFERS_KEY = ["subscription-offers"] as const;
export const offerKey = (slug: string) => [...OFFERS_KEY, slug] as const;
export const GIFTS_KEY = ["subscription-gifts"] as const;
export const currentKey = (userId: string) => ["subscriptions-current", userId] as const;
export const orderKey = (id: string) => ["subscription-orders", id] as const;

/** The page that sells an offer. Link to this from any banner; it handles sign-in, the summary and payment. */
export const checkoutPath = (slug: string) => `/subscribe/${encodeURIComponent(slug)}`;
export const orderPath = (id: string) => `/subscribe/orders/${encodeURIComponent(id)}`;

export const subscriptionApi = {
  offers: () => authRequest<{ offers: PublicOffer[] }>("/subscription-offers", { skipAuth: true }).then((d) => d.offers),
  offer: (slug: string) => authRequest<{ offer: PublicOffer }>(`/subscription-offers/${encodeURIComponent(slug)}`, { skipAuth: true }).then((d) => d.offer),
  order: (id: string) => authRequest<{ order: CustomerOrder }>(`/subscriptions/orders/${encodeURIComponent(id)}`).then((d) => d.order),
  current: () => authRequest<{ subscriptions: CurrentSubscription[] }>("/subscriptions/current").then((d) => d.subscriptions),
  gifts: () => authRequest<{ gifts: GiftPackage[] }>("/subscriptions/gifts").then((d) => d.gifts),
  /** Ids only: the server takes the price, plan and gifts from the published version. */
  create: (body: { offerId: string; versionId: string; contact: Contact; acceptedTerms: boolean; idempotencyKey: string }) =>
    authRequest<CheckoutStart>("/subscriptions/orders", { method: "POST", body }),
  verify: (id: string, proof: PaymentProof | null) => authRequest<{ order: CustomerOrder }>(`/subscriptions/orders/${encodeURIComponent(id)}/verify`, { method: "POST", body: proof ?? {} }).then((d) => d.order),
  /** Asks Razorpay again. The server does this at most once in 10 seconds. */
  check: (id: string) => authRequest<{ order: CustomerOrder }>(`/subscriptions/orders/${encodeURIComponent(id)}/check`, { method: "POST" }).then((d) => d.order),
  resume: (id: string) => authRequest<CheckoutStart>(`/subscriptions/orders/${encodeURIComponent(id)}/resume`, { method: "POST" }),
};
