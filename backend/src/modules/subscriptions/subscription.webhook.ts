// Webhooks for offer purchases: saved before we answer, processed afterwards, retried until they succeed or a person is needed.
import type { PaymentOrder, PaymentWebhookEvent } from "@prisma/client";
import prisma from "@root/prisma.js";
import { inTime, paymentGateway } from "./gateway.js";
import { allocateNow, finalizeVerifiedSubscriptionPayment, recordPayment, recordRefund, type RefundFact, type VerifiedPayment } from "./payment.finalize.js";
import { jobDue } from "./scheduler.js";

const LEASE_MS = 60_000;
const RETRY_MS = [30_000, 2 * 60_000, 10 * 60_000, 3_600_000, 6 * 3_600_000, 24 * 3_600_000, 72 * 3_600_000];

type Entity = Record<string, unknown>;
interface PaymentFact { id: string; order_id: string | null; amount: number; currency: string; status: string }
/** All that is kept from a webhook. Razorpay also sends the payer's email, phone and card details, which we do not need. */
interface Facts { payment?: PaymentFact; order?: { id: string; receipt: string | null }; refund?: { id: string; payment_id: string; amount: number; status: string }; dispute?: Facts["refund"] }

const text = (v: unknown) => (typeof v === "string" ? v : "");
function factsOf(payload: unknown): Facts {
  const get = (key: string): Entity | undefined => (payload as Record<string, { entity?: Entity }> | undefined)?.[key]?.entity;
  const p = get("payment"), o = get("order"), r = get("refund"), d = get("dispute");
  const money = (e: Entity) => ({ id: text(e.id), payment_id: text(e.payment_id), amount: Number(e.amount), status: text(e.status) });
  return {
    ...(p ? { payment: { id: text(p.id), order_id: text(p.order_id) || null, amount: Number(p.amount), currency: text(p.currency), status: text(p.status) } } : {}),
    ...(o ? { order: { id: text(o.id), receipt: text(o.receipt) || null } } : {}),
    ...(r ? { refund: money(r) } : {}),
    ...(d ? { dispute: money(d) } : {}),
  };
}

const MONEY_EVENTS = /^(payment\.captured|order\.paid|refund\.|payment\.dispute\.)/;

/**
 * Saves the event and returns true if it belongs to an offer purchase, or if it reports money for a payment nobody recognises.
 * Returns false for wallet and Dasha payments, which carry on exactly as before. Throws if it could not be saved.
 */
export async function takeWebhookEvent({ eventId, eventType, payload }: { eventId: string; eventType: string; payload: unknown }): Promise<boolean> {
  const f = factsOf(payload);
  const orderId = f.payment?.order_id ?? f.order?.id;
  const paymentId = f.payment?.id ?? f.refund?.payment_id ?? f.dispute?.payment_id;
  const notes = (payload as { payment?: { entity?: { notes?: { internalOrderId?: unknown } } } } | undefined)?.payment?.entity?.notes;
  const ids = [
    ...(orderId ? [{ providerOrderId: orderId }] : []), ...(paymentId ? [{ providerPaymentId: paymentId }] : []),
    ...(typeof notes?.internalOrderId === "string" ? [{ id: notes.internalOrderId }] : []),
  ];
  const row = ids.length ? await prisma.paymentOrder.findFirst({ where: { OR: ids }, select: { purpose: true } }) : null;
  if (row ? row.purpose !== "SUBSCRIPTION_OFFER" : !ids.length || !MONEY_EVENTS.test(eventType)) return false;
  await prisma.paymentWebhookEvent.createMany({ data: [{ eventId, eventType, payload: f as object, state: "PENDING", nextAttemptAt: new Date() }], skipDuplicates: true });
  return true;
}

let inFlight = 0;
export const isBusy = () => inFlight > 0;
/** Starts processing without making the caller wait. Nothing is lost if this stops half-way: the event is already saved. */
export function processEventSoon(eventId: string): void {
  inFlight++;
  void processEvent(eventId).catch((err) => console.error("[subscriptions] event left for the worker:", eventId, err instanceof Error ? err.message : "")).finally(() => { inFlight--; });
}

/** One try at one event. Returns false if it is not due or another pass has it. */
export async function processEvent(eventId: string): Promise<boolean> {
  const now = new Date();
  const [event] = await prisma.paymentWebhookEvent.updateManyAndReturn({ where: { eventId, state: { in: ["PENDING", "UNMATCHED"] }, nextAttemptAt: { lte: now } }, data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + LEASE_MS) } });
  if (!event) return false;
  let state: "PENDING" | "UNMATCHED" = "PENDING";
  let error: string;
  let hopeless = false;
  try {
    const result = await apply(event);
    if (result === "done") {
      await prisma.paymentWebhookEvent.update({ where: { eventId }, data: { state: "DONE", processedAt: new Date(), nextAttemptAt: null, lastError: null } });
      return true;
    }
    state = "UNMATCHED";
    error = result.reason;
    hopeless = !!result.final;
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    console.error("[subscriptions] webhook event failed:", eventId, event.eventType, error.slice(0, 300));
  }
  const wait = hopeless ? undefined : RETRY_MS[event.attempts - 1];
  const nextAttemptAt = wait ? new Date(Date.now() + wait) : null;
  await prisma.paymentWebhookEvent.update({ where: { eventId }, data: { state: nextAttemptAt ? state : "FAILED", nextAttemptAt, lastError: error.slice(0, 500) } });
  if (nextAttemptAt) jobDue(nextAttemptAt);
  return true;
}

type Unmatched = { reason: string; final?: boolean };
type Applied = "done" | Unmatched;

async function apply({ eventType, payload }: PaymentWebhookEvent): Promise<Applied> {
  const f = (payload ?? {}) as unknown as Facts;
  if (eventType.startsWith("refund.") || eventType.startsWith("payment.dispute.")) return applyRefund(f);
  if (!f.payment) return "done";
  const row = await findRow(f.payment.order_id ?? f.order?.id ?? null, f.order?.receipt ?? null);
  if ("reason" in row) return row;
  // A captured payment stays captured, so the event name settles it even if the copy inside is older.
  const status = eventType === "payment.captured" || eventType === "order.paid" ? (f.payment.status === "refunded" ? "refunded" : "captured") : f.payment.status;
  await finalizeVerifiedSubscriptionPayment({ paymentRowId: row.id, payment: verified(f.payment, row, status) });
  return "done";
}

const verified = (p: PaymentFact, row: PaymentOrder, status = p.status): VerifiedPayment =>
  ({ id: p.id, providerOrderId: p.order_id ?? row.providerOrderId!, amountPaise: p.amount, currency: p.currency, status: status as VerifiedPayment["status"] });

async function applyRefund(f: Facts): Promise<Applied> {
  const source = f.refund ?? f.dispute;
  if (!source) return "done";
  const fact: RefundFact = { kind: f.refund ? "REFUND" : "DISPUTE", id: source.id, paymentId: source.payment_id, amountPaise: source.amount, status: source.status || "created" };
  if (await prisma.$transaction((tx) => recordRefund(tx, fact))) return "done";

  // The refund overtook the news of the payment. Record both together, so nothing can be activated in between.
  let payment = f.payment;
  if (!payment) {
    try {
      const p = await inTime(paymentGateway().api.fetchPayment(fact.paymentId));
      payment = { id: p.id, order_id: p.providerOrderId, amount: p.amountPaise, currency: p.currency, status: p.status };
    } catch {
      return { reason: `Payment ${fact.paymentId} is not known yet and Razorpay could not be asked` };
    }
  }
  const row = await findRow(payment.order_id, null);
  if ("reason" in row) return row;
  const { orderId } = await prisma.$transaction(async (tx) => {
    const recorded = await recordPayment(tx, row.id, verified(payment, row, payment.status === "refunded" ? "refunded" : "captured"));
    await recordRefund(tx, fact);
    return recorded;
  });
  await allocateNow(orderId);
  return "done";
}

/** Our payment row for a Razorpay order. If we never stored its id, Razorpay is asked for the receipt, which is our row's id. */
async function findRow(providerOrderId: string | null, knownReceipt: string | null): Promise<PaymentOrder | Unmatched> {
  if (!providerOrderId) return { reason: "The payment has no Razorpay order", final: true };
  const linked = await prisma.paymentOrder.findUnique({ where: { providerOrderId } });
  if (linked) return linked.purpose === "SUBSCRIPTION_OFFER" ? linked : { reason: `Belongs to payment ${linked.id} (${linked.purpose})`, final: true };
  let receipt = knownReceipt;
  if (!receipt) {
    try {
      receipt = (await inTime(paymentGateway().api.readOrder(providerOrderId)))?.receipt ?? null;
    } catch {
      return { reason: `${providerOrderId} is not linked yet and Razorpay could not be asked` };
    }
  }
  const row = receipt ? await prisma.paymentOrder.findUnique({ where: { id: receipt } }) : null;
  if (!row) return { reason: `No payment of ours has the Razorpay order ${providerOrderId}` };
  if (row.purpose !== "SUBSCRIPTION_OFFER") return { reason: `Belongs to payment ${row.id} (${row.purpose})`, final: true };
  if (!row.providerOrderId) await prisma.paymentOrder.updateMany({ where: { id: row.id, providerOrderId: null }, data: { providerOrderId } });
  return prisma.paymentOrder.findUniqueOrThrow({ where: { id: row.id } }); // a different linked order is caught as a mismatch
}
