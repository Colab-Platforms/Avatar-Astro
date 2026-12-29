// Run with: npm run test:db:run -- src/__tests__/subscriptions/payments.node-test.ts
//
// Confirming, duplicating, refunding and reconciling offer payments. Real HTTP, real Postgres, real signatures, fake Razorpay.
// Numbers in the names are rows of docs/mybhagya-subscription/TEST_MATRIX.md.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { skip } from "../financial/helpers.js";
import { FakeRazorpay } from "./fakeRazorpay.js";
import { DAY, GIFTS, makeUser, publishVersion, wipe } from "./fixtures.js";

const DOM = "@payments-test.example";
const EVT = "evt_sub_";
let prisma: any;
let server: Server;
let base = "";
let rzp: FakeRazorpay;
let setProvider: (p: any) => void;
let dropOfferCache: () => void;
let worker: typeof import("../../modules/subscriptions/subscription.worker.js");
let alice: { id: string; token: string };
let bob: { id: string; token: string };
let owner: { id: string; token: string };
let n = 0;

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json: any = await res.json().catch(() => null);
  return { status: res.status, data: json?.data, message: json?.message };
}
const contact = { name: "Test Buyer", email: "buyer@example.com", phone: "9876543210" };
const buy = (v: any, who = alice) => call("POST", "/api/subscriptions/orders", who.token, { offerId: v.offerId, versionId: v.id, contact, acceptedTerms: true, idempotencyKey: crypto.randomUUID() });
/** A new order on a new offer, with its Razorpay order id. */
async function ordered(over: Record<string, unknown> = {}) {
  const v = await publishVersion(prisma, null, 49900, over);
  const r = await buy(v);
  assert.equal(r.status, 201, r.message);
  return { v, id: r.data.order.id as string, rzpOrder: r.data.checkout.providerOrderId as string };
}
const verify = (id: string, p: { id: string; providerOrderId: string }, who = alice, signature?: string) =>
  call("POST", `/api/subscriptions/orders/${id}/verify`, who.token, { razorpay_payment_id: p.id, razorpay_order_id: p.providerOrderId, razorpay_signature: signature ?? rzp.signCheckout(p.providerOrderId, p.id) });
const check = (id: string, who = alice) => call("POST", `/api/subscriptions/orders/${id}/check`, who.token);
const read = async (id: string) => (await call("GET", `/api/subscriptions/orders/${id}`, alice.token)).data.order;

const paymentEntity = (p: any) => ({ id: p.id, order_id: p.providerOrderId, amount: p.amountPaise, currency: p.currency, status: p.status, captured: p.captured, email: "private@example.com", contact: "+919876543210", card: { last4: "1111" } });
async function hook(event: string, payload: object, { id = `${EVT}${++n}_${Date.now()}`, tamper = false, signature }: { id?: string; tamper?: boolean; signature?: string } = {}) {
  const raw = JSON.stringify({ entity: "event", event, payload });
  const res = await fetch(`${base}/hook`, { method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-event-id": id, "x-razorpay-signature": signature ?? rzp.signWebhook(raw) }, body: tamper ? raw.replace("49900", "49901") : raw });
  if (res.status === 200) await settled();
  return { status: res.status, id };
}
const captured = (p: any, o = {}) => hook("payment.captured", { payment: { entity: paymentEntity(p) } }, o);
const orderPaid = (p: any, o = {}) => hook("order.paid", { payment: { entity: paymentEntity(p) }, order: { entity: { id: p.providerOrderId, amount: p.amountPaise } } }, o);
const refund = (event: string, p: any, amount: number, status: string, id: string) => hook(event, { refund: { entity: { id, payment_id: p.id, amount, status } }, payment: { entity: paymentEntity(p) } });

/** Events are processed after the answer is sent, so wait until none is due. */
async function settled() {
  for (let i = 0; i < 100; i++) {
    if (!(await prisma.paymentWebhookEvent.count({ where: { eventId: { startsWith: EVT }, state: "PENDING", attempts: 0 } })) && !worker.isBusy()) return;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error("events did not settle");
}
const makeDue = async () => {
  const past = new Date(Date.now() - 1000);
  await prisma.paymentWebhookEvent.updateMany({ where: { eventId: { startsWith: EVT }, state: { in: ["PENDING", "UNMATCHED"] } }, data: { nextAttemptAt: past } });
  await prisma.subscriptionOrder.updateMany({ where: { nextCheckAt: { not: null } }, data: { nextCheckAt: past } });
};
const event = (id: string) => prisma.paymentWebhookEvent.findUnique({ where: { eventId: id } });
async function row(id: string) {
  return prisma.subscriptionOrder.findUniqueOrThrow({ where: { id }, include: { payments: { orderBy: { createdAt: "asc" }, include: { refunds: true } } } });
}
/** Everything activation creates for an order. */
async function package_(id: string) {
  const o = await prisma.subscriptionOrder.findUniqueOrThrow({ where: { id }, include: { subscription: true, giftOrder: { include: { items: { orderBy: { sortOrder: "asc" } } } }, emails: true } });
  return { ...o, counts: [await prisma.userSubscription.count({ where: { orderId: id } }), await prisma.giftOrder.count({ where: { orderId: id } }), await prisma.giftOrderItem.count({ where: { giftOrder: { orderId: id } } }), o.emails.length] };
}
/** The facts that must hold for a purchase that was paid once and only once. */
async function paidOnce(id: string, paymentId: string) {
  const o = await row(id);
  assert.deepEqual([o.paymentState, o.activationState, !!o.allocatedAt, o.reviewReason, o.nextCheckAt], ["PAID", "ACTIVE", true, null, null]);
  assert.deepEqual(o.payments.map((p: any) => [p.status, p.providerPaymentId, p.duplicateOfId]), [["SUCCESS", paymentId, null]]);
}
const noWallet = async () => assert.equal(await prisma.walletTransaction.count({ where: { wallet: { user: { email: { endsWith: DOM } } } } }), 0);
/** Makes a table unreachable while `fn` runs, which is how a database fault looks to the code. */
async function broken<T>(table: string, fn: () => Promise<T>): Promise<T> {
  await prisma.$executeRawUnsafe(`ALTER TABLE "${table}" RENAME TO "${table}__off"`);
  const quiet = console.error; console.error = () => {};
  try { return await fn(); } finally { console.error = quiet; await prisma.$executeRawUnsafe(`ALTER TABLE "${table}__off" RENAME TO "${table}"`); }
}
const clean = async () => { await prisma.paymentWebhookEvent.deleteMany({ where: { eventId: { startsWith: EVT } } }); await wipe(prisma, DOM); };

before(async () => {
  if (skip) return;
  prisma = (await import("../../../prisma.js")).default;
  ({ setPaymentProviderForTest: setProvider } = await import("../../modules/payment/payment.provider.js"));
  ({ dropOfferCache } = await import("../../modules/subscriptions/offer.service.js"));
  worker = await import("../../modules/subscriptions/subscription.worker.js");
  const { createSubscriptionsRouter } = await import("../../modules/subscriptions/subscriptions.route.js");
  const { razorpayWebhookHandler } = await import("../../modules/payment/payment.webhook.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  await clean();
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  alice = await makeUser(prisma, `alice${DOM}`);
  bob = await makeUser(prisma, `bob${DOM}`);
  owner = await makeUser(prisma, `owner${DOM}`, "SUPERADMIN");
  const { default: adminRoutes } = await import("../../modules/admin/admin.route.js");
  const app = express();
  app.post("/hook", express.raw({ type: "*/*" }), razorpayWebhookHandler);
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  app.use("/api/subscriptions", createSubscriptionsRouter({ createLimit: 1000, perMinute: 10_000 }));
  app.use((err: any, req: any, res: any, next: any) => { const o = console.error; console.error = () => {}; errorHandler(err, req, res, next).finally(() => { console.error = o; }); });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => { if (skip) return; await clean(); dropOfferCache(); rzp = new FakeRazorpay(); setProvider(rzp); });
after(async () => {
  if (skip) return;
  server?.close();
  setProvider(null);
  await clean();
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  await prisma.$disconnect();
});

test("1, 22: a normal payment is recorded and allocated, and never touches a wallet", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  const r = await verify(o.id, p);
  assert.deepEqual([r.status, r.data.order.state], [200, "ACTIVE"]);
  await paidOnce(o.id, p.id);
  await noWallet();
});

test("2: a failed attempt, then a successful one on the same order; a late failure report changes nothing", { skip }, async () => {
  const o = await ordered();
  const bad = rzp.pay(o.rzpOrder, "failed");
  await hook("payment.failed", { payment: { entity: paymentEntity(bad) } });
  assert.equal((await read(o.id)).state, "ATTEMPT_FAILED");
  const good = rzp.pay(o.rzpOrder);
  await captured(good);
  await hook("payment.failed", { payment: { entity: paymentEntity(bad) } });
  assert.equal((await read(o.id)).state, "ACTIVE");
  await paidOnce(o.id, good.id);
});

test("3: authorized but not captured stays 'verifying', then completes", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder, "authorized");
  assert.equal((await verify(o.id, p)).data.order.state, "VERIFYING");
  assert.equal((await row(o.id)).paymentState, "AWAITING");
  Object.assign(p, { status: "captured", captured: true });
  await captured(p);
  await paidOnce(o.id, p.id);
});

test("4: closing checkout is not a failure", { skip }, async () => {
  const o = await ordered();
  assert.equal((await read(o.id)).state, "AWAITING_PAYMENT");
});

test("5–6: the callback is lost, or Razorpay cannot be asked: nothing is lost and nothing is called failed", { skip }, async () => {
  const a = await ordered();
  const p = rzp.pay(a.rzpOrder);
  rzp.down = true;
  const r = await verify(a.id, p);
  assert.deepEqual([r.status, r.data.order.state], [200, "VERIFYING"]);
  rzp.down = false;
  await makeDue();
  await worker.runPass();
  await paidOnce(a.id, p.id);
});

test("7–8: callback, both webhooks and a check at the same moment record one payment", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  const rs = await Promise.all([verify(o.id, p), captured(p), orderPaid(p), check(o.id), verify(o.id, p)]);
  assert.ok(rs.every((r) => r.status === 200), JSON.stringify(rs));
  await paidOnce(o.id, p.id);
});

test("9–10: the same event twice, and two different events for one payment in either order", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  const first = await orderPaid(p);
  assert.equal((await orderPaid(p, { id: first.id })).status, 200);
  await captured(p);
  await paidOnce(o.id, p.id);
  assert.equal((await event(first.id)).state, "DONE");
});

test("11: forged or altered messages are refused and leave no trace", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  assert.equal((await verify(o.id, p, alice, "0".repeat(64))).status, 400);
  const forged = await captured(p, { signature: "0".repeat(64) });
  const altered = await captured(p, { tamper: true });
  assert.deepEqual([forged.status, altered.status], [400, 400]);
  assert.deepEqual([await event(forged.id), await event(altered.id)], [null, null]);
  assert.equal((await row(o.id)).paymentState, "AWAITING");
});

test("12: a payment for the wrong amount, currency, order or customer never activates anything", { skip }, async () => {
  const a = await ordered();
  const b = await ordered();
  const short = rzp.pay(a.rzpOrder, "captured", { amountPaise: 100 });
  await verify(a.id, short);
  let o = await row(a.id);
  assert.deepEqual([o.paymentState, o.activationState, o.reviewReason], ["AWAITING", "NONE", "PAYMENT_MISMATCH"]);
  assert.match(o.reviewDetail, new RegExp(short.id), "the payment id is kept for the team");
  assert.equal((await read(a.id)).state, "UNDER_REVIEW");
  await captured(rzp.pay(b.rzpOrder, "captured", { currency: "USD" }));
  assert.equal((await row(b.id)).reviewReason, "PAYMENT_MISMATCH");
  const c = await ordered();
  const d = await ordered();
  const other = rzp.pay(d.rzpOrder);
  assert.equal((await verify(c.id, other)).status, 400, "a real payment, but for another order");
  assert.equal((await verify(d.id, other, bob)).status, 404);
  assert.equal((await check(d.id, bob)).status, 404);
  o = await row(c.id);
  assert.deepEqual([o.paymentState, o.reviewReason], ["AWAITING", null]);
});

test("13: if the database is down when a webhook arrives, Razorpay is told to send it again", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  assert.equal((await broken("payment_webhook_events", () => captured(p))).status, 500);
  await captured(p);
  await paidOnce(o.id, p.id);
});

test("14–15: a saved event survives a failure and a restart", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  const h = await broken("subscription_orders", async () => { const r = await captured(p); await settled(); return r; });
  assert.equal(h.status, 200, "it is saved, so Razorpay need not send it again");
  const e = await event(h.id);
  assert.deepEqual([e.state, e.attempts, !!e.lastError, e.nextAttemptAt > new Date()], ["PENDING", 1, true, true]);
  await makeDue();
  await worker.runPass();
  await paidOnce(o.id, p.id);
  assert.equal((await event(h.id)).state, "DONE");
});

test("16: no callback and no webhook at all: reconciliation finds the payment", { skip }, async () => {
  const o = await ordered();
  const due = (await row(o.id)).nextCheckAt;
  assert.ok(due > new Date() && due < new Date(Date.now() + 3 * 60_000));
  const p = rzp.pay(o.rzpOrder);
  await makeDue();
  await worker.runPass();
  await paidOnce(o.id, p.id);
});

test("17: paid but not yet allocated (we stopped in between): the next pass finishes it", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  const { recordPayment } = await import("../../modules/subscriptions/payment.finalize.js");
  const paymentRow = (await row(o.id)).payments[0].id;
  await prisma.$transaction((tx: any) => recordPayment(tx, paymentRow, p)); // and here the server stops
  assert.equal((await read(o.id)).state, "PAID_ACTIVATING");
  await makeDue();
  await worker.runPass();
  await paidOnce(o.id, p.id);
});

test("18, 30: buying again after paying settles the earlier order and opens no second payment", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  const again = await buy(o.v);
  assert.deepEqual([again.status, again.data.order.id, again.data.order.state, again.data.checkout], [200, o.id, "ACTIVE", null]);
  await paidOnce(o.id, p.id);
  const q = await ordered();
  const p2 = rzp.pay(q.rzpOrder);
  const v2 = await publishVersion(prisma, q.v.offerId, 69900);
  const newer = await buy(v2);
  assert.deepEqual([newer.data.order.id, newer.data.checkout], [q.id, null], "also when the price has changed since");
  await paidOnce(q.id, p2.id);
  assert.equal(rzp.orders.length, 2);
});

test("19: two captured payments on one order: both kept, one flagged, one package", { skip }, async () => {
  const o = await ordered();
  const p1 = rzp.pay(o.rzpOrder);
  const p2 = rzp.pay(o.rzpOrder);
  await Promise.all([captured(p1), captured(p2)]);
  await captured(p2);
  const x = await row(o.id);
  assert.deepEqual([x.paymentState, x.activationState, x.reviewReason], ["PAID", "ACTIVE", "DUPLICATE_PAYMENT"]);
  assert.equal(x.payments.length, 2);
  const main = x.payments.find((p: any) => !p.duplicateOfId);
  const extra = x.payments.find((p: any) => p.duplicateOfId);
  assert.deepEqual([extra.duplicateOfId, extra.providerOrderRef, extra.providerOrderId, extra.status, extra.amountPaise], [main.id, o.rzpOrder, null, "SUCCESS", 49900]);
  assert.deepEqual(new Set(x.payments.map((p: any) => p.providerPaymentId)), new Set([p1.id, p2.id]));
  const seen = await read(o.id);
  assert.deepEqual([seen.state, seen.extraPaymentUnderReview], ["ACTIVE", true]);
});

test("19b: two payments that overlap exactly: neither overwrites the other", { skip }, async () => {
  const { finalizeVerifiedSubscriptionPayment } = await import("../../modules/subscriptions/payment.finalize.js");
  const o = await ordered();
  const paymentRowId = (await row(o.id)).payments[0].id;
  const pays = [rzp.pay(o.rzpOrder), rzp.pay(o.rzpOrder)];
  let running: Promise<{ outcome: string }[]> | undefined;
  // Hold the order until both are waiting for it, so they really do run into each other.
  await prisma.$transaction(async (tx: any) => {
    await tx.$queryRaw`SELECT id FROM subscription_orders WHERE id = ${o.id} FOR UPDATE`;
    running = Promise.all(pays.map((payment) => finalizeVerifiedSubscriptionPayment({ paymentRowId, payment })));
    for (let i = 0; i < 100; i++) {
      const [{ n: waiting }] = await tx.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (waiting >= 2) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error("the two payments never met");
  }, { timeout: 10_000 });
  assert.deepEqual((await running!).map((r) => r.outcome).sort(), ["duplicate", "recorded"]);
  assert.deepEqual(new Set((await row(o.id)).payments.map((p: any) => p.providerPaymentId)), new Set(pays.map((p) => p.id)));
});

test("20: a full refund before activation cancels; a partial one is left to a person", { skip }, async () => {
  const a = await ordered();
  const p = rzp.pay(a.rzpOrder);
  await verify(a.id, p);
  await refund("refund.processed", p, 20000, "processed", "rfnd_part1");
  let o = await row(a.id);
  assert.deepEqual([o.activationState, o.reviewReason], ["ACTIVE", "PARTIAL_REFUND"]);
  await refund("refund.processed", p, 29900, "processed", "rfnd_part2");
  o = await row(a.id);
  assert.deepEqual([o.paymentState, o.activationState, o.reviewReason], ["PAID", "CANCELLED", null]);
  assert.equal((await read(a.id)).state, "REFUNDED");
  assert.equal((await buy(a.v)).status, 201, "a fully refunded purchase no longer counts towards the limit");
});

test("24: the price changed and the offer was turned off after checkout opened: the agreed amount is honoured", { skip }, async () => {
  const o = await ordered();
  await publishVersion(prisma, o.v.offerId, 69900);
  await prisma.promotionalOffer.update({ where: { id: o.v.offerId }, data: { disabledAt: new Date() } });
  const p = rzp.pay(o.rzpOrder);
  await captured(p);
  await paidOnce(o.id, p.id);
  assert.equal((await read(o.id)).amountPaise, 49900);
});

test("25, 28, 29: two orders for one offer both paid at the same moment: one package, the other flagged", { skip }, async () => {
  for (let i = 0; i < 3; i++) {
    const a = await ordered();
    const b = await buy(await publishVersion(prisma, a.v.offerId, 69900));
    assert.equal(b.status, 201);
    await Promise.all([captured(rzp.pay(a.rzpOrder)), captured(rzp.pay(b.data.checkout.providerOrderId))]);
    const both = [await row(a.id), await row(b.data.order.id)];
    assert.ok(both.every((o) => o.paymentState === "PAID"));
    assert.deepEqual(both.map((o) => o.activationState).sort(), ["ACTIVE", "DUPLICATE_REVIEW"]);
    const extra = both.find((o) => o.activationState === "DUPLICATE_REVIEW");
    assert.deepEqual([extra.reviewReason, extra.allocatedAt, (await read(extra.id)).state], ["OVER_PURCHASE_LIMIT", null, "DUPLICATE_REVIEW"]);
  }
});

test("26: refunding the extra payment clears the flag and leaves the purchase alone", { skip }, async () => {
  const o = await ordered();
  const p1 = rzp.pay(o.rzpOrder);
  const p2 = rzp.pay(o.rzpOrder);
  await captured(p1);
  await captured(p2);
  await refund("refund.processed", p2, 49900, "processed", "rfnd_extra");
  const x = await row(o.id);
  assert.deepEqual([x.activationState, x.reviewReason, !!x.allocatedAt], ["ACTIVE", null, true]);
  assert.deepEqual(x.payments.map((p: any) => [p.providerPaymentId, p.refunds.length]).sort(), [[p1.id, 0], [p2.id, 1]].sort());
  assert.equal((await read(o.id)).extraPaymentUnderReview, false);
});

test("26b: refunding a purchase over the limit closes that order only", { skip }, async () => {
  const a = await ordered();
  const b = await buy(await publishVersion(prisma, a.v.offerId, 69900));
  await captured(rzp.pay(a.rzpOrder));
  const p = rzp.pay(b.data.checkout.providerOrderId);
  await captured(p);
  await refund("refund.processed", p, 69900, "processed", "rfnd_over");
  assert.deepEqual([(await row(b.data.order.id)).activationState, (await row(b.data.order.id)).reviewReason, (await row(a.id)).activationState], ["CANCELLED", null, "ACTIVE"]);
});

test("32: a refund that is only created holds things and cancels nothing; news out of order never goes backwards", { skip }, async () => {
  const { refundTotals } = await import("../../modules/subscriptions/refunds.js");
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  await captured(p);
  await refund("refund.created", p, 49900, "pending", "rfnd_a");
  let x = await row(o.id);
  assert.deepEqual([x.activationState, refundTotals(x.payments[0])], ["ACTIVE", { processedPaise: 0, pending: true }]);
  await hook("refund.failed", { refund: { entity: { id: "rfnd_a", payment_id: p.id, amount: 49900, status: "failed" } } });
  x = await row(o.id);
  assert.deepEqual([x.activationState, x.reviewReason, refundTotals(x.payments[0])], ["ACTIVE", "REFUND_FAILED", { processedPaise: 0, pending: false }]);
  await refund("refund.processed", p, 49900, "processed", "rfnd_b");
  await refund("refund.created", p, 49900, "pending", "rfnd_b");
  x = await row(o.id);
  assert.deepEqual([x.activationState, refundTotals(x.payments[0])], ["CANCELLED", { processedPaise: 49900, pending: false }]);
});

test("33: the refund is reported before the payment: recorded, and never activated", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  Object.assign(p, { status: "refunded" });
  await refund("refund.processed", p, 49900, "processed", "rfnd_early");
  await captured({ ...p, status: "captured" });
  await worker.runPass();
  const x = await row(o.id);
  assert.deepEqual([x.paymentState, x.activationState, x.allocatedAt, x.payments.length, x.payments[0].refunds.length], ["PAID", "CANCELLED", null, 1, 1]);
});

test("admin Payments says what a payment was for and marks the extra one", { skip }, async () => {
  const o = await ordered();
  await captured(rzp.pay(o.rzpOrder));
  await captured(rzp.pay(o.rzpOrder));
  const r = await call("GET", "/api/admin/payments?pageSize=50", owner.token);
  assert.equal(r.status, 200, r.message);
  const number = (await row(o.id)).orderNumber;
  const mine = r.data.items.filter((p: any) => p.orderNumber === number);
  assert.deepEqual(mine.map((p: any) => [p.purpose, p.isExtraPayment]).sort(), [["SUBSCRIPTION_OFFER", false], ["SUBSCRIPTION_OFFER", true]]);
});

test("a dispute is recorded against the right payment and shown to the team", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  await captured(p);
  await hook("payment.dispute.created", { dispute: { entity: { id: "disp_1", payment_id: p.id, amount: 49900, status: "open" } } });
  const x = await row(o.id);
  assert.deepEqual([x.activationState, x.reviewReason, x.payments[0].refunds[0].kind], ["ACTIVE", "DISPUTE", "DISPUTE"]);
});

test("31: a webhook for a Razorpay order we have not linked yet is kept, then matched by receipt", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  rzp.nextCreate = "lost";
  assert.equal((await buy(v)).status, 503);
  const p = rzp.pay(rzp.orders[0].id);
  rzp.down = true;
  const h = await captured(p);
  assert.equal((await event(h.id)).state, "UNMATCHED");
  rzp.down = false;
  await makeDue();
  await worker.runPass();
  const o = await prisma.subscriptionOrder.findFirstOrThrow({ where: { userId: alice.id } });
  await paidOnce(o.id, p.id);
  assert.equal((await event(h.id)).state, "DONE");
});

test("an event that never matches stops being retried but is kept for the team", { skip }, async () => {
  const h = await captured({ id: "pay_stranger", providerOrderId: "order_stranger", amountPaise: 49900, currency: "INR", status: "captured", captured: true });
  for (let i = 0; i < 12; i++) { await makeDue(); await worker.runPass(); }
  const e = await event(h.id);
  assert.deepEqual([e.state, e.nextAttemptAt], ["FAILED", null]);
  assert.equal(e.payload.payment.id, "pay_stranger");
});

test("only ids, amounts and states are stored from a webhook", { skip }, async () => {
  const o = await ordered();
  const h = await captured(rzp.pay(o.rzpOrder));
  assert.doesNotMatch(JSON.stringify((await event(h.id)).payload), /private@example|98765|1111|card/);
});

test("checks back off, stop in the end, and pressing 'check' still works afterwards", { skip }, async () => {
  const o = await ordered();
  rzp.down = true;
  const gaps: number[] = [];
  for (let i = 0; i < 12; i++) {
    await makeDue();
    await worker.runPass();
    const at = (await row(o.id)).nextCheckAt;
    if (!at) break;
    gaps.push(Math.round((at.getTime() - Date.now()) / 60_000));
  }
  assert.deepEqual(gaps, [5, 15, 60, 360, 1440, 4320]);
  assert.equal((await row(o.id)).reviewReason, "CHECK_FAILED", "we never managed to ask, so a person must look");
  rzp.down = false;
  const p = rzp.pay(o.rzpOrder);
  await prisma.subscriptionOrder.update({ where: { id: o.id }, data: { lastCheckedAt: null } });
  assert.equal((await check(o.id)).data.order.state, "ACTIVE");
  await paidOnce(o.id, p.id);
});

test("a payment that stays authorized for a day is flagged", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder, "authorized");
  await verify(o.id, p);
  await prisma.subscriptionOrder.update({ where: { id: o.id }, data: { verifyingSince: new Date(Date.now() - 25 * 3_600_000) } });
  await makeDue();
  await worker.runPass();
  assert.equal((await row(o.id)).reviewReason, "PAYMENT_NOT_CAPTURED");
});

test("'check' asks Razorpay at most once in 10 seconds per order", { skip }, async () => {
  const o = await ordered();
  await check(o.id);
  const before = rzp.reads;
  const rs = await Promise.all([check(o.id), check(o.id), check(o.id)]);
  assert.ok(rs.every((r) => r.status === 200));
  assert.equal(rzp.reads, before);
});

test("35: with nothing to do, a pass reports when the next job is due, or that there is none", { skip }, async () => {
  assert.deepEqual(await worker.runPass(), { worked: 0, nextDueAt: null });
  const o = await ordered();
  const pass = await worker.runPass();
  assert.deepEqual([pass.worked, pass.nextDueAt?.getTime()], [0, (await row(o.id)).nextCheckAt.getTime()]);
});

test("two passes at the same time never take the same job", { skip }, async () => {
  const os = [await ordered(), await ordered(), await ordered()];
  await makeDue();
  const before = rzp.reads;
  await Promise.all([worker.runPass(), worker.runPass(), worker.runPass()]);
  assert.equal(rzp.reads - before, os.length);
});

// ── Phase 4: activation ───────────────────────────────────────────────────────────────────────────

test("activation: a subscription for the agreed days, one parcel with the agreed gifts, a confirmation and a reminder waiting", { skip }, async () => {
  const o = await ordered();
  await captured(rzp.pay(o.rzpOrder));
  const x = await package_(o.id);
  assert.equal(x.activationState, "ACTIVE");
  assert.deepEqual([x.subscription.userId, x.subscription.planName, x.subscription.cancelledAt], [alice.id, "Yearly", null]);
  assert.equal(x.subscription.startsAt.getTime(), x.paidAt.getTime());
  assert.equal(x.subscription.endsAt.getTime() - x.subscription.startsAt.getTime(), 365 * DAY);
  assert.deepEqual([x.giftOrder.formStatus, x.giftOrder.fulfilmentStatus], ["DRAFT", "AWAITING_DETAILS"]);
  assert.deepEqual(x.giftOrder.items.map((g: any) => [g.code, g.quantity, g.requirement]), GIFTS.map((g) => [g.code, g.quantity, g.requirement]));
  assert.deepEqual(x.emails.map((e: any) => [e.type, e.recipient, e.state]).sort(), [["GIFT_REMINDER", contact.email, "PENDING"], ["SUBSCRIPTION_ACTIVE", contact.email, "PENDING"]]);
});

test("G1: however often and however parallel we hear about it, there is one subscription, one parcel, one confirmation and one reminder", { skip }, async () => {
  const { allocateOrder } = await import("../../modules/subscriptions/payment.finalize.js");
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  await Promise.all([verify(o.id, p), captured(p), orderPaid(p), check(o.id), verify(o.id, p)]);
  await Promise.all([1, 2, 3, 4, 5].map(() => allocateOrder(o.id)));
  assert.deepEqual((await package_(o.id)).counts, [1, 1, 4, 2]);
  await paidOnce(o.id, p.id);
});

for (const table of ["user_subscriptions", "gift_order_items", "email_outbox"]) {
  test(`17: activation fails at ${table}: still paid, nothing half-made, and the next pass completes it`, { skip }, async () => {
    const o = await ordered();
    const p = rzp.pay(o.rzpOrder);
    assert.equal((await broken(table, () => captured(p))).status, 200);
    const stuck = await prisma.subscriptionOrder.findUniqueOrThrow({ where: { id: o.id } });
    assert.deepEqual([stuck.paymentState, stuck.activationState, stuck.allocatedAt, !!stuck.nextCheckAt], ["PAID", "PENDING", null, true]);
    assert.deepEqual((await package_(o.id)).counts, [0, 0, 0, 0]);
    await makeDue();
    await worker.runPass();
    assert.deepEqual((await package_(o.id)).counts, [1, 1, 4, 2]);
    assert.equal((await read(o.id)).state, "ACTIVE");
  });
}

test("the parcel and the days come from what was agreed, not from the offer or plan as they are now", { skip }, async () => {
  const o = await ordered();
  await prisma.promotionalOfferGift.deleteMany({ where: { versionId: o.v.id } });
  await prisma.promotionalOfferVersion.update({ where: { id: o.v.id }, data: { planDurationDays: 1, planName: "Changed" } });
  await prisma.subscriptionPlan.updateMany({ data: { durationDays: 1, name: "Changed" } });
  await captured(rzp.pay(o.rzpOrder));
  const x = await package_(o.id);
  assert.equal(x.subscription.endsAt.getTime() - x.subscription.startsAt.getTime(), 365 * DAY);
  assert.equal(x.subscription.planName, "Yearly");
  assert.equal(x.giftOrder.items.length, 4);
});

test("an offer without gifts activates and makes no parcel", { skip }, async () => {
  const o = await ordered({ gifts: undefined });
  await captured(rzp.pay(o.rzpOrder));
  assert.deepEqual((await package_(o.id)).counts, [1, 0, 0, 1]);
  assert.equal((await read(o.id)).giftStatus, null);
});

test("buying another offer while one is active: its own dates and parcel, and the first is not touched", { skip }, async () => {
  const a = await ordered();
  await captured(rzp.pay(a.rzpOrder));
  const first = (await package_(a.id)).subscription;
  const b = await ordered();
  await captured(rzp.pay(b.rzpOrder));
  const second = (await package_(b.id)).subscription;
  assert.deepEqual((await package_(a.id)).subscription, first);
  assert.ok(second.startsAt >= first.startsAt && second.startsAt < first.endsAt, "it starts now, not when the first one ends");
  assert.equal((await call("GET", "/api/subscriptions/current", alice.token)).data.subscriptions.length, 2);
});

test("a purchase above the limit gets no subscription, no parcel and no 'active' email", { skip }, async () => {
  const { finalizeVerifiedSubscriptionPayment } = await import("../../modules/subscriptions/payment.finalize.js");
  const a = await ordered();
  const v2 = await publishVersion(prisma, a.v.offerId, 69900);
  dropOfferCache();
  const b = await buy(v2);
  assert.equal(b.status, 201, b.message);
  await captured(rzp.pay(a.rzpOrder));
  const late = await row(b.data.order.id);
  await finalizeVerifiedSubscriptionPayment({ paymentRowId: late.payments[0].id, payment: rzp.pay(b.data.checkout.providerOrderId) });
  const x = await package_(late.id);
  assert.deepEqual([x.activationState, x.counts], ["DUPLICATE_REVIEW", [0, 0, 0, 1]]);
});

for (const [status, sent] of [["AWAITING_DETAILS", false], ["PREPARING", false], ["READY", false], ["SHIPPED", true], ["DELIVERED", true], ["EXCEPTION", true], ["RETURNED", true]] as const) {
  test(`20: a full refund while the parcel is ${status} ${sent ? "is left to a person" : "ends the subscription and cancels the parcel"}`, { skip }, async () => {
    const o = await ordered();
    const p = rzp.pay(o.rzpOrder);
    await captured(p);
    await prisma.giftOrder.update({ where: { orderId: o.id }, data: { fulfilmentStatus: status } });
    await refund("refund.processed", p, 49900, "processed", `rfnd_${o.id}`);
    const x = await package_(o.id);
    assert.deepEqual([x.activationState, x.giftOrder.fulfilmentStatus, !!x.subscription.cancelledAt, x.reviewReason], sent ? ["ACTIVE", status, false, "REFUND_AFTER_DISPATCH"] : ["CANCELLED", "CANCELLED", true, null]);
    assert.equal(x.emails[0].state, sent ? "PENDING" : "CANCELLED", "no 'your subscription is active' after a refund");
    assert.equal((await call("GET", "/api/subscriptions/current", alice.token)).data.subscriptions.length, sent ? 1 : 0);
  });
}

test("a partial refund after activation cancels nothing", { skip }, async () => {
  const o = await ordered();
  const p = rzp.pay(o.rzpOrder);
  await captured(p);
  await refund("refund.processed", p, 10000, "processed", `rfnd_${o.id}`);
  const x = await package_(o.id);
  assert.deepEqual([x.activationState, x.reviewReason, x.subscription.cancelledAt, x.giftOrder.fulfilmentStatus], ["ACTIVE", "PARTIAL_REFUND", null, "AWAITING_DETAILS"]);
});

test("reading subscriptions and gifts: only your own, only the agreed fields, and ended ones are not 'current'", { skip }, async () => {
  const o = await ordered();
  assert.deepEqual((await call("GET", "/api/subscriptions/gifts", alice.token)).data.gifts, [], "nothing before payment");
  await captured(rzp.pay(o.rzpOrder));
  assert.deepEqual([(await call("GET", "/api/subscriptions/gifts", bob.token)).data.gifts, (await call("GET", "/api/subscriptions/current", bob.token)).data.subscriptions], [[], []]);
  assert.equal((await call("GET", "/api/subscriptions/gifts")).status, 401);
  const [g] = (await call("GET", "/api/subscriptions/gifts", alice.token)).data.gifts;
  assert.deepEqual(Object.keys(g).sort(), ["family", "items", "offerTitle", "orderId", "orderNumber", "purchasedAt", "status", "subscription"]);
  assert.deepEqual([g.orderId, g.status, g.items.length], [o.id, "NEEDS_DETAILS", 4]);
  assert.deepEqual(Object.keys(g.items[0]).sort(), ["code", "description", "imageUrl", "quantity", "requirement", "title"]);
  const [s] = (await call("GET", "/api/subscriptions/current", alice.token)).data.subscriptions;
  assert.deepEqual(Object.keys(s).sort(), ["endsAt", "orderId", "planName", "startsAt"]);
  assert.deepEqual((await read(o.id)).subscription, { startsAt: s.startsAt, endsAt: s.endsAt });
  await prisma.userSubscription.update({ where: { orderId: o.id }, data: { startsAt: new Date(Date.now() - 2 * DAY), endsAt: new Date(Date.now() - 1000) } });
  assert.deepEqual((await call("GET", "/api/subscriptions/current", alice.token)).data.subscriptions, []);
  assert.equal((await call("GET", "/api/subscriptions/gifts", alice.token)).data.gifts.length, 1, "the parcel outlives the subscription");
});
