// Buying an offer: one accepted order, one payment row, one Razorpay order.
//
// The rule behind everything here: "we could not find out" is never treated as "not paid". The provider is asked without
// holding any database lock, and what was true before asking is checked again under the lock before anything is written.
import crypto from "node:crypto";
import type { PaymentOrder, Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { isMockPaymentsEnabled } from "@/modules/payment/mockPayments.js";
import { giftStatus } from "./gift.service.js";
import { inTime, paymentGateway, type Gateway } from "./gateway.js";
import { lockPurchases } from "./locks.js";
import { getOfferOnSale, type PublicOffer } from "./offer.service.js";
import type { CheckoutProof, Contact, CreateOrderInput } from "./order.validation.js";
import { askAboutOrder, checkSoon } from "./payment.check.js";
import { finalizeVerifiedSubscriptionPayment } from "./payment.finalize.js";
import { mainPayment } from "./refunds.js";
import { openExtras } from "./review.js";

export const CHECKOUT_MS = 30 * 60_000;
/** How long one request may take to create the Razorpay order before another may try. Longer than the gateway's own limit. */
const CREATE_LEASE_MS = 25_000;
const CREATE_WAIT_MS = 8_000;
const CHECK_EVERY_MS = 10_000;

const withPayments = { payments: { include: { refunds: true } }, subscription: true, giftOrder: { select: { formStatus: true, fulfilmentStatus: true } } } as const satisfies Prisma.SubscriptionOrderInclude;
type Order = Prisma.SubscriptionOrderGetPayload<{ include: typeof withPayments }>;

/** What the customer agreed to, copied once and never read from the live offer again. */
export interface OrderSnapshot {
  offerSlug: string; versionNumber: number; title: string; description: string; pricePaise: number; compareAtPaise: number | null; purchaseLimit: number;
  plan: PublicOffer["plan"]; gifts: PublicOffer["gifts"]; terms: string; shippingPolicy: string;
}

export interface Checkout { provider: "RAZORPAY" | "MOCK"; keyId: string | null; providerOrderId: string; amountPaise: number; currency: string; timeoutSeconds: number }

const conflict = (code: string, message: string, extra: object = {}) => new ApiError(message, STATUS_CODES.CONFLICT, { code, ...extra });
const unresolved = (orderId: string) => conflict("PAYMENT_UNRESOLVED", "We are still checking your earlier payment for this offer. Please do not pay again.", { orderId });
const unavailable = () => conflict("OFFER_UNAVAILABLE", "This offer is not available any more.");
const changed = (offer: PublicOffer) => conflict("OFFER_CHANGED", "This offer has changed. Please check the new details before you pay.", { offer });
const notStarted = () => new ApiError("We could not start the payment. You have not been charged. Please try again.", STATUS_CODES.SERVICE_UNAVAILABLE, { code: "PAYMENT_NOT_STARTED" });

type CustomerOrder = ReturnType<typeof customerOrder>;
/** `checkout` is null when the order turned out to be paid already. */
type Opened = { order: CustomerOrder; checkout: Checkout | null };

const waitingFor = (userId: string, offerId: string) => ({ userId, offerId, paymentState: "AWAITING", supersededAt: null }) as const;

// ── reading ───────────────────────────────────────────────────────────────────────────────────────

export type CustomerState = "AWAITING_PAYMENT" | "ATTEMPT_FAILED" | "VERIFYING" | "UNDER_REVIEW" | "ABANDONED" | "PAID_ACTIVATING" | "ACTIVE" | "DUPLICATE_REVIEW" | "REFUNDED";

export function customerState(o: Omit<Order, "payments" | "subscription" | "giftOrder">): CustomerState {
  if (o.paymentState === "PAID") {
    if (o.activationState === "CANCELLED") return "REFUNDED";
    return o.activationState === "ACTIVE" || o.activationState === "DUPLICATE_REVIEW" ? o.activationState : "PAID_ACTIVATING";
  }
  if (o.reviewReason === "PAYMENT_MISMATCH") return "UNDER_REVIEW";
  if (o.verifyingSince) return "VERIFYING";
  if (o.supersededAt || (!o.nextCheckAt && o.checkAttempts > 0 && !o.reviewReason)) return "ABANDONED";
  return o.attemptFailedAt ? "ATTEMPT_FAILED" : "AWAITING_PAYMENT";
}

export function customerOrder(o: Order) {
  const s = o.snapshot as unknown as OrderSnapshot;
  return {
    id: o.id, orderNumber: o.orderNumber, state: customerState(o), extraPaymentUnderReview: openExtras(o).length > 0, amountPaise: o.amountPaise, currency: o.currency, createdAt: o.createdAt,
    subscription: o.subscription && !o.subscription.cancelledAt ? { startsAt: o.subscription.startsAt, endsAt: o.subscription.endsAt } : null, giftStatus: o.giftOrder && giftStatus(o.giftOrder),
    contact: { name: o.contactName, email: o.contactEmail, phone: o.contactPhone },
    offer: { id: o.offerId, title: s.title, description: s.description, plan: s.plan, gifts: s.gifts, terms: s.terms, shippingPolicy: s.shippingPolicy },
  };
}

async function findOwn(userId: string, id: string): Promise<Order> {
  const order = await prisma.subscriptionOrder.findFirst({ where: { id, userId }, include: withPayments });
  if (!order) throw new ApiError("Order not found.", STATUS_CODES.NOT_FOUND);
  return order;
}

export const getOrder = async (userId: string, id: string) => customerOrder(await findOwn(userId, id));
export const listOrders = async (userId: string) =>
  (await prisma.subscriptionOrder.findMany({ where: { userId }, include: withPayments, orderBy: { createdAt: "desc" }, take: 50 })).map(customerOrder);

// ── creating ──────────────────────────────────────────────────────────────────────────────────────

export async function createOrder(userId: string, input: CreateOrderInput): Promise<Opened & { created: boolean }> {
  const { provider, api } = paymentGateway();
  const repeated = await prisma.subscriptionOrder.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } }, include: withPayments });
  if (repeated?.paymentState === "PAID") return { created: false, order: customerOrder(repeated), checkout: null };

  // Each round looks at the waiting order, then writes only if it is still the same one. Another tab can change it in between.
  for (let round = 0; round < 4; round++) {
    const waiting = await prisma.subscriptionOrder.findFirst({ where: waitingFor(userId, input.offerId), include: withPayments });
    if (waiting && waiting.offerVersionId === input.versionId) return { created: false, ...(await openCheckout(waiting, api, input.contact)) };
    if (waiting && (await settleEarlierPayment(waiting, "replace")) === "paid") return { created: false, order: await getOrder(userId, waiting.id), checkout: null };
    const made = await insertOrder(userId, input, provider, waiting?.id ?? null);
    if (made) return { created: true, ...(await openCheckout(made, api)) };
  }
  throw notStarted();
}

export async function resumeOrder(userId: string, id: string): Promise<Opened> {
  const { api } = paymentGateway();
  const order = await findOwn(userId, id);
  if (order.paymentState === "PAID") return { order: customerOrder(order), checkout: null };
  return openCheckout(order, api);
}

/** Returns null, having written nothing, if the waiting order is no longer the one the caller looked at. */
async function insertOrder(userId: string, input: CreateOrderInput, provider: "RAZORPAY" | "MOCK", examinedId: string | null): Promise<Order | null> {
  return prisma.$transaction(async (tx) => {
    await lockPurchases(tx, userId, input.offerId);
    const now = new Date();
    const waiting = await tx.subscriptionOrder.findFirst({ where: waitingFor(userId, input.offerId), select: { id: true } });
    if ((waiting?.id ?? null) !== examinedId) return null;

    const offer = await getOfferOnSale(input.offerId, now, tx);
    if (!offer) throw unavailable();
    if (offer.versionId !== input.versionId) throw changed(offer);
    const bought = await tx.subscriptionOrder.count({ where: { userId, offerId: input.offerId, paymentState: "PAID", activationState: { not: "CANCELLED" } } }); // a purchase refunded in full does not count
    if (bought >= offer.purchaseLimit) throw conflict("PURCHASE_LIMIT", offer.purchaseLimit === 1 ? "You have already bought this offer." : `You have already bought this offer ${bought} times, which is the limit.`);

    if (waiting) await tx.subscriptionOrder.update({ where: { id: waiting.id }, data: { supersededAt: now } });
    const snapshot: OrderSnapshot = {
      offerSlug: offer.slug, versionNumber: offer.version, title: offer.title, description: offer.description, pricePaise: offer.pricePaise, compareAtPaise: offer.compareAtPaise, purchaseLimit: offer.purchaseLimit,
      plan: offer.plan, gifts: offer.gifts, terms: offer.terms, shippingPolicy: offer.shippingPolicy,
    };
    return tx.subscriptionOrder.create({
      data: {
        orderNumber: newOrderNumber(), userId, offerId: offer.id, offerVersionId: offer.versionId, snapshot: snapshot as unknown as Prisma.InputJsonValue, amountPaise: offer.pricePaise,
        contactName: input.contact.name, contactEmail: input.contact.email, contactPhone: input.contact.phone, termsAcceptedAt: now, idempotencyKey: input.idempotencyKey, checkoutExpiresAt: checkoutEnd(now, offer.endsAt),
        payments: { create: { userId, amountPaise: offer.pricePaise, provider, purpose: "SUBSCRIPTION_OFFER" } },
      },
      include: withPayments,
    });
  }).catch((err) => {
    // The key belongs to an earlier, replaced order. The page makes a new key for every version it shows.
    if (err?.code === "P2002") throw conflict("ORDER_REPLACED", "Please reload the page and try again.");
    throw err;
  });
}

// ── after paying ──────────────────────────────────────────────────────────────────────────────────

/**
 * What the browser says after Razorpay's window closes. The signature proves the message came from Razorpay for this order, but the
 * payment is still read from Razorpay before anything counts. If that read fails, the order is "verifying", never "failed".
 */
export async function verifyOrder(userId: string, id: string, proof: CheckoutProof): Promise<CustomerOrder> {
  const order = await findOwn(userId, id);
  const row = mainPayment(order);
  if (row.provider === "MOCK" && isMockPaymentsEnabled()) {
    await finalizeVerifiedSubscriptionPayment({ paymentRowId: row.id, payment: { id: `mock_${row.id}`, providerOrderId: row.providerOrderId!, amountPaise: row.amountPaise, currency: "INR", status: "captured" } });
    return getOrder(userId, id);
  }
  const { api } = paymentGateway();
  const genuine = !!row.providerOrderId && proof.orderId === row.providerOrderId && api.verifyCheckoutSignature({ orderId: row.providerOrderId, paymentId: proof.paymentId, signature: proof.signature });
  if (!genuine) throw new ApiError("We could not confirm this payment. If money was taken, please do not pay again: we will find it.", STATUS_CODES.BAD_REQUEST, { code: "BAD_SIGNATURE" });
  await prisma.subscriptionOrder.updateMany({ where: { id, paymentState: "AWAITING" }, data: { ...checkSoon(), verifyingSince: order.verifyingSince ?? new Date(), attemptFailedAt: null } });
  try {
    await finalizeVerifiedSubscriptionPayment({ paymentRowId: row.id, payment: await inTime(api.fetchPayment(proof.paymentId)) });
  } catch (err) {
    console.warn("[subscriptions] payment not confirmed yet for order", id, err instanceof Error ? err.message : "");
  }
  return getOrder(userId, id);
}

/** The customer presses "Check again". Razorpay is asked at most once in 10 seconds per order; otherwise the stored state is returned. */
export async function checkOrder(userId: string, id: string): Promise<CustomerOrder> {
  const order = await findOwn(userId, id);
  const now = Date.now();
  const mayAsk = await prisma.subscriptionOrder.updateMany({ where: { id: order.id, paymentState: "AWAITING", OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(now - CHECK_EVERY_MS) } }] }, data: { lastCheckedAt: new Date(now) } });
  if (mayAsk.count) await askAboutOrder(order.id);
  return getOrder(userId, id);
}

// ── opening checkout ──────────────────────────────────────────────────────────────────────────────

async function openCheckout(order: Order, api: Gateway, contact?: Contact): Promise<Opened> {
  const payment = mainPayment(order);
  // First, so that a customer who has paid never hears "not available".
  if ((await settleEarlierPayment(order, "reopen")) === "paid") return { order: await getOrder(order.userId, order.id), checkout: null };
  if (order.supersededAt) throw conflict("ORDER_REPLACED", "You accepted a newer version of this offer. Please continue with that one.");

  const now = new Date();
  const [live, off] = await Promise.all([
    getOfferOnSale(order.offerId, now),
    prisma.promotionalOfferVersion.findFirst({ where: { id: order.offerVersionId, OR: [{ endsAt: { lte: now } }, { offer: { disabledAt: { not: null } } }, { offer: { archivedAt: { not: null } } }] }, select: { id: true } }),
  ]);
  const current = live?.versionId === order.offerVersionId;
  // An accepted price stays good for its 30 minutes after a price change, but not after the offer is turned off or ends.
  if (!current && (off || order.checkoutExpiresAt <= now)) throw live ? changed(live) : unavailable();

  const updated = await prisma.subscriptionOrder.update({
    where: { id: order.id },
    data: {
      ...checkSoon(),
      attemptFailedAt: null,
      ...(current ? { checkoutExpiresAt: checkoutEnd(now, live!.endsAt) } : {}),
      ...(contact ? { contactName: contact.name, contactEmail: contact.email, contactPhone: contact.phone } : {}),
    },
    include: withPayments,
  });
  const providerOrderId = payment.providerOrderId ?? (await ensureProviderOrder(payment.id, order, api));
  return {
    order: customerOrder(updated),
    checkout: {
      provider: payment.provider, keyId: api.getPublishableKey(), providerOrderId, amountPaise: order.amountPaise, currency: order.currency,
      timeoutSeconds: Math.max(60, Math.floor((updated.checkoutExpiresAt.getTime() - Date.now()) / 1000)),
    },
  };
}

const checkoutEnd = (now: Date, offerEnds: Date | null) => new Date(Math.min(now.getTime() + CHECKOUT_MS, offerEnds?.getTime() ?? Infinity));

/**
 * Asks the provider about every payment on this order, records what it finds, and throws unless it is safe to go on.
 * "reopen" continues on the SAME provider order, which accepts only one payment, so an unfinished attempt is no obstacle.
 * "replace" would create a second provider order, so even an unfinished attempt (a UPI request still open) stops it.
 */
async function settleEarlierPayment(order: Order, purpose: "reopen" | "replace"): Promise<"paid" | "clear"> {
  const answer = await askAboutOrder(order.id);
  if (answer === "paid") return "paid";
  if (answer === "none" || (answer === "started" && purpose === "reopen")) return "clear";
  throw unresolved(order.id);
}

/**
 * Creates the provider order for a payment row exactly once, however many requests ask at the same time. If an earlier
 * attempt never answered, the provider is searched by receipt (our payment id) before anything new is created.
 */
async function ensureProviderOrder(paymentId: string, order: Order, api: Gateway): Promise<string> {
  const deadline = Date.now() + CREATE_WAIT_MS;
  let earlier: Date | null = null;
  for (;;) {
    const row: PaymentOrder = await prisma.paymentOrder.findUniqueOrThrow({ where: { id: paymentId } });
    if (row.providerOrderId) return row.providerOrderId;
    const free = !row.createStartedAt || row.createStartedAt.getTime() < Date.now() - CREATE_LEASE_MS;
    if (free) {
      const claim = await prisma.paymentOrder.updateMany({ where: { id: paymentId, providerOrderId: null, createStartedAt: row.createStartedAt }, data: { createStartedAt: new Date() } });
      if (claim.count === 1) { earlier = row.createStartedAt; break; }
    }
    if (Date.now() > deadline) throw notStarted();
    await new Promise((r) => setTimeout(r, 200));
  }
  try {
    const found = earlier ? await inTime(api.findOrderByReceipt(paymentId)) : null;
    const made = found ?? (await inTime(api.createOrder({ amountPaise: order.amountPaise, receipt: paymentId, notes: { internalOrderId: paymentId, subscriptionOrderId: order.id, purpose: "SUBSCRIPTION_OFFER" } })));
    if (made.amountPaise !== order.amountPaise || made.currency !== order.currency) throw new Error("provider order has a different amount");
    await prisma.paymentOrder.update({ where: { id: paymentId }, data: { providerOrderId: made.providerOrderId } });
    return made.providerOrderId;
  } catch (err) {
    console.error("[subscriptions] could not create the provider order for", paymentId, err instanceof Error ? err.message : "");
    // Not cleared to null: a date in the past means "tried before, look it up first" and lets the next press start at once.
    await prisma.paymentOrder.updateMany({ where: { id: paymentId, providerOrderId: null }, data: { createStartedAt: new Date(0) } });
    throw notStarted();
  }
}

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O or U, which are easily misread
const newOrderNumber = () => `MB-${Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % 32]).join("")}`;
