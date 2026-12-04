/**
 * ASTRO-CP4A — User-assisted line TRACING PoC (Approach D). Isolated TypeScript, no deps.
 *
 * The practical fallback when automatic detection is unreliable: the user traces a visible line; we MEASURE
 * the traced polyline deterministically and feed a LineObservation (provenance=USER_TRACED) into the CP4C
 * rule engine. Demonstrates the full loop trace -> measurement -> deterministic report, with honest provenance.
 *
 * Coordinates are in the landmark palm-frame (u: 0 wrist -> 1 finger-base; v: 0 thumb-side -> 1 pinky-side),
 * i.e. the same frame the production lineEstimator builds from real MediaPipe landmarks. Thresholds below are
 * ENGINEERING measurement thresholds (NOT attributed to any classical book), kept separate from the
 * source-grounded interpretation rules.
 * Run: cd backend && npx tsx ../docs/research/astrology-engine/palmistry/poc/tracing/tracePoc.mts
 */
import { generateStandardReport, type LineObservation, type LineId, type PalmObservation } from "../rule-engine/ruleEngine.mts";

export interface TracePoint { u: number; v: number; }

// Engineering thresholds (tunable; documented as engineering, not traditional):
const LEN_SHORT = 0.55, LEN_LONG = 0.95;      // traced length / palm length
const STRAIGHTNESS_STRAIGHT = 0.96;            // chord/arclength >= this => "straight"
const SLOPE_V_FOR_SLOPING = 0.28;              // net move toward pinky/down => "sloping" (head line)

const dist = (a: TracePoint, b: TracePoint) => Math.hypot(a.u - b.u, a.v - b.v);

export function measureTrace(points: TracePoint[]): {
  arcLength: number; chord: number; straightness: number; netV: number; netU: number;
  length: LineObservation["length"];
} {
  if (points.length < 2) throw new Error("A traced line needs at least 2 points.");
  let arc = 0; for (let i = 1; i < points.length; i++) arc += dist(points[i - 1], points[i]);
  const chord = dist(points[0], points[points.length - 1]);
  const straightness = arc > 0 ? chord / arc : 1;
  const netV = points[points.length - 1].v - points[0].v; // + => toward pinky/Moon side
  const netU = points[points.length - 1].u - points[0].u;
  const length: LineObservation["length"] = arc < LEN_SHORT ? "short" : arc > LEN_LONG ? "long" : "average";
  return { arcLength: +arc.toFixed(3), chord: +chord.toFixed(3), straightness: +straightness.toFixed(3), netV: +netV.toFixed(3), netU: +netU.toFixed(3), length };
}

/** Shape is line-type aware: a Head Line's "sloping" is a DIRECTION (droops toward the Moon), which can still
 *  be geometrically straight; other lines use curvature. Engineering classification, not a traditional claim. */
export function classifyShape(line: LineId, m: ReturnType<typeof measureTrace>): LineObservation["shape"] {
  if (line === "head" && m.netV >= SLOPE_V_FOR_SLOPING) return "sloping";
  if (m.straightness >= STRAIGHTNESS_STRAIGHT) return "straight";
  return "curved";
}

/** Map a user-traced polyline to a LineObservation the deterministic rule engine consumes. */
export function traceToObservation(line: LineId, points: TracePoint[], extra: Partial<LineObservation> = {}): LineObservation {
  const m = measureTrace(points);
  return {
    status: "DETECTED",
    provenance: "USER_TRACED",       // NEVER labelled AUTOMATICALLY_DETECTED
    confidence: 0.9,                 // high-confidence as a *trace*, not as auto-detection
    length: m.length,
    shape: classifyShape(line, m),
    ...extra,
  };
}

// ── Demo: user traces a long, sloping head line + separated origin → deterministic report ──
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("tracePoc.mts")) {
  const tracedHead: TracePoint[] = [ // starts near index base, slopes down toward pinky/Moon side
    { u: 0.80, v: 0.10 }, { u: 0.66, v: 0.22 }, { u: 0.54, v: 0.36 }, { u: 0.44, v: 0.52 }, { u: 0.36, v: 0.70 },
  ];
  const m = measureTrace(tracedHead);
  console.log("=== User-assisted tracing PoC ===");
  console.log("measured:", m, "shape(head):", classifyShape("head", m));
  const obs: PalmObservation = {
    handedness: "Right", handType: "Water",
    lines: { head: { ...traceToObservation("head", tracedHead), originWithLife: "separated" } },
  };
  console.log("provenance:", obs.lines.head!.provenance, "(NOT auto-detected)");
  const report = generateStandardReport(obs);
  for (const s of report.sections) for (const it of s.items)
    console.log(`  • [${s.category}] ${it.text}\n      ↳ ${it.source} · provenance-of-rule=${it.provenance}`);
  console.log("usedLLM:", report.usedLLM);
}
