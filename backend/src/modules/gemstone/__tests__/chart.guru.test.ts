import { test } from "node:test";
import assert from "node:assert/strict";
import { guruChartFromProfile } from "../chart.guru.js";

const place = { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };
const profile = { dateOfBirth: "1990-06-15", birthTime: "10:30", birthTimeUnknown: false, birthPlace: place };

test("facts are calculated and carry no birth date, time or place", () => {
  const c = guruChartFromProfile(profile);
  assert.ok(c.available && c.timeKnown);
  assert.equal(c.placements.length, 9);
  assert.ok(c.core.some((f) => f.factKey?.startsWith("lagna:sign:")) && c.core.some((f) => f.factKey?.startsWith("dasha:")));
  assert.match(c.placements[0].factKey!, /^planet:sun:house:\d+$/);
  assert.doesNotMatch(JSON.stringify(c), /1990|10:30|Delhi|28\.6|Kolkata/);
});

test("without a birth time there is no ascendant, house or dasha", () => {
  const c = guruChartFromProfile({ ...profile, birthTime: null, birthTimeUnknown: true });
  assert.ok(c.available && !c.timeKnown);
  assert.deepEqual(c.placements, []);
  assert.ok(!c.core.some((f) => /lagna|dasha/.test(f.factKey ?? "")));
});

test("missing details are reported, nothing is assumed", () => {
  assert.deepEqual(guruChartFromProfile({ ...profile, birthPlace: null }), { available: false, reason: "MISSING_DETAILS" });
});

test("a Moon sign that changed on the birth date is explained with both possibilities", () => {
  let found = false;
  for (let day = 1; day <= 5 && !found; day++) {
    const c = guruChartFromProfile({ ...profile, dateOfBirth: `1990-06-0${day}`, birthTime: null, birthTimeUnknown: true });
    assert.ok(c.available);
    found = c.notes.some((n) => /Moon sign.*not certain.* or /.test(n));
    if (found) assert.ok(!c.core.some((f) => f.factKey?.startsWith("moon:sign:")));
  }
  assert.ok(found);
});
