// What the team does with a parcel and with a flagged order.
//
// Every change takes the order's lock, which refunds and the customer's own form take as well, and needs the revision the admin
// was looking at. The audit row is written in the same transaction and names the step only, never what a customer wrote.
import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { writeAudit } from "@/modules/admin/audit.js";
import { parcelMoved, trackingChanged, waitForDetails, type ParcelEmail } from "./email.queue.js";
import { actionsOf, neededOf, stageOf, TARGETS, type Action, type Target } from "./fulfilment.rules.js";
import { lockOrder, type Tx } from "./locks.js";
import { invalidFields, text } from "./offer.validation.js";
import { getAdminOrder, ORDER_ENTITY } from "./orders.admin.service.js";
import { askAboutOrder, checkSoon, type PaymentAnswer } from "./payment.check.js";
import { allocateNow, refreshReview } from "./payment.finalize.js";
import { flagKeys, heldBy, isStoredOnly, REVIEW_LABEL, type ReviewReason } from "./review.js";

const include = { items: { orderBy: { sortOrder: "asc" } }, order: { include: { payments: { include: { refunds: true } } } } } as const satisfies Prisma.GiftOrderInclude;
type Parcel = Prisma.GiftOrderGetPayload<{ include: typeof include }>;
interface Step { data: Prisma.GiftOrderUpdateInput; action: string; summary: string; note?: string; email?: ParcelEmail }

const conflict = (code: string, message: string) => new ApiError(message, STATUS_CODES.CONFLICT, { code });
const notNow = (message = "This is not possible at this stage. Reload the page to see where the parcel is now.") => conflict("NOT_ALLOWED_NOW", message);
const authorOf = (req: Request) => (req as Request & { adminEmail?: string | null }).adminEmail ?? "unknown";

/** One required piece of text, or a message next to its field. */
function needText(body: unknown, key: string, max: number): string {
  const fields: Record<string, string> = {};
  const value = text(fields, key, (body as Record<string, unknown> | undefined)?.[key], max, 1);
  if (Object.keys(fields).length) throw invalidFields(fields);
  return value;
}

async function change(req: Request, orderId: string, allowed: Action, run: (tx: Tx, g: Parcel) => Promise<Step | null>) {
  const revision = (req.body as { revision?: unknown } | undefined)?.revision;
  if (!Number.isInteger(revision)) throw invalidFields({ revision: "Reload the page and try again." });
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const g = await tx.giftOrder.findUnique({ where: { orderId }, include });
    if (!g) throw new ApiError("This order has no parcel.", STATUS_CODES.NOT_FOUND);
    if (g.revision !== revision) throw conflict("STALE_REVISION", "This parcel has changed since you opened it. Check it again.");
    if (!actionsOf(g).includes(allowed)) throw notNow(stageOf(g) === "PREPARING" && allowed === "READY" ? "Count every gift as prepared first." : undefined);
    const step = await run(tx, g);
    if (!step) return;
    await tx.giftOrder.update({ where: { id: g.id }, data: { ...step.data, revision: { increment: 1 } } });
    if (step.email) await parcelMoved(tx, g.order, g.revision + 1, step.email);
    if (step.note) await tx.subscriptionOrderNote.create({ data: { orderId, authorEmail: authorOf(req), body: step.note } });
    await writeAudit(req, { action: `${ORDER_ENTITY}.${step.action}`, entityType: ORDER_ENTITY, entityId: orderId, summary: `${g.order.orderNumber}: ${step.summary}` }, tx);
  });
  return getAdminOrder(orderId);
}

export const verifyDetails = (req: Request, id: string) =>
  change(req, id, "verify", async () => ({ data: { formStatus: "VERIFIED" }, action: "details_verified", summary: "checked the customer's details" }));

/** Opens the customer's form again with a question. They have to confirm everything again, so the old confirmation is dropped. */
const askCustomer = (message: string) => ({ formStatus: "NEEDS_CLARIFICATION", clarification: message, submittedAt: null, requestedKundalis: null, familyConsentAt: null }) as const;

export const askForDetails = (req: Request, id: string) =>
  change(req, id, "clarify", async (tx, g) => {
    const message = needText(req.body, "message", 500);
    await waitForDetails(tx, g.order, g.revision + 1, true);
    return { data: askCustomer(message), action: "details_asked", summary: "asked the customer to check the details", note: `Asked the customer: ${message}` };
  });

/** The same after preparation has started. Gifts made from birth details may now be wrong, so they count as not prepared. */
export const reopenDetails = (req: Request, id: string) =>
  change(req, id, "reopen", async (tx, g) => {
    const message = needText(req.body, "message", 500);
    await tx.giftOrderItem.updateMany({ where: { giftOrderId: g.id, requirement: { not: "SHIPPING_ONLY" } }, data: { preparedCount: 0 } });
    await waitForDetails(tx, g.order, g.revision + 1, true);
    return { data: { ...askCustomer(message), fulfilmentStatus: "AWAITING_DETAILS" }, action: "details_reopened", summary: "stopped preparation and opened the details again", note: `Asked the customer: ${message}` };
  });

export const countPrepared = (req: Request, id: string, itemId: string) =>
  change(req, id, "count", async (tx, g) => {
    const item = g.items.find((i) => i.id === itemId);
    if (!item) throw new ApiError("Gift not found in this parcel.", STATUS_CODES.NOT_FOUND);
    const prepared = (req.body as { prepared?: unknown }).prepared;
    const needed = neededOf(g, item);
    if (!Number.isInteger(prepared) || (prepared as number) < 0 || (prepared as number) > needed) throw invalidFields({ prepared: `Enter a whole number from 0 to ${needed}.` });
    if (prepared === item.preparedCount) return null;
    await tx.giftOrderItem.update({ where: { id: item.id }, data: { preparedCount: prepared as number } });
    return { data: {}, action: "item_prepared", summary: `${prepared} of ${needed} prepared, ${item.title}` };
  });

function parseShipment(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const courier = text(fields, "courier", b.courier, 80, 1);
  const trackingNumber = text(fields, "trackingNumber", b.trackingNumber, 60, 1);
  const typed = text(fields, "trackingUrl", b.trackingUrl, 500);
  let trackingUrl: string | null = null;
  if (typed && !fields.trackingUrl) {
    try {
      const u = new URL(typed);
      if (u.protocol === "https:" || u.protocol === "http:") trackingUrl = u.href;
    } catch { /* reported below */ }
    if (!trackingUrl) fields.trackingUrl = "Enter the full web address, starting with https://";
  }
  if (Object.keys(fields).length) throw invalidFields(fields);
  return { courier, trackingNumber, trackingUrl };
}

const HELD = {
  REFUND_PENDING: "A refund is in progress. Wait until Razorpay has finished it.",
  PARTIAL_REFUND: "Part of the payment was refunded. Settle that flag first, then send the parcel.",
  DISPUTE: "The payment is disputed. Settle that flag first, then send the parcel.",
} as const;

export async function moveParcel(req: Request, id: string) {
  const to = (req.body as { to?: unknown } | undefined)?.to as Target;
  if (!TARGETS.includes(to)) throw invalidFields({ to: "Choose one of the steps shown." });
  return change(req, id, to, async (_tx, g): Promise<Step> => {
    switch (to) {
      case "PREPARING": return { data: { fulfilmentStatus: to }, action: "preparing", summary: "started preparing" };
      case "READY": return { data: { fulfilmentStatus: to, courier: null, trackingNumber: null, trackingUrl: null, shippedAt: null, deliveredAt: null }, action: "ready", summary: g.fulfilmentStatus === "RETURNED" ? "ready to send again" : "ready to send" };
      case "SHIPPED": {
        if (g.fulfilmentStatus === "EXCEPTION") return { data: { fulfilmentStatus: to }, action: "shipped", summary: "on its way again", email: "PARCEL_SENT" };
        const held = heldBy(g.order);
        if (held) throw conflict("SENDING_HELD", HELD[held]);
        return { data: { fulfilmentStatus: to, ...parseShipment(req.body), shippedAt: new Date() }, action: "shipped", summary: "sent", email: "PARCEL_SENT" };
      }
      case "DELIVERED": return { data: { fulfilmentStatus: to, deliveredAt: new Date() }, action: "delivered", summary: "delivered", email: "PARCEL_DELIVERED" };
      case "EXCEPTION": return { data: { fulfilmentStatus: to, deliveredAt: null }, action: "problem", summary: "problem with the delivery", note: `Problem: ${needText(req.body, "note", 500)}`, email: "PARCEL_PROBLEM" };
      case "RETURNED": return { data: { fulfilmentStatus: to, deliveredAt: null }, action: "returned", summary: "came back", note: `Returned: ${needText(req.body, "note", 500)}`, email: "PARCEL_RETURNED" };
    }
  });
}

/** Corrects a typing mistake after sending. The customer hears about it while the parcel is still on its way. */
export const correctShipment = (req: Request, id: string) =>
  change(req, id, "shipment", async (tx, g) => {
    const next = parseShipment(req.body);
    if (next.courier === g.courier && next.trackingNumber === g.trackingNumber && next.trackingUrl === g.trackingUrl) return null;
    if (g.fulfilmentStatus !== "DELIVERED") await trackingChanged(tx, g.order, g.revision + 1);
    return { data: next, action: "shipment_corrected", summary: "corrected the courier or tracking details" };
  });

async function orderNumberOf(id: string): Promise<string> {
  const o = await prisma.subscriptionOrder.findUnique({ where: { id }, select: { orderNumber: true } });
  if (!o) throw new ApiError("Order not found.", STATUS_CODES.NOT_FOUND);
  return o.orderNumber;
}

export async function addNote(req: Request, id: string) {
  const body = needText(req.body, "body", 2000);
  const orderNumber = await orderNumberOf(id);
  await prisma.$transaction(async (tx) => {
    await tx.subscriptionOrderNote.create({ data: { orderId: id, authorEmail: authorOf(req), body } });
    await writeAudit(req, { action: `${ORDER_ENTITY}.note_added`, entityType: ORDER_ENTITY, entityId: id, summary: `${orderNumber}: added a note` }, tx);
  });
  return getAdminOrder(id);
}

/** A person has settled the flag that is showing. It moves no money and changes no purchase. */
export async function closeFlag(req: Request, id: string) {
  const note = needText(req.body, "note", 1000);
  const reason = (req.body as { reason?: unknown }).reason;
  await orderNumberOf(id);
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, id);
    const o = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id } });
    if (!o.reviewReason || o.reviewReason !== reason) throw notNow("That flag is no longer open. Reload the page.");
    const flag = { reason: o.reviewReason as ReviewReason, detail: o.reviewDetail };
    const keep = isStoredOnly(flag.reason) && flag.reason !== "PAYMENT_MISMATCH"; // these say how the work went: next time is news again
    await tx.subscriptionOrder.update({ where: { id }, data: { ...(keep ? {} : { reviewClosed: { push: flagKeys(flag) } }), ...(isStoredOnly(flag.reason) ? { reviewReason: null, reviewDetail: null } : {}) } });
    await refreshReview(tx, id);
    await tx.subscriptionOrderNote.create({ data: { orderId: id, authorEmail: authorOf(req), body: `Closed flag (${REVIEW_LABEL[flag.reason]}): ${note}` } });
    await writeAudit(req, { action: `${ORDER_ENTITY}.flag_closed`, entityType: ORDER_ENTITY, entityId: id, summary: `${o.orderNumber}: closed flag "${REVIEW_LABEL[flag.reason]}"` }, tx);
  });
  return getAdminOrder(id);
}

/** Asks Razorpay and records what it says. Nothing in the request can make an order paid. */
export async function checkPayment(req: Request, id: string): Promise<{ answer: PaymentAnswer; order: Awaited<ReturnType<typeof getAdminOrder>> }> {
  const orderNumber = await orderNumberOf(id);
  const answer = await askAboutOrder(id);
  if (answer === "paid") await allocateNow(id);
  else if (answer !== "unknown") {
    const over = answer === "authorized" ? ["CHECK_FAILED"] : ["CHECK_FAILED", "PAYMENT_NOT_CAPTURED"];
    await prisma.subscriptionOrder.updateMany({ where: { id, paymentState: "AWAITING", reviewReason: { in: over } }, data: { reviewReason: null, reviewDetail: null } });
    // A payment that may still go through is followed up without anyone having to press again.
    if (answer !== "none") await prisma.subscriptionOrder.updateMany({ where: { id, paymentState: "AWAITING", nextCheckAt: null }, data: checkSoon() });
  }
  await writeAudit(req, { action: `${ORDER_ENTITY}.payment_checked`, entityType: ORDER_ENTITY, entityId: id, summary: `${orderNumber}: asked Razorpay about the payment (${answer})` });
  return { answer, order: await getAdminOrder(id) };
}
