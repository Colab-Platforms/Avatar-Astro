// Run with: npm run test:db:run -- src/__tests__/financial/dashaPayments.node-test.ts
// (skips itself unless the disposable test database is configured; it can never touch a real database.)
//
// Vimshottari Dasha Rs 49 one-time unlock: fixed server-side price, signature / amount / captured checks,
// idempotent entitlement creation, per-user and per-profile scoping, and no wallet side effects.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { skip, boot, shutdown, makeUser, type Ctx } from "./helpers.js";
import {
  setPaymentProviderForTest,
  type PaymentProviderAdapter,
  type CreateOrderParams,
  type CreateOrderResult,
  type FetchPaymentResult,
} from "../../modules/payment/payment.provider.js";
import { confirmRechargeOrder, createDashaOrder, creditOrderOnce, DASHA_PRICE_PAISE } from "../../modules/payment/payment.service.js";
import { hasDashaAccess } from "../../modules/dasha/dasha.service.js";

const KEY_SECRET = "test_key_secret_123456789012345";

class Adapter implements PaymentProviderAdapter {
  payments = new Map<string, FetchPaymentResult>();
  isConfigured() { return true; }
  getPublishableKey() { return "rzp_test_key"; }
  async createOrder(p: CreateOrderParams): Promise<CreateOrderResult> {
    return { providerOrderId: `order_${crypto.randomUUID().slice(0, 12)}`, amountPaise: p.amountPaise, currency: "INR" };
  }
  async fetchPayment(id: string) {
    const p = this.payments.get(id);
    if (!p) throw new Error("payment not found");
    return p;
  }
  async fetchOrderPayments() { return []; }
  verifyCheckoutSignature(p: { orderId: string; paymentId: string; signature: string }) {
    return p.signature === crypto.createHmac("sha256", KEY_SECRET).update(`${p.orderId}|${p.paymentId}`).digest("hex");
  }
  verifyWebhookSignature() { return true; }
}

let ctx: Ctx;
let adapter: Adapter;
before(async () => { if (skip) return; ctx = await boot("dasha-pay"); adapter = new Adapter(); setPaymentProviderForTest(adapter); });
after(async () => { if (skip) return; setPaymentProviderForTest(null); await shutdown(ctx); });
beforeEach(() => { if (!skip) adapter.payments.clear(); });

const sign = (o: string, p: string) => crypto.createHmac("sha256", KEY_SECRET).update(`${o}|${p}`).digest("hex");
const key = (n: string) => crypto.createHash("sha256").update(n).digest("hex");
const captured = (id: string, orderId: string, amountPaise = DASHA_PRICE_PAISE, status: FetchPaymentResult["status"] = "captured"): FetchPaymentResult =>
  ({ id, providerOrderId: orderId, amountPaise, currency: "INR", status, captured: status === "captured" });

test("order is exactly Rs 49 (4900 paise), tied to the profile, and re-used while unpaid", { skip }, async () => {
  const userId = await makeUser(ctx, "d-order");
  const k = key("profile-a");
  const a = await createDashaOrder(userId, k);
  assert.equal(a.order.amountPaise, 4900);
  assert.equal(a.order.purpose, "DASHA_REPORT");
  assert.equal(a.order.purposeRef, k);
  const b = await createDashaOrder(userId, k); // double click / retry
  assert.equal(b.order.id, a.order.id);
  assert.equal(b.reused, true);
  const other = await createDashaOrder(userId, key("profile-b"));
  assert.notEqual(other.order.id, a.order.id);
});

test("verified captured payment creates exactly one entitlement and does not touch the wallet", { skip }, async () => {
  const userId = await makeUser(ctx, "d-ok");
  const k = key("p-ok");
  assert.equal(await hasDashaAccess(userId, k), false);
  const { order } = await createDashaOrder(userId, k);
  adapter.payments.set("pay_ok", captured("pay_ok", order.providerOrderId!));
  await confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: order.providerOrderId!, razorpayPaymentId: "pay_ok", razorpaySignature: sign(order.providerOrderId!, "pay_ok") });
  assert.equal(await hasDashaAccess(userId, k), true);
  assert.equal(await ctx.prisma.dashaEntitlement.count({ where: { userId } }), 1);
  assert.equal(await ctx.prisma.walletTransaction.count({ where: { wallet: { userId } } }), 0, "no wallet credit");
  // Retried confirm and a re-delivered webhook (both go through creditOrderOnce) never add a second entitlement.
  await confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: order.providerOrderId!, razorpayPaymentId: "pay_ok", razorpaySignature: sign(order.providerOrderId!, "pay_ok") });
  await creditOrderOnce({ orderId: order.id, providerPaymentId: "pay_ok", providerOrderId: order.providerOrderId! });
  assert.equal(await ctx.prisma.dashaEntitlement.count({ where: { userId } }), 1);
});

test("invalid signature, wrong amount, uncaptured or failed payment do not unlock", { skip }, async () => {
  const userId = await makeUser(ctx, "d-bad");
  const k = key("p-bad");
  const { order } = await createDashaOrder(userId, k);
  const oid = order.providerOrderId!;
  adapter.payments.set("pay_x", captured("pay_x", oid));
  await assert.rejects(() => confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: oid, razorpayPaymentId: "pay_x", razorpaySignature: "bad" }), /signature/i);
  adapter.payments.set("pay_low", captured("pay_low", oid, 100));
  await assert.rejects(() => confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: oid, razorpayPaymentId: "pay_low", razorpaySignature: sign(oid, "pay_low") }), /amount/i);
  adapter.payments.set("pay_auth", captured("pay_auth", oid, 4900, "authorized"));
  await assert.rejects(() => confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: oid, razorpayPaymentId: "pay_auth", razorpaySignature: sign(oid, "pay_auth") }), /not captured/i);
  adapter.payments.set("pay_fail", captured("pay_fail", oid, 4900, "failed"));
  await assert.rejects(() => confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: oid, razorpayPaymentId: "pay_fail", razorpaySignature: sign(oid, "pay_fail") }));
  assert.equal(await hasDashaAccess(userId, k), false);
  // Retry after failure: a later genuine capture on the same order succeeds.
  adapter.payments.set("pay_retry", captured("pay_retry", oid));
  await confirmRechargeOrder(userId, { orderId: order.id, razorpayOrderId: oid, razorpayPaymentId: "pay_retry", razorpaySignature: sign(oid, "pay_retry") });
  assert.equal(await hasDashaAccess(userId, k), true);
});

test("entitlement is private to the buyer and to the paid profile", { skip }, async () => {
  const buyer = await makeUser(ctx, "d-buyer");
  const other = await makeUser(ctx, "d-other");
  const k = key("p-scope");
  const { order } = await createDashaOrder(buyer, k);
  adapter.payments.set("pay_s", captured("pay_s", order.providerOrderId!));
  // Another user cannot confirm the buyer's order.
  await assert.rejects(() => confirmRechargeOrder(other, { orderId: order.id, razorpayOrderId: order.providerOrderId!, razorpayPaymentId: "pay_s", razorpaySignature: sign(order.providerOrderId!, "pay_s") }), /Unauthorized/i);
  await confirmRechargeOrder(buyer, { orderId: order.id, razorpayOrderId: order.providerOrderId!, razorpayPaymentId: "pay_s", razorpaySignature: sign(order.providerOrderId!, "pay_s") });
  assert.equal(await hasDashaAccess(buyer, k), true);
  assert.equal(await hasDashaAccess(other, k), false, "another user");
  assert.equal(await hasDashaAccess(buyer, key("p-scope-edited")), false, "changed / different birth profile needs its own unlock");
});
