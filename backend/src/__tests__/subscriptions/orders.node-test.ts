// Run with: npm run test:db:run -- src/__tests__/subscriptions/orders.node-test.ts
//
// Creating and reopening offer purchases, over real HTTP and real Postgres, with a fake Razorpay.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { skip } from "../financial/helpers.js";
import { FakeRazorpay } from "./fakeRazorpay.js";
import { makeUser, publishVersion, wipe, GIFTS } from "./fixtures.js";

const DOM = "@orders-test.example";
let prisma: any;
let server: Server;
let base = "";
let rzp: FakeRazorpay;
let setProvider: (p: any) => void;
let payment: typeof import("../../modules/payment/payment.service.js");
let dropOfferCache: () => void;
let alice: { id: string; token: string };
let bob: { id: string; token: string };

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json: any = await res.json().catch(() => null);
  return { status: res.status, data: json?.data, message: json?.message };
}
const contact = { name: "Test Buyer", email: "buyer@example.com", phone: "9876543210" };
const buy = (v: any, over: object = {}, who = alice) => call("POST", "/api/subscriptions/orders", who.token, { offerId: v.offerId, versionId: v.id, contact, acceptedTerms: true, idempotencyKey: crypto.randomUUID(), ...over });
const ordersOf = (u = alice) => prisma.subscriptionOrder.findMany({ where: { userId: u.id }, orderBy: { createdAt: "asc" }, include: { payments: true } });
const PAID = { paymentState: "PAID", paidAt: new Date(), activationState: "PENDING", allocatedAt: new Date(), nextCheckAt: null };
const expire = (id: string) => prisma.subscriptionOrder.update({ where: { id }, data: { checkoutExpiresAt: new Date(Date.now() - 1000) } });

before(async () => {
  if (skip) return;
  prisma = (await import("../../../prisma.js")).default;
  payment = await import("../../modules/payment/payment.service.js");
  ({ setPaymentProviderForTest: setProvider } = await import("../../modules/payment/payment.provider.js"));
  ({ dropOfferCache } = await import("../../modules/subscriptions/offer.service.js"));
  const { createSubscriptionsRouter } = await import("../../modules/subscriptions/subscriptions.route.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  alice = await makeUser(prisma, `alice${DOM}`);
  bob = await makeUser(prisma, `bob${DOM}`);
  const app = express();
  app.use(express.json());
  app.use("/api/subscriptions", createSubscriptionsRouter({ createLimit: 1000 }));
  app.use((err: any, req: any, res: any, next: any) => { const o = console.error; console.error = () => {}; errorHandler(err, req, res, next).finally(() => { console.error = o; }); });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => { if (skip) return; await wipe(prisma, DOM); dropOfferCache(); rzp = new FakeRazorpay(); setProvider(rzp); });
after(async () => {
  if (skip) return;
  server?.close();
  setProvider(null);
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  await prisma.$disconnect();
});

test("a purchase stores what was agreed and opens one Razorpay order at the server's price", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  const r = await buy(v, { amountPaise: 1, price: "1" });
  assert.equal(r.status, 201, r.message);
  assert.deepEqual(Object.keys(r.data).sort(), ["checkout", "order"]);
  assert.deepEqual(Object.keys(r.data.checkout).sort(), ["amountPaise", "currency", "keyId", "provider", "providerOrderId", "timeoutSeconds"]);
  assert.equal(r.data.checkout.amountPaise, 49900);
  assert.ok(r.data.checkout.timeoutSeconds > 1700 && r.data.checkout.timeoutSeconds <= 1800);
  assert.match(r.data.order.orderNumber, /^MB-[0-9A-Z]{8}$/);
  assert.equal(r.data.order.state, "AWAITING_PAYMENT");
  const [o] = await ordersOf();
  assert.equal(o.amountPaise, 49900);
  assert.deepEqual(o.snapshot.gifts.map((g: any) => [g.code, g.quantity]), GIFTS.map((g) => [g.code, g.quantity]));
  assert.deepEqual([o.payments.length, o.payments[0].purpose, o.payments[0].amountPaise], [1, "SUBSCRIPTION_OFFER", 49900]);
  assert.equal(rzp.orders[0].receipt, o.payments[0].id, "the receipt is our payment id");
});

test("needs a signed-in customer, valid contact details and accepted terms", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  assert.equal((await call("POST", "/api/subscriptions/orders", undefined, {})).status, 401);
  const bad = await buy(v, { contact: { name: "", email: "nope", phone: "12345" }, acceptedTerms: false });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.data.fields).sort(), ["acceptedTerms", "contact.email", "contact.name", "contact.phone"]);
  assert.equal((await ordersOf()).length, 0);
  const ok = await buy(v, { contact: { ...contact, phone: "+91 98765 43210" } });
  assert.equal(ok.status, 201);
  assert.equal((await ordersOf())[0].contactPhone, "9876543210");
});

test("C3: the phone number typed at checkout does not change the profile", { skip }, async () => {
  const before = await prisma.user.findUniqueOrThrow({ where: { id: alice.id } });
  await buy(await publishVersion(prisma, null, 49900));
  assert.deepEqual(await prisma.user.findUniqueOrThrow({ where: { id: alice.id } }), before);
});

test("C4: five presses at once make one order and one Razorpay order", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  rzp.createDelayMs = 150;
  const rs = await Promise.all([1, 2, 3, 4, 5].map(() => buy(v)));
  assert.deepEqual([...new Set(rs.map((r) => r.status))].sort(), [200, 201]);
  assert.equal(rs.filter((r) => r.status === 201).length, 1);
  assert.equal(new Set(rs.map((r) => r.data.checkout.providerOrderId)).size, 1);
  assert.equal((await ordersOf()).length, 1);
  assert.equal(rzp.orders.length, 1);
});

test("two customers do not block each other", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  const [a, b] = await Promise.all([buy(v), buy(v, {}, bob)]);
  assert.deepEqual([a.status, b.status], [201, 201]);
});

test("C5: a changed price is never charged silently; the new summary comes back", { skip }, async () => {
  const v1 = await publishVersion(prisma, null, 49900, { effectiveFrom: new Date(Date.now() - 1000) });
  const v2 = await publishVersion(prisma, v1.offerId, 69900);
  const stale = await buy(v1);
  assert.deepEqual([stale.status, stale.data.code, stale.data.offer.pricePaise, stale.data.offer.versionId], [409, "OFFER_CHANGED", 69900, v2.id]);
  assert.equal(rzp.orders.length, 0);
  assert.equal((await buy(v2)).data.checkout.amountPaise, 69900);
});

test("no purchase when the offer is off, ended or not started", { skip }, async () => {
  const ended = await publishVersion(prisma, null, 49900, { effectiveFrom: new Date(Date.now() - 5000), endsAt: new Date(Date.now() - 1000) });
  const future = await publishVersion(prisma, null, 49900, { effectiveFrom: new Date(Date.now() + 60_000) });
  const off = await publishVersion(prisma, null, 49900);
  await prisma.promotionalOffer.update({ where: { id: off.offerId }, data: { disabledAt: new Date() } });
  for (const v of [ended, future, off]) assert.deepEqual([(await buy(v)).data.code, rzp.orders.length], ["OFFER_UNAVAILABLE", 0]);
});

test("row 24: a price change or a lapsed window does not alter an order that is waiting", { skip }, async () => {
  const v1 = await publishVersion(prisma, null, 49900);
  const first = await buy(v1);
  await publishVersion(prisma, v1.offerId, 69900, { effectiveFrom: new Date(Date.now() + 5) });
  await new Promise((r) => setTimeout(r, 20));
  const again = await call("POST", `/api/subscriptions/orders/${first.data.order.id}/resume`, alice.token);
  assert.equal(again.status, 200, again.message);
  assert.deepEqual([again.data.checkout.amountPaise, again.data.checkout.providerOrderId], [49900, first.data.checkout.providerOrderId]);
  await expire(first.data.order.id);
  const late = await call("POST", `/api/subscriptions/orders/${first.data.order.id}/resume`, alice.token);
  assert.deepEqual([late.status, late.data.code, late.data.offer.pricePaise], [409, "OFFER_CHANGED", 69900]);
});

test("a waiting order cannot be reopened once the offer is turned off", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  const o = await buy(v);
  await prisma.promotionalOffer.update({ where: { id: v.offerId }, data: { disabledAt: new Date() } });
  assert.equal((await call("POST", `/api/subscriptions/orders/${o.data.order.id}/resume`, alice.token)).data.code, "OFFER_UNAVAILABLE");
});

test("after 30 minutes the same Razorpay order is reopened if nothing was paid", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  const first = await buy(v);
  rzp.pay(first.data.checkout.providerOrderId, "failed");
  await expire(first.data.order.id);
  const again = await buy(v);
  assert.equal(again.status, 200);
  assert.equal(again.data.checkout.providerOrderId, first.data.checkout.providerOrderId);
  assert.ok(again.data.checkout.timeoutSeconds > 1700);
});

test("row 18 and 30: no second payment while the first is in progress or cannot be checked", { skip }, async () => {
  const v1 = await publishVersion(prisma, null, 49900);
  const first = await buy(v1);
  const v2 = await publishVersion(prisma, v1.offerId, 69900);
  const refused = async (why: string, v: any) => {
    const r = await buy(v);
    assert.deepEqual([r.status, r.data?.code, r.data?.orderId], [409, "PAYMENT_UNRESOLVED", first.data.order.id], why);
  };
  rzp.down = true;
  await refused("Razorpay cannot be reached, same version", v1);
  await refused("Razorpay cannot be reached, new version", v2);
  rzp.down = false;
  const p = rzp.pay(first.data.checkout.providerOrderId, "created");
  await refused("a UPI request is still open, so no replacement order", v2);
  p.status = "authorized";
  await refused("authorized", v1);
  await refused("authorized", v2);
  assert.equal(rzp.orders.length, 1);
  assert.equal((await ordersOf()).length, 1);
});

test("accepting a new price replaces an order that is certainly unpaid, and keeps the old one", { skip }, async () => {
  const v1 = await publishVersion(prisma, null, 49900);
  await buy(v1);
  const v2 = await publishVersion(prisma, v1.offerId, 69900);
  const r = await buy(v2);
  assert.deepEqual([r.status, r.data.checkout.amountPaise], [201, 69900]);
  const [a, b] = await ordersOf();
  assert.ok(a.supersededAt);
  assert.deepEqual([a.paymentState, a.amountPaise, b.supersededAt, b.amountPaise], ["AWAITING", 49900, null, 69900]);
  assert.equal((await call("POST", `/api/subscriptions/orders/${a.id}/resume`, alice.token)).status, 409, "the old one cannot be reopened");
});

test("row 23: Razorpay made the order but never answered: the next press finds and uses it", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  rzp.nextCreate = "lost";
  const r1 = await buy(v);
  assert.deepEqual([r1.status, r1.data.code], [503, "PAYMENT_NOT_STARTED"]);
  const r2 = await buy(v);
  assert.equal(r2.status, 200, r2.message);
  assert.equal(r2.data.checkout.providerOrderId, rzp.orders[0].id);
  assert.equal(rzp.orders.length, 1, "no second Razorpay order");
  assert.equal((await ordersOf()).length, 1);
});

test("Razorpay refused to make the order: the next press makes it", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  rzp.nextCreate = "refused";
  assert.equal((await buy(v)).status, 503);
  assert.equal((await buy(v)).status, 200);
  assert.equal(rzp.orders.length, 1);
});

test("row 29: the limit counts purchases made under older versions, and can be raised", { skip }, async () => {
  const v1 = await publishVersion(prisma, null, 49900);
  const o = await buy(v1);
  await prisma.subscriptionOrder.update({ where: { id: o.data.order.id }, data: PAID });
  const v2 = await publishVersion(prisma, v1.offerId, 69900);
  assert.deepEqual([(await buy(v2)).status, (await buy(v2)).data.code], [409, "PURCHASE_LIMIT"]);
  assert.equal((await buy(v2, {}, bob)).status, 201, "another customer is not affected");
  const v3 = await publishVersion(prisma, v1.offerId, 69900, { purchaseLimit: 2 });
  assert.equal((await buy(v3)).status, 201);
});

test("a repeated request after payment returns the paid order, without a checkout", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900, { purchaseLimit: 5 });
  const key = crypto.randomUUID();
  const o = await buy(v, { idempotencyKey: key });
  await prisma.subscriptionOrder.update({ where: { id: o.data.order.id }, data: PAID });
  const again = await buy(v, { idempotencyKey: key });
  assert.deepEqual([again.status, again.data.order.id, again.data.checkout], [200, o.data.order.id, null]);
});

test("reading: only your own orders, and only the agreed fields", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  const o = await buy(v);
  const id = o.data.order.id;
  assert.equal((await call("GET", `/api/subscriptions/orders/${id}`, bob.token)).status, 404);
  assert.equal((await call("POST", `/api/subscriptions/orders/${id}/resume`, bob.token)).status, 404);
  assert.deepEqual((await call("GET", "/api/subscriptions/orders", bob.token)).data.orders, []);
  const reads = rzp.reads;
  const mine = await call("GET", `/api/subscriptions/orders/${id}`, alice.token);
  assert.equal(rzp.reads, reads, "reading never calls Razorpay");
  assert.deepEqual(Object.keys(mine.data.order).sort(), ["amountPaise", "contact", "createdAt", "currency", "extraPaymentUnderReview", "giftStatus", "id", "offer", "orderNumber", "state", "subscription"]);
  assert.deepEqual(Object.keys(mine.data.order.offer).sort(), ["description", "gifts", "id", "plan", "shippingPolicy", "terms", "title"]);
  assert.equal((await call("GET", "/api/subscriptions/orders", alice.token)).data.orders.length, 1);
});

test("the wallet code refuses offer payments, whatever reaches it", { skip }, async () => {
  const v = await publishVersion(prisma, null, 49900);
  await buy(v);
  const [o] = await ordersOf();
  const pay = o.payments[0];
  const captured = rzp.pay(pay.providerOrderId);
  await assert.rejects(payment.creditOrderOnce({ orderId: pay.id, providerPaymentId: captured.id }), /not a wallet/i);
  await assert.rejects(payment.confirmRechargeOrder(alice.id, { orderId: pay.id, razorpayPaymentId: captured.id, razorpayOrderId: pay.providerOrderId, razorpaySignature: "x" }));
  await payment.markOrderFailed(pay.id);
  await prisma.paymentOrder.update({ where: { id: pay.id }, data: { createdAt: new Date(Date.now() - 3 * 3_600_000) } });
  await payment.sweepAbandonedOrders(60);
  assert.deepEqual(await prisma.paymentOrder.findUnique({ where: { id: pay.id }, select: { status: true, providerPaymentId: true } }), { status: "CREATED", providerPaymentId: null });
  assert.equal(await prisma.walletTransaction.count({ where: { wallet: { userId: alice.id } } }), 0);
});

test("the database refuses a payment whose purpose and link disagree", { skip }, async () => {
  await assert.rejects(prisma.paymentOrder.create({ data: { userId: alice.id, amountPaise: 49900, purpose: "SUBSCRIPTION_OFFER" } }));
  await buy(await publishVersion(prisma, null, 49900));
  const [o] = await ordersOf();
  await assert.rejects(prisma.paymentOrder.create({ data: { userId: alice.id, amountPaise: 49900, subscriptionOrderId: o.id } }));
});
