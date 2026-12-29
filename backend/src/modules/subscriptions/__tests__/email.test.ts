import { test } from "node:test";
import assert from "node:assert/strict";
import { renderEmail, type EmailFacts } from "../email.templates.js";
import { EMAIL_TYPES, reminderHours } from "../email.queue.js";
import { classify, emailStatus } from "../email.sender.js";

const BASE = "https://shop.example";
const facts: EmailFacts = {
  orderId: "ord1", orderNumber: "MB-1001", name: "Asha Rao", offerTitle: "Yearly offer", amountPaise: 49900,
  subscription: { planName: "Yearly", startsAt: new Date("2026-12-29T20:00:00Z"), endsAt: new Date("2027-12-29T20:00:00Z") },
  gifts: [{ title: "Jap Meter", quantity: 1 }, { title: "Printed Kundali", quantity: 5 }], kundalis: null, question: null,
  shipment: { courier: "Test Courier", trackingNumber: "TC123", trackingUrl: "https://track.example/TC123" }, refund: null,
};
const mail = (type: (typeof EMAIL_TYPES)[number], over: Partial<EmailFacts> = {}) => renderEmail(type, { ...facts, ...over }, BASE);

test("every email has a subject, the order number, a greeting, and the same link in both versions", () => {
  for (const type of EMAIL_TYPES) {
    const m = mail(type, { question: "Please check the spelling.", refund: { amountPaise: 49900, kind: "full", cancelled: true } });
    assert.ok(m.subject.length > 5 && m.subject.length < 90 && !/[\r\n]/.test(m.subject), type);
    for (const body of [m.html, m.text]) for (const part of ["MB-1001", "Asha Rao", `${BASE}/`]) assert.ok(body.includes(part), `${type}: ${part}`);
    assert.doesNotMatch(m.html + m.text, /undefined|\[object|NaN|null/, type);
  }
});

test("confirmation: amount, dates in India, gifts, and that it is not a tax invoice", () => {
  const { text, html } = mail("SUBSCRIPTION_ACTIVE");
  for (const part of ["₹499", "30 December 2026", "30 December 2027", "1 × Jap Meter", "5 × Printed Kundali", "not a tax invoice", `${BASE}/dashboard/gifts/ord1`]) assert.ok(text.includes(part) && html.includes(part), part);
  const plain = mail("SUBSCRIPTION_ACTIVE", { gifts: [] });
  assert.doesNotMatch(plain.text, /gift/i);
  assert.ok(plain.text.includes(`${BASE}/subscribe/orders/ord1`));
});

test("a delayed or reviewed payment is never called active", () => {
  for (const type of ["ACTIVATION_DELAYED", "PAYMENT_UNDER_REVIEW"] as const) {
    const { text, subject } = mail(type);
    assert.match(text, /received your payment of ₹499/);
    assert.doesNotMatch(subject + text, /is active/);
  }
});

test("refund: says what was refunded and what that changes, nothing more", () => {
  const full = mail("REFUND", { refund: { amountPaise: 49900, kind: "full", cancelled: true } }).text;
  assert.match(full, /₹499/); assert.match(full, /cancelled/);
  const kept = mail("REFUND", { refund: { amountPaise: 49900, kind: "full", cancelled: false } }).text;
  assert.doesNotMatch(kept, /cancelled/);
  const part = mail("REFUND", { refund: { amountPaise: 10000, kind: "part", cancelled: false } }).text;
  assert.match(part, /₹100/); assert.doesNotMatch(part, /cancelled/);
  assert.match(mail("REFUND", { refund: { amountPaise: 49900, kind: "extra", cancelled: false } }).text, /does not change/);
});

test("parcel: courier, number and link, also without a link", () => {
  const m = mail("PARCEL_SENT");
  for (const part of ["Test Courier", "TC123", "https://track.example/TC123"]) assert.ok(m.text.includes(part) && m.html.includes(part), part);
  assert.doesNotMatch(mail("PARCEL_SENT", { shipment: { courier: "Post", trackingNumber: "1", trackingUrl: null } }).html, /track\.example/);
});

test("nothing typed by a person can become markup or a new subject line", () => {
  const evil = `<img src=x onerror=alert(1)>"'&`;
  for (const type of EMAIL_TYPES) {
    const { html, subject } = mail(type, { name: evil, offerTitle: evil, question: evil, gifts: [{ title: evil, quantity: 1 }], subscription: { ...facts.subscription!, planName: evil }, shipment: { courier: evil, trackingNumber: evil, trackingUrl: `https://track.example/?a="><script>` }, refund: { amountPaise: 1, kind: "part", cancelled: false } });
    assert.ok(!html.includes("<img src=x") && !html.includes("<script"), type);
    assert.ok(!subject.includes("<img"), type);
  }
});

test("no email promises delivery times, website tools, expiry or another channel", () => {
  const all = EMAIL_TYPES.map((t) => mail(t, { question: "?", refund: { amountPaise: 1, kind: "part", cancelled: false } })).map((m) => m.subject + m.text).join("\n");
  assert.doesNotMatch(all, /whatsapp|sms|working days|within \d+ days|pin ?code|unlock|expire|forfeit|lose your/i);
});

test("E5: reminder times come from one setting", () => {
  assert.deepEqual(reminderHours(undefined), [24, 72, 168]);
  assert.deepEqual(reminderHours(""), [24, 72, 168]);
  assert.deepEqual(reminderHours(" 12, 48 "), [12, 48]);
  assert.deepEqual(reminderHours("off"), []);
  for (const bad of ["abc", "48,24", "0,24", "24,,72", "24,24", "-1", "1e9"]) assert.deepEqual(reminderHours(bad), [24, 72, 168], bad);
});

test("answers from Resend: try again, give up, or already accepted", () => {
  const on = (name: string, statusCode: number | null) => classify({ name, statusCode });
  assert.deepEqual(on("application_error", null), { kind: "retry", maybeSent: true, stop: true });
  assert.deepEqual(on("internal_server_error", 500), { kind: "retry", maybeSent: true, stop: true });
  assert.deepEqual(on("concurrent_idempotent_requests", 409), { kind: "retry", maybeSent: true, stop: false });
  assert.deepEqual(on("rate_limit_exceeded", 429), { kind: "retry", maybeSent: false, stop: true });
  assert.deepEqual(on("daily_quota_exceeded", 429), { kind: "retry", maybeSent: false, stop: true });
  assert.deepEqual(on("invalid_api_key", 401), { kind: "retry", maybeSent: false, stop: true });
  assert.deepEqual(on("validation_error", 403), { kind: "retry", maybeSent: false, stop: false });
  assert.deepEqual(on("validation_error", 422), { kind: "refused" });
  assert.deepEqual(on("invalid_idempotent_request", 409), { kind: "accepted" });
});

test("sending is off unless it is switched on, configured, and its links work for customers", () => {
  const on = { enabled: "true", configured: true, base: BASE };
  assert.equal(emailStatus(on), "ON");
  assert.equal(emailStatus({ ...on, enabled: undefined }), "OFF");
  assert.equal(emailStatus({ ...on, enabled: "1" }), "OFF");
  assert.equal(emailStatus({ ...on, configured: false }), "NOT_CONFIGURED");
  assert.equal(emailStatus({ ...on, base: "http://localhost:8081" }), "LOCAL_LINKS");
});
