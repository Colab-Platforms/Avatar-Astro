// ─── ASTRO-CP6-CV Workstream A — graph-based palm principal-line detector ───────────────────────────────────
// A genuinely different approach from the corridor tracer (creaseDetector.ts, kept as the baseline):
//   enhance (reused) → adaptive threshold → remove small components → Zhang-Suen skeletonize → split skeleton
//   into polyline segments at junctions → measure each segment → classify REAL segments into Heart/Head/Life/Fate
//   by anatomical position + orientation → select the best non-overlapping assignment.
// Anatomy GUIDES classification of real creases; it does NOT synthesize paths. Lines with no good segment are
// returned absent. Confidence stays the honest, unvalidated, <0.6 signal from the baseline (deriveCreaseSignals).
import type { HandLandmarks } from "./types";
import type { PalmFrame } from "./geometry";
import type { LineId, LineObservation } from "../../../../backend/src/modules/palmistry/observation";
import { enhancePalm, pixelToUV, pointContrasts, deriveCreaseSignals, ON_CONTRAST, PALM_OW as OW, PALM_OH as OH, type Field } from "./creaseDetector";

export const CREASE_GRAPH_VERSION = "crease-graph@0.1.0";
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Adaptive binary ridge mask: keep the strongest `keep` fraction of in-mask response pixels (percentile-keep),
 *  so a usable skeleton survives on faint palms instead of collapsing to nothing. */
function threshold(resp: Field, mask: Uint8Array, keep = 0.28): Uint8Array {
  const vals: number[] = [];
  for (let i = 0; i < resp.data.length; i++) if (mask[i] && resp.data[i] > 0) vals.push(resp.data[i]);
  if (!vals.length) return new Uint8Array(OW * OH);
  vals.sort((a, b) => a - b);
  const thr = vals[Math.floor(vals.length * (1 - keep))] || 1;
  const bin = new Uint8Array(OW * OH);
  for (let i = 0; i < resp.data.length; i++) bin[i] = mask[i] && resp.data[i] >= thr ? 1 : 0;
  return bin;
}

const N8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
function morph(bin: Uint8Array, grow: boolean): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let r = 0; r < OH; r++) for (let c = 0; c < OW; c++) {
    const s = r * OW + c; let hit = grow ? bin[s] === 1 : bin[s] === 0;
    for (const [dr, dc] of N8) { const nr = r + dr, nc = c + dc; if (nr < 0 || nc < 0 || nr >= OH || nc >= OW) continue; const v = bin[nr * OW + nc]; if (grow ? v === 1 : v === 0) { hit = true; break; } }
    out[s] = grow ? (hit ? 1 : 0) : (hit ? 0 : 1);
  }
  return out;
}
/** Morphological closing: dilate then erode, `iter` times — bridges broken ridge fragments into connected creases. */
function close(bin: Uint8Array, iter = 1): Uint8Array {
  let b = bin;
  for (let i = 0; i < iter; i++) b = morph(b, true);
  for (let i = 0; i < iter; i++) b = morph(b, false);
  return b;
}
/** Remove connected components smaller than minSize (8-connected flood fill). */
function removeSmall(bin: Uint8Array, minSize: number): Uint8Array {
  const out = new Uint8Array(bin), seen = new Uint8Array(bin.length);
  for (let r = 0; r < OH; r++) for (let c = 0; c < OW; c++) {
    const s = r * OW + c; if (!bin[s] || seen[s]) continue;
    const stack = [s], comp: number[] = []; seen[s] = 1;
    while (stack.length) {
      const p = stack.pop()!; comp.push(p);
      const pr = (p / OW) | 0, pc = p % OW;
      for (const [dr, dc] of N8) { const nr = pr + dr, nc = pc + dc; if (nr < 0 || nc < 0 || nr >= OH || nc >= OW) continue; const q = nr * OW + nc; if (bin[q] && !seen[q]) { seen[q] = 1; stack.push(q); } }
    }
    if (comp.length < minSize) for (const p of comp) out[p] = 0;
  }
  return out;
}

/** Zhang-Suen thinning → 1px-wide skeleton. */
function skeletonize(src: Uint8Array): Uint8Array {
  const bin = new Uint8Array(src);
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= OH || c >= OW ? 0 : bin[r * OW + c]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      const del: number[] = [];
      for (let r = 1; r < OH - 1; r++) for (let c = 1; c < OW - 1; c++) {
        if (!bin[r * OW + c]) continue;
        const p = [at(r - 1, c), at(r - 1, c + 1), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c), at(r + 1, c - 1), at(r, c - 1), at(r - 1, c - 1)];
        const B = p.reduce((a, b) => a + b, 0); if (B < 2 || B > 6) continue;
        let A = 0; for (let i = 0; i < 8; i++) if (p[i] === 0 && p[(i + 1) % 8] === 1) A++;
        if (A !== 1) continue;
        if (step === 0) { if (p[0] * p[2] * p[4] !== 0 || p[2] * p[4] * p[6] !== 0) continue; }
        else { if (p[0] * p[2] * p[6] !== 0 || p[0] * p[4] * p[6] !== 0) continue; }
        del.push(r * OW + c);
      }
      if (del.length) { changed = true; for (const p of del) bin[p] = 0; }
    }
  }
  return bin;
}

const deg = (skel: Uint8Array, p: number) => { const pr = (p / OW) | 0, pc = p % OW; let d = 0; for (const [dr, dc] of N8) { const nr = pr + dr, nc = pc + dc; if (nr >= 0 && nc >= 0 && nr < OH && nc < OW && skel[nr * OW + nc]) d++; } return d; };

/** Split the skeleton into polyline segments by REMOVING junction pixels (degree≥3), leaving disjoint chains,
 *  then walking each connected chain endpoint-to-endpoint. Clean and bookkeeping-free. */
function extractSegments(skel: Uint8Array): { r: number; c: number }[][] {
  const work = new Uint8Array(skel);
  for (let i = 0; i < skel.length; i++) if (skel[i] && deg(skel, i) >= 3) work[i] = 0; // cut at junctions
  const nbOf = (p: number) => { const pr = (p / OW) | 0, pc = p % OW; const out: number[] = []; for (const [dr, dc] of N8) { const nr = pr + dr, nc = pc + dc; if (nr >= 0 && nc >= 0 && nr < OH && nc < OW && work[nr * OW + nc]) out.push(nr * OW + nc); } return out; };
  const seen = new Uint8Array(skel.length);
  const segs: { r: number; c: number }[][] = [];
  for (let i = 0; i < work.length; i++) {
    if (!work[i] || seen[i]) continue;
    const comp: number[] = []; const stack = [i]; seen[i] = 1;
    while (stack.length) { const p = stack.pop()!; comp.push(p); for (const q of nbOf(p)) if (!seen[q]) { seen[q] = 1; stack.push(q); } }
    const start = comp.find((p) => nbOf(p).length === 1) ?? comp[0]; // an endpoint, else any (loop)
    const path: number[] = []; const visited = new Set<number>(); let cur: number | undefined = start, prev = -1;
    while (cur != null && !visited.has(cur)) { path.push(cur); visited.add(cur); const nb = nbOf(cur).filter((q) => q !== prev && !visited.has(q)); prev = cur; cur = nb[0]; }
    if (path.length >= 8) segs.push(path.map((p) => ({ r: (p / OW) | 0, c: p % OW })));
  }
  return segs;
}

interface Seg { uv: { u: number; v: number }[]; cu: number; cv: number; uSpan: number; vSpan: number; arc: number; horiz: number; meanContrast: number; raw: { r: number; c: number }[] }
function measureSeg(raw: { r: number; c: number }[], flat: Field): Seg {
  const uv = raw.map((p) => pixelToUV(p.r, p.c)).filter((q) => q.u >= 0 && q.u <= 1 && q.v >= 0 && q.v <= 1);
  const us = uv.map((p) => p.u), vs = uv.map((p) => p.v);
  const uSpan = us.length ? Math.max(...us) - Math.min(...us) : 0, vSpan = vs.length ? Math.max(...vs) - Math.min(...vs) : 0;
  let arc = 0; for (let i = 1; i < uv.length; i++) arc += Math.hypot(uv[i].u - uv[i - 1].u, uv[i].v - uv[i - 1].v);
  const horiz = vSpan / (vSpan + uSpan + 1e-6); // 1 = runs along v (transverse: heart/head), 0 = along u (life/fate)
  const cs = pointContrasts(raw, flat, horiz >= 0.5);
  const meanContrast = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 0;
  return { uv, cu: us.reduce((a, b) => a + b, 0) / (us.length || 1), cv: vs.reduce((a, b) => a + b, 0) / (vs.length || 1), uSpan, vSpan, arc, horiz, meanContrast, raw };
}

// Anatomical expectation per line: centre position (u,v), whether transverse, target extent along its axis.
const EXPECT: Record<LineId, { cu?: number; cv?: number; transverse: boolean; su: number; sv: number }> = {
  heart: { cu: 0.84, transverse: true, su: 0.12, sv: 0.3 },
  head: { cu: 0.60, transverse: true, su: 0.12, sv: 0.3 },
  life: { cv: 0.18, transverse: false, su: 0.3, sv: 0.12 },
  fate: { cv: 0.52, transverse: false, su: 0.3, sv: 0.12 },
};
const gauss = (x: number, mu: number, s: number) => Math.exp(-((x - mu) ** 2) / (2 * s * s));

/** Classification score of a segment for a given line (0..1-ish). */
function scoreFor(seg: Seg, id: LineId): number {
  const e = EXPECT[id];
  const orient = e.transverse ? seg.horiz : 1 - seg.horiz;              // right orientation
  const pos = e.cu != null ? gauss(seg.cu, e.cu, 0.1) : gauss(seg.cv, e.cv!, 0.12);
  const extent = e.transverse ? clamp(seg.vSpan / 0.45, 0, 1) : clamp(seg.uSpan / 0.45, 0, 1);
  const evidence = clamp(seg.meanContrast / 9, 0, 1);
  return orient * pos * (0.4 + 0.6 * extent) * (0.4 + 0.6 * evidence);
}

export function autoDetectLinesGraph(source: HTMLImageElement | HTMLCanvasElement, landmarks: HandLandmarks, frame: PalmFrame):
  { lines: Partial<Record<LineId, LineObservation>>; detectorVersion: string; ms: number; segments: number } {
  const t0 = performance.now();
  const { flat, resp, mask } = enhancePalm(source, landmarks, frame);
  const bin = removeSmall(close(threshold(resp, mask), 2), 24); // bridge broken ridges, then drop speckle
  const skel = skeletonize(bin);
  const segs = extractSegments(skel).map((raw) => measureSeg(raw, flat)).filter((s) => s.uv.length >= 4 && s.arc >= 0.12);

  // Greedy assignment: best (segment,line) pairs, each used once, above a minimum score.
  const ids: LineId[] = ["heart", "head", "life", "fate"];
  const pairs: { seg: Seg; id: LineId; score: number }[] = [];
  for (const s of segs) for (const id of ids) pairs.push({ seg: s, id, score: scoreFor(s, id) });
  pairs.sort((a, b) => b.score - a.score);
  const takenSeg = new Set<Seg>(), takenId = new Set<LineId>();
  const chosen: Partial<Record<LineId, Seg>> = {};
  const MIN_SCORE = 0.16;
  for (const p of pairs) { if (p.score < MIN_SCORE) break; if (takenSeg.has(p.seg) || takenId.has(p.id)) continue; chosen[p.id] = p.seg; takenSeg.add(p.seg); takenId.add(p.id); }

  const AUTO_RELIABLE: Record<LineId, boolean> = { heart: true, head: true, life: false, fate: false };
  const lines: Partial<Record<LineId, LineObservation>> = {};
  for (const id of ids) {
    const seg = chosen[id]; if (!seg) continue;
    const stepN = Math.max(1, Math.round(seg.uv.length / 40));
    const path = seg.uv.filter((_, i) => i % stepN === 0 || i === seg.uv.length - 1).map((q) => ({ u: +q.u.toFixed(4), v: +q.v.toFixed(4) }));
    if (path.length < 3) continue;
    const e = EXPECT[id]; const spanFrac = clamp((e.transverse ? seg.vSpan : seg.uSpan) / 0.6, 0, 1);
    const sig = deriveCreaseSignals(path, seg.meanContrast, clamp(seg.meanContrast / ON_CONTRAST / 2, 0, 1), spanFrac, e.transverse);
    const detected = seg.meanContrast >= 7.5 && spanFrac >= 0.4 && AUTO_RELIABLE[id];
    const limitations = [
      `unvalidated auto-detection (graph): confidence ${sig.confidence} < 0.6 by design → shown, not definitive proof`,
      `signals — crease:${sig.creaseEvidence} coverage:${sig.coverageScore} completeness:${sig.pathCompleteness} anatomical:${sig.anatomicalConsistency}`,
    ];
    lines[id] = { status: detected ? "DETECTED" : "UNCERTAIN", provenance: "AUTOMATICALLY_DETECTED", confidence: sig.confidence, path, limitations };
  }
  return { lines, detectorVersion: CREASE_GRAPH_VERSION, ms: performance.now() - t0, segments: segs.length };
}
