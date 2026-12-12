import { describe, expect, it } from "vitest";
import { stripUncalculated } from "./guruReport";

describe("stripUncalculated", () => {
  it("removes scores, dates and sources but keeps the reflection", () => {
    const out = stripUncalculated({
      diagnosis: { summary: "s", rootCause: "r", saturnScore: 78, areaScores: { Career: 8 }, planetaryInfluence: "Saturn" },
      forecast: { reliefFrom: "Sep 2025" }, planetDashboard: [{ planet: "Sun", score: 85 }], gemstone: { name: "x" },
      karmaScore: { current: 15 }, timeline: [{ week: 1 }],
      mantra: { sanskrit: "ॐ", source: "invented" }, remedies: [{ name: "walk", effectiveness: 90 }], guidance: "g",
    });
    expect(out).toEqual({
      diagnosis: { summary: "s", rootCause: "r" }, mantra: { sanskrit: "ॐ" }, remedies: [{ name: "walk" }], guidance: "g",
    });
  });
  it("returns null for a reply that is not a report", () => {
    expect(stripUncalculated(null)).toBeNull();
    expect(stripUncalculated([1])).toBeNull();
  });
});
