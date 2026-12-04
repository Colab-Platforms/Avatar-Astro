/**
 * ASTRO-CP5R — Production Palmistry rule catalogue + executable rule schema.
 *
 * Multi-DIMENSIONAL status (master req §8): source verification, commercial rights, expert review and
 * observation support are independent flags (a sourced and reviewed rule can remain inactive because the
 * observation engine cannot obtain its feature). Nothing is called
 * "public-production-eligible" unless it is source-verified AND commercially clear AND observation-supported
 * AND expert-reviewed — and expert review is pending for ALL rules, so publicEligible is currently 0 (honest).
 *
 * `source-grounded` identifies an interpretation extracted from a primary passage that was read. The
 * `status.sourceVerified` flag is true ONLY where the specific passage was verified. combo.simian is
 * inactive-unsupported (needs a real merged-crease observation); illustrative fixtures never load.
 */
import type { LineId, HandType, School } from "./observation.js";
import { CHEIRO_RULES, RESEARCH_RULES } from "./catalogueExpansion.js";
import { SOURCES } from "./sources.js";

export const RULE_CATALOGUE_VERSION = "palm-rules@3.0.0";

export type RuleStage = "production" | "research" | "illustrative" | "inactive-unsupported";
export type RuleProvenance = "source-grounded" | "traditional-consensus";

/** Future observations express independently sourced conditions without accepting unvalidated client fields. */
export interface Condition { subject: "line" | "hand" | "unsupported"; lineId?: LineId; field: string; op: "eq" | "in"; value: unknown; }

/** Independent status dimensions (§8). */
export interface RuleStatus {
  sourceVerified: boolean;       // the specific passage was actually read/verified
  commercialRightsUS: boolean;   // public-domain US (worldwide clearance tracked in sources.ts → needs-review)
  expertReviewed: boolean;       // qualified palmistry practitioner signed off
  observationSupported: boolean; // Engine A can obtain the required observation now (detection OR user tracing)
}

export interface Rule {
  id: string; version: string; stage: RuleStage; provenance: RuleProvenance;
  school: School; sourceId: string; chapter: string; sectionRef?: string; sourceUrl?: string;
  additionalReferences?: { sourceId: string; chapter: string; sectionRef: string; url: string }[];
  featureCategory: string; interpretationCategory: "personality" | "mentality" | "relationships" | "vitality" | "career" | "general";
  requires: Condition[]; exceptions?: Condition[]; modifiers?: { when: Condition[]; note: string; noteHi?: string }[];
  minConfidence?: number; conflictsWith?: string[]; priority: number;
  interpretation: string; interpretationHi?: string; localeKey: string; status: RuleStatus; limitations?: string;
}

export const RULES: Rule[] = [...CHEIRO_RULES, ...RESEARCH_RULES];

export const internalEligible = (r: Rule): boolean =>
  r.stage === "production" && r.status.sourceVerified && r.status.commercialRightsUS && r.status.observationSupported;
export const publicEligible = (r: Rule): boolean =>
  internalEligible(r) && r.status.expertReviewed &&
  [r.sourceId, ...r.additionalReferences?.map(({ sourceId }) => sourceId) ?? []]
    .every((id) => SOURCES.find((source) => source.id === id)?.worldwideClearance === "confirmed");

/** Source-verified, US-rights-cleared, observation-supported rules for internal testing. */
export function loadInternalRules(): Rule[] { return RULES.filter(internalEligible); }
/** Loader for PUBLIC release: additionally requires source-verified + expert-reviewed (currently empty). */
export function loadPublicRules(): Rule[] { return RULES.filter(publicEligible); }

/** Programmatically generated catalogue statistics (master req §9) — the single source of truth for counts. */
export function catalogueStats(rules: Rule[] = RULES) {
  const by = (f: (r: Rule) => string) => rules.reduce<Record<string, number>>((a, r) => ((a[f(r)] = (a[f(r)] ?? 0) + 1), a), {});
  return {
    total: rules.length,
    byStage: by((r) => r.stage),
    bySchool: by((r) => r.school),
    bySource: by((r) => r.sourceId),
    byFeature: by((r) => r.featureCategory),
    sourceVerified: rules.filter((r) => r.status.sourceVerified).length,
    sourceVerificationPending: rules.filter((r) => !r.status.sourceVerified).length,
    commercialRightsUS: rules.filter((r) => r.status.commercialRightsUS).length,
    commercialRightsUSPending: rules.filter((r) => !r.status.commercialRightsUS).length,
    expertReviewed: rules.filter((r) => r.status.expertReviewed).length,
    expertReviewPending: rules.filter((r) => !r.status.expertReviewed).length,
    observationSupported: rules.filter((r) => r.status.observationSupported).length,
    observationUnsupported: rules.filter((r) => !r.status.observationSupported).length,
    internalEligible: rules.filter(internalEligible).length,
    publicEligible: rules.filter(publicEligible).length,
    illustrative: rules.filter((r) => r.stage === "illustrative").length,
    inactiveUnsupported: rules.filter((r) => r.stage === "inactive-unsupported").length,
    withExceptions: rules.filter((r) => r.exceptions?.length).length,
    withModifiers: rules.filter((r) => r.modifiers?.length).length,
    withSupportingSources: rules.filter((r) => r.additionalReferences?.length).length,
  };
}

export function validateCatalogue(rules: Rule[] = RULES): string[] {
  const errs: string[] = []; const ids = rules.map((r) => r.id);
  for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) errs.push(`duplicate rule id ${id}`);
  for (const r of rules) {
    if (!r.sourceId || !r.chapter) errs.push(`${r.id}: missing source/chapter`);
    if (!r.requires?.length) errs.push(`${r.id}: no requires`);
    if (!r.status) errs.push(`${r.id}: missing status flags`);
    const source = SOURCES.find((s) => s.id === r.sourceId);
    if (!source || source.school !== r.school) errs.push(`${r.id}: missing source or source-school mismatch`);
    if (r.status.sourceVerified && (!r.sectionRef || !r.interpretationHi)) errs.push(`${r.id}: verified rules require an exact citation and Hindi text`);
    if (r.status.commercialRightsUS && !source?.commercialUseUS) errs.push(`${r.id}: commercial status exceeds source clearance`);
    if (r.status.observationSupported && r.requires.some((c) => c.subject === "unsupported")) errs.push(`${r.id}: unsupported condition marked observable`);
    if (r.stage === "production" && !internalEligible(r)) errs.push(`${r.id}: production stage is ineligible`);
    for (const conflictId of r.conflictsWith ?? []) {
      if (!ids.includes(conflictId)) errs.push(`${r.id}: unknown conflict target ${conflictId}`);
    }
  }
  return [...new Set(errs)];
}
