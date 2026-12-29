// Run with: npm run test:db:run -- src/__tests__/subscriptions/gifts.node-test.ts
//
// The details a customer gives for their parcel. Real HTTP and Postgres. Synthetic people only.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { skip } from "../financial/helpers.js";
import { makeUser, paidOrder, wipe } from "./fixtures.js";

const DOM = "@gifts-test.example";
let prisma: any;
let server: Server;
let base = "";
let alice: { id: string; token: string };
let bob: { id: string; token: string };
let id = "";

async function call(method: string, path: string, body?: unknown, who: { token: string } | null = alice) {
  const res = await fetch(`${base}/api/subscriptions/orders/${path}`, { method, headers: { "Content-Type": "application/json", ...(who ? { Authorization: `Bearer ${who.token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json: any = await res.json().catch(() => null);
  return { status: res.status, gift: json?.data?.gift, data: json?.data, code: json?.data?.code, fields: json?.data?.fields ?? {}, message: json?.message };
}
const read = async (who = alice) => (await call("GET", `${id}/gifts`, undefined, who)).gift;
const save = async (body: object, revision?: number) => call("PATCH", `${id}/gifts`, { revision: revision ?? (await read()).revision, ...body });
const add = (m: object, orderId = id) => call("POST", `${orderId}/gifts/family`, m);
const submit = async (body: object = {}) => { const g = await read(); return call("POST", `${id}/gifts/submit`, { revision: g.revision, kundaliCount: g.members.length, familyConsent: true, acceptFewer: true, ...body }); };

const place = { name: "Pune", admin1: "Maharashtra", country: "India", latitude: 18.52, longitude: 73.86, timezone: "Asia/Kolkata" };
const subscriber = { name: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place };
const shipping = { name: "Asha Rao", phone: "+91 98765 43210", line1: "12 Test Street", line2: "", landmark: "Near the test park", pincode: "411001", city: "Pune", state: "Maharashtra" };
const member = (over: object = {}) => ({ name: "Ravi Rao", relationship: "Father", dateOfBirth: "1960-05-06", birthTime: null, birthTimeUnknown: true, birthPlace: place, ...over });
const complete = async (members = 2) => {
  assert.equal((await save({ subscriber, shipping })).status, 200);
  for (let i = 0; i < members; i++) assert.equal((await add(member({ name: `Person ${i}` }))).status, 201);
};
const setParcel = (data: object) => prisma.giftOrder.update({ where: { orderId: id }, data });

before(async () => {
  if (skip) return;
  prisma = (await import("../../../prisma.js")).default;
  const { createSubscriptionsRouter } = await import("../../modules/subscriptions/subscriptions.route.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  alice = await makeUser(prisma, `alice${DOM}`);
  bob = await makeUser(prisma, `bob${DOM}`);
  const app = express();
  app.use(express.json());
  app.use("/api/subscriptions", createSubscriptionsRouter({ createLimit: 1000, perMinute: 10_000 }));
  app.use(errorHandler);
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(async () => { if (skip) return; await wipe(prisma, DOM); ({ id } = await paidOrder(prisma, alice.id)); });
after(async () => {
  if (skip) return;
  server?.close();
  await wipe(prisma, DOM);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  await prisma.$disconnect();
});

test("a new parcel says what is needed, and holds nothing invented", { skip }, async () => {
  const g = await read();
  assert.deepEqual(Object.keys(g).sort(), ["billing", "clarification", "contact", "editable", "items", "members", "missing", "needs", "offerTitle", "orderId", "orderNumber", "requestedKundalis", "revision", "shipment", "shipping", "status", "submittedAt", "subscriber"]);
  assert.deepEqual([g.status, g.editable, g.subscriber, g.shipping, g.billing, g.members, g.requestedKundalis, g.shipment], ["NEEDS_DETAILS", true, null, null, null, [], null, null]);
  assert.deepEqual(g.needs, { subscriberBirth: true, family: 5 });
  assert.deepEqual(g.contact, { name: "Test Buyer", phone: "9876543210" });
  assert.deepEqual(g.missing, { subscriber: ["name", "dateOfBirth", "birthTime", "birthPlace"], shipping: ["name", "phone", "line1", "pincode", "city", "state"], billing: [] });
});

test("only the owner can read or change it", { skip }, async () => {
  await add(member());
  const m = (await read()).members[0].id;
  for (const [method, path, body] of [["GET", "gifts"], ["PATCH", "gifts", { revision: 1, shipping }], ["POST", "gifts/family", member({ name: "Bob" })], ["PATCH", `gifts/family/${m}`, { revision: 1, ...member() }], ["DELETE", `gifts/family/${m}`], ["POST", "gifts/submit", { revision: 1, kundaliCount: 0 }], ["POST", "gifts/reopen"]] as const) {
    assert.equal((await call(method, `${id}/${path}`, body, bob)).status, 404, `${method} ${path}`);
    assert.equal((await call(method, `${id}/${path}`, body, null)).status, 401, `${method} ${path} signed out`);
  }
  // A member of someone else's parcel cannot be reached through your own.
  const other = await paidOrder(prisma, bob.id);
  assert.equal((await call("DELETE", `${other.id}/gifts/family/${m}`, undefined, bob)).status, 404);
  assert.equal((await read()).members.length, 1);
});

test("unfinished sections are kept as they are, and say what is still missing", { skip }, async () => {
  const r = await save({ subscriber: { name: "Asha Rao", dateOfBirth: "1990-02-03" }, shipping: { ...shipping, pincode: "", city: "" } });
  assert.equal(r.status, 200, r.message);
  const g = await read();
  assert.deepEqual([g.missing.subscriber, g.missing.shipping], [["birthTime", "birthPlace"], ["pincode", "city"]]);
  assert.deepEqual([g.subscriber.name, g.subscriber.birthTime, g.shipping.phone, g.shipping.line1, g.shipping.country], ["Asha Rao", null, "9876543210", "12 Test Street", "India"]);
  assert.equal((await submit()).code, "DETAILS_MISSING");
  await save({ subscriber });
  assert.deepEqual((await read()).missing.shipping, ["pincode", "city"], "saving one section leaves the other alone");
});

test("a filled-in value must be valid, and a refused save changes nothing", { skip }, async () => {
  const bad = await save({ subscriber: { ...subscriber, dateOfBirth: "2990-01-01", birthTime: "25:00", birthPlace: { name: "Pune" } }, shipping: { ...shipping, phone: "12345", pincode: "011001" } });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.fields).sort(), ["shipping.phone", "shipping.pincode", "subscriber.birthPlace", "subscriber.birthTime", "subscriber.dateOfBirth"]);
  assert.deepEqual([(await read()).subscriber, (await read()).revision], [null, 1]);
  assert.equal((await save({ subscriber: { ...subscriber, birthTime: null, birthTimeUnknown: true } })).status, 200);
  assert.deepEqual([(await read()).subscriber.birthTimeUnknown, (await read()).missing.subscriber], [true, []]);
});

test("a separate billing address is asked for only when wanted, and can be dropped again", { skip }, async () => {
  await save({ shipping, billing: { name: "Rao Traders", line1: "1 Office Road" } });
  assert.deepEqual((await read()).missing.billing, ["pincode", "city", "state"]);
  await save({ billing: null });
  assert.deepEqual([(await read()).billing, (await read()).missing.billing], [null, []]);
});

test("the profile is never changed by what is typed here", { skip }, async () => {
  const before = await prisma.user.findUnique({ where: { id: alice.id } });
  await complete();
  await submit();
  assert.deepEqual(await prisma.user.findUnique({ where: { id: alice.id } }), before);
});

test("two devices: the older copy is refused and the newer one is kept", { skip }, async () => {
  const { revision } = await read();
  assert.equal((await save({ shipping }, revision)).status, 200);
  const late = await save({ shipping: { ...shipping, city: "Mumbai" } }, revision);
  assert.deepEqual([late.status, late.code], [409, "STALE_REVISION"]);
  assert.equal((await read()).shipping.city, "Pune");
  assert.equal((await call("PATCH", `${id}/gifts`, { shipping })).status, 400, "the revision is required");
});

test("a family member must be complete; adding, changing and removing works", { skip }, async () => {
  const bad = await add({ name: "", relationship: "Boss", dateOfBirth: "", birthTime: null, birthTimeUnknown: false, birthPlace: null });
  assert.deepEqual([bad.status, Object.keys(bad.fields).sort()], [400, ["birthPlace", "birthTime", "dateOfBirth", "name", "relationship"]]);
  const a = await add(member());
  assert.equal(a.status, 201, a.message);
  const m = a.gift.members[0];
  assert.deepEqual(m, { id: m.id, ...member() });
  const changed = await call("PATCH", `${id}/gifts/family/${m.id}`, { revision: a.gift.revision, ...member({ birthTime: "10:15", birthTimeUnknown: false }) });
  assert.deepEqual([changed.status, changed.gift.members[0].birthTime, changed.gift.members[0].birthTimeUnknown], [200, "10:15", false]);
  assert.equal((await call("PATCH", `${id}/gifts/family/${m.id}`, { revision: a.gift.revision, ...member() })).code, "STALE_REVISION");
  assert.deepEqual((await call("DELETE", `${id}/gifts/family/${m.id}`)).gift.members, []);
  assert.equal((await call("DELETE", `${id}/gifts/family/${m.id}`)).status, 404);
});

test("pressing Add again after a lost answer does not make a second copy; the same person twice is refused", { skip }, async () => {
  await add(member());
  const again = await add(member());
  assert.deepEqual([again.status, again.gift.members.length], [200, 1]);
  const twice = await add(member({ name: " ravi  RAO ", relationship: "Other" }));
  assert.deepEqual([twice.status, twice.code], [409, "DUPLICATE_MEMBER"]);
  assert.equal((await add(member({ dateOfBirth: "1961-01-01" }))).status, 201, "same name, other birthday: another person");
});

test("G2: two devices adding the last family member at once: only one succeeds", { skip }, async () => {
  for (let i = 0; i < 4; i++) await add(member({ name: `Person ${i}` }));
  let running: Promise<Awaited<ReturnType<typeof add>>[]> | undefined;
  // Hold the order until both are waiting for it, so they really do run into each other.
  await prisma.$transaction(async (tx: any) => {
    await tx.$queryRaw`SELECT id FROM subscription_orders WHERE id = ${id} FOR UPDATE`;
    running = Promise.all([1, 2].map((i) => add(member({ name: `Last ${i}` }))));
    for (const end = Date.now() + 15_000; Date.now() < end; ) {
      const [{ n: waiting }] = await tx.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (waiting >= 2) return;
      await new Promise((ok) => setTimeout(ok, 20));
    }
    throw new Error("the two requests never met");
  }, { timeout: 20_000 }).catch(async (err: unknown) => { await running; throw err; });
  const rs = await running!;
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409]);
  assert.deepEqual(new Set(rs.filter((r) => r.status === 409).map((r) => r.code)), new Set(["FAMILY_LIMIT"]));
  assert.equal((await read()).members.length, 5);
});

test("G3: the limit is what was bought, whatever happens to the offer", { skip }, async () => {
  await prisma.promotionalOfferGift.updateMany({ data: { quantity: 1 } });
  for (let i = 0; i < 5; i++) assert.equal((await add(member({ name: `Person ${i}` }))).status, 201);
  assert.equal((await add(member({ name: "Sixth" }))).code, "FAMILY_LIMIT");
});

test("G4: confirming with 2 of 5 stores the count, and only after the customer accepts that three stay unused", { skip }, async () => {
  await complete(2);
  assert.deepEqual(Object.keys((await submit({ acceptFewer: false })).fields), ["acceptFewer"]);
  assert.deepEqual(Object.keys((await submit({ familyConsent: false })).fields), ["familyConsent"]);
  const r = await submit();
  assert.equal(r.status, 200, r.message);
  assert.deepEqual([r.gift.status, r.gift.requestedKundalis, r.gift.editable, !!r.gift.submittedAt], ["DETAILS_SENT", 2, false, true]);
  const stored = await prisma.giftOrder.findUnique({ where: { orderId: id } });
  assert.deepEqual([stored.formStatus, stored.fulfilmentStatus, !!stored.familyConsentAt], ["SUBMITTED", "AWAITING_DETAILS", true]);
});

test("all five need no 'fewer' tick; none at all is allowed, but only knowingly", { skip }, async () => {
  await complete(5);
  assert.equal((await submit({ acceptFewer: false })).status, 200);
  ({ id } = await paidOrder(prisma, alice.id));
  await complete(0);
  assert.deepEqual(Object.keys((await submit({ acceptFewer: false, familyConsent: false })).fields), ["acceptFewer"]);
  const r = await submit({ familyConsent: false });
  assert.deepEqual([r.status, r.gift.requestedKundalis], [200, 0]);
  assert.equal((await prisma.giftOrder.findUnique({ where: { orderId: id } })).familyConsentAt, null, "no consent recorded that was not given");
});

test("what is confirmed is exactly what was on screen", { skip }, async () => {
  await complete(2);
  const seen = await read();
  await add(member({ name: "Added on the phone" }));
  assert.equal((await submit({ revision: seen.revision, kundaliCount: 2 })).code, "STALE_REVISION");
  assert.deepEqual(Object.keys((await submit({ kundaliCount: 2 })).fields), ["kundaliCount"]);
  assert.equal((await read()).status, "NEEDS_DETAILS");
  const once = await submit();
  const twice = await call("POST", `${id}/gifts/submit`, { revision: once.gift.revision - 1, kundaliCount: 3, familyConsent: true, acceptFewer: true });
  assert.deepEqual([once.status, twice.status, twice.gift.submittedAt], [200, 200, once.gift.submittedAt], "a repeated confirmation is the same confirmation");
});

test("after confirming, changes need 'Change details', and then a new confirmation", { skip }, async () => {
  await complete(1);
  await submit();
  const m = (await read()).members[0].id;
  for (const r of [await save({ shipping }), await add(member({ name: "Late" })), await call("DELETE", `${id}/gifts/family/${m}`)]) assert.deepEqual([r.status, r.code], [409, "DETAILS_CONFIRMED"]);
  const open = await call("POST", `${id}/gifts/reopen`);
  assert.deepEqual([open.status, open.gift.status, open.gift.editable, open.gift.requestedKundalis, open.gift.submittedAt, open.gift.members.length], [200, "NEEDS_DETAILS", true, null, null, 1]);
  assert.equal((await add(member({ name: "Late" }))).status, 201);
});

for (const fulfilmentStatus of ["PREPARING", "READY", "SHIPPED", "DELIVERED", "EXCEPTION", "RETURNED", "CANCELLED"]) {
  test(`G5: nothing can be changed once the parcel is ${fulfilmentStatus}`, { skip }, async () => {
    await complete(1);
    const m = (await read()).members[0].id;
    await setParcel({ fulfilmentStatus });
    for (const r of [await save({ shipping }), await add(member({ name: "Late" })), await call("DELETE", `${id}/gifts/family/${m}`), await call("PATCH", `${id}/gifts/family/${m}`, { revision: (await read()).revision, ...member() }), await submit(), await call("POST", `${id}/gifts/reopen`)]) assert.deepEqual([r.status, r.code], [409, "DETAILS_LOCKED"]);
    assert.deepEqual([(await read()).editable, (await read()).members.length], [false, 1]);
  });
}

test("a question from the team is shown, can be answered by editing, and disappears on confirming", { skip }, async () => {
  await complete(1);
  await submit();
  await setParcel({ formStatus: "NEEDS_CLARIFICATION", clarification: "Is the house number right?" });
  const g = await read();
  assert.deepEqual([g.status, g.editable, g.clarification], ["NEEDS_CLARIFICATION", true, "Is the house number right?"]);
  assert.equal((await save({ shipping: { ...shipping, line1: "13 Test Street" } })).gift.status, "NEEDS_CLARIFICATION", "the question stays until they confirm");
  const done = await submit();
  assert.deepEqual([done.gift.status, done.gift.clarification], ["DETAILS_SENT", null]);
});

test("a parcel without birth or family gifts asks only for the address, and ignores the rest", { skip }, async () => {
  ({ id } = await paidOrder(prisma, alice.id, { gifts: { create: [{ code: "jap", title: "Jap Meter", quantity: 2, requirement: "SHIPPING_ONLY" }] } }));
  assert.deepEqual((await read()).needs, { subscriberBirth: false, family: 0 });
  assert.equal((await add(member())).code, "FAMILY_LIMIT");
  await save({ shipping, subscriber });
  assert.equal((await read()).subscriber, null, "details nobody needs are not stored");
  const r = await submit({ familyConsent: false, acceptFewer: false });
  assert.deepEqual([r.status, r.gift.requestedKundalis], [200, null]);
});

test("My Gifts and the order follow the real status", { skip }, async () => {
  const list = async () => ((await (await fetch(`${base}/api/subscriptions/gifts`, { headers: { Authorization: `Bearer ${alice.token}` } })).json()) as any).data.gifts[0];
  const order = async () => (await call("GET", id)).data.order;
  await complete(2);
  assert.deepEqual([(await list()).status, (await list()).family, (await order()).giftStatus], ["NEEDS_DETAILS", { added: 2, max: 5 }, "NEEDS_DETAILS"]);
  await submit();
  assert.deepEqual([(await list()).status, (await order()).giftStatus], ["DETAILS_SENT", "DETAILS_SENT"]);
  assert.ok(!JSON.stringify(await list()).match(/Pune|Person 0|1960/), "the list holds no personal details");
});

test("personal details never reach the log, whatever goes wrong", { skip }, async () => {
  const lines: string[] = [];
  const keep = { log: console.log, warn: console.warn, error: console.error };
  for (const k of ["log", "warn", "error"] as const) console[k] = (...a: unknown[]) => { lines.push(a.map((x) => (typeof x === "string" ? x : inspect(x, { depth: 10 }))).join(" ")); };
  try {
    // Postgres quotes the whole failing row when a constraint refuses it.
    await prisma.$executeRawUnsafe(`ALTER TABLE "gift_family_members" ADD CONSTRAINT "test_refuse" CHECK (relationship <> 'Father') NOT VALID`);
    try { assert.equal((await add(member({ name: "Secret Person" }))).status, 500); } finally { await prisma.$executeRawUnsafe(`ALTER TABLE "gift_family_members" DROP CONSTRAINT "test_refuse"`); }
    await save({ shipping: { ...shipping, line1: "77 Hidden Lane", pincode: "1" } });
  } finally { Object.assign(console, keep); }
  assert.ok(lines.length > 0);
  assert.ok(!lines.join("\n").match(/Secret Person|Hidden Lane|1960-05-06/), lines.join("\n").slice(0, 600));
});
