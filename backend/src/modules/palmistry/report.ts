/**
 * ASTRO-CP5B.3 — Deterministic standard Palmistry report generator. ZERO LLM (directive §10).
 *
 * Consumes a validated PalmObservation + the rule-engine outcome and produces a structured, source-traceable
 * report. Every personalized item traces Observation → Rule → Source. Missing/unsupported/uncertain features
 * never generate fabricated interpretations. Localization-ready (each item carries a localeKey + English
 * default; the frontend renders via the existing i18n — no runtime LLM translation).
 */
import { type PalmObservation, type LineId, OBSERVATION_SCHEMA_VERSION } from "./observation.js";
import { RULE_CATALOGUE_VERSION } from "./rules.js";
import { matchRules, ENGINE_VERSION, type MatchOutcome } from "./engine.js";
import { SOURCES } from "./sources.js";

export interface ReportItem {
  ruleId: string; text: string; localeKey: string; modifiers: string[];
  source: string; chapter: string; provenance: string; school: string;
  expertReviewStatus: "reviewed" | "unreviewed"; sourceVerified: boolean; limitations?: string;
}
export interface ReportSection { category: string; items: ReportItem[]; }
export interface StandardReport {
  generatedBy: "deterministic-rule-engine"; usedLLM: false;
  versions: { observationSchema: string; ruleCatalogue: string; engine: string };
  handType?: string; handDominance?: string; handednessInPhoto: string;
  observedLines: Record<string, string>;
  sections: ReportSection[];
  uncertainObservations: MatchOutcome["uncertainLines"];
  unsupportedFeatures: string[];
  conflictsNoted: MatchOutcome["suppressedByConflict"];
  schoolsApplied: string[];
  sources: string[];
  limitations: string[];
}

const sourceTitle = (id: string) => SOURCES.find((s) => s.id === id)?.title ?? id;

export function generateStandardReport(obs: PalmObservation, opts: { minConfidence?: number } = {}): StandardReport {
  const outcome = matchRules(obs, opts);
  const byCat = new Map<string, ReportSection>();
  const seen = new Set<string>();
  for (const { rule, modifierNotes } of outcome.matched) {
    if (!byCat.has(rule.interpretationCategory)) byCat.set(rule.interpretationCategory, { category: rule.interpretationCategory, items: [] });
    const dedupe = `${rule.interpretationCategory}:${rule.interpretation}`;
    if (seen.has(dedupe)) continue; seen.add(dedupe);
    byCat.get(rule.interpretationCategory)!.items.push({
      ruleId: rule.id, text: rule.interpretation, localeKey: rule.localeKey, modifiers: modifierNotes,
      source: `${sourceTitle(rule.sourceId)} (${rule.chapter})`, chapter: rule.chapter, provenance: rule.provenance,
      school: rule.school, expertReviewStatus: rule.status.expertReviewed ? "reviewed" : "unreviewed",
      sourceVerified: rule.status.sourceVerified, limitations: rule.limitations,
    });
  }

  const observedLines: Record<string, string> = {};
  const unsupportedFeatures: string[] = [];
  for (const id of ["heart", "head", "life", "fate"] as LineId[]) {
    const l = obs.lines[id];
    observedLines[id] = l?.status ?? "NOT_OBSERVED";
    if (l?.status === "NOT_SUPPORTED") unsupportedFeatures.push(`${id} line (not supported by current detection)`);
  }
  unsupportedFeatures.push("Mount prominence / 3-D elevation (not measurable from a 2-D photo)");

  const limitations = [
    "This report presents TRADITIONAL / CULTURAL palmistry associations for reflection — not scientific fact or prediction.",
    "No medical, lifespan, financial-outcome or guaranteed-future claims are made. The Life Line is not a measure of lifespan.",
    "Only features actually observed (detected or user-confirmed) produced interpretations; nothing was fabricated for missing/uncertain features.",
    "All rules are expertReviewStatus:unreviewed — not yet validated by a qualified palmistry practitioner.",
  ];

  return {
    generatedBy: "deterministic-rule-engine", usedLLM: false,
    versions: { observationSchema: OBSERVATION_SCHEMA_VERSION, ruleCatalogue: RULE_CATALOGUE_VERSION, engine: ENGINE_VERSION },
    handType: obs.handType, handDominance: obs.handDominance, handednessInPhoto: obs.handedness,
    observedLines, sections: [...byCat.values()],
    uncertainObservations: outcome.uncertainLines, unsupportedFeatures,
    conflictsNoted: outcome.suppressedByConflict,
    schoolsApplied: obs.schools ?? ["western-classical"],
    sources: [...new Set(outcome.matched.map((m) => sourceTitle(m.rule.sourceId)))],
    limitations,
  };
}
