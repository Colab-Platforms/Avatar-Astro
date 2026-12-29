import { test } from "node:test";
import assert from "node:assert/strict";
import { describeChanges, offerStatus, publishProblems, resolveVersions, type RuleVersion } from "../offer.rules.js";

const at = (s: string) => new Date(s);
const NOW = at("2027-01-01T06:30:00.000Z");
const open = { disabledAt: null, archivedAt: null };

const gift = (code: string, title: string, quantity = 1, requirement: "SHIPPING_ONLY" | "SUBSCRIBER_BIRTH" | "FAMILY_BIRTH" = "SHIPPING_ONLY") => ({ code, title, quantity, requirement, description: "", imageUrl: null });
const version = (over: Partial<RuleVersion> = {}): RuleVersion => ({
  versionNumber: 1, state: "PUBLISHED", title: "Launch offer", description: "", planId: "p1", planName: "Premium", planDurationDays: 365,
  pricePaise: 49900, compareAtPaise: null, purchaseLimit: 1, startsAt: null, endsAt: null, terms: "Terms", shippingPolicy: "Ships in 10 days",
  effectiveFrom: at("2026-12-01T00:00:00Z"), gifts: [gift("jap_meter", "Jap Meter")], ...over,
});
const START = at("2027-01-05T00:00:00.000Z");

test("the current price stays on sale until the scheduled one starts", () => {
  const v1 = version();
  const v2 = version({ versionNumber: 2, pricePaise: 69900, startsAt: START, effectiveFrom: START });
  const before = resolveVersions(open, [v1, v2], new Date(START.getTime() - 1));
  assert.equal(before.live, v1);
  assert.equal(before.scheduled, v2);
  const after = resolveVersions(open, [v1, v2], START);
  assert.equal(after.live, v2);
  assert.equal(after.scheduled, null);
});

test("when the governing version ends the offer ends; an older version does not return", () => {
  const v1 = version();
  const v2 = version({ versionNumber: 2, effectiveFrom: at("2026-12-20T00:00:00Z"), endsAt: NOW });
  assert.equal(resolveVersions(open, [v1, v2], new Date(NOW.getTime() - 1)).live, v2);
  const r = resolveVersions(open, [v1, v2], NOW);
  assert.equal(r.live, null);
  assert.equal(r.governing, v2);
  assert.equal(offerStatus(open, [v1, v2], NOW), "ENDED");
});

test("an urgent price published while a version is scheduled keeps the schedule", () => {
  const v1 = version();
  const v2 = version({ versionNumber: 2, pricePaise: 69900, startsAt: START, effectiveFrom: START });
  const v3 = version({ versionNumber: 3, pricePaise: 44900, effectiveFrom: NOW });
  const now = resolveVersions(open, [v1, v2, v3], NOW);
  assert.equal(now.live, v3);
  assert.equal(now.scheduled, v2);
  assert.equal(resolveVersions(open, [v1, v2, v3], START).live, v2);
});

test("versions published in the same millisecond resolve to the higher number", () => {
  const a = version({ versionNumber: 1, effectiveFrom: NOW });
  const b = version({ versionNumber: 2, effectiveFrom: NOW });
  assert.equal(resolveVersions(open, [b, a], NOW).live, b);
});

test("drafts and withdrawn versions are never on sale; disabled and archived offers sell nothing", () => {
  assert.equal(resolveVersions(open, [version({ state: "DRAFT", effectiveFrom: null }), version({ state: "WITHDRAWN" })], NOW).live, null);
  assert.equal(resolveVersions({ disabledAt: NOW, archivedAt: null }, [version()], NOW).live, null);
  assert.equal(resolveVersions({ disabledAt: null, archivedAt: NOW }, [version()], NOW).live, null);
});

test("status", () => {
  const draft = version({ state: "DRAFT", effectiveFrom: null });
  const future = version({ startsAt: START, effectiveFrom: START });
  assert.equal(offerStatus(open, [draft], NOW), "DRAFT");
  assert.equal(offerStatus(open, [version({ state: "WITHDRAWN" })], NOW), "DRAFT");
  assert.equal(offerStatus(open, [future], NOW), "SCHEDULED");
  assert.equal(offerStatus(open, [version(), future, draft], NOW), "LIVE");
  assert.equal(offerStatus({ disabledAt: NOW, archivedAt: null }, [version()], NOW), "DISABLED");
  assert.equal(offerStatus({ disabledAt: NOW, archivedAt: NOW }, [version()], NOW), "ARCHIVED");
});

test("publishing needs a price, a plan, a gift, terms and shipping text, and an end that has not passed", () => {
  assert.deepEqual(publishProblems(version({ state: "DRAFT" }), NOW), {});
  const empty = version({ state: "DRAFT", pricePaise: null, planId: null, gifts: [], terms: " ", shippingPolicy: "" });
  assert.deepEqual(Object.keys(publishProblems(empty, NOW)).sort(), ["gifts", "planId", "price", "shippingPolicy", "terms"]);
  assert.deepEqual(Object.keys(publishProblems(version({ state: "DRAFT", endsAt: NOW }), NOW)), ["endsAt"]);
});

test("changes are listed in words an admin can check", () => {
  const from = version({ gifts: [gift("jap_meter", "Jap Meter"), gift("printed_kundali", "Printed Kundali", 5, "FAMILY_BIRTH"), gift("shri_yantra", "Shri Yantra")] });
  const to = version({ pricePaise: 69900, compareAtPaise: 99900, purchaseLimit: 2, planId: "p2", planName: "Gold", planDurationDays: 180, terms: "New", gifts: [gift("jap_meter", "Jap Meter"), gift("printed_kundali", "Printed Kundali", 3, "FAMILY_BIRTH"), gift("horoscope_bracelet", "Horoscope Bracelet", 1, "SUBSCRIBER_BIRTH")] });
  assert.deepEqual(describeChanges(from, to), [
    "Price ₹499 → ₹699",
    "Original price none → ₹999",
    "Plan Premium (365 days) → Gold (180 days)",
    "Purchases per customer 1 → 2",
    "Added gift: Horoscope Bracelet × 1",
    "Removed gift: Shri Yantra",
    "Printed Kundali quantity 5 → 3",
    "Terms changed",
  ]);
  assert.deepEqual(describeChanges(from, from), []);
  assert.deepEqual(describeChanges(null, version())[0], "Price ₹499");
});

test("reordering, renaming and end dates are reported", () => {
  const a = gift("a", "Alpha"), b = gift("b", "Beta");
  assert.deepEqual(describeChanges(version({ gifts: [a, b] }), version({ gifts: [b, a] })), ["Gift order changed"]);
  assert.deepEqual(describeChanges(version({ gifts: [a] }), version({ gifts: [{ ...a, title: "Alpha 2" }] })), ["Alpha renamed to Alpha 2"]);
  assert.deepEqual(describeChanges(version(), version({ endsAt: at("2027-01-31T18:29:00Z") })), ["Ends never → 31 Jan 2027, 11:59 pm IST"]);
});
