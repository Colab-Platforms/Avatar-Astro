import type { OrderState } from "@/features/subscription/api";
import type { Address, BirthDetails, Member, Shipping } from "@/features/subscription/giftDetails";
import type { GiftRequirement } from "@/features/subscription/offer";
import type { Paged } from "./offers";

export type Stage = "WAITING" | "ASKED" | "TO_CHECK" | "TO_PREPARE" | "PREPARING" | "READY" | "SENT" | "PROBLEM" | "RETURNED" | "DELIVERED" | "CANCELLED";
export type Target = "PREPARING" | "READY" | "SHIPPED" | "DELIVERED" | "EXCEPTION" | "RETURNED";
export type Action = Target | "verify" | "clarify" | "reopen" | "count" | "shipment";
export type ReviewReason = "PAYMENT_MISMATCH" | "DUPLICATE_PAYMENT" | "OVER_PURCHASE_LIMIT" | "DISPUTE" | "REFUND_AFTER_DISPATCH" | "PARTIAL_REFUND" | "REFUND_FAILED" | "PAYMENT_NOT_CAPTURED" | "CHECK_FAILED" | "ACTIVATION_FAILED";
export interface Review { reason: ReviewReason; detail: string | null }
export type EmailStatus = "ON" | "OFF" | "NOT_CONFIGURED" | "LOCAL_LINKS";
export interface OrderEmail { id: string; type: string; recipient: string; state: "PENDING" | "SENT" | "FAILED" | "CANCELLED"; attempts: number; lastError: string | null; sentAt: string | null; nextAttemptAt: string | null; createdAt: string }
export type PaymentAnswer = "paid" | "authorized" | "started" | "none" | "unknown";

/** GET /admin/subscriptions/orders. Lists never hold an address or birth details. */
export interface OrderRow {
  id: string; orderNumber: string; createdAt: string; paidAt: string | null; amountPaise: number; offerTitle: string; customer: { name: string; email: string; phone: string };
  state: OrderState; review: Review | null; subscription: { startsAt: string; endsAt: string } | null;
  gift: { stage: Stage; items: { title: string; quantity: number }[]; family: { added: number; max: number } | null; courier: string | null; trackingNumber: string | null; updatedAt: string } | null;
}
export interface OrderList extends Paged<OrderRow> { stages: Record<Stage, number>; attention: number; unmatchedEvents: number; failedEmails: number; emailStatus: EmailStatus }

export interface GiftItem { id: string; title: string; quantity: number; needed: number; prepared: number; requirement: GiftRequirement }
export interface Parcel {
  stage: Stage; revision: number; actions: Action[]; held: "REFUND_PENDING" | "PARTIAL_REFUND" | "DISPUTE" | null; items: GiftItem[];
  subscriber: BirthDetails | null; members: Member[]; shipping: Shipping | null; billing: Address | null;
  requestedKundalis: number | null; submittedAt: string | null; familyConsentAt: string | null; clarification: string | null;
  shipment: { courier: string | null; trackingNumber: string | null; trackingUrl: string | null; shippedAt: string; deliveredAt: string | null } | null;
}
export interface OrderPayment { id: string; isExtra: boolean; status: string; amountPaise: number; provider: string; providerOrderId: string | null; providerPaymentId: string | null; createdAt: string; completedAt: string | null; refunds: { id: string | null; kind: "REFUND" | "DISPUTE"; amountPaise: number; status: string; createdAt: string }[] }
export interface OrderDetail {
  id: string; orderNumber: string; createdAt: string; paidAt: string | null; amountPaise: number; currency: string; termsAcceptedAt: string; state: OrderState;
  customer: { userId: string; accountEmail: string; name: string; email: string; phone: string }; offer: { id: string; versionNumber: number; title: string; plan: { name: string; durationDays: number } };
  review: Review | null; subscription: { planName: string; startsAt: string; endsAt: string; cancelledAt: string | null } | null; check: { lastCheckedAt: string | null; nextCheckAt: string | null; attempts: number };
  payments: OrderPayment[]; gift: Parcel | null;
  emails: OrderEmail[]; emailStatus: EmailStatus;
  notes: { id: string; authorEmail: string; body: string; createdAt: string }[]; audit: { id: string; action: string; actorEmail: string | null; summary: string; createdAt: string }[];
}

type Tone = "neutral" | "good" | "bad" | "warn";
/** Amber means the team has to do something, red means something went wrong. */
export const STAGE: Record<Stage, { label: string; tone: Tone; text: string }> = {
  WAITING: { label: "Waiting for details", tone: "neutral", text: "The customer has not confirmed their details yet." },
  ASKED: { label: "Question asked", tone: "neutral", text: "The customer has to answer and confirm their details again." },
  TO_CHECK: { label: "Check details", tone: "warn", text: "The customer confirmed their details. Check them below." },
  TO_PREPARE: { label: "To prepare", tone: "warn", text: "The details are checked. The customer can still change them until you start preparing." },
  PREPARING: { label: "Preparing", tone: "warn", text: "The details are locked. Mark every gift as prepared below, then mark the parcel ready to send." },
  READY: { label: "Ready to send", tone: "warn", text: "Every gift is prepared and packed." },
  SENT: { label: "Sent", tone: "neutral", text: "The parcel is with the courier." },
  PROBLEM: { label: "Delivery problem", tone: "bad", text: "The customer sees that there is a delay and that you will contact them." },
  RETURNED: { label: "Returned", tone: "bad", text: "The parcel came back. To change the address, first mark it ready to send, then open the details again." },
  DELIVERED: { label: "Delivered", tone: "good", text: "The customer has the parcel." },
  CANCELLED: { label: "Cancelled", tone: "neutral", text: "The payment was refunded in full before the parcel was sent." },
};
export const STAGES = Object.keys(STAGE) as Stage[];

export const PAYMENT: Record<OrderState, { label: string; tone: Tone }> = {
  AWAITING_PAYMENT: { label: "Not paid", tone: "neutral" }, ATTEMPT_FAILED: { label: "Payment failed", tone: "neutral" }, VERIFYING: { label: "Being confirmed", tone: "warn" }, UNDER_REVIEW: { label: "Under review", tone: "bad" },
  ABANDONED: { label: "Not paid", tone: "neutral" }, PAID_ACTIVATING: { label: "Paid, not active yet", tone: "warn" }, ACTIVE: { label: "Paid", tone: "good" }, DUPLICATE_REVIEW: { label: "Paid, over the limit", tone: "bad" }, REFUNDED: { label: "Refunded", tone: "neutral" },
};

export const REVIEW: Record<ReviewReason, { title: string; text: string }> = {
  PAYMENT_MISMATCH: { title: "Payment does not match", text: "Razorpay reported money that does not fit this order, so nothing was activated for it. Compare it in the Razorpay Dashboard." },
  DUPLICATE_PAYMENT: { title: "Extra payment", text: "The customer paid more than once. The purchase itself is fine. If you refund the extra payment in the Razorpay Dashboard, this flag closes by itself." },
  OVER_PURCHASE_LIMIT: { title: "Over the purchase limit", text: "This order is paid, but the customer already has this offer. Nothing was activated. A full refund in the Razorpay Dashboard settles it." },
  DISPUTE: { title: "Payment disputed", text: "The customer's bank has questioned the payment. Answer it in the Razorpay Dashboard. The parcel stays here until it is settled." },
  REFUND_AFTER_DISPATCH: { title: "Refunded after sending", text: "The payment was refunded in full, but the parcel had already left. The subscription is still active." },
  PARTIAL_REFUND: { title: "Partly refunded", text: "Part of the payment was refunded. The purchase stays active and the parcel stays here until you close this flag." },
  REFUND_FAILED: { title: "Refund failed", text: "Razorpay could not complete a refund. The customer has not got this money back." },
  PAYMENT_NOT_CAPTURED: { title: "Payment not captured", text: "The bank approved a payment, but Razorpay has not collected it. Check it in the Razorpay Dashboard." },
  CHECK_FAILED: { title: "Payment could not be checked", text: "We could not reach Razorpay to find out if this order was paid. Check it again below." },
  ACTIVATION_FAILED: { title: "Paid, but not activated", text: "The payment is safe, but setting up the subscription and gifts failed several times. Try again below, and tell a developer if it fails again." },
};
export const HELD: Record<NonNullable<Parcel["held"]>, string> = {
  REFUND_PENDING: "A refund is in progress. You can send the parcel only if that refund fails.",
  PARTIAL_REFUND: "Part of the payment was refunded. Close that flag first.",
  DISPUTE: "The payment is disputed. Settle that first.",
};
export const ANSWER: Record<PaymentAnswer, string> = {
  paid: "Razorpay confirms the payment.",
  authorized: "The bank approved a payment, but Razorpay has not collected it yet. We will keep checking.",
  started: "The customer has started a payment that may still go through. We will keep checking.",
  none: "Razorpay has no successful payment for this order.",
  unknown: "Razorpay could not be reached, so we still do not know. Try again in a few minutes.",
};
export const EMAIL: Record<string, string> = {
  SUBSCRIPTION_ACTIVE: "Purchase confirmation", ACTIVATION_DELAYED: "Payment received, activation delayed", PAYMENT_UNDER_REVIEW: "Additional payment under review", GIFT_REMINDER: "Reminder to give details",
  DETAILS_RECEIVED: "Details received", DETAILS_QUESTION: "Our question", PARCEL_SENT: "Parcel sent", TRACKING_CHANGED: "New tracking details", PARCEL_DELIVERED: "Parcel delivered", PARCEL_PROBLEM: "Delivery problem", PARCEL_RETURNED: "Parcel returned", REFUND: "Refund",
};
/** Why customers get no emails right now. */
export const EMAILS_OFF: Record<Exclude<EmailStatus, "ON">, string> = {
  OFF: "Emails about orders are switched off, so customers are not told anything by email. They wait here until a developer switches sending on.",
  NOT_CONFIGURED: "Emails about orders cannot be sent, because the email service is not set up on the server. They wait here until it is.",
  LOCAL_LINKS: "This is a developer's server, so it sends no emails to customers.",
};
/** What the team can do about a failed email. */
export const emailProblem = (code: string | null): string =>
  code === "maybe_sent" ? "It may have been sent, but we got no answer. Check in Resend before you send it again."
  : code === "validation_error" || code === "invalid_parameter" ? "The email service refused it. Check the address."
  : code?.endsWith("quota_exceeded") || code === "rate_limit_exceeded" ? "The sending limit of the email service was reached."
  : code?.includes("api_key") ? "The email service did not accept our key. Tell a developer."
  : "The email service did not answer after several tries.";

export const orderHref = (id: string) => `/admin/subscriptions/orders/${encodeURIComponent(id)}`;
export const orderApi = (id: string) => `/subscriptions/orders/${encodeURIComponent(id)}`;
export const kundalis = ({ added, max }: { added: number; max: number }) => `${added} of ${max} Kundalis`;
export const giftLine = (i: { title: string; quantity: number }) => `${i.quantity} × ${i.title}`;
