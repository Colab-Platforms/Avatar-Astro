import { test } from "node:test";
import assert from "node:assert/strict";
import { chartFactsFromBirth } from "../chart.facts.js";

const birth = { dateOfBirth: "1990-06-15", timeOfBirth: "10:30", timeUnknown: false, place: { name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" } };

test("chart facts are calculated from birth details", () => {
  const f = chartFactsFromBirth(birth);
  assert.ok(f.sign && f.moon && f.rising && f.timeKnown);
});

test("an ambiguous clock time is said so", async () => {
  const { buildKundali, parseKundaliInput } = await import("../kundali.js");
  const k = buildKundali(parseKundaliInput({ ...birth, dateOfBirth: "2020-11-01", timeOfBirth: "01:30", place: { name: "New York", latitude: 40.71, longitude: -74.0, timezone: "America/New_York" } }));
  assert.ok(k.limitations.some((l) => l.includes("occurred twice")));
});
