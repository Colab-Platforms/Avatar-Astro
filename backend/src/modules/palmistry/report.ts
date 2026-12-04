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
  textHi?: string; modifiersHi: string[];
  source: string; chapter: string; provenance: string; school: string;
  sourceUrl?: string; sectionRef?: string;
  additionalReferences?: { source: string; chapter: string; sectionRef: string; url: string }[];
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
  unsupportedFeaturesHi: string[];
  conflictsNoted: MatchOutcome["suppressedByConflict"];
  schoolsApplied: string[];
  sources: string[];
  limitations: string[];
  limitationsHi: string[];
}

const sourceTitle = (id: string) => SOURCES.find((s) => s.id === id)?.title ?? id;

export function generateStandardReport(obs: PalmObservation, opts: { minConfidence?: number } = {}): StandardReport {
  const outcome = matchRules(obs, opts);
  const byCat = new Map<string, ReportSection>();
  const seen = new Set<string>();
  for (const { rule, modifierNotes, modifierNotesHi } of outcome.matched) {
    if (!byCat.has(rule.interpretationCategory)) byCat.set(rule.interpretationCategory, { category: rule.interpretationCategory, items: [] });
    const dedupe = `${rule.school}:${rule.interpretationCategory}:${rule.interpretation}`;
    if (seen.has(dedupe)) continue; seen.add(dedupe);
    byCat.get(rule.interpretationCategory)!.items.push({
      ruleId: rule.id, text: rule.interpretation, textHi: rule.interpretationHi, localeKey: rule.localeKey,
      modifiers: modifierNotes, modifiersHi: modifierNotesHi,
      source: `${sourceTitle(rule.sourceId)} (${rule.chapter})`, chapter: rule.chapter, sectionRef: rule.sectionRef,
      sourceUrl: rule.sourceUrl ?? SOURCES.find((s) => s.id === rule.sourceId)?.url, provenance: rule.provenance,
      additionalReferences: rule.additionalReferences?.map(({ sourceId, ...reference }) => ({ ...reference, source: sourceTitle(sourceId) })),
      school: rule.school, expertReviewStatus: rule.status.expertReviewed ? "reviewed" : "unreviewed",
      sourceVerified: rule.status.sourceVerified, limitations: rule.limitations,
    });
  }

  const observedLines: Record<string, string> = {};
  const unsupportedFeatures: string[] = [
    "Mount prominence / 3-D elevation (not measurable from a 2-D photo)",
    "Secondary and wrist lines",
    "Fine line features, special signs and both-hand comparison",
  ];
  const unsupportedFeaturesHi = [
    "पर्वतों का उभार और त्रिआयामी ऊँचाई (दो आयामी तस्वीर से माप संभव नहीं)",
    "गौण रेखाएँ और मणिबंध रेखाएँ",
    "रेखाओं की सूक्ष्म विशेषताएँ, विशेष चिह्न और दोनों हाथों की तुलना",
  ];
  const lineNamesHi = { heart: "हृदय रेखा", head: "मस्तिष्क रेखा", life: "जीवन रेखा", fate: "भाग्य रेखा" };
  for (const id of ["heart", "head", "life", "fate"] as LineId[]) {
    const l = obs.lines[id];
    observedLines[id] = l?.status ?? "NOT_OBSERVED";
    if (l?.status === "NOT_SUPPORTED") {
      unsupportedFeatures.push(`${id} line (unsupported by the current observation method)`);
      unsupportedFeaturesHi.push(`${lineNamesHi[id]} (वर्तमान अवलोकन विधि में उपलब्ध नहीं)`);
    }
  }

  const limitations = [
    "This report presents traditional palmistry symbolism for reflection.",
    "The Life Line cannot establish lifespan or health. Palmistry cannot establish future events.",
    "Interpretations require a definitive observation or an explicit user confirmation.",
    "The rules are awaiting review by a qualified palmistry practitioner.",
  ];
  const limitationsHi = [
    "इस रिपोर्ट में चिंतन के लिए हस्तरेखा परंपरा के प्रतीक दिए गए हैं।",
    "जीवन रेखा से आयु या स्वास्थ्य तय नहीं होता। हस्तरेखा से भविष्य की घटनाएँ तय नहीं होतीं।",
    "व्याख्या के लिए स्पष्ट अवलोकन या आपकी पुष्टि आवश्यक है।",
    "इन नियमों की किसी योग्य हस्तरेखा विशेषज्ञ से समीक्षा बाकी है।",
  ];

  return {
    generatedBy: "deterministic-rule-engine", usedLLM: false,
    versions: { observationSchema: OBSERVATION_SCHEMA_VERSION, ruleCatalogue: RULE_CATALOGUE_VERSION, engine: ENGINE_VERSION },
    handType: obs.handType, handDominance: obs.handDominance, handednessInPhoto: obs.handedness,
    observedLines, sections: [...byCat.values()],
    uncertainObservations: outcome.uncertainLines, unsupportedFeatures, unsupportedFeaturesHi,
    conflictsNoted: outcome.suppressedByConflict,
    schoolsApplied: obs.schools ?? ["western-classical"],
    sources: [...new Set(outcome.matched.flatMap(({ rule }) =>
      [sourceTitle(rule.sourceId), ...rule.additionalReferences?.map(({ sourceId }) => sourceTitle(sourceId)) ?? []]))],
    limitations, limitationsHi,
  };
}
