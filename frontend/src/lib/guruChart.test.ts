import { describe, expect, it } from "vitest";
import { chartFactsFor, chartPrompt, type GuruChart } from "./guruChart";

const chart: GuruChart = {
  available: true, timeKnown: true,
  core: [{ factKey: "moon:sign:taurus", text: "Moon sign: Taurus" }],
  placements: [{ factKey: "planet:saturn:house:7", text: "Saturn: house 7" }],
};

describe("Guru chart facts", () => {
  it("hands over placements only when the message is about the chart", () => {
    expect(chartFactsFor(chart, "i am worried about my job")).toHaveLength(1);
    expect(chartFactsFor(chart, "where is saturn in my kundli")).toHaveLength(2);
    expect(chartFactsFor(null, "my chart")).toEqual([]);
    expect(chartFactsFor({ available: false, reason: "MISSING_DETAILS" }, "my chart")).toEqual([]);
  });
  it("forbids meanings unless a reviewed rule is supplied", () => {
    expect(chartPrompt(chart, chart.core, [])).toMatch(/do not say what any placement or dasha means/);
    expect(chartPrompt(chart, chart.core, [])).toMatch(/Do not hint at one either/);
    const withRule = chartPrompt(chart, chart.core, [{ factKey: "moon:sign:taurus", meaning: "A reviewed line." }]);
    expect(withRule).toMatch(/Moon sign: Taurus: A reviewed line/);
    expect(withRule).toMatch(/traditionally linked with/);
    expect(chartPrompt(chart, chart.core, [{ factKey: "dasha:venus", meaning: "Unrelated." }])).not.toMatch(/Unrelated/);
    expect(chartPrompt(null, [], [])).toBe("");
  });
});

it("says what is missing and never asks for birth details in chat", () => {
  const prompt = chartPrompt({ ...chart, timeKnown: false, notes: ["Moon sign is not certain."] } as GuruChart, chart.available ? chart.core : [], []);
  expect(prompt).toMatch(/Moon sign is not certain/);
  expect(prompt).toMatch(/Never ask for birth date/);
});
