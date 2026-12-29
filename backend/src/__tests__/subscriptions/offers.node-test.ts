// Run with: npm run test:db:run -- src/__tests__/subscriptions/offers.node-test.ts
//
// Promotional offers over real HTTP, real auth and the disposable Postgres (never the hosted database).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";
import { skip } from "../financial/helpers.js";

const DOM = "@offers-test.example";
const DAY = 86_400_000;
const tok = (id: string, role: string) => jwt.sign({ id, role }, process.env.JWT_SECRET!);

let prisma: any;
let server: Server;
let base = "";
let publicApi: typeof import("../../modules/subscriptions/offer.service.js");
const t: Record<string, string> = {};
let planId = "";

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json: any = await res.json().catch(() => null);
  return { status: res.status, data: json?.data, message: json?.message };
}
const A = "/api/admin/subscriptions";
const admin = (method: string, path: string, body?: unknown) => call(method, A + path, t.owner, body);
const onSale = async () => (await call("GET", "/api/subscription-offers")).data.offers as any[];

const GIFTS = [
  { code: "jap_meter", title: "Jap Meter", quantity: 1, requirement: "SHIPPING_ONLY" },
  { code: "horoscope_bracelet", title: "Horoscope Bracelet", quantity: 1, requirement: "SUBSCRIBER_BIRTH" },
  { code: "printed_kundali", title: "Printed Kundali", quantity: 5, requirement: "FAMILY_BIRTH" },
  { code: "shri_yantra", title: "Shri Yantra", quantity: 1, requirement: "SHIPPING_ONLY" },
];
const draft = (over: object = {}) => ({ title: "Launch offer", description: "", planId, price: "499", purchaseLimit: 1, terms: "Test terms", shippingPolicy: "Test shipping", gifts: GIFTS, ...over });

async function ok(method: string, path: string, body?: unknown) {
  const r = await admin(method, path, body);
  assert.ok(r.status < 300, `${method} ${path} -> ${r.status} ${r.message} ${JSON.stringify(r.data)}`);
  return r.data;
}
const create = (over: object = {}) => ok("POST", "/offers", draft(over));
const publish = (o: any, extra: object = {}) => ok("POST", `/offers/${o.id}/publish`, { revision: o.revision, ...extra });
const save = (o: any, over: object = {}) => ok("PUT", `/offers/${o.id}/draft`, { revision: o.revision, ...draft(over) });
const audits = (id: string) => prisma.adminAuditLog.findMany({ where: { entityId: id }, orderBy: { createdAt: "asc" } });

async function wipe() {
  await prisma.promotionalOfferGift.deleteMany();
  await prisma.promotionalOfferVersion.deleteMany();
  await prisma.promotionalOffer.deleteMany();
}

before(async () => {
  if (skip) return;
  delete process.env.MAIN_ADMIN_EMAIL;
  prisma = (await import("../../../prisma.js")).default;
  publicApi = await import("../../modules/subscriptions/offer.service.js");
  const { default: adminRoutes } = await import("../../modules/admin/admin.route.js");
  const { createSubscriptionOffersRouter } = await import("../../modules/subscriptions/offers.public.route.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  await wipe();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  for (const [key, role] of [["owner", "SUPERADMIN"], ["staff", "ADMIN"], ["alice", "USER"]]) {
    const r = await prisma.role.upsert({ where: { name: role }, update: {}, create: { name: role } });
    const u = await prisma.user.create({ data: { email: `${key}${DOM}`, isActive: true, userRoleMappings: { create: { roleId: r.id } } } });
    t[key] = tok(u.id, role);
  }
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  app.use("/api/subscription-offers", createSubscriptionOffersRouter());
  app.use((err: any, req: any, res: any, next: any) => {
    const orig = console.error;
    console.error = () => {};
    errorHandler(err, req, res, next).finally(() => { console.error = orig; });
  });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  planId = (await ok("POST", "/plans", { name: "Premium", durationDays: 365 })).id;
});
beforeEach(async () => { if (skip) return; await wipe(); publicApi.dropOfferCache(); });
after(async () => {
  if (skip) return;
  server?.close();
  await wipe();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
  await prisma.$disconnect();
});

test("only the main admin can use any subscriptions admin route", { skip }, async () => {
  const o = await create();
  const routes: [string, string][] = [
    ["GET", "/plans"], ["POST", "/plans"], ["GET", "/offers"], ["POST", "/offers"], ["GET", `/offers/${o.id}`], ["GET", `/offers/${o.id}/audit`], ["PUT", `/offers/${o.id}/draft`],
    ...["publish", "cancel-schedule", "disable", "enable", "archive"].map((a) => ["POST", `/offers/${o.id}/${a}`] as [string, string]),
  ];
  for (const [m, p] of routes) {
    const body = m === "GET" ? undefined : { revision: o.revision };
    assert.equal((await call(m, A + p, undefined, body)).status, 401, `anonymous ${m} ${p}`);
    assert.equal((await call(m, A + p, t.alice, body)).status, 403, `user ${m} ${p}`);
    assert.equal((await call(m, A + p, t.staff, body)).status, 403, `old admin ${m} ${p}`);
  }
  assert.equal((await ok("GET", `/offers/${o.id}`)).status, "DRAFT");
});

test("an admin prices an offer at 499, then 699, and the first version stays exactly as sold", { skip }, async () => {
  let o = await create();
  assert.deepEqual(await onSale(), [], "a draft is not on sale");
  o = await publish(o);
  assert.equal(o.status, "LIVE");
  const [first] = await onSale();
  assert.equal(first.pricePaise, 49900);
  assert.deepEqual(first.gifts.map((g: any) => [g.code, g.quantity]), GIFTS.map((g) => [g.code, g.quantity]));
  const v1 = await prisma.promotionalOfferVersion.findUniqueOrThrow({ where: { id: first.versionId }, include: { gifts: true } });

  o = await save(o, { price: "699", gifts: GIFTS.slice(0, 3) });
  assert.equal((await onSale())[0].pricePaise, 49900, "saving a draft changes nothing for customers");
  assert.deepEqual(o.changes, ["Price ₹499 → ₹699", "Removed gift: Shri Yantra"]);

  o = await publish(o);
  const [second] = await onSale();
  assert.equal(second.pricePaise, 69900);
  assert.equal(second.id, first.id, "the offer keeps its identity");
  assert.notEqual(second.versionId, first.versionId);
  assert.deepEqual(await prisma.promotionalOfferVersion.findUniqueOrThrow({ where: { id: first.versionId }, include: { gifts: true } }), v1);
  assert.deepEqual(o.history.map((v: any) => [v.versionNumber, v.pricePaise]), [[2, 69900], [1, 49900]]);
});

test("a scheduled price leaves the current one on sale until it starts", { skip }, async () => {
  let o = await publish(await create());
  const startsAt = new Date(Date.now() + DAY);
  o = await publish(await save(o, { price: "699", startsAt: startsAt.toISOString() }));
  assert.equal(o.status, "LIVE");
  assert.deepEqual([o.live.pricePaise, o.scheduled.pricePaise], [49900, 69900]);
  assert.equal((await onSale())[0].pricePaise, 49900);
  assert.equal((await publicApi.getOfferOnSale(o.id, new Date(startsAt.getTime() - 1)))!.pricePaise, 49900);
  assert.equal((await publicApi.getOfferOnSale(o.id, startsAt))!.pricePaise, 69900, "it takes over with no job running");

  o = await save(o, { price: "799", startsAt: new Date(Date.now() + 2 * DAY).toISOString() });
  const second = await admin("POST", `/offers/${o.id}/publish`, { revision: o.revision });
  assert.deepEqual([second.status, second.data.code], [409, "SCHEDULE_EXISTS"]);

  o = await ok("POST", `/offers/${o.id}/cancel-schedule`, { revision: o.revision });
  assert.equal(o.scheduled, null);
  assert.equal((await publicApi.getOfferOnSale(o.id, startsAt))!.pricePaise, 49900, "cancelling keeps the current price");
  assert.equal((await admin("POST", `/offers/${o.id}/cancel-schedule`, { revision: o.revision })).status, 409);
});

test("a start time that has already passed publishes from now, never backdated", { skip }, async () => {
  const t0 = Date.now();
  const o = await publish(await create({ startsAt: new Date(t0 - DAY).toISOString() }));
  assert.ok(new Date(o.live.effectiveFrom).getTime() >= t0);
});

test("two people publishing at once: one succeeds, the other is told to reload", { skip }, async () => {
  const o = await create();
  const rs = await Promise.all([1, 2, 3].map(() => admin("POST", `/offers/${o.id}/publish`, { revision: o.revision })));
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409, 409]);
  for (const r of rs.filter((x) => x.status === 409)) assert.equal(r.data.code, "STALE_REVISION");
  assert.equal(await prisma.promotionalOfferVersion.count({ where: { offerId: o.id } }), 1);
  assert.equal((await audits(o.id)).filter((a: any) => a.action === "subscription_offer.publish").length, 1);
});

test("an old editor cannot overwrite a newer draft", { skip }, async () => {
  const o = await create();
  await save(o, { price: "599" });
  const late = await admin("PUT", `/offers/${o.id}/draft`, { revision: o.revision, ...draft({ price: "1" }) });
  assert.deepEqual([late.status, late.data.code], [409, "STALE_REVISION"]);
  assert.equal((await ok("GET", `/offers/${o.id}`)).draft.pricePaise, 59900);
  assert.equal((await admin("PUT", `/offers/${o.id}/draft`, draft())).status, 400, "the revision is required");
});

test("an unfinished draft saves but does not publish, and says what is missing", { skip }, async () => {
  const o = await ok("POST", "/offers", { title: "Idea" });
  assert.deepEqual(Object.keys(o.problems).sort(), ["gifts", "planId", "price", "shippingPolicy", "terms"], "the editor can say so before publishing");
  const r = await admin("POST", `/offers/${o.id}/publish`, { revision: o.revision });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.data.fields).sort(), ["gifts", "planId", "price", "shippingPolicy", "terms"]);
  assert.deepEqual(await onSale(), []);
});

test("publishing needs a plan that exists and is active", { skip }, async () => {
  const off = await prisma.subscriptionPlan.create({ data: { code: "retired", name: "Retired", durationDays: 30, isActive: false } });
  for (const id of [off.id, "missing"]) {
    const r = await admin("POST", "/offers", draft({ planId: id }));
    const status = r.status === 201 ? await admin("POST", `/offers/${r.data.id}/publish`, { revision: r.data.revision }) : r;
    assert.equal(status.status, 400, id);
    assert.ok(status.data.fields.planId, id);
  }
});

test("editing a plan does not change an offer that is already published", { skip }, async () => {
  const p = await prisma.subscriptionPlan.create({ data: { code: "frozen", name: "Yearly", durationDays: 365 } });
  await publish(await create({ planId: p.id }));
  await prisma.subscriptionPlan.update({ where: { id: p.id }, data: { name: "Monthly", durationDays: 30, isActive: false } });
  publicApi.dropOfferCache();
  assert.deepEqual((await onSale())[0].plan, { name: "Yearly", durationDays: 365 });
});

test("turning an offer off is visible on the next request; turning it on restores it", { skip }, async () => {
  let o = await publish(await create());
  assert.equal((await onSale()).length, 1);
  o = await ok("POST", `/offers/${o.id}/disable`, { revision: o.revision });
  assert.equal(o.status, "DISABLED");
  assert.deepEqual(await onSale(), []);
  assert.equal((await call("GET", `/api/subscription-offers/${o.slug}`)).status, 404);
  assert.equal(await publicApi.getOfferOnSale(o.id, new Date()), null);
  assert.equal((await admin("POST", `/offers/${o.id}/disable`, { revision: o.revision })).status, 409);
  o = await ok("POST", `/offers/${o.id}/enable`, { revision: o.revision });
  assert.equal((await onSale())[0].id, o.id);
});

test("an offer on sale or scheduled cannot be archived; an archived one cannot be changed", { skip }, async () => {
  let o = await publish(await create());
  assert.equal((await admin("POST", `/offers/${o.id}/archive`, { revision: o.revision })).status, 409);
  o = await ok("POST", `/offers/${o.id}/disable`, { revision: o.revision });
  o = await ok("POST", `/offers/${o.id}/archive`, { revision: o.revision });
  assert.equal(o.status, "ARCHIVED");
  assert.equal((await admin("PUT", `/offers/${o.id}/draft`, { revision: o.revision, ...draft() })).status, 409);
  assert.equal((await admin("POST", `/offers/${o.id}/enable`, { revision: o.revision })).status, 409);
});

test("the public offer has exactly the agreed fields", { skip }, async () => {
  const o = await publish(await create({ compareAt: "999" }));
  await publish(await save(o, { price: "699", startsAt: new Date(Date.now() + DAY).toISOString() }));
  const [offer] = await onSale();
  assert.deepEqual(Object.keys(offer).sort(), ["compareAtPaise", "currency", "description", "endsAt", "gifts", "id", "plan", "pricePaise", "purchaseLimit", "shippingPolicy", "slug", "startsAt", "terms", "title", "version", "versionId"]);
  assert.deepEqual(Object.keys(offer.gifts[0]).sort(), ["code", "description", "imageUrl", "quantity", "requirement", "title"]);
  assert.doesNotMatch(JSON.stringify(offer), /69900/, "a future price is not revealed");
  assert.deepEqual((await call("GET", `/api/subscription-offers/${offer.slug}`)).data.offer, offer);
});

test("the cached public list never outlives an end time", { skip }, async () => {
  const o = await create({ endsAt: new Date(Date.now() + 1500).toISOString() });
  await publish(o);
  assert.equal((await onSale()).length, 1);
  await new Promise((r) => setTimeout(r, 1600));
  assert.deepEqual(await onSale(), []);
});

test("each change writes one audit row, and a refused change writes none", { skip }, async () => {
  let o = await publish(await create(), { reason: "Diwali launch" });
  await admin("POST", `/offers/${o.id}/publish`, { revision: 1 });
  await admin("PUT", `/offers/${o.id}/draft`, { revision: o.revision, title: "" });
  o = await save(o, { price: "699" });
  o = await ok("POST", `/offers/${o.id}/disable`, { revision: o.revision });
  const rows = await audits(o.id);
  assert.deepEqual(rows.map((r: any) => r.action), ["subscription_offer.create", "subscription_offer.publish", "subscription_offer.save_draft", "subscription_offer.disable"]);
  assert.match(rows[1].summary, /Price ₹499/);
  assert.equal(rows[1].metadata.reason, "Diwali launch");
  const page = await ok("GET", `/offers/${o.id}/audit`);
  assert.equal(page.total, 4);
  assert.equal(page.items[0].action, "subscription_offer.disable", "newest first");
});

test("the list can be searched and filtered by status, and pages", { skip }, async () => {
  await publish(await create({ title: "Diwali offer" }));
  await create({ title: "Holi offer" });
  const all = await ok("GET", "/offers");
  assert.equal(all.total, 2);
  assert.deepEqual((await ok("GET", "/offers?status=LIVE")).items.map((i: any) => [i.title, i.live.pricePaise]), [["Diwali offer", 49900]]);
  assert.deepEqual((await ok("GET", "/offers?q=holi")).items.map((i: any) => i.title), ["Holi offer"]);
  const p2 = await ok("GET", "/offers?pageSize=1&page=2");
  assert.deepEqual([p2.items.length, p2.totalPages], [1, 2]);
  assert.equal((await admin("GET", "/offers?status=NOPE")).status, 400);
});

test("offers with the same title get different addresses", { skip }, async () => {
  const made = await Promise.all([create({ title: "Same Name" }), create({ title: "Same Name" }), create({ title: "Same Name" })]);
  assert.equal(new Set(made.map((o) => o.slug)).size, 3);
  for (const o of made) assert.match(o.slug, /^same-name(-[a-z0-9]+)?$/);
});

test("the database itself refuses a second draft, an unpriced sale and an out-of-range price", { skip }, async () => {
  const o = await create();
  const row = { offerId: o.id, title: "x" };
  await assert.rejects(prisma.promotionalOfferVersion.create({ data: { ...row, versionNumber: 2 } }));
  await assert.rejects(prisma.promotionalOfferVersion.create({ data: { ...row, versionNumber: 3, state: "PUBLISHED" } }));
  await assert.rejects(prisma.promotionalOfferVersion.update({ where: { id: o.draft.id }, data: { pricePaise: 99 } }));
});
