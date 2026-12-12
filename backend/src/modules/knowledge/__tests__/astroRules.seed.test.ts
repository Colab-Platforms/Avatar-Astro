import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEntryInput } from "../knowledge.rules.js";
import { guruChartFromProfile } from "../../gemstone/chart.guru.js";

const rules: any[] = JSON.parse(readFileSync(new URL("../../../../prisma/seeds/data/astroRules.json", import.meta.url), "utf8"));

test("every seeded rule is a valid entry with a unique chart fact", () => {
  assert.equal(rules.length, 33);
  assert.equal(new Set(rules.map((r) => r.factKey)).size, 33);
  for (const r of rules) parseEntryInput({ ...r, type: "ASTRO_RULE", sourceSlug: "x", themes: [] });
});

test("the facts of a calculated chart find their seeded rules", () => {
  const c = guruChartFromProfile({
    dateOfBirth: "1990-06-15", birthTime: "10:30", birthTimeUnknown: false,
    birthPlace: { name: "New Delhi", admin1: null, country: null, latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" },
  });
  assert.ok(c.available);
  const known = new Set(rules.map((r) => r.factKey));
  for (const prefix of ["lagna:", "moon:sign:", "dasha:"]) assert.ok(known.has(c.core.find((f) => f.factKey?.startsWith(prefix))!.factKey), prefix);
});
