/**
 * ASTRO-CP5B — Production deterministic rule engine. NO LLM. Pure functions.
 *
 * Enforces (directive §9): evidence gating (UNCERTAIN/low-confidence auto-detections do NOT yield definitive
 * interpretations); executable exceptions + modifiers; conflict resolution that is STABLE and independent of
 * catalogue insertion order (sort by priority desc, then rule id asc); school filtering (never merged).
 */
import { type PalmObservation, type LineObservation, type LineId, isDefinitiveEvidence } from "./observation.js";
import { type Rule, type Condition, loadInternalRules } from "./rules.js";

export const ENGINE_VERSION = "palm-engine@1.0.0";
export const DEFAULT_MIN_CONFIDENCE = 0.6;

const getLineField = (l: LineObservation | undefined, field: string): unknown => {
  if (!l) return undefined;
  if (field === "status") return l.status;
  return (l.characteristics as Record<string, unknown> | undefined)?.[field];
};

const condHolds = (obs: PalmObservation, c: Condition): boolean => {
  const actual = c.subject === "hand" ? obs.handType : getLineField(obs.lines[c.lineId as LineId], c.field);
  if (actual == null) return false;
  return c.op === "in" ? Array.isArray(c.value) && (c.value as unknown[]).includes(actual) : actual === c.value;
};

/** Evidence-aware condition (master req §5): a condition referencing a LINE only counts when that line is
 *  DEFINITIVE evidence. So an uncertain / low-confidence / unsupported observation can neither suppress a rule
 *  (exception) nor modify it (modifier) nor satisfy a hand/line requirement spuriously. */
const condHoldsWithEvidence = (obs: PalmObservation, c: Condition, minConf: number): boolean => {
  if (!condHolds(obs, c)) return false;
  if (c.subject === "line" && c.lineId) return isDefinitiveEvidence(obs.lines[c.lineId], minConf);
  return true;
};

/** Lines a rule depends on must each be DEFINITIVE evidence, else the rule does not fire. */
const evidenceSatisfied = (obs: PalmObservation, rule: Rule, minConf: number): boolean => {
  const lineIds = new Set<LineId>();
  for (const c of rule.requires) if (c.subject === "line" && c.lineId) lineIds.add(c.lineId);
  for (const id of lineIds) if (!isDefinitiveEvidence(obs.lines[id], rule.minConfidence ?? minConf)) return false;
  return true;
};

export interface MatchedRule { rule: Rule; modifierNotes: string[]; }
export interface MatchOutcome {
  matched: MatchedRule[];
  suppressedByConflict: { keptRuleId: string; droppedRuleId: string; feature: string }[];
  /** Lines with weak/uncertain evidence → report asks to confirm/retake rather than interpreting definitively. */
  uncertainLines: { lineId: LineId; status: string; provenance: string; reason: string }[];
}

export function matchRules(obs: PalmObservation, opts: { minConfidence?: number; rules?: Rule[] } = {}): MatchOutcome {
  const minConf = opts.minConfidence ?? DEFAULT_MIN_CONFIDENCE;
  const schools = obs.schools ?? ["western-classical"];
  const rules = (opts.rules ?? loadInternalRules()).filter((r) => schools.includes(r.school));

  const matched: MatchedRule[] = [];
  for (const rule of rules) {
    if (!rule.requires.every((c) => condHolds(obs, c))) continue;           // all conditions hold
    if (!evidenceSatisfied(obs, rule, minConf)) continue;                   // required lines are definitive evidence (§9.1/§9.2)
    // executable exception — but an uncertain/unsupported observation must NOT suppress a rule (§5)
    if (rule.exceptions?.some((c) => condHoldsWithEvidence(obs, c, minConf))) continue;
    // executable modifier — only applies when its conditions are backed by definitive evidence (§5)
    const modifierNotes = (rule.modifiers ?? []).filter((m) => m.when.every((c) => condHoldsWithEvidence(obs, c, minConf))).map((m) => m.note);
    matched.push({ rule, modifierNotes });
  }

  // Stable conflict resolution (§9.7): deterministic order independent of catalogue insertion.
  const order = [...matched].sort((a, b) => b.rule.priority - a.rule.priority || a.rule.id.localeCompare(b.rule.id));
  const dropped = new Set<string>();
  const suppressedByConflict: MatchOutcome["suppressedByConflict"] = [];
  for (const m of order) {
    if (dropped.has(m.rule.id)) continue;
    for (const cid of m.rule.conflictsWith ?? []) {
      if (order.some((x) => x.rule.id === cid) && !dropped.has(cid)) {
        dropped.add(cid);
        suppressedByConflict.push({ keptRuleId: m.rule.id, droppedRuleId: cid, feature: m.rule.featureCategory });
      }
    }
  }
  const live = order.filter((m) => !dropped.has(m.rule.id));

  // Uncertain lines: present but not definitive evidence (confirm/retake, don't interpret).
  const uncertainLines: MatchOutcome["uncertainLines"] = [];
  for (const id of ["heart", "head", "life", "fate"] as LineId[]) {
    const l = obs.lines[id];
    if (l && (l.status === "UNCERTAIN" || (l.status === "DETECTED" && !isDefinitiveEvidence(l, minConf)))) {
      uncertainLines.push({ lineId: id, status: l.status, provenance: l.provenance, reason: l.status === "UNCERTAIN" ? "marked uncertain" : "auto-detection below confidence threshold — ask user to confirm or retake" });
    }
  }
  return { matched: live, suppressedByConflict, uncertainLines };
}
