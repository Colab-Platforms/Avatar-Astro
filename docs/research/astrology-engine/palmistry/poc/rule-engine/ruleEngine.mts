/**
 * ASTRO-CP4C — Deterministic Palmistry rule-engine PoC (isolated, TypeScript, NO LLM).
 *
 * Demonstrates: structured observation schema, a source catalogue, source-grounded individual + combination
 * rules, rule matching with priority/exceptions/conflict handling, missing/unsupported handling, duplicate
 * prevention, source traceability, and deterministic report generation — with DIFFERENT reports for DIFFERENT
 * observation profiles. Run: `cd backend && npx tsx ../docs/research/astrology-engine/palmistry/poc/rule-engine/run.mts`
 *
 * HONESTY: interpretation texts are our own concise summaries of PUBLIC-DOMAIN traditional sources (never
 * copied competitor prose). Each rule declares its provenance:
 *   - "source-grounded"       : taken from a specific public-domain chapter actually read (Cheiro 1916 Ch II/III).
 *   - "traditional-consensus" : widely documented association, summarised, cited at source level.
 *   - "illustrative-fixture"  : placeholder shape for expert review; NOT a validated interpretation.
 * Every rule is expertReviewStatus:"unreviewed". Nothing here is expert-validated yet (directive §8.6).
 */

// ─── Observation schema (what Engine A would produce; here: synthetic/typed) ──────────────────
export type Provenance =
  | "AUTOMATICALLY_DETECTED" | "USER_CONFIRMED" | "USER_TRACED" | "EXPERT_CONFIRMED"
  | "LOW_CONFIDENCE" | "NOT_VISIBLE" | "NOT_SUPPORTED";

export type LineId = "heart" | "head" | "life" | "fate";
export type HandType = "Earth" | "Air" | "Fire" | "Water";

export interface LineObservation {
  status: "DETECTED" | "LOW_CONFIDENCE" | "NOT_VISIBLE" | "NOT_SUPPORTED";
  provenance: Provenance;
  confidence: number;                 // [0,1]
  length?: "short" | "average" | "long";
  shape?: "straight" | "curved" | "sloping" | "wavy";
  originWithLife?: "joined" | "separated";   // head line only
  curveIntoPalm?: "close-to-thumb" | "moderate" | "wide";  // life line only
  terminationMount?: "Jupiter" | "Saturn" | "between" | "other"; // heart line only
}

export interface PalmObservation {
  handedness: "Left" | "Right";
  handType?: HandType;
  lines: Partial<Record<LineId, LineObservation>>;
  /** schools the user/report wants applied; rules of other schools are filtered out (not silently merged). */
  schools?: Array<"western-classical" | "indian-samudrika">;
}

// ─── Source catalogue (real, public-domain) ───────────────────────────────────────────────────
export interface Source {
  id: string; title: string; author: string; year: number; school: string;
  url: string; copyright: "public-domain-US" | "traditional-concept"; commercialUse: boolean;
}
export const SOURCES: Source[] = [
  { id: "cheiro-pfa-1916", title: "Palmistry for All", author: "Cheiro (Louis Hamon)", year: 1916, school: "western-classical", url: "https://www.gutenberg.org/ebooks/20480", copyright: "public-domain-US", commercialUse: true },
  { id: "benham-1900", title: "The Laws of Scientific Hand Reading", author: "William G. Benham", year: 1900, school: "western-classical", url: "https://archive.org/details/lawsscientifich00benhgoog", copyright: "public-domain-US", commercialUse: true },
  { id: "heron-allen-1885", title: "A Manual of Cheirosophy", author: "Edward Heron-Allen", year: 1885, school: "western-classical", url: "https://archive.org/details/manualofcheiroso00hero", copyright: "public-domain-US", commercialUse: true },
  { id: "samudrika-tradition", title: "Hast Samudrika Shastra (traditional concepts)", author: "Traditional/various", year: 0, school: "indian-samudrika", url: "https://en.wikipedia.org/wiki/Samudrika_Shastra", copyright: "traditional-concept", commercialUse: true },
];

// ─── Rule schema (directive §8.1) ──────────────────────────────────────────────────────────────
type Op = "eq" | "in";
interface Condition { line?: LineId; prop: keyof LineObservation | "handType"; op: Op; value: unknown; }
export interface Rule {
  id: string; version: string;
  featureCategory: string; interpretationCategory: "personality" | "career" | "relationships" | "mentality" | "vitality" | "general";
  school: "western-classical" | "indian-samudrika";
  sourceId: string; chapter: string;
  provenance: "source-grounded" | "traditional-consensus" | "illustrative-fixture";
  requires: Condition[];               // ALL must hold (and referenced lines must be observed, see engine)
  minProvenanceLevel?: Provenance[];    // acceptable provenance for the referenced line(s)
  interpretation: string;              // our own summary (localization key would wrap this in prod)
  localeKey: string;
  exceptions?: string[];
  conflictsWith?: string[];
  priority: number;                    // higher wins on conflict
  expertReviewStatus: "unreviewed" | "reviewed";
  limitations?: string;
}

// ─── Rule catalogue (15 rules; see provenance on each) ──────────────────────────────────────────
export const RULES: Rule[] = [
  // Head line — SOURCE-GROUNDED (Cheiro 1916, Ch II, read 2026-12-02)
  { id: "head.length.long", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "mentality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head", provenance: "source-grounded",
    requires: [{ line: "head", prop: "length", op: "eq", value: "long" }], interpretation: "A long, well-marked Head Line is traditionally read as strong mental capacity and sustained reasoning power.", localeKey: "palm.rule.head.length.long", priority: 10, expertReviewStatus: "unreviewed" },
  { id: "head.length.short", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "mentality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head", provenance: "source-grounded",
    requires: [{ line: "head", prop: "length", op: "eq", value: "short" }], interpretation: "A short Head Line is traditionally associated with a focus on the concrete and immediate rather than extended abstract reasoning.", localeKey: "palm.rule.head.length.short", priority: 10, expertReviewStatus: "unreviewed" },
  { id: "head.shape.straight", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "mentality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head", provenance: "source-grounded",
    requires: [{ line: "head", prop: "shape", op: "eq", value: "straight" }], interpretation: "A Head Line running straight across the palm is traditionally read as practical, level-headed and materially-directed thinking.", localeKey: "palm.rule.head.shape.straight", priority: 10, expertReviewStatus: "unreviewed" },
  { id: "head.shape.sloping", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "mentality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head", provenance: "source-grounded",
    requires: [{ line: "head", prop: "shape", op: "eq", value: "sloping" }], interpretation: "A Head Line that slopes toward the Mount of the Moon is traditionally read as an imaginative, creative turn of mind.", localeKey: "palm.rule.head.shape.sloping", exceptions: ["If it droops very steeply, classical texts caution against over-dominance of imagination."], priority: 10, expertReviewStatus: "unreviewed" },
  { id: "head.origin.joined", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "personality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head", provenance: "source-grounded",
    requires: [{ line: "head", prop: "originWithLife", op: "eq", value: "joined" }], interpretation: "A Head Line joined to the Life Line at its start is traditionally read as a sensitive, cautious disposition in early life.", localeKey: "palm.rule.head.origin.joined", conflictsWith: ["head.origin.separated"], priority: 10, expertReviewStatus: "unreviewed" },
  { id: "head.origin.separated", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "personality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch II — The Line of Head", provenance: "source-grounded",
    requires: [{ line: "head", prop: "originWithLife", op: "eq", value: "separated" }], interpretation: "A clear space between the Head and Life lines at the start is traditionally read as independence of thought and quick, self-reliant judgement.", localeKey: "palm.rule.head.origin.separated", conflictsWith: ["head.origin.joined"], priority: 10, expertReviewStatus: "unreviewed" },
  // Life line — SOURCE-GROUNDED (Cheiro 1916, Ch III)
  { id: "life.curve.wide", version: "0.1.0", featureCategory: "life-line", interpretationCategory: "vitality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch III — The Line of Life", provenance: "source-grounded",
    requires: [{ line: "life", prop: "curveIntoPalm", op: "eq", value: "wide" }], interpretation: "A Life Line that sweeps well out into the palm is traditionally read as a robust constitution and abundant physical energy.", localeKey: "palm.rule.life.curve.wide", limitations: "Not a measure of lifespan; traditional vitality symbolism only.", priority: 10, expertReviewStatus: "unreviewed" },
  { id: "life.curve.close", version: "0.1.0", featureCategory: "life-line", interpretationCategory: "vitality", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "Ch III — The Line of Life", provenance: "source-grounded",
    requires: [{ line: "life", prop: "curveIntoPalm", op: "eq", value: "close-to-thumb" }], interpretation: "A Life Line lying close to the thumb is traditionally read as a more reserved physical energy and a measured pace.", localeKey: "palm.rule.life.curve.close", limitations: "Not a measure of lifespan.", priority: 10, expertReviewStatus: "unreviewed" },
  // Heart line — TRADITIONAL-CONSENSUS (Benham Ch V / Cheiro Ch VII, summarised; start-mount distinction not quoted verbatim)
  { id: "heart.term.jupiter", version: "0.1.0", featureCategory: "heart-line", interpretationCategory: "relationships", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart", provenance: "traditional-consensus",
    requires: [{ line: "heart", prop: "terminationMount", op: "eq", value: "Jupiter" }], interpretation: "A Heart Line ending under the Mount of Jupiter (first finger) is traditionally read as idealistic, warm affection and high relational standards.", localeKey: "palm.rule.heart.term.jupiter", priority: 8, expertReviewStatus: "unreviewed" },
  { id: "heart.term.saturn", version: "0.1.0", featureCategory: "heart-line", interpretationCategory: "relationships", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart", provenance: "traditional-consensus",
    requires: [{ line: "heart", prop: "terminationMount", op: "eq", value: "Saturn" }], interpretation: "A Heart Line ending under the Mount of Saturn (middle finger) is traditionally read as a more self-directed or physically-expressed affection.", localeKey: "palm.rule.heart.term.saturn", priority: 8, expertReviewStatus: "unreviewed" },
  { id: "heart.shape.curved", version: "0.1.0", featureCategory: "heart-line", interpretationCategory: "relationships", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart", provenance: "traditional-consensus",
    requires: [{ line: "heart", prop: "shape", op: "eq", value: "curved" }], interpretation: "A curved Heart Line is traditionally read as outwardly expressive, demonstrative affection.", localeKey: "palm.rule.heart.shape.curved", priority: 7, expertReviewStatus: "unreviewed" },
  { id: "heart.shape.straight", version: "0.1.0", featureCategory: "heart-line", interpretationCategory: "relationships", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V — The Line of Heart", provenance: "traditional-consensus",
    requires: [{ line: "heart", prop: "shape", op: "eq", value: "straight" }], interpretation: "A straight Heart Line is traditionally read as a more reserved, inwardly-held emotional style.", localeKey: "palm.rule.heart.shape.straight", priority: 7, expertReviewStatus: "unreviewed" },
  // Combination rules
  { id: "combo.simian", version: "0.1.0", featureCategory: "combination", interpretationCategory: "personality", school: "western-classical", sourceId: "benham-1900", chapter: "Ch V/VI — Heart & Head", provenance: "traditional-consensus",
    requires: [{ line: "head", prop: "originWithLife", op: "eq", value: "joined" }, { line: "heart", prop: "shape", op: "eq", value: "straight" }], interpretation: "When the Head and Heart themes run together strongly (a single dominant transverse crease is the classic 'Simian' pattern), tradition reads unusual intensity and single-minded focus — a configuration to interpret with care.", localeKey: "palm.rule.combo.simian", priority: 20, expertReviewStatus: "unreviewed", limitations: "True Simian crease requires a merged head+heart line observation; approximated here by combination — needs Engine A support + expert review." },
  { id: "combo.sloping-head.water-hand", version: "0.1.0", featureCategory: "combination", interpretationCategory: "career", school: "western-classical", sourceId: "heron-allen-1885", chapter: "Hand types + Head Line", provenance: "illustrative-fixture",
    requires: [{ line: "head", prop: "shape", op: "eq", value: "sloping" }, { prop: "handType", op: "eq", value: "Water" }], interpretation: "An imaginative (sloping) Head Line on a Water hand is illustratively combined as a strong creative/artistic leaning — ILLUSTRATIVE fixture pending source grounding + expert review.", localeKey: "palm.rule.combo.sloping.water", priority: 15, expertReviewStatus: "unreviewed", limitations: "Illustrative only; not a verified single-source interpretation." },
  // Indian-school example (traditional-consensus) to demonstrate school filtering / disagreement handling
  { id: "head.origin.joined.samudrika", version: "0.1.0", featureCategory: "head-line", interpretationCategory: "personality", school: "indian-samudrika", sourceId: "samudrika-tradition", chapter: "Hast Samudrika — Mastishk Rekha", provenance: "traditional-consensus",
    requires: [{ line: "head", prop: "originWithLife", op: "eq", value: "joined" }], interpretation: "In the Samudrika tradition a Mastishk Rekha joined with the Jeevan Rekha at origin is often read as strong family attachment and prudence in youth.", localeKey: "palm.rule.head.origin.joined.samudrika", priority: 9, expertReviewStatus: "unreviewed", limitations: "Different school from the Western reading of the same feature; presented separately, never merged." },
];

// ─── Engine ──────────────────────────────────────────────────────────────────────────────────
const OBSERVED = new Set(["DETECTED", "LOW_CONFIDENCE"]);
const condHolds = (obs: PalmObservation, c: Condition): { ok: boolean; reason?: string } => {
  if (c.prop === "handType") return { ok: obs.handType != null && obs.handType === c.value };
  const line = c.line ? obs.lines[c.line] : undefined;
  if (!line) return { ok: false, reason: `line ${c.line} not observed` };
  if (!OBSERVED.has(line.status)) return { ok: false, reason: `line ${c.line} status ${line.status}` };
  const v = (line as any)[c.prop];
  if (v == null) return { ok: false, reason: `line ${c.line}.${String(c.prop)} not measured` };
  return { ok: c.op === "in" ? (c.value as unknown[]).includes(v) : v === c.value };
};

export interface MatchedRule { rule: Rule; sourceTitle: string; }
export interface ReportSection { category: string; items: { ruleId: string; text: string; source: string; chapter: string; provenance: string; expertReviewStatus: string; limitations?: string }[]; }
export interface StandardReport {
  generatedBy: "deterministic-rule-engine"; usedLLM: false;
  handType?: HandType;
  observedLines: Record<string, string>;        // lineId -> status
  sections: ReportSection[];
  conflictsNoted: { feature: string; keptRuleId: string; alsoMatchedRuleId: string; note: string }[];
  schoolsApplied: string[];
  limitations: string[];
  sourceList: string[];
}

export function matchRules(obs: PalmObservation): MatchedRule[] {
  const schools = obs.schools ?? ["western-classical"]; // default: do NOT mix schools unless asked
  const out: MatchedRule[] = [];
  for (const rule of RULES) {
    if (!schools.includes(rule.school)) continue;                 // school filtering (no silent mixing)
    if (rule.requires.every((c) => condHolds(obs, c).ok)) {
      out.push({ rule, sourceTitle: SOURCES.find((s) => s.id === rule.sourceId)?.title ?? rule.sourceId });
    }
  }
  return out;
}

export function generateStandardReport(obs: PalmObservation): StandardReport {
  const matched = matchRules(obs);
  // conflict resolution: within a conflict set, keep highest priority; record the suppressed one.
  const suppressed = new Set<string>();
  const conflictsNoted: StandardReport["conflictsNoted"] = [];
  for (const m of matched) for (const cid of m.rule.conflictsWith ?? []) {
    const other = matched.find((x) => x.rule.id === cid);
    if (other && !suppressed.has(m.rule.id) && !suppressed.has(other.rule.id)) {
      const [keep, drop] = m.rule.priority >= other.rule.priority ? [m, other] : [other, m];
      suppressed.add(drop.rule.id);
      conflictsNoted.push({ feature: keep.rule.featureCategory, keptRuleId: keep.rule.id, alsoMatchedRuleId: drop.rule.id, note: "Higher-priority rule kept; conflicting match recorded, not merged." });
    }
  }
  const live = matched.filter((m) => !suppressed.has(m.rule.id));
  // group by interpretation category; dedupe identical texts
  const byCat = new Map<string, ReportSection>();
  const seen = new Set<string>();
  for (const m of live.sort((a, b) => b.rule.priority - a.rule.priority)) {
    const key = m.rule.interpretationCategory;
    if (!byCat.has(key)) byCat.set(key, { category: key, items: [] });
    const dedupeKey = `${key}:${m.rule.interpretation}`;
    if (seen.has(dedupeKey)) continue; seen.add(dedupeKey);
    byCat.get(key)!.items.push({ ruleId: m.rule.id, text: m.rule.interpretation, source: `${m.sourceTitle} (${m.rule.chapter})`, chapter: m.rule.chapter, provenance: m.rule.provenance, expertReviewStatus: m.rule.expertReviewStatus, limitations: m.rule.limitations });
  }
  const observedLines: Record<string, string> = {};
  for (const id of ["heart", "head", "life", "fate"] as LineId[]) observedLines[id] = obs.lines[id]?.status ?? "NOT_OBSERVED";
  const limitations = [
    "Traditional/cultural associations, not scientific prediction. No medical, lifespan, or guaranteed-outcome claims.",
    "Only features actually observed produced interpretations; unobserved features were skipped (no fabrication).",
    "All rules are expertReviewStatus:unreviewed — not yet validated by a qualified palmist.",
  ];
  return {
    generatedBy: "deterministic-rule-engine", usedLLM: false, handType: obs.handType, observedLines,
    sections: [...byCat.values()], conflictsNoted, schoolsApplied: obs.schools ?? ["western-classical"],
    limitations, sourceList: [...new Set(live.map((m) => `${m.sourceTitle}`))],
  };
}
