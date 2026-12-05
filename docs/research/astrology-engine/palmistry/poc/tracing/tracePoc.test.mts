import test from "node:test";
import assert from "node:assert/strict";
import { measureTrace, classifyShape, traceToObservation, type TracePoint } from "./tracePoc.mts";
import { generateStandardReport } from "../rule-engine/ruleEngine.mts";

test("a sloping head trace classifies as shape=sloping (direction, not curvature)", () => {
  const pts: TracePoint[] = [{ u: 0.80, v: 0.10 }, { u: 0.60, v: 0.30 }, { u: 0.44, v: 0.52 }, { u: 0.34, v: 0.74 }];
  const obs = traceToObservation("head", pts);
  assert.equal(obs.shape, "sloping");
});

test("a short straight heart trace classifies as shape=straight, length short/average", () => {
  const pts: TracePoint[] = [{ u: 0.9, v: 0.2 }, { u: 0.9, v: 0.4 }, { u: 0.9, v: 0.5 }];
  const m = measureTrace(pts);
  assert.equal(classifyShape("heart", m), "straight");
  assert.ok(m.length === "short" || m.length === "average");
});

test("traced observation keeps USER_TRACED provenance and drives the deterministic report", () => {
  const pts: TracePoint[] = [{ u: 0.80, v: 0.10 }, { u: 0.60, v: 0.30 }, { u: 0.44, v: 0.52 }, { u: 0.34, v: 0.74 }];
  const obs = traceToObservation("head", pts, { originWithLife: "separated" });
  assert.equal(obs.provenance, "USER_TRACED");
  const report = generateStandardReport({ handedness: "Right", handType: "Water", lines: { head: obs } });
  const ids = report.sections.flatMap((s) => s.items.map((i) => i.ruleId));
  assert.ok(ids.includes("head.shape.sloping"), `expected sloping rule, got ${ids}`);
  assert.ok(ids.includes("head.origin.separated"));
  assert.equal(report.usedLLM, false);
});

test("too-few points is rejected (no fabricated measurement)", () => {
  assert.throws(() => measureTrace([{ u: 0.5, v: 0.5 }]));
});
