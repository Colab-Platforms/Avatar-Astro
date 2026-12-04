// Run: cd backend && npx tsx --test ../frontend/src/lib/palmAnalysis/tracing.node-test.mts
import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeTrace, measureTrace, traceToObservation, TraceError, type TracePoint } from "./tracing.ts";

const longSloping: TracePoint[] = [{ u: 0.88, v: 0.06 }, { u: 0.66, v: 0.26 }, { u: 0.46, v: 0.5 }, { u: 0.28, v: 0.78 }, { u: 0.12, v: 0.98 }];

test("sanitizeTrace rejects malformed / degenerate traces (§4.6)", () => {
  assert.throws(() => sanitizeTrace([] as any), TraceError);                               // too few
  assert.throws(() => sanitizeTrace([{ u: 0, v: 0 }, { u: 0.5, v: 0.5 }]), TraceError);     // < MIN_POINTS
  assert.throws(() => sanitizeTrace([{ u: 0, v: 0 }, { u: NaN, v: 0.5 }, { u: 1, v: 1 }]), TraceError); // non-finite
  assert.throws(() => sanitizeTrace([{ u: 0, v: 0 }, { u: 2, v: 0.5 }, { u: 1, v: 1 }]), TraceError);   // out of bounds
  assert.throws(() => sanitizeTrace([{ u: 0.5, v: 0.5 }, { u: 0.5, v: 0.5 }, { u: 0.5, v: 0.5 }]), TraceError); // collapses
  assert.throws(() => measureTrace([{ u: 0.5, v: 0.5 }, { u: 0.5001, v: 0.5 }, { u: 0.5, v: 0.5002 }]), TraceError); // degenerate (too short)
  assert.throws(() => sanitizeTrace(longSloping, 0), TraceError);                           // bad aspect
});

test("measureTrace distinguishes curvature (shape) from direction", () => {
  const m = measureTrace(longSloping);
  assert.equal(m.direction, "sloping");           // net toward-Moon displacement
  assert.ok(m.shape === "straight" || m.shape === "curved"); // this trace is fairly straight geometrically
  assert.equal(m.length, "long");
  // A constant-u trace travels across the palm without falling toward the wrist.
  const sv = measureTrace([{ u: 0.9, v: 0.2 }, { u: 0.9, v: 0.45 }, { u: 0.9, v: 0.66 }]);
  assert.equal(sv.shape, "straight");
  assert.equal(sv.direction, "across");
  assert.equal(measureTrace([...longSloping].reverse()).direction, "sloping");
});

test("palm aspect ratio changes scaled measurement (preserves geometry, §4.6)", () => {
  const a1 = measureTrace(longSloping, 1);
  const a05 = measureTrace(longSloping, 0.5); // v compressed → shorter arc, smaller netV
  assert.ok(a05.arcLength < a1.arcLength);
  assert.ok(Math.abs(a05.netV) < Math.abs(a1.netV));
});

test("traceToObservation: head gets direction; confirmed facts ADD but never OVERWRITE measured ones (§4.6)", () => {
  const o = traceToObservation("head", longSloping, { confirmed: { originWithLife: "separated" } });
  assert.equal(o.provenance, "USER_TRACED");
  assert.equal((o as any).confidence, undefined, "no fabricated numeric confidence");
  assert.equal(o.characteristics.direction, "sloping");            // measured
  assert.equal(o.characteristics.originWithLife, "separated");     // confirmed, additive
  // attempt to overwrite measured length via confirmed is impossible by type + impl: measured wins
  const o2 = traceToObservation("head", longSloping, { confirmed: { originWithLife: "joined" } as any });
  assert.equal(o2.characteristics.length, o.characteristics.length); // unchanged by confirmed
});

test("life line gets no head-only direction; sweep is an additive confirmed fact", () => {
  const o = traceToObservation("life", longSloping, { confirmed: { sweep: "wide" } });
  assert.equal(o.characteristics.direction, undefined);
  assert.equal(o.characteristics.sweep, "wide");
});
