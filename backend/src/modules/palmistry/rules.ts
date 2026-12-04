/**
 * ASTRO-CP5R — Production Palmistry rule catalogue + executable rule schema.
 *
 * Multi-DIMENSIONAL status (master req §8): source verification, commercial rights, expert review and
 * observation support are INDEPENDENT flags (a rule can be sourced + reviewed yet inactive because the
 * observation engine can't obtain its feature, or source-pending yet internally testable). Nothing is called
 * "public-production-eligible" unless it is source-verified AND commercially clear AND observation-supported
 * AND expert-reviewed — and expert review is pending for ALL rules, so publicEligible is currently 0 (honest).
 *
 * Source grounding is honest: `source-grounded` = taken from a public-domain chapter actually read; the
 * `status.sourceVerified` flag is true ONLY where the specific passage was verified. combo.simian is
 * inactive-unsupported (needs a real merged-crease observation); illustrative fixtures never load.
 */
import type { LineId, HandType, School } from "./observation.js";

export const RULE_CATALOGUE_VERSION = "palm-rules@2.0.0";

export type RuleStage = "production" | "research" | "illustrative" | "inactive-unsupported";
export type RuleProvenance = "source-grounded" | "traditional-consensus";

export interface Condition { subject: "line" | "hand"; lineId?: LineId; field: string; op: "eq" | "in"; value: unknown; }

/** Independent status dimensions (§8). */
export interface RuleStatus {
  sourceVerified: boolean;       // the specific passage was actually read/verified
  commercialRightsUS: boolean;   // public-domain US (worldwide clearance tracked in sources.ts → needs-review)
  expertReviewed: boolean;       // qualified palmistry practitioner signed off
  observationSupported: boolean; // Engine A can obtain the required observation now (detection OR user tracing)
}

export interface Rule {
  id: string; version: string; stage: RuleStage; provenance: RuleProvenance;
  school: School; sourceId: string; chapter: string; sectionRef?: string;
  featureCategory: string; interpretationCategory: "personality" | "mentality" | "relationships" | "vitality" | "career" | "general";
  requires: Condition[]; exceptions?: Condition[]; modifiers?: { when: Condition[]; note: string }[];
  minConfidence?: number; conflictsWith?: string[]; priority: number;
  interpretation: string; localeKey: string; status: RuleStatus; limitations?: string;
}

const line = (lineId: LineId, field: string, value: unknown): Condition => ({ subject: "line", lineId, field, op: "eq", value });
const hand = (value: HandType): Condition => ({ subject: "hand", field: "handType", op: "eq", value });
const S = (sourceVerified: boolean, observationSupported: boolean): RuleStatus => ({ sourceVerified, commercialRightsUS: true, expertReviewed: false, observationSupported });

export const RULES: Rule[] = [
  // ───── HEAD LINE — SOURCE-GROUNDED + VERIFIED (Cheiro, Palmistry for All, Ch II; read 2026-12-02) ─────
  { id: "head.length.long", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head",
    featureCategory: "head-line", interpretationCategory: "mentality", requires: [line("head", "length", "long")], status: S(true, true),
    interpretation: "In classical palmistry a long, clearly-marked Head Line is traditionally associated with a reflective, reasoning turn of mind.", localeKey: "palm.rule.head.length.long", priority: 10 },
  { id: "head.length.short", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head",
    featureCategory: "head-line", interpretationCategory: "mentality", requires: [line("head", "length", "short")], status: S(true, true),
    interpretation: "In classical palmistry a short Head Line is traditionally associated with a preference for the concrete and immediate over extended abstraction.", localeKey: "palm.rule.head.length.short", priority: 10 },
  { id: "head.direction.across", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head",
    featureCategory: "head-line", interpretationCategory: "mentality", requires: [line("head", "direction", "across")], status: S(true, true),
    interpretation: "A Head Line running fairly straight across the palm is traditionally read as a practical, level-headed orientation.", localeKey: "palm.rule.head.direction.across", conflictsWith: ["head.direction.sloping"], priority: 10 },
  { id: "head.direction.sloping", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head",
    featureCategory: "head-line", interpretationCategory: "mentality", requires: [line("head", "direction", "sloping")], status: S(true, true),
    interpretation: "A Head Line that slopes toward the Mount of the Moon is traditionally read as an imaginative, creative leaning.", localeKey: "palm.rule.head.direction.sloping", conflictsWith: ["head.direction.across"], priority: 10,
    modifiers: [{ when: [hand("Water")], note: "On a Water hand this imaginative leaning is traditionally felt especially strongly." }] },
  { id: "head.origin.joined", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head",
    featureCategory: "head-line", interpretationCategory: "personality", requires: [line("head", "originWithLife", "joined")], status: S(true, true),
    interpretation: "A Head Line joined to the Life Line at the start is traditionally associated with a sensitive, cautious disposition in early life.", localeKey: "palm.rule.head.origin.joined", conflictsWith: ["head.origin.separated"], priority: 10 },
  { id: "head.origin.separated", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head",
    featureCategory: "head-line", interpretationCategory: "personality", requires: [line("head", "originWithLife", "separated")], status: S(true, true),
    interpretation: "A clear gap between Head and Life Lines at the start is traditionally associated with independence of thought and quick self-reliant judgement.", localeKey: "palm.rule.head.origin.separated", conflictsWith: ["head.origin.joined"], priority: 10 },

  // ───── LIFE LINE — SOURCE-GROUNDED + VERIFIED (Cheiro, Ch III) ─────
  { id: "life.sweep.wide", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch III — The Line of Life",
    featureCategory: "life-line", interpretationCategory: "vitality", requires: [line("life", "sweep", "wide")], status: S(true, true),
    interpretation: "A Life Line that sweeps well out into the palm is traditionally associated with a warm, energetic physical temperament.", localeKey: "palm.rule.life.sweep.wide", conflictsWith: ["life.sweep.narrow"], priority: 10, limitations: "Traditional vitality symbolism only — NOT a measure of lifespan or health." },
  { id: "life.sweep.narrow", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch III — The Line of Life",
    featureCategory: "life-line", interpretationCategory: "vitality", requires: [line("life", "sweep", "narrow")], status: S(true, true),
    interpretation: "A Life Line lying close to the thumb is traditionally associated with a more reserved, measured physical temperament.", localeKey: "palm.rule.life.sweep.narrow", conflictsWith: ["life.sweep.wide"], priority: 10, limitations: "Traditional symbolism only — NOT a measure of lifespan or health." },

  // ───── HEART LINE — GENERAL meaning SOURCE-GROUNDED + VERIFIED (Benham Ch V, read 2026-12-02) ─────
  { id: "heart.present.strong", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart",
    featureCategory: "heart-line", interpretationCategory: "relationships", requires: [line("heart", "continuity", "continuous")], status: S(true, true),
    interpretation: "A clear, continuous Heart Line is traditionally associated with a warm, affectionate and sympathetic emotional nature.", localeKey: "palm.rule.heart.present.strong", priority: 8 },
  // ── Heart termination/shape — SOURCE PENDING (Benham Ch V 'Part 2' not yet read): internal-only, NOT public ──
  { id: "heart.termination.jupiter", version: "2.0.0", stage: "production", provenance: "traditional-consensus", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart (Part 2, pending)",
    featureCategory: "heart-line", interpretationCategory: "relationships", requires: [line("heart", "terminationRegion", "Jupiter")], status: S(false, true),
    interpretation: "A Heart Line ending toward the Mount of Jupiter is traditionally associated with idealism and warmth in close relationships.", localeKey: "palm.rule.heart.termination.jupiter", priority: 7, limitations: "Source-verification pending (Benham Ch V Part 2). Internal testing only; not public until verified + reviewed." },
  { id: "heart.termination.saturn", version: "2.0.0", stage: "production", provenance: "traditional-consensus", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart (Part 2, pending)",
    featureCategory: "heart-line", interpretationCategory: "relationships", requires: [line("heart", "terminationRegion", "Saturn")], status: S(false, true),
    interpretation: "A Heart Line ending toward the Mount of Saturn is traditionally associated with a more self-contained emotional style.", localeKey: "palm.rule.heart.termination.saturn", priority: 7, limitations: "Source-verification pending (Benham Ch V Part 2). Internal only." },

  // ───── FATE LINE — SOURCE-GROUNDED + VERIFIED (Cheiro Ch V 'Line of Destiny', read 2026-12-02) ─────
  // Observation-supported via USER TRACING (the ONNX candidate lacks a fate class) — directive §7 requires
  // Fate literature extraction regardless of current auto-detection support.
  { id: "fate.origin.life", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch V — The Line of Destiny",
    featureCategory: "fate-line", interpretationCategory: "career", requires: [line("fate", "originRegion", "life")], status: S(true, true),
    interpretation: "A Fate Line rising from the Line of Life is traditionally read as a destiny shaped by one's own determined effort to make one's own way.", localeKey: "palm.rule.fate.origin.life", priority: 9, limitations: "Traditional career/direction symbolism only; no guaranteed outcomes." },
  { id: "fate.origin.moon", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch V — The Line of Destiny",
    featureCategory: "fate-line", interpretationCategory: "career", requires: [line("fate", "originRegion", "moon")], status: S(true, true),
    interpretation: "A Fate Line rising from the Mount of the Moon is traditionally read as a path strongly influenced by imagination and by other people or external circumstances.", localeKey: "palm.rule.fate.origin.moon", priority: 9, limitations: "Traditional symbolism only." },
  { id: "fate.absent", version: "2.0.0", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch V — The Line of Destiny",
    featureCategory: "fate-line", interpretationCategory: "career", requires: [line("fate", "continuity", "broken")], status: S(true, true),
    interpretation: "A broken or faint Fate Line is traditionally read as a life of changing circumstances, carving one's direction from day to day rather than a single fixed path.", localeKey: "palm.rule.fate.absent", priority: 7, limitations: "Traditional symbolism only; not a prediction." },

  // ───── INDIAN SCHOOL — SOURCE PENDING (named primary edition not yet verified): internal-only ─────
  { id: "head.origin.joined.samudrika", version: "2.0.0", stage: "production", provenance: "traditional-consensus", school: "indian-samudrika", sourceId: "samudrika-tradition", chapter: "Hast Samudrika — Mastishk Rekha",
    featureCategory: "head-line", interpretationCategory: "personality", requires: [line("head", "originWithLife", "joined")], status: S(false, true),
    interpretation: "In the Samudrika tradition a Mastishk Rekha joined with the Jeevan Rekha at origin is often associated with strong family attachment and prudence in youth.", localeKey: "palm.rule.head.origin.joined.samudrika", priority: 9, limitations: "Source-verification pending (named primary edition). Presented separately from the Western reading; internal only." },

  // ───── INACTIVE / NOT YET SUPPORTED (catalogued, never loaded) ─────
  { id: "combo.simian", version: "2.0.0", stage: "inactive-unsupported", provenance: "traditional-consensus", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V/VI — Heart & Head",
    featureCategory: "combination", interpretationCategory: "personality", requires: [line("head", "mergedHeadHeart", true)], status: S(false, false),
    interpretation: "A true Simian crease (a single transverse line replacing separate Head and Heart Lines) is traditionally read as unusual intensity and focus — to interpret with care.", localeKey: "palm.rule.combo.simian", priority: 20, limitations: "INACTIVE: needs a genuinely-observed merged head+heart crease which Engine A does not produce. Replaces the incorrect CP4 combo." },

  // ───── ILLUSTRATIVE (never loaded) ─────
  { id: "combo.sloping-head.water-hand", version: "0.1.0", stage: "illustrative", provenance: "traditional-consensus", school: "western-classical", sourceId: "heron-allen-1885", chapter: "Hand types + Head Line",
    featureCategory: "combination", interpretationCategory: "career", requires: [line("head", "direction", "sloping"), hand("Water")], status: S(false, true),
    interpretation: "ILLUSTRATIVE fixture only — not a verified single-source combination.", localeKey: "palm.rule.combo.sloping.water", priority: 15, limitations: "Illustrative fixture; excluded from all loaders. The Water-hand nuance is a MODIFIER on head.direction.sloping instead." },
];

export const internalEligible = (r: Rule): boolean => r.stage === "production" && r.status.observationSupported;
export const publicEligible = (r: Rule): boolean =>
  r.stage === "production" && r.status.sourceVerified && r.status.commercialRightsUS && r.status.observationSupported && r.status.expertReviewed;

/** Loader for INTERNAL testing (feature flag-OFF): production + observation-supported (source may be pending). */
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
    expertReviewed: rules.filter((r) => r.status.expertReviewed).length,
    expertReviewPending: rules.filter((r) => !r.status.expertReviewed).length,
    observationSupported: rules.filter((r) => r.status.observationSupported).length,
    observationUnsupported: rules.filter((r) => !r.status.observationSupported).length,
    internalEligible: rules.filter(internalEligible).length,
    publicEligible: rules.filter(publicEligible).length,
    illustrative: rules.filter((r) => r.stage === "illustrative").length,
    inactiveUnsupported: rules.filter((r) => r.stage === "inactive-unsupported").length,
  };
}

export function validateCatalogue(rules: Rule[] = RULES): string[] {
  const errs: string[] = []; const ids = rules.map((r) => r.id);
  for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) errs.push(`duplicate rule id ${id}`);
  for (const r of rules) {
    if (!r.sourceId || !r.chapter) errs.push(`${r.id}: missing source/chapter`);
    if (!r.requires?.length) errs.push(`${r.id}: no requires`);
    if (!r.status) errs.push(`${r.id}: missing status flags`);
    if (publicEligible(r) && !r.status.expertReviewed) errs.push(`${r.id}: publicEligible without expert review (invariant breach)`);
  }
  return [...new Set(errs)];
}
