// Run with: npm run test:db:run -- src/__tests__/subscriptions/adminOrders.node-test.ts
//
// What the team can do with orders and parcels. Real HTTP, real admin access checks, real Postgres. Synthetic people only.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { skip } from "../financial/helpers.js";
import { FakeRazorpay } from "./fakeRazorpay.js";
import { makeUser, paidOrder, wipe } from "./fixtures.js";

const DOM = "@admin-orders-test.example";
const A = "/api/admin/subscriptions/orders";
let prisma: any;
let server: Server;
let base = "";
let rzp: FakeRazorpay;
let setProvider: (p: any) => void;
let pay: typeof import("../../modules/subscriptions/payment.finalize.js");
let owner: { id: string; token: string }, staff: typeof owner, alice: typeof owner;
let id = "";

async function call(method: string, path: string, body?: unknown, who: { token: string } | null = owner) {
  const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(who ? { Authorization: `Bearer ${who.token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* csv */ }
  return { status: res.status, text, headers: res.headers, data: json?.data, code: json?.data?.code, fields: json?.data?.fields ?? {}, message: json?.message };
}
const read = async (order = id) => (await call("GET", `${A}/${order}`)).data;
const list = async (q = "") => (await call("GET", `${A}?${q}`)).data;
/** A parcel change with the revision that is current now. */
const act = async (path: string, body: object = {}, method = "POST") => call(method, `${A}/${id}/${path}`, { revision: (await read()).gift.revision, ...body });
const move = (to: string, extra: object = {}) => act("fulfilment", { to, ...extra });
const audits = (action?: string) => prisma.adminAuditLog.findMany({ where: { entityType: "subscription_order", entityId: id, ...(action ? { action } : { action: { not: "subscription_order.view" } }) }, orderBy: { createdAt: "asc" } });
const parcel = () => prisma.giftOrder.findUnique({ where: { orderId: id }, include: { items: { orderBy: { sortOrder: "asc" } } } });
const mine = (method: string, path: string, body?: unknown) => call(method, `/api/subscriptions/orders/${id}/gifts${path}`, body, alice);

const place = { name: "Pune", admin1: "Maharashtra", country: "India", latitude: 18.52, longitude: 73.86, timezone: "Asia/Kolkata" };
const person = (name: string) => ({ name, relationship: "Father", dateOfBirth: "1960-05-06", birthTime: null, birthTimeUnknown: true, birthPlace: place });
const shipping = { name: "Asha Rao", phone: "9876543210", line1: "12 Test Street", line2: "", landmark: "", pincode: "411001", city: "Pune", state: "Maharashtra" };
async function confirmed(members = 2, over: object = {}) {
  await mine("PATCH", "", { revision: (await mine("GET", "")).data.gift.revision, shipping: { ...shipping, ...over }, subscriber: { name: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place } });
  for (let i = 0; i < members; i++) await mine("POST", "/family", person(`Person ${i}`));
  const { gift } = (await mine("GET", "")).data;
  const r = await mine("POST", "/submit", { revision: gift.revision, kundaliCount: gift.members.length, familyConsent: true, acceptFewer: true });
  assert.equal(r.status, 200, r.message);
}
async function good<T extends { status: number; message?: string }>(r: Promise<T>): Promise<T> { const x = await r; assert.ok(x.status < 300, `${x.status} ${x.message}`); return x; }
async function prepared() {
  for (const i of (await read()).gift.items) await good(act(`items/${i.id}`, { prepared: i.needed }, "PATCH"));
}
const COURIER = { courier: "Test Courier", trackingNumber: "TC123456789", trackingUrl: "https://track.example.com/TC123456789" };
async function to(stage: "checked" | "preparing" | "ready" | "sent") {
  await confirmed();
  await good(act("details/verify")); if (stage === "checked") return;
  await good(move("PREPARING")); if (stage === "preparing") return;
  await prepared(); await good(move("READY")); if (stage === "ready") return;
  await good(move("SHIPPED", COURIER));
}
const mainPay = async () => (await prisma.subscriptionOrder.findUnique({ where: { id }, include: { payments: true } })).payments.find((p: any) => !p.duplicateOfId);
let refunds = 0;
const refund = async (status: string, amountPaise = 49900, refundId = `rfnd_adm${++refunds}_${Date.now()}`, kind: "REFUND" | "DISPUTE" = "REFUND", paymentId?: string) => {
  const p = paymentId ?? (await mainPay()).providerPaymentId;
  await prisma.$transaction((tx: any) => pay.recordRefund(tx, { kind, id: refundId, paymentId: p, amountPaise, status }));
  return refundId;
};

before(async () => {
  if (skip) return;
  delete process.env.MAIN_ADMIN_EMAIL;
  prisma = (await import("../../../prisma.js")).default;
  pay = await import("../../modules/subscriptions/payment.finalize.js");
  ({ setPaymentProviderForTest: setProvider } = await import("../../modules/payment/payment.provider.js") as any);
  const { default: adminRoutes } = await import("../../modules/admin/admin.route.js");
  const { createSubscriptionsRouter } = await import("../../modules/subscriptions/subscriptions.route.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  owner = await makeUser(prisma, `owner${DOM}`, "SUPERADMIN");
  staff = await makeUser(prisma, `staff${DOM}`, "ADMIN");
  alice = await makeUser(prisma, `alice${DOM}`);
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  app.use("/api/subscriptions", createSubscriptionsRouter({ createLimit: 1000, perMinute: 10_000 }));
  app.use((err: any, req: any, res: any, next: any) => { const orig = console.error; console.error = () => {}; errorHandler(err, req, res, next).finally(() => { console.error = orig; }); });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  if (skip) return;
  await wipe(prisma, DOM);
  await prisma.adminAuditLog.deleteMany({ where: { entityType: "subscription_order" } });
  rzp = new FakeRazorpay();
  setProvider(rzp);
  ({ id } = await paidOrder(prisma, alice.id));
});
after(async () => {
  if (skip) return;
  server?.close();
  setProvider(null);
  await wipe(prisma, DOM);
  await prisma.adminAuditLog.deleteMany({ where: { entityType: "subscription_order" } });
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  await prisma.$disconnect();
});

test("only the main admin can open or change orders", { skip }, async () => {
  const item = (await read()).gift.items[0].id;
  const routes: [string, string][] = [["GET", ""], ["GET", "/export?stage=READY"], ["GET", `/${id}`], ["POST", `/${id}/check-payment`], ["POST", `/${id}/close-flag`], ["POST", `/${id}/details/verify`], ["POST", `/${id}/details/clarify`], ["POST", `/${id}/details/reopen`], ["POST", `/${id}/fulfilment`], ["PATCH", `/${id}/shipment`], ["PATCH", `/${id}/items/${item}`], ["POST", `/${id}/notes`], ["POST", `/${id}/emails/x/retry`]];
  for (const [m, p] of routes) {
    const body = m === "GET" ? undefined : { revision: 1 };
    assert.equal((await call(m, A + p, body, null)).status, 401, `anonymous ${m} ${p}`);
    assert.equal((await call(m, A + p, body, alice)).status, 403, `customer ${m} ${p}`);
    assert.equal((await call(m, A + p, body, staff)).status, 403, `old admin ${m} ${p}`);
  }
  assert.equal((await call("GET", `${A}/nope`)).status, 404);
});

test("the whole way: checked, preparing, ready, sent, delivered, with one audit row each", { skip }, async () => {
  assert.deepEqual((await read()).gift.actions, ["clarify"], "nothing to approve before the customer confirms");
  await to("sent");
  let g = (await read()).gift;
  assert.deepEqual([g.stage, g.shipment.courier, g.shipment.trackingNumber, g.shipment.trackingUrl, !!g.shipment.shippedAt], ["SENT", COURIER.courier, COURIER.trackingNumber, COURIER.trackingUrl, true]);
  await good(move("DELIVERED"));
  g = (await read()).gift;
  assert.deepEqual([g.stage, !!g.shipment.deliveredAt], ["DELIVERED", true]);
  const rows = await audits();
  assert.deepEqual(rows.map((r: any) => r.action.replace("subscription_order.", "")), ["details_verified", "preparing", "item_prepared", "item_prepared", "item_prepared", "item_prepared", "ready", "shipped", "delivered"]);
  assert.ok(!JSON.stringify(rows).match(/Pune|Asha|Person 0|1960|Test Street|TC123/), "the audit log holds no personal details");
});

test("A1: steps cannot be skipped or taken from the wrong place, and a refused step changes and records nothing", { skip }, async () => {
  const refused = async (steps: string[]) => { for (const s of steps) { const r = await move(s, { ...COURIER, note: "Test note" }); assert.deepEqual([r.status, r.code], [409, "NOT_ALLOWED_NOW"], s); } };
  const ALL = ["PREPARING", "READY", "SHIPPED", "DELIVERED", "EXCEPTION", "RETURNED"];
  await refused(ALL);
  await confirmed();
  await refused(ALL); // confirmed by the customer, but nobody has checked it
  assert.equal((await audits()).length, 0);
  await good(act("details/verify"));
  await refused(ALL.slice(1));
  await good(move("PREPARING"));
  await refused(["PREPARING", "READY", "SHIPPED", "DELIVERED", "EXCEPTION", "RETURNED"]); // READY: nothing is counted yet
  await prepared(); await good(move("READY"));
  await refused(["READY", "DELIVERED", "EXCEPTION", "RETURNED"]);
  await good(move("SHIPPED", COURIER));
  await refused(["PREPARING", "READY", "SHIPPED"]);
  for (const bad of ["CANCELLED", "AWAITING_DETAILS", "anything", undefined]) assert.equal((await act("fulfilment", { to: bad })).status, 400, String(bad));
});

test("problems and returns: a reason is needed, and a returned parcel can be sent again", { skip }, async () => {
  await to("sent");
  assert.deepEqual(Object.keys((await move("EXCEPTION")).fields), ["note"]);
  await good(move("EXCEPTION", { note: "Courier could not find the house" }));
  assert.equal((await mine("GET", "")).data.gift.status, "DELAYED");
  await good(move("SHIPPED"));
  assert.equal((await read()).gift.shipment.trackingNumber, COURIER.trackingNumber, "still the same parcel");
  await good(move("RETURNED", { note: "Nobody at home" }));
  await good(move("READY"));
  assert.equal((await read()).gift.shipment, null);
  assert.deepEqual(Object.keys((await move("SHIPPED")).fields), ["courier", "trackingNumber"], "a new parcel needs new tracking");
  assert.deepEqual((await read()).notes.map((n: any) => n.body), ["Returned: Nobody at home", "Problem: Courier could not find the house"]);
});

test("tracking: what is stored is a real web address, and a typing mistake can be corrected after sending", { skip }, async () => {
  await to("ready");
  for (const trackingUrl of ["javascript:alert(1)", "data:text/html,x", "/local", "track.example.com"]) assert.deepEqual(Object.keys((await move("SHIPPED", { ...COURIER, trackingUrl })).fields), ["trackingUrl"], trackingUrl);
  await good(move("SHIPPED", { ...COURIER, trackingUrl: "" }));
  const { shippedAt } = (await read()).gift.shipment;
  await good(act("shipment", { ...COURIER, trackingNumber: "TC999" }, "PATCH"));
  assert.deepEqual([(await read()).gift.shipment.trackingNumber, (await read()).gift.shipment.shippedAt], ["TC999", shippedAt]);
  const seen = (await mine("GET", "")).data.gift;
  assert.deepEqual(seen.shipment, { courier: COURIER.courier, trackingNumber: "TC999", trackingUrl: COURIER.trackingUrl });
});

test("A3: the prepared count is between nothing and what was confirmed, and only while preparing", { skip }, async () => {
  await to("checked");
  const kundali = (await read()).gift.items.find((i: any) => i.requirement === "FAMILY_BIRTH");
  assert.deepEqual([kundali.quantity, kundali.needed, kundali.prepared], [5, 2, 0]);
  const count = (prepared: unknown) => act(`items/${kundali.id}`, { prepared }, "PATCH");
  assert.equal((await count(1)).code, "NOT_ALLOWED_NOW");
  await good(move("PREPARING"));
  for (const n of [3, -1, 1.5, "2", null]) assert.deepEqual(Object.keys((await count(n)).fields), ["prepared"], String(n));
  await good(count(2)); await good(count(1));
  assert.equal((await read()).gift.items.find((i: any) => i.id === kundali.id).prepared, 1);
  const other = await paidOrder(prisma, alice.id);
  assert.equal((await act(`items/${(await read(other.id)).gift.items[0].id}`, { prepared: 1 }, "PATCH")).status, 404, "an item of another parcel");
  await assert.rejects(prisma.giftOrderItem.update({ where: { id: kundali.id }, data: { preparedCount: 6 } }), "the database refuses more than were bought");
});

test("what the admin approves is what they saw: a change by the customer meanwhile is refused", { skip }, async () => {
  await confirmed();
  const { revision } = (await read()).gift;
  await mine("POST", "/reopen");
  await mine("PATCH", "", { revision: revision + 1, shipping: { ...shipping, line1: "Another Street" } });
  await mine("POST", "/submit", { revision: revision + 2, kundaliCount: 2, familyConsent: true, acceptFewer: true });
  const late = await call("POST", `${A}/${id}/details/verify`, { revision });
  assert.deepEqual([late.status, late.code], [409, "STALE_REVISION"]);
  assert.equal((await parcel()).formStatus, "SUBMITTED");
  assert.equal((await call("POST", `${A}/${id}/details/verify`, {})).status, 400, "the revision is required");
});

test("two operators at once: one step, one audit row", { skip }, async () => {
  await to("checked");
  const { revision } = (await read()).gift;
  const rs = await Promise.all([1, 2].map(() => call("POST", `${A}/${id}/fulfilment`, { revision, to: "PREPARING" })));
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await audits("subscription_order.preparing")).length, 1);
});

test("asking the customer: they see the question, answer it, and the team checks again", { skip }, async () => {
  await confirmed();
  assert.deepEqual(Object.keys((await act("details/clarify", { message: " " })).fields), ["message"]);
  await good(act("details/clarify", { message: "Is the house number right?" }));
  let g = (await mine("GET", "")).data.gift;
  assert.deepEqual([g.status, g.editable, g.clarification], ["NEEDS_CLARIFICATION", true, "Is the house number right?"]);
  assert.equal((await act("details/verify")).code, "NOT_ALLOWED_NOW");
  await mine("POST", "/submit", { revision: g.revision, kundaliCount: 2, familyConsent: true, acceptFewer: true });
  g = (await read()).gift;
  assert.deepEqual([g.stage, g.clarification], ["TO_CHECK", null]);
  assert.deepEqual((await read()).notes.map((n: any) => n.body), ["Asked the customer: Is the house number right?"], "the question is kept after it is answered");
  assert.ok(!JSON.stringify(await audits()).includes("house number"));
});

test("G5: reopening after preparation started lets the customer edit, is audited, and personal gifts count as not made", { skip }, async () => {
  await to("ready");
  assert.equal((await mine("POST", "/reopen")).code, "DETAILS_LOCKED");
  await good(act("details/reopen", { message: "Please check your father's birth date" }));
  assert.equal((await audits("subscription_order.details_reopened")).length, 1);
  const g = (await parcel());
  assert.deepEqual([g.fulfilmentStatus, g.formStatus, g.items.map((i: any) => i.preparedCount)], ["AWAITING_DETAILS", "NEEDS_CLARIFICATION", [1, 0, 0, 1]]);
  const seen = (await mine("GET", "")).data.gift;
  assert.equal(seen.editable, true);
  assert.equal((await mine("DELETE", `/family/${seen.members[0].id}`)).status, 200);
  await prisma.giftOrder.update({ where: { orderId: id }, data: { fulfilmentStatus: "SHIPPED" } });
  assert.equal((await act("details/reopen", { message: "Too late" })).code, "NOT_ALLOWED_NOW");
});

test("a pending refund, a partial refund or a dispute holds the parcel back until it is settled", { skip }, async () => {
  await to("ready");
  const held = async (why: string) => { const r = await move("SHIPPED", COURIER); assert.deepEqual([r.status, r.code], [409, "SENDING_HELD"], why); assert.equal((await read()).gift.held !== null, true, why); };
  const a = await refund("created", 10000); await held("pending");
  await refund("failed", 10000, a);
  assert.equal((await read()).gift.held, null, "a failed refund releases it");
  await refund("processed", 10000); await held("partial");
  await good(call("POST", `${A}/${id}/close-flag`, { reason: "PARTIAL_REFUND", note: "Agreed discount with the customer" }));
  assert.equal((await read()).gift.held, null);
  await refund("open", 49900, "disp_adm1", "DISPUTE"); await held("dispute");
  await refund("won", 49900, "disp_adm1", "DISPUTE");
  assert.equal((await move("SHIPPED", COURIER)).status, 200);
});

test("a full refund cancels a parcel that has not left, and then nothing can be done with it", { skip }, async () => {
  await to("ready");
  await refund("processed");
  const o = await read();
  assert.deepEqual([o.state, o.gift.stage, o.gift.actions], ["REFUNDED", "CANCELLED", []]);
  for (const r of [await move("SHIPPED", COURIER), await act("details/reopen", { message: "Test" }), await act("shipment", COURIER, "PATCH")]) assert.deepEqual([r.status, r.code], [409, "NOT_ALLOWED_NOW"]);
});

test("a refund that lands while the parcel is being sent: never both", { skip }, async () => {
  await to("ready");
  const { revision } = (await read()).gift;
  const [sent] = await Promise.all([call("POST", `${A}/${id}/fulfilment`, { revision, to: "SHIPPED", ...COURIER }), refund("processed")]);
  const o = await read();
  if (sent.status === 200) assert.deepEqual([o.gift.stage, o.review.reason], ["SENT", "REFUND_AFTER_DISPATCH"]);
  else assert.equal(o.gift.stage, "CANCELLED");
});

test("closing a flag: needs a note, shows the next one, and returns only for something new", { skip }, async () => {
  const p = await mainPay();
  const extra = (pid: string) => prisma.$transaction((tx: any) => pay.recordPayment(tx, p.id, { id: pid, providerOrderId: p.providerOrderId, amountPaise: 49900, currency: "INR", status: "captured" }));
  await extra("pay_admx1"); await refund("processed", 1000);
  assert.equal((await read()).review.reason, "DUPLICATE_PAYMENT");
  const close = (reason: string, note = "Settled by bank transfer") => call("POST", `${A}/${id}/close-flag`, { reason, note });
  assert.deepEqual(Object.keys((await close("DUPLICATE_PAYMENT", " ")).fields), ["note"]);
  assert.equal((await close("DISPUTE")).code, "NOT_ALLOWED_NOW", "only the flag that is shown");
  await good(close("DUPLICATE_PAYMENT"));
  assert.equal((await read()).review.reason, "PARTIAL_REFUND", "the one behind it appears");
  assert.equal((await call("GET", `/api/subscriptions/orders/${id}`, undefined, alice)).data.order.extraPaymentUnderReview, false);
  await good(close("PARTIAL_REFUND"));
  assert.equal((await read()).review, null);
  await extra("pay_admx1");
  assert.equal((await read()).review, null, "the same payment again is not news");
  await extra("pay_admx2");
  assert.equal((await read()).review.reason, "DUPLICATE_PAYMENT");
  assert.deepEqual((await read()).notes.at(-1).body, "Closed flag (extra payment): Settled by bank transfer");
});

test("a wrong amount stays flagged until closed, and the same report does not bring it back", { skip }, async () => {
  const p = await mainPay();
  const wrong = () => prisma.$transaction((tx: any) => pay.recordPayment(tx, p.id, { id: "pay_admwrong", providerOrderId: p.providerOrderId, amountPaise: 100, currency: "INR", status: "captured" }));
  await wrong();
  assert.equal((await read()).review.reason, "PAYMENT_MISMATCH");
  await good(call("POST", `${A}/${id}/close-flag`, { reason: "PAYMENT_MISMATCH", note: "Returned in the Razorpay Dashboard" }));
  await wrong();
  assert.equal((await read()).review, null);
});

/** An unpaid order that Razorpay knows about. */
async function unpaid() {
  const { v } = await paidOrder(prisma, alice.id);
  const o = await prisma.subscriptionOrder.create({
    data: { orderNumber: `MB-U${Date.now()}`, userId: alice.id, offerId: v.offerId, offerVersionId: v.id, amountPaise: 49900, contactName: "Late Payer", contactEmail: "late@example.com", contactPhone: "9876543211", snapshot: { title: "Test offer", purchaseLimit: 5, plan: { name: "Yearly", durationDays: 365 }, gifts: [] }, termsAcceptedAt: new Date(), idempotencyKey: `u${Date.now()}`, checkoutExpiresAt: new Date(), reviewReason: "CHECK_FAILED",
      payments: { create: { userId: alice.id, amountPaise: 49900, provider: "RAZORPAY", purpose: "SUBSCRIPTION_OFFER", status: "CREATED", providerOrderId: `order_adm${Date.now()}` } } },
    include: { payments: true },
  });
  return { id: o.id as string, rzpOrder: o.payments[0].providerOrderId as string };
}
test("two payments that cannot be placed are both listed, and a failed check does not hide them", { skip }, async () => {
  const u = await unpaid();
  const p = await prisma.paymentOrder.findFirst({ where: { subscriptionOrderId: u.id } });
  const wrong = (pid: string, amountPaise: number) => prisma.$transaction((tx: any) => pay.recordPayment(tx, p.id, { id: pid, providerOrderId: u.rzpOrder, amountPaise, currency: "INR", status: "captured" }));
  await wrong("pay_admw1", 100); await wrong("pay_admw2", 200); await wrong("pay_admw1", 100);
  const both = (await read(u.id)).review;
  assert.deepEqual([both.reason, both.detail.split("\n").length, both.detail.includes("pay_admw1"), both.detail.includes("pay_admw2")], ["PAYMENT_MISMATCH", 2, true, true]);
  rzp.down = true;
  const { workOnOrder } = await import("../../modules/subscriptions/payment.check.js");
  await prisma.subscriptionOrder.update({ where: { id: u.id }, data: { nextCheckAt: new Date(0), checkAttempts: 50 } }); // the last try on the timetable
  await workOnOrder(u.id);
  assert.deepEqual((await read(u.id)).review, both);
  await good(call("POST", `${A}/${u.id}/close-flag`, { reason: "PAYMENT_MISMATCH", note: "Both returned" }));
  await wrong("pay_admw2", 200);
  assert.equal((await read(u.id)).review, null, "each was settled");
});

test("checking a payment asks Razorpay and believes only its answer", { skip }, async () => {
  const u = await unpaid();
  const check = () => call("POST", `${A}/${u.id}/check-payment`, { state: "PAID", status: "captured", amountPaise: 1 });
  rzp.down = true;
  assert.equal((await good(check())).data.answer, "unknown");
  assert.deepEqual([(await read(u.id)).state === "ACTIVE", (await read(u.id)).review.reason], [false, "CHECK_FAILED"]);
  rzp.down = false;
  assert.equal((await good(check())).data.answer, "none");
  assert.equal((await read(u.id)).review, null, "we could ask, so that flag is over");
  rzp.payments.push({ id: `pay_adm${Date.now()}`, providerOrderId: u.rzpOrder, amountPaise: 49900, currency: "INR", status: "captured", captured: true } as any);
  const r = await good(check());
  assert.deepEqual([r.data.answer, r.data.order.state, !!r.data.order.subscription], ["paid", "ACTIVE", true]);
  await good(check());
  assert.equal(await prisma.userSubscription.count({ where: { orderId: u.id } }), 1);
  assert.equal(await prisma.adminAuditLog.count({ where: { entityId: u.id, action: "subscription_order.payment_checked" } }), 4);
});

test("A2: the list has what is needed to work, and no address or birth details", { skip }, async () => {
  await confirmed();
  const d = await list();
  assert.deepEqual(Object.keys(d).sort(), ["attention", "emailStatus", "failedEmails", "items", "page", "pageSize", "stages", "total", "totalPages", "unmatchedEvents"]);
  const row = d.items.find((o: any) => o.id === id);
  assert.deepEqual(Object.keys(row).sort(), ["amountPaise", "createdAt", "customer", "gift", "id", "offerTitle", "orderNumber", "paidAt", "review", "state", "subscription"]);
  assert.deepEqual(row.gift, { stage: "TO_CHECK", items: [{ title: "Jap Meter", quantity: 1 }, { title: "Horoscope Bracelet", quantity: 1 }, { title: "Printed Kundali", quantity: 5 }, { title: "Shri Yantra", quantity: 1 }], family: { added: 2, max: 5 }, courier: null, trackingNumber: null, updatedAt: row.gift.updatedAt });
  assert.deepEqual(row.customer, { name: "Test Buyer", email: "buyer@example.com", phone: "9876543210" });
  assert.ok(!JSON.stringify(d).match(/Pune|411001|Test Street|Person 0|1960|1990-02-03/));
});

test("search, filters, order and pages", { skip }, async () => {
  const first = id;
  await to("sent");
  const u = await unpaid();
  const ids = async (q: string) => (await list(q)).items.map((o: any) => o.id);
  const { orderNumber } = await read(first);
  assert.deepEqual(await ids(`q=${orderNumber.toLowerCase()}`), [first]);
  assert.deepEqual(await ids("q=TC123456"), [first], "by tracking number");
  assert.deepEqual(await ids("q=late%20payer"), [u.id]);
  assert.deepEqual(await ids("q=98765%2043211"), [u.id], "a phone number typed with a space");
  assert.deepEqual(await ids("q=%25"), [], "a percent sign is only a character");
  assert.deepEqual(await ids("stage=SENT"), [first]);
  assert.deepEqual(await ids("payment=UNPAID"), [u.id]);
  assert.deepEqual(await ids("attention=1"), [u.id]);
  assert.equal((await list("payment=PAID")).total, 2);
  const [a, b] = [await list("pageSize=2&page=1&sort=oldest"), await list("pageSize=2&page=2&sort=oldest")];
  assert.deepEqual([a.items[0].id, a.items.length, b.items.length, a.totalPages, b.items[0].id], [first, 2, 1, 2, u.id]);
  assert.deepEqual([a.stages.SENT, a.stages.WAITING, a.attention], [1, 1, 1]);
  for (const bad of ["stage=nope", "payment=x", "sort=x"]) assert.equal((await call("GET", `${A}?${bad}`)).status, 400, bad);
});

test("the order page has everything for the work, from the purchase itself, and opening it is recorded once", { skip }, async () => {
  await confirmed();
  await prisma.promotionalOfferVersion.updateMany({ data: { title: "Changed offer", pricePaise: 100 } });
  const o = await read(); await read();
  assert.deepEqual([o.amountPaise, o.offer.title, o.offer.plan.name], [49900, "Test offer", "Yearly"]);
  assert.deepEqual([o.gift.members.length, o.gift.members[0].birthTimeUnknown, o.gift.subscriber.birthTime, o.gift.shipping.line1, o.gift.requestedKundalis, !!o.gift.familyConsentAt], [2, true, "06:30", "12 Test Street", 2, true]);
  assert.deepEqual([o.payments.length, o.payments[0].isExtra, o.payments[0].refunds], [1, false, []]);
  assert.deepEqual(o.emails.map((e: any) => [e.type, e.state]).sort(), [["DETAILS_RECEIVED", "PENDING"], ["GIFT_REMINDER", "CANCELLED"], ["SUBSCRIPTION_ACTIVE", "PENDING"]]);
  assert.equal((await audits("subscription_order.view")).length, 1);
});

test("notes stay inside the team", { skip }, async () => {
  assert.equal((await call("POST", `${A}/${id}/notes`, { body: "  " })).status, 400);
  const r = await good(call("POST", `${A}/${id}/notes`, { body: "Customer called\nabout delivery" }));
  assert.deepEqual([r.data.notes[0].body, r.data.notes[0].authorEmail], ["Customer called\nabout delivery", `owner${DOM}`]);
  assert.ok(!JSON.stringify([(await mine("GET", "")).data, (await call("GET", "/api/subscriptions/gifts", undefined, alice)).data]).includes("Customer called"));
  assert.ok(!JSON.stringify(await audits()).includes("Customer called"));
});

test("A4: the export is for one stage, has no birth details, defuses formulas, and is recorded", { skip }, async () => {
  await confirmed(2, { name: '=HYPERLINK("http://evil.example","x")', line1: "+12 Street, near \"Park\"" });
  await good(act("details/verify"));
  const r = await call("GET", `${A}/export?stage=TO_PREPARE`);
  assert.deepEqual([r.status, r.headers.get("content-type")], [200, "text/csv; charset=utf-8"]);
  const lines = r.text.trim().split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes(`"'=HYPERLINK(""http://evil.example"",""x"")"`), lines[1]);
  assert.ok(lines[1].includes(`"'+12 Street, near ""Park"""`));
  assert.ok(lines[1].includes("2 x Printed Kundali"), "the confirmed number, not the bought one");
  assert.ok(!r.text.match(/Person 0|1960|1990-02-03/));
  assert.equal((await call("GET", `${A}/export`)).status, 400, "never everything at once");
  const [row] = await prisma.adminAuditLog.findMany({ where: { action: "subscription_order.export" } });
  assert.match(row.summary, /1 order/);
});
