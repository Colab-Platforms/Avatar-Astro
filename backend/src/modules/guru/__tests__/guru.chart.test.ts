import { test } from "node:test";
import assert from "node:assert/strict";
import { chartFactsFor, chartPrompt } from "../guru.chart.js";
import type { GuruChart } from "../../gemstone/chart.guru.js";

const chart: GuruChart = {
  available: true, timeKnown: true,
  core: [{ factKey: "moon:sign:taurus", text: "Moon sign: Taurus" }],
  placements: [{ factKey: "planet:saturn:house:7", text: "Saturn: house 7" }],
} as GuruChart;

test("placements are handed over only when the message is about the chart", () => {
  assert.equal(chartFactsFor(chart, "i am worried about my job").length, 1);
  assert.equal(chartFactsFor(chart, "where is saturn in my kundli").length, 2);
  assert.deepEqual(chartFactsFor(null, "my chart"), []);
  assert.deepEqual(chartFactsFor({ available: false, reason: "MISSING_DETAILS" } as GuruChart, "my chart"), []);
});

test("meanings are forbidden unless a reviewed rule for that fact is supplied", () => {
  assert.match(chartPrompt(chart, chart.available ? chart.core : [], []), /do not say what any placement or dasha means/);
  assert.match(chartPrompt(chart, chart.available ? chart.core : [], []), /Do not hint at one either/);
  const withRule = chartPrompt(chart, chart.available ? chart.core : [], [{ factKey: "moon:sign:taurus", meaning: "A reviewed line." }]);
  assert.match(withRule, /Moon sign: Taurus: A reviewed line/);
  assert.match(withRule, /traditionally linked with/);
  assert.doesNotMatch(chartPrompt(chart, chart.available ? chart.core : [], [{ factKey: "dasha:venus", meaning: "Unrelated." }]), /Unrelated/);
  assert.equal(chartPrompt(null, [], []), "");
});

test("says what is missing and never asks for birth details in chat", () => {
  const prompt = chartPrompt({ ...chart, timeKnown: false, notes: ["Moon sign is not certain."] } as GuruChart, chart.available ? chart.core : [], []);
  assert.match(prompt, /Moon sign is not certain/);
  assert.match(prompt, /Never ask for birth date/);
});
