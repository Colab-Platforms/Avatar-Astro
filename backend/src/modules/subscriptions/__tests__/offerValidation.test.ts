import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "@/utils/ApiError.js";
import { parseDraft, parsePlan } from "../offer.validation.js";

const gift = (over: object = {}) => ({ code: "jap_meter", title: "Jap Meter", quantity: 1, requirement: "SHIPPING_ONLY", ...over });
const draft = (over: object = {}) => ({ title: "Launch offer", price: "499", planId: "p1", gifts: [gift()], ...over });

function fieldsOf(fn: () => unknown): Record<string, string> {
  try { fn(); } catch (e) {
    assert.ok(e instanceof ApiError);
    assert.equal(e.statusCode, 400);
    const data = (e as ApiError & { data: { code: string; fields: Record<string, string> } }).data;
    assert.equal(data.code, "INVALID_FIELDS");
    return data.fields;
  }
  assert.fail("expected a validation error");
}
const bad = (over: object) => Object.keys(fieldsOf(() => parseDraft(draft(over))));

test("a full draft is normalised", () => {
  const d = parseDraft(draft({ price: "499.50", compareAt: "999", purchaseLimit: 2, startsAt: "2027-01-05T00:00:00Z", endsAt: "2027-02-05T00:00:00Z", terms: " T ", gifts: [gift(), gift({ code: undefined, title: "Shri Yantra (Brass)" })] }));
  assert.equal(d.pricePaise, 49950);
  assert.equal(d.compareAtPaise, 99900);
  assert.equal(d.purchaseLimit, 2);
  assert.equal(d.terms, "T");
  assert.deepEqual(d.gifts.map((g) => [g.code, g.sortOrder]), [["jap_meter", 0], ["shri_yantra_brass", 1]]);
});

test("a draft can be saved with only a title", () => {
  const d = parseDraft({ title: "Idea" });
  assert.deepEqual([d.pricePaise, d.planId, d.purchaseLimit, d.gifts.length, d.startsAt, d.endsAt], [null, null, 1, 0, null, null]);
});

test("each bad value is refused at its own field", () => {
  assert.deepEqual(bad({ title: " " }), ["title"]);
  assert.deepEqual(bad({ price: "0" }), ["price"]);
  assert.deepEqual(bad({ price: 499 }), ["price"]);
  assert.deepEqual(bad({ compareAt: "499" }), ["compareAt"]);
  assert.deepEqual(bad({ purchaseLimit: 0 }), ["purchaseLimit"]);
  assert.deepEqual(bad({ purchaseLimit: 101 }), ["purchaseLimit"]);
  assert.deepEqual(bad({ purchaseLimit: 1.5 }), ["purchaseLimit"]);
  assert.deepEqual(bad({ startsAt: "soon" }), ["startsAt"]);
  assert.deepEqual(bad({ startsAt: "2027-02-01T00:00:00Z", endsAt: "2027-02-01T00:00:00Z" }), ["endsAt"]);
  assert.deepEqual(bad({ gifts: "none" }), ["gifts"]);
  assert.deepEqual(bad({ gifts: Array.from({ length: 21 }, (_, i) => gift({ code: `g${i}x` })) }), ["gifts"]);
  assert.deepEqual(bad({ gifts: [gift({ requirement: "DIGITAL_CREDIT" })] }), ["gifts.0.requirement"]);
  assert.deepEqual(bad({ gifts: [gift({ quantity: 0 })] }), ["gifts.0.quantity"]);
  assert.deepEqual(bad({ gifts: [gift({ quantity: 51 })] }), ["gifts.0.quantity"]);
  assert.deepEqual(bad({ gifts: [gift(), gift()] }), ["gifts.1.code"]);
  assert.deepEqual(bad({ gifts: [gift({ code: "Bad Code" })] }), ["gifts.0.code"]);
  assert.deepEqual(bad({ gifts: [gift({ imageUrl: "javascript:alert(1)" })] }), ["gifts.0.imageUrl"]);
  assert.deepEqual(bad({ gifts: [gift({ code: "a1", requirement: "FAMILY_BIRTH" }), gift({ code: "b1", requirement: "FAMILY_BIRTH" })] }), ["gifts.1.requirement"]);
});

test("all problems are reported together", () => {
  assert.deepEqual(bad({ title: "", price: "x", gifts: [gift({ title: "", quantity: 0 })] }).sort(), ["gifts.0.quantity", "gifts.0.title", "price", "title"]);
});

test("text that is too long is refused, not cut", () => {
  assert.deepEqual(bad({ title: "x".repeat(121) }), ["title"]);
  assert.deepEqual(bad({ terms: "x".repeat(10_001) }), ["terms"]);
});

test("two gifts whose titles give the same code get different codes", () => {
  const d = parseDraft(draft({ gifts: [gift({ code: undefined, title: "Shri Yantra" }), gift({ code: undefined, title: "Shri  Yantra!" })] }));
  assert.deepEqual(d.gifts.map((g) => g.code), ["shri_yantra", "shri_yantra_2"]);
});

test("a gift title without Latin letters still gets a code", () => {
  assert.deepEqual(parseDraft(draft({ gifts: [gift({ code: undefined, title: "जप मीटर" })] })).gifts[0].code, "gift_1");
});

test("plans need a whole number of days, and the name is optional", () => {
  assert.deepEqual(parsePlan({ name: " Premium Annual ", durationDays: 365 }), { name: "Premium Annual", description: "", durationDays: 365 });
  for (const name of [undefined, null, "", "  "]) assert.equal(parsePlan({ name, durationDays: 365 }).name, "MyBhagya subscription");
  assert.deepEqual(Object.keys(fieldsOf(() => parsePlan({ name: "", durationDays: 0 }))), ["durationDays"]);
  assert.deepEqual(Object.keys(fieldsOf(() => parsePlan({ name: "x".repeat(81), durationDays: 30 }))), ["name"]);
  assert.deepEqual(Object.keys(fieldsOf(() => parsePlan({ name: "A plan", durationDays: 3651 }))), ["durationDays"]);
});
