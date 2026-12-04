// ─── ASTRO-CP5A production user-assisted palm-line tracing (dependency-free, testable) ───
// Converts a user-confirmed traced polyline (palm-frame u,v coordinates) into measured line characteristics.
// Fixes the CP4 tracePoc weaknesses (master requirements §4.6):
//   • validates finite + in-bounds coordinates; rejects degenerate/zero-length/too-few/too-many;
//   • dedupes near-identical consecutive points;
//   • normalizes lengths/angles with a consistent geometric scale that PRESERVES palm aspect ratio
//     (v is palm-WIDTH axis, u is palm-LENGTH axis — they are not equal in real space);
//   • distinguishes CURVATURE (straightness) from DIRECTION (slope toward the Moon), per line type;
//   • NEVER lets caller-supplied fields overwrite measured characteristics;
//   • provenance USER_TRACED with NO fabricated numeric confidence (confirmation != confidence, §4.6).
// Engineering thresholds are labelled ENGINEERING (validation status: provisional) and are NOT attributed to
// any palmistry book. They must be re-tuned against the real-image benchmark before release.

export type TracedLineId = "heart" | "head" | "life" | "fate";
export interface TracePoint { u: number; v: number } // palm-frame: u 0=wrist→1=fingers, v 0=thumb→1=pinky

// ENGINEERING thresholds (provisional — validate against real-image benchmark, master req §5/§13):
export const TRACE = {
  MIN_POINTS: 3,
  MAX_POINTS: 400,
  DUP_EPS: 1e-3,            // merge consecutive points closer than this (scaled units)
  MIN_ARC: 0.08,           // reject traces shorter than this (scaled units) as degenerate
  LEN_SHORT: 0.55,         // scaled arc length thresholds → short / average / long
  LEN_LONG: 0.95,
  STRAIGHT_MIN: 0.96,      // chord/arc ≥ this ⇒ low curvature ("straight")
  WAVY_MAX: 0.80,          // chord/arc < this ⇒ "wavy"
  SLOPE_MIN: 0.28,         // head line: net toward-Moon (v) displacement ⇒ "sloping" direction
} as const;

export interface TraceMeasurement {
  arcLength: number; chord: number; straightness: number; netU: number; netV: number;
  length: "short" | "average" | "long";
  shape: "straight" | "curved" | "wavy";
  direction: "across" | "sloping";
}
export interface TracedLineObservation {
  status: "DETECTED"; provenance: "USER_TRACED";
  characteristics: {
    length: TraceMeasurement["length"];
    shape: TraceMeasurement["shape"];
    direction?: TraceMeasurement["direction"];
  } & TraceConfirmation;
  path: TracePoint[];
}

type TraceConfirmation = {
  originWithLife?: "joined" | "separated";
  terminationRegion?: "Jupiter" | "Saturn" | "between" | "Mars" | "other";
  originRegion?: "wrist" | "life" | "moon" | "other";
  sweep?: "narrow" | "moderate" | "wide";
  continuity?: "continuous" | "broken" | "chained";
};

export class TraceError extends Error {}

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Validate + canonicalize a traced polyline. `palmAspect` = palm width/length (default 1 with a caveat);
 *  v is scaled by it so distances/angles are in a consistent geometric space that preserves aspect ratio. */
export function sanitizeTrace(points: TracePoint[], palmAspect = 1): TracePoint[] {
  if (!Array.isArray(points)) throw new TraceError("trace must be an array of points");
  if (points.length < TRACE.MIN_POINTS) throw new TraceError(`trace needs ≥ ${TRACE.MIN_POINTS} points`);
  if (points.length > TRACE.MAX_POINTS) throw new TraceError(`trace has too many points (> ${TRACE.MAX_POINTS})`);
  if (!finite(palmAspect) || palmAspect <= 0) throw new TraceError("palmAspect must be a positive finite number");
  for (const p of points) {
    if (!finite(p?.u) || !finite(p?.v)) throw new TraceError("trace has a non-finite coordinate");
    if (p.u < 0 || p.u > 1 || p.v < 0 || p.v > 1) throw new TraceError("trace coordinate out of [0,1] bounds");
  }
  // dedupe consecutive near-duplicates in scaled space
  const sc = (p: TracePoint): TracePoint => ({ u: p.u, v: p.v * palmAspect });
  const out: TracePoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = sc(out[out.length - 1]); const b = sc(points[i]);
    if (Math.hypot(a.u - b.u, a.v - b.v) >= TRACE.DUP_EPS) out.push(points[i]);
  }
  if (out.length < TRACE.MIN_POINTS) throw new TraceError("trace collapses to too few distinct points");
  return out;
}

export function measureTrace(rawPoints: TracePoint[], palmAspect = 1): TraceMeasurement {
  const points = sanitizeTrace(rawPoints, palmAspect);
  const sc = (p: TracePoint) => ({ u: p.u, v: p.v * palmAspect });
  let arc = 0;
  for (let i = 1; i < points.length; i++) { const a = sc(points[i - 1]), b = sc(points[i]); arc += Math.hypot(a.u - b.u, a.v - b.v); }
  if (arc < TRACE.MIN_ARC) throw new TraceError("trace is degenerate (too short)");
  const s0 = sc(points[0]), s1 = sc(points[points.length - 1]);
  const chord = Math.hypot(s1.u - s0.u, s1.v - s0.v);
  const straightness = arc > 0 ? Math.min(1, chord / arc) : 1;
  const netU = s1.u - s0.u, netV = s1.v - s0.v;
  const length = arc < TRACE.LEN_SHORT ? "short" : arc > TRACE.LEN_LONG ? "long" : "average";
  const shape = straightness >= TRACE.STRAIGHT_MIN ? "straight" : straightness < TRACE.WAVY_MAX ? "wavy" : "curved";
  // Read the chord from thumb side to pinky side even if the user traced backward.
  const fall = netV < 0 ? netU : -netU;
  const direction = fall >= TRACE.SLOPE_MIN * Math.abs(netV) && fall > TRACE.DUP_EPS ? "sloping" : "across";
  return { arcLength: +arc.toFixed(4), chord: +chord.toFixed(4), straightness: +straightness.toFixed(4), netU: +netU.toFixed(4), netV: +netV.toFixed(4), length, shape, direction };
}

/**
 * Build a USER_TRACED observation. `confirmed` may ADD discrete facts the user explicitly confirmed
 * (originWithLife / terminationRegion / sweep) but can NEVER overwrite the MEASURED length/shape/direction
 * (§4.6 "do not allow arbitrary extra fields to overwrite authoritative measurements"). No numeric confidence
 * is assigned (provenance ≠ confidence).
 */
export function traceToObservation(
  line: TracedLineId,
  points: TracePoint[],
  opts: { palmAspect?: number; confirmed?: TraceConfirmation } = {},
): TracedLineObservation {
  const m = measureTrace(points, opts.palmAspect ?? 1);
  const measured: TracedLineObservation["characteristics"] = { length: m.length, shape: m.shape };
  if (line === "head") measured.direction = m.direction; // direction is only interpreted for the head line
  // confirmed discrete facts are additive and only for fields NOT produced by geometric measurement:
  const c = opts.confirmed ?? {};
  if (line === "head" && c.originWithLife) measured.originWithLife = c.originWithLife;
  if (line === "heart" && c.terminationRegion) measured.terminationRegion = c.terminationRegion;
  if (line === "fate" && c.originRegion) measured.originRegion = c.originRegion;
  if (line === "life" && c.sweep) measured.sweep = c.sweep;
  if (c.continuity === "continuous") measured.continuity = c.continuity;
  return { status: "DETECTED", provenance: "USER_TRACED", characteristics: measured, path: sanitizeTrace(points, opts.palmAspect ?? 1) };
}
