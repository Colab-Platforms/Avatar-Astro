import { test } from "node:test";
import assert from "node:assert/strict";
import { buildNarrativePrompt, parseNarrative, narrativeStubAllowed } from "../narrative.js";
import type { StandardReport } from "../report.js";

function fakeReport(itemTexts: string[], limitations: string[]): StandardReport {
  return {
    generatedBy: "deterministic-rule-engine", usedLLM: false,
    versions: { observationSchema: "palm-obs@1.0.0", ruleCatalogue: "palm-rules@3.0.0", engine: "palm-engine@1.1.0" },
    handednessInPhoto: "Right",
    observedLines: { head: "DETECTED" },
    sections: [{ category: "mentality", items: itemTexts.map((text, i) => ({
      ruleId: `r${i}`, text, localeKey: `r${i}`, modifiers: [], modifiersHi: [],
      source: "Palmistry for All (Ch. 4)", chapter: "Ch. 4", provenance: "classical", school: "western-classical",
      expertReviewStatus: "unreviewed" as const, sourceVerified: true,
    })) }],
    uncertainObservations: [], unsupportedFeatures: [], unsupportedFeaturesHi: [],
    conflictsNoted: [], schoolsApplied: ["western-classical"], sources: ["Palmistry for All"],
    limitations, limitationsHi: [],
  };
}

test("buildNarrativePrompt is grounded in the report", () => {
  const report = fakeReport(["A clearly etched head line suggests focus."], ["Life Line gives no health info."]);
  const p = buildNarrativePrompt(report);
  assert.ok(p.includes("A clearly etched head line suggests focus."));
  assert.ok(p.includes("Life Line gives no health info."));
  assert.match(p, /ONLY/);
  assert.match(p, /may|possibility/i);
  assert.match(p, /not (a )?guarantee|lifespan|health/i);
});

test("parseNarrative accepts the fixed shape and strips code fences", () => {
  const good = "```json\n" + JSON.stringify({ overview: "o", sections: [{ title: "t", body: "b" }], closing: "c" }) + "\n```";
  const r = parseNarrative(good);
  assert.ok(r.ok && r.value.sections[0].title === "t");
});

test("parseNarrative rejects wrong shape", () => {
  assert.equal(parseNarrative("not json").ok, false);
  assert.equal(parseNarrative(JSON.stringify({ overview: "o" })).ok, false); // missing sections/closing
});

test("buildNarrativePrompt asks for plain, everyday language", () => {
  const p = buildNarrativePrompt(fakeReport(["A clearly etched head line suggests focus."], []));
  assert.match(p, /simple|everyday|plain|short sentences|avoid jargon/i);
});

test("narrativeStubAllowed is development-only and never active in production", () => {
  assert.equal(narrativeStubAllowed({ NODE_ENV: "development" } as any, "1"), true);
  assert.equal(narrativeStubAllowed({ NODE_ENV: "development" } as any, undefined), false, "needs the header");
  // The production opt-in must NOT open the stub, even with the header present.
  assert.equal(narrativeStubAllowed({ NODE_ENV: "production", PALMISTRY_PUBLIC_ENABLED: "1" } as any, "1"), false);
});
