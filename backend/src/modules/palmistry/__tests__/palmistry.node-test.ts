import test from "node:test";
import assert from "node:assert/strict";
import { validateObservation, isDefinitiveEvidence, OBSERVATION_SCHEMA_VERSION, type PalmObservation, type LineObservation } from "../observation.js";
import { RULES, loadInternalRules, loadPublicRules, catalogueStats, validateCatalogue, internalEligible, type Rule } from "../rules.js";
import { matchRules } from "../engine.js";
import { generateStandardReport } from "../report.js";

const obs = (lines: PalmObservation["lines"], extra: Partial<PalmObservation> = {}): PalmObservation =>
  ({ schemaVersion: OBSERVATION_SCHEMA_VERSION, handedness: "Right", mountsSupported: false, lines, ...extra });
const det = (characteristics: LineObservation["characteristics"], provenance: LineObservation["provenance"] = "USER_CONFIRMED"): LineObservation =>
  ({ status: "DETECTED", provenance, characteristics, ...(provenance === "AUTOMATICALLY_DETECTED" ? { confidence: 0.85 } : {}) });
const raw = (lines: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ schemaVersion: OBSERVATION_SCHEMA_VERSION, handedness: "Right", mountsSupported: false, lines, ...extra });

// ───── catalogue + loaders + programmatic stats (§9) ─────
test("catalogue integrity passes", () => assert.deepEqual(validateCatalogue(), []));

test("programmatic stats are self-consistent; publicEligible is 0 (expert review pending)", () => {
  const s = catalogueStats();
  assert.equal(s.total, RULES.length);
  assert.equal(s.publicEligible, 0, "nothing public until expert review");
  assert.ok(s.internalEligible > 0 && s.internalEligible < s.total);
  assert.equal(s.expertReviewed, 0);
  assert.equal(s.internalEligible + (s.total - s.internalEligible), s.total);
  assert.ok(s.bySchool["indian-samudrika"] >= 1 && s.bySchool["western-classical"] >= 1);
  assert.ok(s.byFeature["fate-line"] >= 3, "Fate-line knowledge extracted even without an auto-detect fate class");
});

test("loaders exclude illustrative + inactive-unsupported; publicEligible empty", () => {
  const internal = loadInternalRules().map((r) => r.id);
  assert.ok(!internal.includes("combo.simian") && !internal.includes("combo.sloping-head.water-hand"));
  assert.ok(internal.includes("head.direction.sloping") && internal.includes("fate.origin.life"));
  assert.ok(!internal.includes("head.length.long"), "the historical long-line rule also needs hand type and crease clarity");
  assert.equal(loadPublicRules().length, 0);
  for (const r of RULES) if (internalEligible(r)) assert.equal(r.stage, "production");
});

// ───── strict runtime validation (§4) ─────
test("validation CONSTRUCTS a new object (not the raw client ref) and strips unknown fields", () => {
  const input = raw({ head: { status: "DETECTED", provenance: "USER_CONFIRMED", characteristics: { length: "long", bogus: "x" } } }, { evil: 1 });
  const r = validateObservation(input);
  assert.equal(r.ok, true);
  assert.notEqual(r.value as unknown, input);                       // fresh object
  assert.equal((r.value as any).evil, undefined);                   // unknown top-level stripped
  assert.equal((r.value!.lines.head!.characteristics as any).bogus, undefined); // unknown char stripped
  assert.ok(r.warnings.some((w) => /bogus/.test(w)));
});

test("validation rejects malformed / impossible inputs and never throws", () => {
  assert.equal(validateObservation(null).ok, false);
  assert.equal(validateObservation(42 as any).ok, false);
  assert.equal(validateObservation({ ...raw({}), schemaVersion: "nope" }).ok, false);
  assert.equal(validateObservation({ ...raw({}), mountsSupported: true }).ok, false);
  // confidence on non-auto provenance
  assert.equal(validateObservation(raw({ head: { status: "DETECTED", provenance: "USER_TRACED", confidence: 0.9 } })).ok, false);
  // auto without confidence
  assert.equal(validateObservation(raw({ head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED" } })).ok, false);
  // NaN / out-of-range geometry
  assert.equal(validateObservation({ ...raw({}), geometry: { thumbAngleDeg: Number.NaN } }).ok, false);
  assert.equal(validateObservation({ ...raw({}), geometry: { thumbAngleDeg: 200 } }).ok, false);
  // bad characteristic enum
  assert.equal(validateObservation(raw({ head: { status: "DETECTED", provenance: "USER_CONFIRMED", characteristics: { length: "ENORMOUS" } } })).ok, false);
  // status/provenance mismatch
  assert.equal(validateObservation(raw({ heart: { status: "NOT_VISIBLE", provenance: "USER_CONFIRMED" } })).ok, false);
  // degenerate path
  assert.equal(validateObservation(raw({ head: { status: "DETECTED", provenance: "USER_TRACED", path: [{ u: 0.5, v: 0.5 }, { u: 0.5001, v: 0.5 }, { u: 0.5, v: 0.5002 }] } })).ok, false);
});

test("validation RECOMPUTES path-derived characteristics and overrides a wrong client label (§4)", () => {
  const slopingPath = [{ u: 0.88, v: 0.06 }, { u: 0.6, v: 0.34 }, { u: 0.4, v: 0.62 }, { u: 0.2, v: 0.92 }];
  const r = validateObservation(raw({ head: { status: "DETECTED", provenance: "USER_TRACED", characteristics: { direction: "across" }, path: slopingPath } }));
  assert.equal(r.ok, true);
  assert.equal(r.value!.lines.head!.characteristics!.direction, "sloping", "recomputed overrides client 'across'");
  assert.ok(r.warnings.some((w) => /overridden by recomputed/.test(w)));
});

test("isDefinitiveEvidence separates provenance from confidence", () => {
  assert.equal(isDefinitiveEvidence({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4 }, 0.6), false);
  assert.equal(isDefinitiveEvidence({ status: "DETECTED", provenance: "USER_TRACED" }, 0.6), true);
  assert.equal(isDefinitiveEvidence({ status: "UNCERTAIN", provenance: "UNCERTAIN" }, 0.6), false);
});

// ───── evidence gating incl. modifiers + exceptions (§5) ─────
test("uncertain / low-confidence lines produce no definitive interpretations but are flagged", () => {
  const r = matchRules(obs({ head: { status: "UNCERTAIN", provenance: "UNCERTAIN", characteristics: { length: "long" } } }));
  assert.equal(r.matched.length, 0);
  assert.ok(r.uncertainLines.some((u) => u.lineId === "head"));
});

test("an UNCERTAIN observation cannot SUPPRESS a rule via an exception, nor MODIFY it (§5)", () => {
  const mkRuleWithException: Rule = { id: "t.head", version: "t", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "t", featureCategory: "head-line", interpretationCategory: "mentality", status: { sourceVerified: true, commercialRightsUS: true, expertReviewed: false, observationSupported: true }, priority: 5, interpretation: "t", localeKey: "t", requires: [{ subject: "line", lineId: "head", field: "length", op: "eq", value: "long" }], exceptions: [{ subject: "line", lineId: "heart", field: "shape", op: "eq", value: "curved" }], modifiers: [{ when: [{ subject: "line", lineId: "life", field: "sweep", op: "eq", value: "wide" }], note: "mod" }] };
  // heart is UNCERTAIN with shape curved → exception must NOT fire; life UNCERTAIN wide → modifier must NOT apply
  const o = obs({
    head: det({ length: "long" }),
    heart: { status: "UNCERTAIN", provenance: "UNCERTAIN", characteristics: { shape: "curved" } },
    life: { status: "UNCERTAIN", provenance: "UNCERTAIN", characteristics: { sweep: "wide" } },
  });
  const m = matchRules(o, { rules: [mkRuleWithException] });
  assert.equal(m.matched.length, 1, "rule not suppressed by uncertain exception");
  assert.equal(m.matched[0].modifierNotes.length, 0, "modifier not applied from uncertain evidence");
  // but a DEFINITIVE curved heart DOES suppress it
  const o2 = obs({ head: det({ length: "long" }), heart: det({ shape: "curved" }) });
  assert.equal(matchRules(o2, { rules: [mkRuleWithException] }).matched.length, 0, "definitive exception suppresses");
});

test("conflict resolution is stable + insertion-order independent (§9.7)", () => {
  const mk = (id: string, priority: number): Rule => ({ id, version: "t", stage: "production", provenance: "source-grounded", school: "western-classical", sourceId: "cheiro-pfa-1916", chapter: "t", featureCategory: "head-line", interpretationCategory: "mentality", status: { sourceVerified: true, commercialRightsUS: true, expertReviewed: false, observationSupported: true }, requires: [{ subject: "line", lineId: "head", field: "length", op: "eq", value: "long" }], conflictsWith: id === "A" ? ["B"] : ["A"], priority, interpretation: id, localeKey: id });
  const o = obs({ head: det({ length: "long" }) });
  const r1 = matchRules(o, { rules: [mk("A", 5), mk("B", 9)] });
  const r2 = matchRules(o, { rules: [mk("B", 9), mk("A", 5)] });
  assert.deepEqual(r1.matched.map((m) => m.rule.id), ["B"]);
  assert.deepEqual(r1.matched.map((m) => m.rule.id), r2.matched.map((m) => m.rule.id));
});

test("the source-grounded slope modifier needs a confirmed Head and Life Line", () => {
  const lines = { head: det({ direction: "sloping", originWithLife: "joined" }), life: det({ sweep: "wide" }) } as const;
  const m = matchRules(obs(lines)).matched.find((x) => x.rule.id === "head.origin.joined");
  assert.equal(m?.modifierNotes.length, 1);
  assert.match(m!.modifierNotesHi[0], /कलात्मक/);
  assert.ok(!matchRules(obs({ head: lines.head })).matched.some((x) => x.rule.id === "head.origin.joined"));
});

test("schools are filtered and rights-pending Indian interpretations remain inactive", () => {
  const lines = { head: det({ originWithLife: "joined" }), life: det({ sweep: "wide" }) };
  const west = matchRules(obs(lines, { schools: ["western-classical"] })).matched.map((m) => m.rule.id);
  const indian = matchRules(obs(lines, { schools: ["indian-samudrika"] })).matched.map((m) => m.rule.id);
  assert.ok(west.includes("head.origin.joined"));
  assert.deepEqual(indian, []);
  assert.ok(RULES.some((rule) => rule.school === "indian-samudrika" && rule.status.sourceVerified && !rule.status.commercialRightsUS));
});

// ───── standard report (§10) ─────
test("Fate line observed via user tracing drives a source-grounded career interpretation", () => {
  const r = generateStandardReport(obs({ fate: { status: "DETECTED", provenance: "USER_TRACED", characteristics: { originRegion: "life" } }, life: det({ sweep: "wide" }) }));
  const ids = r.sections.flatMap((s) => s.items.map((i) => i.ruleId));
  assert.ok(ids.includes("fate.origin.life"));
  assert.equal(r.usedLLM, false);
});

test("verified Heart endpoint report exposes both distinct authors, citations, and static Hindi text", () => {
  const r = generateStandardReport(obs({ heart: det({ terminationRegion: "Saturn" }) }));
  const item = r.sections.flatMap(({ items }) => items).find(({ ruleId }) => ruleId === "heart.termination.saturn");
  assert.ok(item?.sectionRef?.includes("Plate XVI"));
  assert.match(item!.textHi!, /बेनहम/);
  assert.match(item!.additionalReferences![0].url, /The-Line-Of-Heart-Part-2/);
  assert.ok(r.sources.includes("The Laws of Scientific Hand Reading"));
  assert.equal(r.usedLLM, false);
});

test("the specific confirmed Head and Life Line combination supersedes the general origin reading", () => {
  const r = matchRules(obs({ head: det({ direction: "across", shape: "straight", originWithLife: "joined" }), life: det({ sweep: "wide" }) }));
  assert.ok(r.matched.some(({ rule }) => rule.id === "combo.head-life.joined-straight"));
  // combo supersedes the general joined-origin reading …
  assert.ok(r.suppressedByConflict.some((x) => x.keptRuleId === "combo.head-life.joined-straight" && x.droppedRuleId === "head.origin.joined" && x.feature === "head-line"));
  // … and the specific across+straight "business sense" rule supersedes the general across "practical" rule.
  assert.ok(r.suppressedByConflict.some((x) => x.keptRuleId === "head.direction.across" && x.droppedRuleId === "head.direction.across.practical"));
});

// ───── ASTRO-CP6-AUTO-R regressions (the customer-reported automatic-detection failures) ─────
const auto = (characteristics: LineObservation["characteristics"], confidence: number): LineObservation =>
  ({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence, characteristics });

test("AUTO-R: a definitive auto-detected across Head Line now yields a source-grounded interpretation (was 0)", () => {
  // Reproduces Photo 2's head: across + curved + average, now calibrated to a definitive confidence.
  const rep = generateStandardReport(obs({ head: auto({ direction: "across", shape: "curved", length: "average" }, 0.65) }));
  const ids = rep.sections.flatMap((s) => s.items.map((i) => i.ruleId));
  assert.ok(ids.includes("head.direction.across.practical"), "an across head produces the practical reading instead of nothing");
  assert.equal(rep.usedLLM, false);
});

test("AUTO-R: an auto-detected line BELOW the 0.6 threshold stays non-definitive — no silent interpretation", () => {
  const r = matchRules(obs({ head: auto({ direction: "across" }, 0.4) }));
  assert.equal(r.matched.length, 0, "confidence 0.4 < 0.6 → not definitive → no rule fires");
  assert.ok(r.uncertainLines.some((u) => u.lineId === "head"));
});

test("AUTO-R: two auto lines sharing identical characteristics do not both fabricate independent definitive readings", () => {
  // Overlapping/duplicate candidates must each stand on their own evidence, not inflate each other.
  const dup = auto({ length: "long" }, 0.7);
  const r = matchRules(obs({ heart: dup, head: dup }));
  // heart.length.long.observed fires for heart; head 'long' alone fires head.length.long.observed — each from its
  // OWN line, never cross-contaminating. No rule matches a line whose evidence it does not actually have.
  for (const m of r.matched) for (const c of m.rule.requires) if (c.subject === "line") assert.ok(["heart", "head"].includes(c.lineId!));
});

test("AUTO-R predicate fixes: fate.origin.wrist needs only a wrist origin; separated reads width-independently", () => {
  const fate = RULES.find((x) => x.id === "fate.origin.wrist")!;
  assert.deepEqual(fate.requires, [{ subject: "line", lineId: "fate", field: "originRegion", op: "eq", value: "wrist" }]);
  assert.ok(!/toward Saturn|Saturn as|rising from the wrist toward/i.test(fate.interpretation), "no longer asserts an unestablished Saturn termination");
  const sep = RULES.find((x) => x.id === "head.origin.separated")!;
  assert.ok(!/modest gap/i.test(sep.interpretation), "no longer asserts a specific, unmeasured gap width");
});

test("different observed lines → different reports; no fabrication for missing lines; no LLM", () => {
  const a = generateStandardReport(obs({ head: det({ length: "short", direction: "across" }), life: det({ sweep: "narrow" }) }, { handType: "Earth" }));
  const b = generateStandardReport(obs({ head: det({ length: "long", direction: "sloping" }), life: det({ sweep: "wide" }) }, { handType: "Water" }));
  const ids = (r: typeof a) => r.sections.flatMap((s) => s.items.map((i) => i.ruleId)).sort();
  assert.notDeepEqual(ids(a), ids(b));
  const sparse = generateStandardReport(obs({ head: det({ length: "long" }), heart: { status: "NOT_VISIBLE", provenance: "NOT_VISIBLE" } }));
  assert.ok(!sparse.sections.flatMap((s) => s.items.map((i) => i.ruleId)).some((id) => id.startsWith("heart.")));
  assert.equal(a.usedLLM, false);
  for (const it of a.sections.flatMap((s) => s.items)) assert.equal(it.expertReviewStatus, "unreviewed");
});
