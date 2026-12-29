// Sends the waiting emails. What an email says is worked out just before it goes out, so one that waited is either still true or is
// dropped. Trouble with email never touches the purchase itself.
import type { EmailOutbox, Prisma } from "@prisma/client";
import type { Request } from "express";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { getFrontendUrl } from "@/utils/mailer.js";
import { writeAudit } from "@/modules/admin/audit.js";
import { queueReminder, reminderOf, type EmailType } from "./email.queue.js";
import { emailSender, type EmailSender, type SendResult } from "./email.sender.js";
import { renderEmail, type EmailFacts } from "./email.templates.js";
import { lockOrder } from "./locks.js";
import type { OrderSnapshot } from "./order.service.js";
import { getAdminOrder, ORDER_ENTITY } from "./orders.admin.service.js";
import { jobDue } from "./scheduler.js";

const MINUTE = 60_000;
const BATCH = 10;
const LEASE_MS = 2 * MINUTE;
const PAUSE_MS = 5 * MINUTE;
/** Seven tries in under 21 hours. Resend forgets a key after 24 hours, and then a repeat would be a second email. */
const GAPS_MS = [1, 5, 30, 2 * 60, 6 * 60, 12 * 60].map((m) => m * MINUTE);
const KEY_SAFE_MS = 22 * 60 * MINUTE;

const include = { subscription: true, giftOrder: { include: { items: { orderBy: { sortOrder: "asc" } } } }, payments: { include: { refunds: true } } } as const satisfies Prisma.SubscriptionOrderInclude;
type Order = Prisma.SubscriptionOrderGetPayload<{ include: typeof include }>;

const refundOf = (mail: EmailOutbox, o: Order) => {
  const id = mail.dedupeKey.split(":").at(-1);
  const payment = o.payments.find((p) => p.refunds.some((r) => r.id === id));
  const refund = payment?.refunds.find((r) => r.id === id);
  return payment && refund?.providerStatus === "processed" ? { payment, refund } : null;
};

function stillTrue(mail: EmailOutbox, o: Order): boolean {
  const g = o.giftOrder;
  const active = o.activationState === "ACTIVE";
  const waiting = active && g?.fulfilmentStatus === "AWAITING_DETAILS";
  switch (mail.type as EmailType) {
    case "SUBSCRIPTION_ACTIVE": return active;
    case "ACTIVATION_DELAYED": return o.paymentState === "PAID" && o.activationState === "PENDING";
    case "PAYMENT_UNDER_REVIEW": return o.activationState === "DUPLICATE_REVIEW";
    case "GIFT_REMINDER": return waiting && (g.formStatus === "DRAFT" || g.formStatus === "NEEDS_CLARIFICATION");
    case "DETAILS_QUESTION": return waiting && g.formStatus === "NEEDS_CLARIFICATION";
    case "DETAILS_RECEIVED": return active && !!g?.submittedAt && ["AWAITING_DETAILS", "PREPARING", "READY"].includes(g.fulfilmentStatus);
    case "PARCEL_SENT": return g?.fulfilmentStatus === "SHIPPED";
    case "TRACKING_CHANGED": return g?.fulfilmentStatus === "SHIPPED" || g?.fulfilmentStatus === "EXCEPTION";
    case "PARCEL_DELIVERED": return g?.fulfilmentStatus === "DELIVERED";
    case "PARCEL_PROBLEM": return g?.fulfilmentStatus === "EXCEPTION";
    case "PARCEL_RETURNED": return g?.fulfilmentStatus === "RETURNED";
    case "REFUND": return !!refundOf(mail, o);
  }
}

function factsOf(mail: EmailOutbox, o: Order): EmailFacts {
  const g = o.giftOrder;
  const r = mail.type === "REFUND" ? refundOf(mail, o) : null;
  return {
    orderId: o.id, orderNumber: o.orderNumber, name: o.contactName, offerTitle: (o.snapshot as unknown as OrderSnapshot).title, amountPaise: o.amountPaise,
    subscription: o.subscription && { planName: o.subscription.planName, startsAt: o.subscription.startsAt, endsAt: o.subscription.endsAt },
    gifts: g?.items.map(({ title, quantity }) => ({ title, quantity })) ?? [], kundalis: g?.requestedKundalis ?? null, question: g?.formStatus === "NEEDS_CLARIFICATION" ? g.clarification : null,
    shipment: g?.shippedAt ? { courier: g.courier, trackingNumber: g.trackingNumber, trackingUrl: g.trackingUrl } : null,
    refund: r && { amountPaise: r.refund.amountPaise, kind: r.payment.duplicateOfId ? "extra" : r.refund.amountPaise < r.payment.amountPaise ? "part" : "full", cancelled: !r.payment.duplicateOfId && !!o.subscription?.cancelledAt },
  };
}

const giveUp = (id: string, lastError: string) => prisma.emailOutbox.updateMany({ where: { id, state: "PENDING" }, data: { state: "FAILED", nextAttemptAt: null, lastError } });

async function sent(mail: EmailOutbox & { orderId: string }, providerId: string | null): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, mail.orderId);
    const { state } = await tx.emailOutbox.findUniqueOrThrow({ where: { id: mail.id }, select: { state: true } });
    await tx.emailOutbox.update({ where: { id: mail.id }, data: { state: "SENT", sentAt: new Date(), providerId, nextAttemptAt: null, lastError: null, maybeSentSince: null } });
    // Dropped while it was going out means that we no longer wait for the customer, so nothing follows.
    if (mail.type !== "GIFT_REMINDER" || state !== "PENDING") return;
    const { period, n } = reminderOf(mail.dedupeKey);
    await queueReminder(tx, { id: mail.orderId, contactEmail: mail.recipient }, period, n + 1);
  });
}

/** One try for one email. Returns "stop" when the next one would fail in the same way. No lock is held while Resend is asked. */
async function sendOne(id: string, send: EmailSender): Promise<"skipped" | "done" | "stop"> {
  const now = new Date();
  const mail = await prisma.emailOutbox.findUnique({ where: { id } });
  if (!mail?.orderId) return "skipped";
  // Moving the time forward is the claim: a second worker finds nothing due, and a crash is tried again.
  const { count } = await prisma.emailOutbox.updateMany({
    where: { id, state: "PENDING", attempts: mail.attempts, nextAttemptAt: { lte: now } },
    data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + LEASE_MS), maybeSentSince: mail.maybeSentSince ?? now },
  });
  if (!count) return "skipped";
  const attempts = mail.attempts + 1;

  const order = await prisma.subscriptionOrder.findUniqueOrThrow({ where: { id: mail.orderId }, include });
  if (!stillTrue(mail, order)) {
    await prisma.emailOutbox.updateMany({ where: { id, state: "PENDING" }, data: { state: "CANCELLED", nextAttemptAt: null } });
    return "done";
  }
  if (mail.maybeSentSince && now.getTime() - mail.maybeSentSince.getTime() > KEY_SAFE_MS) { await giveUp(id, "maybe_sent"); return "done"; }
  if (attempts > GAPS_MS.length + 1) { await giveUp(id, mail.lastError ?? "maybe_sent"); return "done"; }

  const result: SendResult = await send({ key: `subscription-email/${id}`, to: mail.recipient, ...renderEmail(mail.type as EmailType, factsOf(mail, order), getFrontendUrl()) });
  if (result.kind === "sent" || result.kind === "accepted") {
    await sent({ ...mail, orderId: mail.orderId }, result.kind === "sent" ? result.id : null);
    return "done";
  }
  console.warn("[subscriptions] email not sent:", mail.type, id, `try ${attempts}`, result.error);
  const gap = result.kind === "retry" ? GAPS_MS[attempts - 1] : undefined;
  if (gap === undefined) await giveUp(id, result.error);
  else {
    const maybeSentSince = result.kind === "retry" && result.maybeSent ? (mail.maybeSentSince ?? now) : mail.maybeSentSince;
    await prisma.emailOutbox.updateMany({ where: { id, state: "PENDING" }, data: { nextAttemptAt: new Date(now.getTime() + gap), lastError: result.error, maybeSentSince } });
  }
  return result.kind === "retry" && result.stop ? "stop" : "done";
}

/** Sends what is due, a few at a time. While sending is off, nothing is touched. */
export async function sendDueEmails(): Promise<number> {
  const send = emailSender();
  if (!send) return 0;
  const due = await prisma.emailOutbox.findMany({ where: { state: "PENDING", nextAttemptAt: { lte: new Date() } }, orderBy: { nextAttemptAt: "asc" }, take: BATCH, select: { id: true } });
  let worked = 0;
  for (const { id } of due) {
    try {
      const outcome = await sendOne(id, send);
      if (outcome !== "skipped") worked++;
      if (outcome !== "stop") continue;
      // The others wait as well, without using up a try, so an outage does not keep the worker or the database busy.
      const later = new Date(Date.now() + PAUSE_MS);
      await prisma.emailOutbox.updateMany({ where: { state: "PENDING", nextAttemptAt: { lt: later } }, data: { nextAttemptAt: later } });
      break;
    } catch (err) {
      console.error("[subscriptions] email job failed:", id, err instanceof Error ? err.name : "");
      worked++;
    }
  }
  return worked;
}

export async function nextEmailAt(): Promise<Date | null> {
  if (!emailSender()) return null;
  const next = await prisma.emailOutbox.findFirst({ where: { state: "PENDING", nextAttemptAt: { not: null } }, orderBy: { nextAttemptAt: "asc" }, select: { nextAttemptAt: true } });
  return next?.nextAttemptAt ?? null;
}

/** An admin sends a failed email again. It still goes through the same check, so an outdated one is dropped instead. */
export async function retryEmail(req: Request, orderId: string, emailId: string) {
  await prisma.$transaction(async (tx) => {
    const mail = await tx.emailOutbox.findFirst({ where: { id: emailId, orderId }, include: { order: { select: { orderNumber: true } } } });
    if (!mail) throw new ApiError("Email not found.", STATUS_CODES.NOT_FOUND);
    const { count } = await tx.emailOutbox.updateMany({ where: { id: emailId, state: "FAILED" }, data: { state: "PENDING", attempts: 0, nextAttemptAt: new Date(), lastError: null, maybeSentSince: null } });
    if (!count) throw new ApiError("Only an email that could not be sent can be sent again. Reload the page.", STATUS_CODES.CONFLICT, { code: "NOT_ALLOWED_NOW" });
    await writeAudit(req, { action: `${ORDER_ENTITY}.email_retried`, entityType: ORDER_ENTITY, entityId: orderId, summary: `${mail.order!.orderNumber}: sent an email again (${mail.type.toLowerCase().replace(/_/g, " ")})` }, tx);
  });
  jobDue(new Date());
  return getAdminOrder(orderId);
}
