// Run with: npm run test:db:run -- src/__tests__/subscriptions/emails.node-test.ts
//
// Which emails an order causes, and how they are sent. Real HTTP, real Postgres, a pretend mailbox. Nothing leaves this machine.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { skip } from "../financial/helpers.js";
import { FakeRazorpay } from "./fakeRazorpay.js";
import { makeUser, paidOrder, wipe } from "./fixtures.js";
import type { OutgoingEmail, SendResult } from "../../modules/subscriptions/email.sender.js";

const DOM = "@emails-test.example";
const HOUR = 3_600_000;
let prisma: any;
let server: Server;
let base = "";
let sender: typeof import("../../modules/subscriptions/email.sender.js");
let worker: typeof import("../../modules/subscriptions/subscription.worker.js");
let pay: typeof import("../../modules/subscriptions/payment.finalize.js");
let owner: { id: string; token: string }, alice: typeof owner;
let id = "";
let box: OutgoingEmail[] = [];
let answer: (m: OutgoingEmail) => SendResult | Promise<SendResult>;
const ok = (): SendResult => ({ kind: "sent", id: `re_${box.length}` });
const down: SendResult = { kind: "retry", error: "no_answer", maybeSent: true, stop: true };

async function call(method: string, path: string, body?: unknown, who = owner) {
  const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${who.token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json: any = await res.json().catch(() => null);
  return { status: res.status, data: json?.data, code: json?.data?.code, message: json?.message };
}
const A = "/api/admin/subscriptions/orders";
const read = async () => (await call("GET", `${A}/${id}`)).data;
const good = async (r: ReturnType<typeof call>) => { const x = await r; assert.ok(x.status < 300, `${x.status} ${x.message}`); return x; };
const act = async (path: string, body: object = {}, method = "POST") => good(call(method, `${A}/${id}/${path}`, { revision: (await read()).gift.revision, ...body }));
const move = (to: string, extra: object = {}) => act("fulfilment", { to, ...extra });
const gifts = (method: string, path: string, body?: unknown) => good(call(method, `/api/subscriptions/orders/${id}/gifts${path}`, body, alice));

const place = { name: "Pune", admin1: "Maharashtra", country: "India", latitude: 18.52, longitude: 73.86, timezone: "Asia/Kolkata" };
async function confirm() {
  const { gift } = (await gifts("GET", "")).data;
  await gifts("PATCH", "", { revision: gift.revision, shipping: { name: "Asha Rao", phone: "9876543210", line1: "12 Test Street", line2: "", landmark: "", pincode: "411001", city: "Pune", state: "Maharashtra" }, subscriber: { name: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place } });
  if (!gift.members.length) await gifts("POST", "/family", { name: "Ravi Rao", relationship: "Father", dateOfBirth: "1960-05-06", birthTime: null, birthTimeUnknown: true, birthPlace: place });
  await gifts("POST", "/submit", { revision: (await gifts("GET", "")).data.gift.revision, kundaliCount: 1, familyConsent: true, acceptFewer: true });
}
const COURIER = { courier: "Test Courier", trackingNumber: "TC123456789", trackingUrl: "https://track.example.com/TC123456789" };
async function ready() {
  await confirm(); await act("details/verify"); await move("PREPARING");
  for (const i of (await read()).gift.items) await act(`items/${i.id}`, { prepared: i.needed }, "PATCH");
  await move("READY");
}
const rows = () => prisma.emailOutbox.findMany({ where: { orderId: id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
const row = async (type: string) => (await rows()).filter((e: any) => e.type === type).at(-1);
const states = async (type: string) => (await rows()).filter((e: any) => e.type === type).map((e: any) => e.state);
const makeDue = (type?: string) => prisma.emailOutbox.updateMany({ where: { state: "PENDING", ...(type ? { type } : {}) }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
/** Everything that waits becomes due, then one pass of the real worker. Returns the subjects sent, without the order number. */
async function pass(type?: string) { await makeDue(type); const from = box.length; await worker.runPass(); return box.slice(from).map((m) => m.subject.replace(/ \(.*/, "")); }
/** One pass for what is due by itself. */
async function passNow() { const from = box.length; await worker.runPass(); return box.slice(from).map((m) => m.subject.replace(/ \(.*/, "")); }
let refunds = 0;
async function refund(status: string, amountPaise = 49900, key = `rfnd_em${++refunds}_${Date.now()}`) {
  const p = await prisma.paymentOrder.findFirst({ where: { subscriptionOrderId: id, duplicateOfId: null } });
  await prisma.$transaction((tx: any) => pay.recordRefund(tx, { kind: "REFUND", id: key, paymentId: p.providerPaymentId, amountPaise, status }));
  return key;
}
const quietly = async <T>(fn: () => Promise<T>) => { const w = console.warn, e = console.error; console.warn = console.error = () => {}; try { return await fn(); } finally { console.warn = w; console.error = e; } };

before(async () => {
  if (skip) return;
  delete process.env.MAIN_ADMIN_EMAIL;
  process.env.FRONTEND_URL = "https://shop.example";
  prisma = (await import("../../../prisma.js")).default;
  sender = await import("../../modules/subscriptions/email.sender.js");
  worker = await import("../../modules/subscriptions/subscription.worker.js");
  pay = await import("../../modules/subscriptions/payment.finalize.js");
  const { setPaymentProviderForTest } = await import("../../modules/payment/payment.provider.js") as any;
  setPaymentProviderForTest(new FakeRazorpay());
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  owner = await makeUser(prisma, `owner${DOM}`, "SUPERADMIN");
  alice = await makeUser(prisma, `alice${DOM}`);
  const { createSubscriptionsRouter } = await import("../../modules/subscriptions/subscriptions.route.js");
  const { default: adminRoutes } = await import("../../modules/admin/admin.route.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  const app = express();
  app.use(express.json());
  app.use("/api/subscriptions", createSubscriptionsRouter());
  app.use("/api/admin", adminRoutes);
  app.use(errorHandler);
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  if (skip) return;
  await wipe(prisma, DOM);
  await prisma.emailOutbox.deleteMany();
  box = []; answer = ok;
  sender.setEmailSenderForTest(async (m) => { box.push(m); return answer(m); });
  id = (await paidOrder(prisma, alice.id)).id;
});
after(async () => {
  if (skip) return;
  sender.setEmailSenderForTest(null);
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  server.close();
  await prisma.$disconnect();
});

test("without a test mailbox, no test can send anything, and waiting emails do not keep the worker awake", { skip }, async () => {
  sender.setEmailSenderForTest(null);
  assert.equal(process.env.RESEND_API_KEY, "");
  assert.equal(sender.emailSender(), null);
  await makeDue();
  assert.deepEqual(await worker.runPass(), { worked: 0, nextDueAt: null });
  assert.deepEqual((await rows()).map((e: any) => [e.state, e.attempts]), [["PENDING", 0], ["PENDING", 0]]);
});

test("the confirmation goes to the address given at checkout, once, with the right order and link", { skip }, async () => {
  assert.deepEqual(await passNow(), ["Your purchase is confirmed"]);
  const [m] = box;
  const o = await read();
  assert.equal(m.to, "buyer@example.com");
  assert.ok(m.subject.includes(o.orderNumber));
  assert.ok(m.html.includes(`https://shop.example/dashboard/gifts/${id}`));
  const e = await row("SUBSCRIPTION_ACTIVE");
  assert.deepEqual([e.state, e.providerId, e.attempts, !!e.sentAt, e.nextAttemptAt], ["SENT", "re_1", 1, true, null]);
  assert.deepEqual(await passNow(), []);
});

test("E1: the same fact twice queues one email", { skip }, async () => {
  const { queueEmail } = await import("../../modules/subscriptions/email.queue.js");
  const o = await prisma.subscriptionOrder.findUnique({ where: { id } });
  await Promise.all([1, 2, 3].map(() => prisma.$transaction((tx: any) => queueEmail(tx, o, "SUBSCRIPTION_ACTIVE", id))));
  await refund("processed", 100, "rfnd_same"); await refund("processed", 100, "rfnd_same");
  assert.deepEqual([(await states("SUBSCRIPTION_ACTIVE")).length, (await states("REFUND")).length], [1, 1]);
});

test("E1: four workers at the same time send one email", { skip }, async () => {
  // While the row is held here, all four find it due and then wait to claim it, so they really do meet.
  let passes: Promise<unknown>;
  await prisma.$transaction(async (tx: any) => {
    await tx.$queryRaw`SELECT id FROM email_outbox WHERE order_id = ${id} AND type = 'SUBSCRIPTION_ACTIVE' FOR UPDATE`;
    passes = Promise.all([1, 2, 3, 4].map(() => worker.runPass()));
    await new Promise((r) => setTimeout(r, 400));
  });
  await passes!;
  assert.equal(box.length, 1);
});

test("E2: an outage is retried later and later with the same key, and the order does not notice", { skip }, async () => {
  answer = () => down;
  const waits: number[] = [];
  await quietly(async () => {
    for (let i = 0; i < 7; i++) {
      await makeDue("SUBSCRIPTION_ACTIVE");
      const t = Date.now();
      await worker.runPass();
      const e = await row("SUBSCRIPTION_ACTIVE");
      if (e.nextAttemptAt) waits.push(Math.round((e.nextAttemptAt.getTime() - t) / 60_000));
    }
  });
  assert.deepEqual(waits, [5, 5, 30, 120, 360, 720], "the first wait is the pause after an outage");
  const e = await row("SUBSCRIPTION_ACTIVE");
  assert.deepEqual([e.state, e.attempts, e.lastError, e.nextAttemptAt, box.length, new Set(box.map((m) => m.key)).size], ["FAILED", 7, "no_answer", null, 7, 1]);
  const o = await read();
  assert.deepEqual([o.state, o.review, o.gift.stage], ["ACTIVE", null, "WAITING"]);
});

test("an outage stops the pass, and the emails behind it wait without losing a try", { skip }, async () => {
  const second = (await paidOrder(prisma, alice.id)).id;
  answer = () => down;
  await quietly(() => worker.runPass());
  assert.equal(box.length, 1);
  const tries = await prisma.emailOutbox.findMany({ where: { type: "SUBSCRIPTION_ACTIVE" }, orderBy: { attempts: "asc" } });
  assert.deepEqual(tries.map((e: any) => [e.state, e.attempts, e.nextAttemptAt > new Date()]), [["PENDING", 0, true], ["PENDING", 1, true]]);
  answer = ok;
  await pass("SUBSCRIPTION_ACTIVE");
  assert.equal(box.length, 3);
  assert.ok(second);
});

test("an address that Resend refuses is not tried again, and does not hold up the others", { skip }, async () => {
  await prisma.emailOutbox.updateMany({ where: { orderId: id, type: "SUBSCRIPTION_ACTIVE" }, data: { nextAttemptAt: new Date(Date.now() - 5000) } });
  const bad = id;
  await paidOrder(prisma, alice.id);
  answer = () => (box.length === 1 ? { kind: "refused", error: "validation_error" } : ok());
  await quietly(() => worker.runPass());
  assert.equal(box.length, 2);
  const all = await prisma.emailOutbox.findMany({ where: { type: "SUBSCRIPTION_ACTIVE" } });
  assert.deepEqual(all.map((e: any) => [e.orderId === bad, e.state, e.lastError]).sort(), [[false, "SENT", null], [true, "FAILED", "validation_error"]]);
});

test("a lost answer: Resend says it already has this email, so it counts as sent and is not repeated", { skip }, async () => {
  answer = () => down;
  await quietly(() => worker.runPass());
  answer = () => ({ kind: "accepted" });
  await pass("SUBSCRIPTION_ACTIVE");
  assert.deepEqual(await states("SUBSCRIPTION_ACTIVE"), ["SENT"]);
  assert.deepEqual(await pass("SUBSCRIPTION_ACTIVE"), []);
});

test("an email that may have gone out more than 22 hours ago is not repeated by itself", { skip }, async () => {
  const old = new Date(Date.now() - 23 * HOUR);
  await prisma.emailOutbox.updateMany({ where: { orderId: id, type: "SUBSCRIPTION_ACTIVE" }, data: { attempts: 1, maybeSentSince: old, nextAttemptAt: old } });
  assert.deepEqual(await passNow(), []);
  const e = await row("SUBSCRIPTION_ACTIVE");
  assert.deepEqual([e.state, e.lastError], ["FAILED", "maybe_sent"]);
});

test("a clear refusal such as a full quota leaves no doubt, so a later try is safe whenever it comes", { skip }, async () => {
  answer = () => ({ kind: "retry", error: "daily_quota_exceeded", maybeSent: false, stop: true });
  await quietly(() => worker.runPass());
  const e = await row("SUBSCRIPTION_ACTIVE");
  assert.deepEqual([e.state, e.attempts, e.lastError, e.maybeSentSince], ["PENDING", 1, "daily_quota_exceeded", null]);
});

test("reminders: one after the other, at the agreed times, with a link, and then they stop", { skip }, async () => {
  const gap = async () => Math.round(((await row("GIFT_REMINDER")).nextAttemptAt.getTime() - Date.now()) / HOUR);
  assert.equal(await gap(), 24);
  await passNow();
  assert.deepEqual(await pass("GIFT_REMINDER"), ["Your gifts are waiting for your details"]);
  assert.ok(box.at(-1)!.text.includes(`https://shop.example/dashboard/gifts/${id}`));
  assert.equal(await gap(), 48);
  await pass("GIFT_REMINDER");
  assert.equal(await gap(), 96);
  await pass("GIFT_REMINDER");
  assert.deepEqual(await states("GIFT_REMINDER"), ["SENT", "SENT", "SENT"]);
});

test("E5: the times come from the setting, also for a purchase that is already waiting", { skip }, async () => {
  process.env.SUBSCRIPTION_REMINDER_HOURS = "24,30";
  try {
    await pass("GIFT_REMINDER");
    assert.equal(Math.round(((await row("GIFT_REMINDER")).nextAttemptAt.getTime() - Date.now()) / HOUR), 6);
    await pass("GIFT_REMINDER");
    assert.deepEqual(await states("GIFT_REMINDER"), ["SENT", "SENT"]);
  } finally { process.env.SUBSCRIPTION_REMINDER_HOURS = ""; }
});

test("E3: confirming stops the reminders, and changing the details again starts a new round", { skip }, async () => {
  await confirm();
  assert.deepEqual(await states("GIFT_REMINDER"), ["CANCELLED"]);
  assert.deepEqual(await pass(), ["Your purchase is confirmed", "We have your gift details"]);
  assert.match(box.at(-1)!.text, /Printed Kundalis: 1/);
  await gifts("POST", "/reopen", {});
  assert.deepEqual(await states("GIFT_REMINDER"), ["CANCELLED", "PENDING"]);
  assert.deepEqual(await pass(), ["Your gifts are waiting for your details"]);
});

test("confirming, changing and confirming again straight away gives one receipt", { skip }, async () => {
  await confirm(); await gifts("POST", "/reopen", {}); await confirm();
  assert.deepEqual(await states("DETAILS_RECEIVED"), ["CANCELLED", "PENDING"]);
});

test("a reminder that is still in the queue is dropped when it is no longer true", { skip }, async () => {
  await confirm();
  await prisma.emailOutbox.updateMany({ where: { orderId: id, type: "GIFT_REMINDER" }, data: { state: "PENDING" } }); // as if the change had not dropped it
  assert.ok(!(await pass()).includes("Your gifts are waiting for your details"));
  assert.deepEqual(await states("GIFT_REMINDER"), ["CANCELLED"]);
});

test("confirming while a reminder is going out: nothing follows it", { skip }, async () => {
  answer = async (m) => { if (m.subject.includes("waiting")) await confirm(); return ok(); };
  await pass("GIFT_REMINDER");
  assert.deepEqual(await states("GIFT_REMINDER"), ["SENT"]);
});

test("a question from the team: one email with the question, and reminders about it", { skip }, async () => {
  await confirm(); await pass();
  await act("details/clarify", { message: "Is the house number right?" });
  assert.deepEqual(await pass("DETAILS_QUESTION"), ["Please check your gift details"]);
  assert.match(box.at(-1)!.text, /Is the house number right\?/);
  assert.deepEqual(await pass("GIFT_REMINDER"), ["We still need your answer about your gifts"]);
  await act("details/clarify", { message: "And the pincode?" });
  assert.deepEqual(await states("DETAILS_QUESTION"), ["SENT", "PENDING"]);
});

test("the parcel: sent with tracking, corrected, delivered, and only the newest step", { skip }, async () => {
  await ready(); await pass();
  await move("SHIPPED", COURIER);
  await act("shipment", { ...COURIER, trackingNumber: "TC000" }, "PATCH"); // before the first email went out
  assert.deepEqual(await pass(), ["Your gifts are on their way"]);
  for (const part of ["Test Courier", "TC000", COURIER.trackingUrl]) assert.ok(box.at(-1)!.text.includes(part), part);
  await act("shipment", { ...COURIER, trackingNumber: "TC000" }, "PATCH");
  assert.deepEqual(await pass(), [], "nothing changed, so nothing to tell");
  await act("shipment", { ...COURIER, trackingNumber: "TC111" }, "PATCH");
  assert.deepEqual(await pass(), ["New tracking details for your gifts"]);
  await move("EXCEPTION", { note: "Secret team note" });
  await move("DELIVERED");
  assert.deepEqual(await pass(), ["Your gifts were delivered"]);
  assert.deepEqual(await states("PARCEL_PROBLEM"), ["CANCELLED"]);
});

test("a problem and a return are told without the team's note, and sending again tells it again", { skip }, async () => {
  await ready(); await move("SHIPPED", COURIER); await pass();
  await move("EXCEPTION", { note: "Secret team note" });
  assert.deepEqual(await pass(), ["There is a delay with your gifts"]);
  await move("RETURNED", { note: "Secret team note" });
  assert.deepEqual(await pass(), ["Your gifts came back to us"]);
  await move("READY"); await move("SHIPPED", { ...COURIER, trackingNumber: "TC222" });
  assert.deepEqual(await pass(), ["Your gifts are on their way"]);
  assert.match(box.at(-1)!.text, /TC222/);
  assert.ok(!box.some((m) => (m.html + m.text).includes("Secret")));
});

test("refund: only when it is processed, for the exact amount, and everything else stops", { skip }, async () => {
  const key = await refund("pending");
  assert.deepEqual(await states("REFUND"), []);
  await refund("processed", 49900, key);
  assert.deepEqual([await states("SUBSCRIPTION_ACTIVE"), await states("GIFT_REMINDER"), await states("REFUND")], [["CANCELLED"], ["CANCELLED"], ["PENDING"]], "dropped with the refund itself");
  assert.deepEqual(await pass(), ["Your refund of ₹499"]);
  assert.match(box[0].text, /subscription is cancelled and the gifts will not be sent/);
});

test("refund: a part, an extra payment, and one after the parcel has left never say that anything was cancelled", { skip }, async () => {
  const latest = () => box.filter((m) => m.subject.startsWith("Your refund")).at(-1)!.text;
  await refund("processed", 10000);
  assert.ok((await pass("REFUND")).includes("Your refund of ₹100"));
  await refund("processed", 39900);
  await pass("REFUND");
  assert.match(latest(), /₹399 of the ₹499/, "the second part is not the full amount");
  assert.match(latest(), /cancelled/, "but together they end the purchase");

  id = (await paidOrder(prisma, alice.id)).id;
  const main = await prisma.paymentOrder.findFirst({ where: { subscriptionOrderId: id } });
  await prisma.$transaction((tx: any) => pay.recordPayment(tx, main.id, { id: `pay_x_${id}`, providerOrderId: main.providerOrderId, amountPaise: 49900, currency: "INR", status: "captured" }));
  await prisma.$transaction((tx: any) => pay.recordRefund(tx, { kind: "REFUND", id: `rfnd_x_${id}`, paymentId: `pay_x_${id}`, amountPaise: 49900, status: "processed" }));
  await pass("REFUND");
  assert.match(latest(), /does not change your purchase/);

  await ready(); await move("SHIPPED", COURIER); await pass();
  await refund("processed");
  await pass("REFUND");
  assert.match(latest(), /full amount/);
  assert.doesNotMatch(latest(), /cancelled/);
});

test("paid above the limit: the customer hears that it is under review, never that it is active", { skip }, async () => {
  const first = await prisma.subscriptionOrder.findUnique({ where: { id } });
  const over = await prisma.subscriptionOrder.create({
    data: { orderNumber: `MB-OVER${Date.now()}`, userId: alice.id, offerId: first.offerId, offerVersionId: first.offerVersionId, amountPaise: 49900, contactName: "Test Buyer", contactEmail: "buyer@example.com", contactPhone: "9876543210", snapshot: first.snapshot, termsAcceptedAt: new Date(), idempotencyKey: `over-${Date.now()}`, checkoutExpiresAt: new Date(), paymentState: "PAID", paidAt: new Date(), activationState: "PENDING", payments: { create: { userId: alice.id, amountPaise: 49900, provider: "RAZORPAY", purpose: "SUBSCRIPTION_OFFER", status: "SUCCESS", providerPaymentId: `pay_over_${Date.now()}` } } },
  });
  await pay.allocateOrder(over.id);
  id = over.id;
  assert.deepEqual((await rows()).map((e: any) => e.type), ["PAYMENT_UNDER_REVIEW"]);
  assert.ok((await pass("PAYMENT_UNDER_REVIEW")).includes("We are checking your additional payment"));
});

test("activation that keeps failing: the customer hears that the payment is safe, unless it succeeds first", { skip }, async () => {
  const { workOnOrder } = await import("../../modules/subscriptions/payment.check.js");
  const { v } = await paidOrder(prisma, alice.id);
  const o = await prisma.subscriptionOrder.findFirst({ where: { offerId: v.offerId } });
  id = o.id;
  await prisma.giftOrderItem.deleteMany({ where: { giftOrder: { orderId: id } } });
  for (const t of ["giftOrder", "userSubscription", "emailOutbox"]) await prisma[t].deleteMany({ where: { orderId: id } });
  const pending = () => prisma.subscriptionOrder.update({ where: { id }, data: { activationState: "PENDING", allocatedAt: null, nextCheckAt: new Date(Date.now() - 1000) } });
  await pending();
  await prisma.$executeRawUnsafe(`ALTER TABLE "gift_order_items" RENAME TO "gift_order_items__off"`);
  try { await quietly(() => workOnOrder(id)); } finally { await prisma.$executeRawUnsafe(`ALTER TABLE "gift_order_items__off" RENAME TO "gift_order_items"`); }
  const e = await row("ACTIVATION_DELAYED");
  assert.ok(e.nextAttemptAt.getTime() - Date.now() > 9 * 60_000, "a short hiccup is not worth an email");
  await prisma.subscriptionOrder.update({ where: { id }, data: { nextCheckAt: null } });
  assert.ok((await pass("ACTIVATION_DELAYED")).includes("We have your payment, and are setting up your subscription"));
  await prisma.emailOutbox.updateMany({ where: { id: e.id }, data: { state: "PENDING", attempts: 0, maybeSentSince: null } });
  await pending(); await workOnOrder(id);
  assert.ok(!(await pass()).includes("We have your payment, and are setting up your subscription"));
  assert.deepEqual(await states("ACTIVATION_DELAYED"), ["CANCELLED"]);
});

test("E4: no email of a whole journey holds an address, a phone number, birth details or a payment id", { skip }, async () => {
  await ready(); await move("SHIPPED", COURIER); await pass(); await move("DELIVERED"); await pass(); await refund("processed"); await pass();
  assert.ok(box.length >= 4);
  const all = box.map((m) => m.subject + m.html + m.text).join("\n");
  for (const secret of ["12 Test Street", "411001", "Pune", "9876543210", "Ravi", "1960", "1990", "06:30", "18.52", "pay_", "rfnd_"]) assert.ok(!all.includes(secret), secret);
});

test("nothing about an email reaches the log except its type, id and a short reason", { skip }, async () => {
  const lines: string[] = [];
  const w = console.warn; console.warn = (...a) => { lines.push(a.join(" ")); };
  try { answer = () => down; await worker.runPass(); } finally { console.warn = w; }
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\[subscriptions\] email not sent: SUBSCRIPTION_ACTIVE \w+ try 1 no_answer$/);
});

test("the team sees a failed email, finds it in the list, and sends it again", { skip }, async () => {
  answer = () => ({ kind: "refused", error: "validation_error" });
  await quietly(() => worker.runPass());
  const failed = (await call("GET", `${A}?emails=failed`)).data;
  assert.deepEqual([failed.failedEmails, failed.items.map((o: any) => o.id), failed.emailStatus], [1, [id], "OFF"]);
  const mail = (await read()).emails.find((e: any) => e.state === "FAILED");
  const retry = (order = id, who = owner) => call("POST", `${A}/${order}/emails/${mail.id}/retry`, {}, who);
  assert.equal((await retry(id, alice)).status, 403);
  assert.equal((await retry("nope")).status, 404);
  answer = ok;
  assert.equal((await retry()).status, 200);
  assert.deepEqual(await passNow(), ["Your purchase is confirmed"]);
  assert.equal((await retry()).code, "NOT_ALLOWED_NOW", "a sent email is not sent twice");
  assert.equal((await call("GET", `${A}?emails=failed`)).data.total, 0);
  assert.equal(await prisma.adminAuditLog.count({ where: { entityId: id, action: "subscription_order.email_retried" } }), 1);
});
