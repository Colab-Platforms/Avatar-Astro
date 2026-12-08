/**
 * ASTRO-CP5R — Backend geometric measurement of a traced/detected palm-line polyline (pure, no I/O).
 *
 * Used by the observation VALIDATOR to RECOMPUTE path-derived characteristics (length/shape/direction) from
 * the submitted coordinates instead of blindly trusting client-provided labels (master req §4). Mirrors the
 * frontend `tracing.ts` thresholds; kept here independently because the backend cannot import frontend code.
 * These are ENGINEERING thresholds (provisional; validate against the real-image benchmark) — NOT attributed
 * to any palmistry source.
 */
export interface MeasurePoint { u: number; v: number }

export const MEASURE = {
  MIN_POINTS: 3, MAX_POINTS: 400, DUP_EPS: 1e-3, MIN_ARC: 0.08,
  LEN_SHORT: 0.55, LEN_LONG: 0.95, STRAIGHT_MIN: 0.96, WAVY_MAX: 0.8, SLOPE_MIN: 0.28,
} as const;

export interface PathMeasurement {
  ok: true; arcLength: number; straightness: number; netU: number; netV: number;
  length: "short" | "average" | "long"; shape: "straight" | "curved" | "wavy"; direction: "across" | "sloping";
}
export interface PathMeasureError { ok: false; error: string }

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Returns a measurement or a structured error — NEVER throws (validator must not crash on bad input). */
export function measurePath(points: unknown, palmAspect = 1): PathMeasurement | PathMeasureError {
  if (!Array.isArray(points)) return { ok: false, error: "path must be an array" };
  if (points.length < MEASURE.MIN_POINTS) return { ok: false, error: `path needs >= ${MEASURE.MIN_POINTS} points` };
  if (points.length > MEASURE.MAX_POINTS) return { ok: false, error: `path has too many points (> ${MEASURE.MAX_POINTS})` };
  if (!finite(palmAspect) || palmAspect <= 0) return { ok: false, error: "palmAspect must be positive finite" };
  for (const p of points) {
    if (!p || !finite((p as any).u) || !finite((p as any).v)) return { ok: false, error: "non-finite path coordinate" };
    const { u, v } = p as MeasurePoint;
    if (u < 0 || u > 1 || v < 0 || v > 1) return { ok: false, error: "path coordinate out of [0,1]" };
  }
  const sc = (p: MeasurePoint) => ({ u: p.u, v: p.v * palmAspect });
  const dedup: MeasurePoint[] = [points[0] as MeasurePoint];
  for (let i = 1; i < points.length; i++) {
    const a = sc(dedup[dedup.length - 1]); const b = sc(points[i] as MeasurePoint);
    if (Math.hypot(a.u - b.u, a.v - b.v) >= MEASURE.DUP_EPS) dedup.push(points[i] as MeasurePoint);
  }
  if (dedup.length < MEASURE.MIN_POINTS) return { ok: false, error: "path collapses to too few distinct points" };
  let arc = 0;
  for (let i = 1; i < dedup.length; i++) { const a = sc(dedup[i - 1]), b = sc(dedup[i]); arc += Math.hypot(a.u - b.u, a.v - b.v); }
  if (arc < MEASURE.MIN_ARC) return { ok: false, error: "degenerate path (too short)" };
  const s0 = sc(dedup[0]), s1 = sc(dedup[dedup.length - 1]);
  const chord = Math.hypot(s1.u - s0.u, s1.v - s0.v);
  const straightness = arc > 0 ? Math.min(1, chord / arc) : 1;
  const netU = s1.u - s0.u, netV = s1.v - s0.v;
  const fall = netV < 0 ? netU : -netU;
  return {
    ok: true, arcLength: +arc.toFixed(4), straightness: +straightness.toFixed(4), netU: +netU.toFixed(4), netV: +netV.toFixed(4),
    length: arc < MEASURE.LEN_SHORT ? "short" : arc > MEASURE.LEN_LONG ? "long" : "average",
    shape: straightness >= MEASURE.STRAIGHT_MIN ? "straight" : straightness < MEASURE.WAVY_MAX ? "wavy" : "curved",
    direction: fall >= MEASURE.SLOPE_MIN * Math.abs(netV) && fall > MEASURE.DUP_EPS ? "sloping" : "across",
  };
}
