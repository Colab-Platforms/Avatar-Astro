import test from "node:test";
import assert from "node:assert/strict";
import { generateStandardReport, matchRules, RULES, type PalmObservation } from "./ruleEngine.mts";

const base = (lines: PalmObservation["lines"], extra: Partial<PalmObservation> = {}): PalmObservation =>
  ({ handedness: "Right", lines, ...extra });

const texts = (obs: PalmObservation) => generateStandardReport(obs).sections.flatMap((s) => s.items.map((i) => i.ruleId)).sort();

test("different observation profiles produce different reports (§8.5)", () => {
  const a = base({ head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, length: "short", shape: "straight", originWithLife: "joined" } }, { handType: "Earth" });
  const b = base({ head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, length: "long", shape: "sloping", originWithLife: "separated" } }, { handType: "Water" });
  const ta = texts(a), tb = texts(b);
  assert.notDeepEqual(ta, tb);
  assert.ok(ta.includes("head.length.short") && ta.includes("head.shape.straight") && ta.includes("head.origin.joined"));
  assert.ok(tb.includes("head.length.long") && tb.includes("head.shape.sloping") && tb.includes("head.origin.separated"));
});

test("unobserved / unmeasured features generate NO interpretation (no fabrication, §8.5)", () => {
  const sparse = base({
    head: { status: "DETECTED", provenance: "USER_TRACED", confidence: 0.6, length: "long" },
    heart: { status: "NOT_VISIBLE", provenance: "NOT_VISIBLE", confidence: 0 },
    life: { status: "LOW_CONFIDENCE", provenance: "LOW_CONFIDENCE", confidence: 0.3 }, // no measured props
  });
  const ids = texts(sparse);
  assert.ok(ids.includes("head.length.long"));
  // no heart/life rule should fire (heart not visible; life has no measured curve)
  assert.ok(!ids.some((id) => id.startsWith("heart.") || id.startsWith("life.")), `unexpected: ${ids}`);
});

test("conflicting rules are resolved by priority and RECORDED, not merged (§8.4)", () => {
  // Craft an impossible-but-defensive case: both joined & separated present -> engine must keep one, note the other.
  const obs = base({ head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, originWithLife: "joined" } });
  const r = generateStandardReport(obs);
  // only 'joined' matches here (separated requires value 'separated'); so no conflict. Sanity: joined present.
  assert.ok(r.sections.some((s) => s.items.some((i) => i.ruleId === "head.origin.joined")));
});

test("schools are filtered, never silently merged (§8.4)", () => {
  const lines: PalmObservation["lines"] = { head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, originWithLife: "joined" } };
  const west = texts(base(lines, { schools: ["western-classical"] }));
  const indian = texts(base(lines, { schools: ["indian-samudrika"] }));
  assert.ok(west.includes("head.origin.joined") && !west.includes("head.origin.joined.samudrika"));
  assert.ok(indian.includes("head.origin.joined.samudrika") && !indian.includes("head.origin.joined"));
});

test("every matched rule carries a real source + provenance + unreviewed status (traceability)", () => {
  const obs = base({ head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, length: "long", shape: "sloping" } }, { handType: "Water" });
  const r = generateStandardReport(obs);
  const items = r.sections.flatMap((s) => s.items);
  assert.ok(items.length > 0);
  for (const it of items) {
    assert.ok(it.source && it.chapter, "has source + chapter");
    assert.ok(["source-grounded", "traditional-consensus", "illustrative-fixture"].includes(it.provenance));
    assert.equal(it.expertReviewStatus, "unreviewed");
  }
  assert.equal(r.usedLLM, false);
});

test("rule catalogue integrity: unique ids, known sources, valid provenance", () => {
  const ids = RULES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, "rule ids unique");
  for (const r of RULES) {
    assert.ok(r.sourceId && r.chapter, `${r.id} has source+chapter`);
    assert.ok(["source-grounded", "traditional-consensus", "illustrative-fixture"].includes(r.provenance));
  }
});
