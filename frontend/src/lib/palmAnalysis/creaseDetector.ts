// ─── ASTRO-CP6-AUTO — Automatic palm principal-line detector (classical CV, browser-local) ───
// Demonstrated on real photographs in docs/research/astrology-engine/palmistry/17_CP6_AUTO_DETECTION_RESULTS.md.
// Dependency-free (no OpenCV.js, no model weights, no network). Operates in the SAME normalized palm frame as
// the rest of the pipeline (reuses `buildPalmFrame`), so every output path is in the (u,v) observation contract.
//
// Pipeline: rectify → illumination flatten → local contrast → multiscale Hessian valley detection →
// orientation-selective response → anatomically-constrained corridor tracing (DP seam) → crease-contrast gate.
//
// HONEST SCOPE (from the n=3 feasibility run — NOT production-validated):
//   • Heart & Head (transverse) locate reliably and follow real creases → may be AUTOMATICALLY_DETECTED.
//   • Life & Fate (longitudinal) are unreliable (corridors compete) → capped at UNCERTAIN, never asserted DETECTED.
//   • The score is EXPLICITLY UNCALIBRATED (directive §7); confidence is a documented squash of it, not a probability.
//   • The detector CANNOT tell palm from back-of-hand — the workflow's facing-confirmation step owns that.
import type { HandLandmarks } from "./types";
import type { PalmFrame } from "./geometry";
import type { LineId, LineObservation } from "../../../../backend/src/modules/palmistry/observation";

export const CREASE_DETECTOR_VERSION = "crease-cv@0.2.0"; // 0.2.0: crease-extent trimming + honest separated signals (confidence held <0.6 until validated)
const U_MIN = -0.05, U_MAX = 1.18, V_MIN = -0.22, V_MAX = 1.08;
const OW = 360, OH = 460;

type Field = { data: Float32Array; w: number; h: number };
const F = (w: number, h: number): Field => ({ data: new Float32Array(w * h), w, h });
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const pixelToUV = (r: number, c: number) => ({
  u: U_MAX - (r / (OH - 1)) * (U_MAX - U_MIN),
  v: V_MIN + (c / (OW - 1)) * (V_MAX - V_MIN),
});
const rowForU = (u: number) => clamp(Math.round((U_MAX - u) / (U_MAX - U_MIN) * (OH - 1)), 0, OH - 1);
const colForV = (v: number) => clamp(Math.round((v - V_MIN) / (V_MAX - V_MIN) * (OW - 1)), 0, OW - 1);

function lum(d: Uint8ClampedArray, i: number) { return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
function bilinear(src: Uint8ClampedArray, sw: number, sh: number, fx: number, fy: number) {
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, sw - 1), y1 = Math.min(y0 + 1, sh - 1);
  const ax = fx - x0, ay = fy - y0;
  const g = (x: number, y: number) => lum(src, (clamp(y, 0, sh - 1) * sw + clamp(x, 0, sw - 1)) * 4);
  return g(x0, y0) * (1 - ax) * (1 - ay) + g(x1, y0) * ax * (1 - ay) + g(x0, y1) * (1 - ax) * ay + g(x1, y1) * ax * ay;
}

/** Rectify the source into the normalized palm frame (fingers at top), via the shared frame's toPhoto. */
function rectify(src: Uint8ClampedArray, sw: number, sh: number, frame: PalmFrame): Field {
  const g = F(OW, OH);
  for (let r = 0; r < OH; r++) {
    const u = U_MAX - (r / (OH - 1)) * (U_MAX - U_MIN);
    for (let c = 0; c < OW; c++) {
      const v = V_MIN + (c / (OW - 1)) * (V_MAX - V_MIN);
      const p = frame.toPhoto({ u, v });
      const fx = p.x * sw, fy = p.y * sh;
      g.data[r * OW + c] = (fx < 0 || fy < 0 || fx >= sw || fy >= sh) ? -1 : bilinear(src, sw, sh, fx, fy);
    }
  }
  return g;
}

function palmMask(frame: PalmFrame, lm: HandLandmarks): Uint8Array {
  const poly = [lm.wrist, lm.thumb[0], lm.thumb[1], lm.index[0], lm.middle[0], lm.ring[0], lm.pinky[0]]
    .map((p) => frame.toPalm(p));
  const cx = poly.reduce((s, p) => s + p.u, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.v, 0) / poly.length;
  const exp = poly.map((p) => ({ u: cx + (p.u - cx) * 1.15, v: cy + (p.v - cy) * 1.18 }));
  const inside = (u: number, v: number) => {
    let c = false;
    for (let i = 0, j = exp.length - 1; i < exp.length; j = i++) {
      const a = exp[i], b = exp[j];
      if ((a.v > v) !== (b.v > v) && u < ((b.u - a.u) * (v - a.v)) / (b.v - a.v) + a.u) c = !c;
    }
    return c;
  };
  const mask = new Uint8Array(OW * OH);
  for (let r = 0; r < OH; r++) for (let c = 0; c < OW; c++) {
    const { u, v } = pixelToUV(r, c);
    mask[r * OW + c] = inside(u, v) ? 1 : 0;
  }
  return mask;
}

function gaussian(field: Field, sigma: number): Field {
  const { w, h, data } = field;
  const rad = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * rad + 1); let sum = 0;
  for (let i = -rad; i <= rad; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + rad] = v; sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h), out = F(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += data[y * w + clamp(x + i, 0, w - 1)] * k[i + rad]; tmp[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += tmp[clamp(y + i, 0, h - 1) * w + x] * k[i + rad]; out.data[y * w + x] = s; }
  return out;
}

function flatten(g: Field): Field {
  let sum = 0, n = 0;
  for (const v of g.data) if (v >= 0) { sum += v; n++; }
  const mean = n ? sum / n : 128;
  const filled = F(g.w, g.h);
  for (let i = 0; i < g.data.length; i++) filled.data[i] = g.data[i] < 0 ? mean : g.data[i];
  const bg = gaussian(filled, Math.max(g.w, g.h) / 11);
  const out = F(g.w, g.h);
  for (let i = 0; i < filled.data.length; i++) out.data[i] = clamp(filled.data[i] - bg.data[i] + 128, 0, 255);
  return out;
}

function localContrast(g: Field, sigma = 13): Field {
  const mean = gaussian(g, sigma);
  const sq = F(g.w, g.h);
  for (let i = 0; i < g.data.length; i++) sq.data[i] = g.data[i] * g.data[i];
  const meanSq = gaussian(sq, sigma);
  const out = F(g.w, g.h);
  for (let i = 0; i < g.data.length; i++) {
    const varr = Math.max(1, meanSq.data[i] - mean.data[i] * mean.data[i]);
    out.data[i] = clamp(128 + (g.data[i] - mean.data[i]) / Math.sqrt(varr) * 48, 0, 255);
  }
  return out;
}

function valleyness(g: Field, scales = [1.4, 2.1, 3.0, 4.2]): { resp: Field; ori: Field } {
  const { w, h } = g;
  const resp = F(w, h), ori = F(w, h);
  for (const sigma of scales) {
    const d = gaussian(g, sigma).data;
    const g2 = sigma * sigma;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const Hxx = d[i + 1] - 2 * d[i] + d[i - 1];
      const Hyy = d[i + w] - 2 * d[i] + d[i - w];
      const Hxy = (d[i + 1 + w] - d[i - 1 + w] - d[i + 1 - w] + d[i - 1 - w]) / 4;
      const tr = Hxx + Hyy;
      const diff = Math.sqrt(Math.max(0, ((Hxx - Hyy) / 2) ** 2 + Hxy * Hxy));
      const lMax = tr / 2 + diff, lMin = tr / 2 - diff;
      if (lMax <= 0) continue;
      const aniso = 1 - Math.abs(lMin) / (Math.abs(lMax) + 1e-6);
      const Rv = g2 * lMax * Math.max(0, aniso);
      if (Rv > resp.data[i]) { resp.data[i] = Rv; ori.data[i] = Math.atan2(lMin - Hxx, Hxy); }
    }
  }
  return { resp, ori };
}

function robustMax(field: Field, mask: Uint8Array, pct = 0.985): number {
  const vals: number[] = [];
  for (let i = 0; i < field.data.length; i++) if (mask[i] && field.data[i] > 0) vals.push(field.data[i]);
  if (!vals.length) return 1;
  vals.sort((a, b) => a - b);
  return vals[Math.min(vals.length - 1, Math.floor(vals.length * pct))] || 1;
}

function orientedResponse(resp: Field, ori: Field, mask: Uint8Array, desired: number, oriFloor: number): Field {
  const out = F(OW, OH);
  for (let i = 0; i < resp.data.length; i++) {
    if (!mask[i]) continue;
    const base = Math.cos(ori.data[i] - desired) ** 2;
    out.data[i] = resp.data[i] * (oriFloor + (1 - oriFloor) * base);
  }
  const rmax = robustMax(out, mask) || 1;
  for (let i = 0; i < out.data.length; i++) out.data[i] = clamp(out.data[i] / rmax * 255, 0, 255);
  return out;
}

interface Corridor { axis: "h" | "v"; vLo?: number; vHi?: number; uLo?: number; uHi?: number; center: number; half: number; pull: number; slope: number; desired: number; oriFloor: number }
const CORRIDORS: Record<LineId, Corridor> = {
  heart: { axis: "h", vLo: 0.12, vHi: 1.0, center: 0.86, half: 0.18, pull: 0.5, slope: 2, desired: 0, oriFloor: 0 },
  head: { axis: "h", vLo: 0.08, vHi: 0.95, center: 0.62, half: 0.19, pull: 0.5, slope: 2, desired: 0, oriFloor: 0 },
  life: { axis: "v", uLo: 0.05, uHi: 0.95, center: 0.1, half: 0.26, pull: 0.3, slope: 3, desired: Math.PI / 2, oriFloor: 0.45 },
  fate: { axis: "v", uLo: 0.08, uHi: 0.9, center: 0.52, half: 0.16, pull: 0.8, slope: 2, desired: Math.PI / 2, oriFloor: 0.2 },
};

function dpTrace(score: Field, mask: Uint8Array, cfg: Corridor) {
  const R = score.data, BIG = 1e9, horizontal = cfg.axis === "h";
  const stepsRange = horizontal ? [colForV(cfg.vLo!), colForV(cfg.vHi!)] : [rowForU(cfg.uHi!), rowForU(cfg.uLo!)];
  const sA = Math.min(stepsRange[0], stepsRange[1]), sB = Math.max(stepsRange[0], stepsRange[1]);
  const nStep = sB - sA + 1;
  const centerState = horizontal ? rowForU(cfg.center) : colForV(cfg.center);
  const halfState = horizontal ? Math.round(cfg.half / (U_MAX - U_MIN) * (OH - 1)) : Math.round(cfg.half / (V_MAX - V_MIN) * (OW - 1));
  const lo = Math.max(0, centerState - halfState), hi = Math.min((horizontal ? OH : OW) - 1, centerState + halfState);
  const nState = hi - lo + 1;
  if (nState < 2 || nStep < 2) return null;
  const idx = (step: number, st: number) => step * nState + st;
  const accum = new Float32Array(nStep * nState).fill(BIG);
  const back = new Int32Array(nStep * nState).fill(-1);
  const nodeCost = (step: number, st: number) => {
    const rr = horizontal ? lo + st : sA + step, cc = horizontal ? sA + step : lo + st, p = rr * OW + cc;
    if (!mask[p]) return BIG;
    return (255 - R[p]) + cfg.pull * Math.abs((horizontal ? rr : cc) - centerState);
  };
  for (let s = 0; s < nState; s++) accum[idx(0, s)] = nodeCost(0, s);
  for (let step = 1; step < nStep; step++) for (let s = 0; s < nState; s++) {
    const nc = nodeCost(step, s); if (nc >= BIG) continue;
    let best = BIG, bk = -1;
    for (let d = -cfg.slope; d <= cfg.slope; d++) {
      const ps = s + d; if (ps < 0 || ps >= nState) continue;
      const prev = accum[idx(step - 1, ps)]; if (prev >= BIG) continue;
      const cost = prev + Math.abs(d) * 14; if (cost < best) { best = cost; bk = ps; }
    }
    if (bk >= 0) { accum[idx(step, s)] = nc + best; back[idx(step, s)] = bk; }
  }
  let endS = -1, endCost = BIG;
  for (let s = 0; s < nState; s++) { const c = accum[idx(nStep - 1, s)]; if (c < endCost) { endCost = c; endS = s; } }
  if (endS < 0) return null;
  const pts: { r: number; c: number }[] = [];
  let s = endS;
  for (let step = nStep - 1; step >= 0; step--) {
    const rr = horizontal ? lo + s : sA + step, cc = horizontal ? sA + step : lo + s;
    pts.push({ r: rr, c: cc });
    const b = back[idx(step, s)]; if (b < 0) break; s = b;
  }
  pts.reverse();
  return pts;
}

const ON_CONTRAST = 6;
/** Per-point perpendicular crease-contrast on the flattened image (absolute groove depth). */
function pointContrasts(pts: { r: number; c: number }[], flat: Field, horizontal: boolean, off = 5): number[] {
  const E = flat.data;
  return pts.map((p) => {
    const aR = horizontal ? p.r - off : p.r, aC = horizontal ? p.c : p.c - off;
    const bR = horizontal ? p.r + off : p.r, bC = horizontal ? p.c : p.c + off;
    if (aR < 0 || bR >= OH || aC < 0 || bC >= OW) return 0;
    return (E[aR * OW + aC] + E[bR * OW + bC]) / 2 - E[p.r * OW + p.c];
  });
}
function statsOf(contrasts: number[]) {
  if (!contrasts.length) return { meanContrast: 0, coverage: 0 };
  let sum = 0, on = 0;
  for (const c of contrasts) { sum += c; if (c >= ON_CONTRAST) on++; }
  return { meanContrast: sum / contrasts.length, coverage: on / contrasts.length };
}
/**
 * The DP trace spans the WHOLE corridor edge-to-edge; the real crease is only part of it. Trim to the span
 * that actually carries crease contrast — the first…last point above ON_CONTRAST, allowing short interior gaps
 * (bridgeable breaks). This makes the emitted path reflect the crease's real extent, so its measured LENGTH is
 * meaningful instead of always equal to the corridor width (the root cause of the identical-0.76 bug).
 */
function trimToCrease(contrasts: number[], maxGap = 10): { start: number; end: number } | null {
  const n = contrasts.length;
  let bestStart = -1, bestEnd = -1, bestLen = 0;
  let i = 0;
  while (i < n) {
    if (contrasts[i] < ON_CONTRAST) { i++; continue; }
    let j = i, lastOn = i, gap = 0;
    while (j + 1 < n) {
      j++;
      if (contrasts[j] >= ON_CONTRAST) { lastOn = j; gap = 0; }
      else if (++gap > maxGap) break;
    }
    if (lastOn - i > bestLen) { bestLen = lastOn - i; bestStart = i; bestEnd = lastOn; }
    i = j + 1;
  }
  return bestStart < 0 ? null : { start: bestStart, end: bestEnd };
}
export interface CreaseSignals {
  creaseEvidence: number;        // pixel groove depth (mean perpendicular contrast), 0..1
  coverageScore: number;         // fraction of path points over the ON contrast, 0..1
  pathCompleteness: number;      // how much of the anatomical corridor the crease fills, 0..1
  anatomicalConsistency: number; // how straight/on-axis the path is for its expected orientation, 0..1
  confidence: number;            // UNVALIDATED aggregate, capped < 0.6 on purpose (see below)
}
const sd = (xs: number[]) => { if (xs.length < 2) return 0; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
/**
 * Separate the signals the directive (§1) requires be kept distinct, instead of one fabricated "confidence".
 * CRUCIALLY, the emitted `confidence` is UNVALIDATED and deliberately capped BELOW the engine's 0.6 definitive
 * gate: there is no reference-annotation calibration yet and the overlays show the detector is not anatomically
 * faithful, so an auto-detected line must be an observation to SHOW, never definitive evidence. A truly
 * calibrated confidence ≥0.6 can only be emitted once validation (Workstreams 6–7) supports it.
 */
function creaseSignals(pathUV: { u: number; v: number }[], meanContrast: number, coverage: number, spanFrac: number, horizontal: boolean): CreaseSignals {
  const perp = pathUV.map((p) => (horizontal ? p.u : p.v));   // should stay ~constant for a clean on-axis line
  const along = pathUV.map((p) => (horizontal ? p.v : p.u));
  const alongSpan = Math.max(1e-3, Math.max(...along) - Math.min(...along));
  const anatomicalConsistency = +clamp(1 - (sd(perp) / alongSpan) * 2, 0, 1).toFixed(3);
  const creaseEvidence = +clamp(meanContrast / 15, 0, 1).toFixed(3);
  const pathCompleteness = +clamp(spanFrac, 0, 1).toFixed(3);
  const coverageScore = +clamp(coverage, 0, 1).toFixed(3);
  const confidence = +clamp(0.15 + 0.4 * (creaseEvidence + pathCompleteness + anatomicalConsistency) / 3, 0.05, 0.55).toFixed(3);
  return { creaseEvidence, coverageScore, pathCompleteness, anatomicalConsistency, confidence };
}

/** Lines that may be auto-asserted as DETECTED. Life/Fate stay UNCERTAIN at most (feasibility finding). */
const AUTO_RELIABLE: Record<LineId, boolean> = { heart: true, head: true, life: false, fate: false };

/** Shared enhancement pipeline (reused by the graph-based detector). Produces the flattened image, the
 *  valley response + orientation, and the palm mask, all in the OW×OH normalized palm frame. */
export function enhancePalm(source: HTMLImageElement | HTMLCanvasElement, landmarks: HandLandmarks, frame: PalmFrame) {
  const { data, sw, sh } = toImageData(source);
  const gray = rectify(data, sw, sh, frame);
  const mask = palmMask(frame, landmarks);
  const flat = flatten(gray);
  const enhanced = localContrast(flat);
  const { resp, ori } = valleyness(enhanced);
  return { flat, enhanced, resp, ori, mask };
}
export { pixelToUV, pointContrasts, creaseSignals as deriveCreaseSignals, ON_CONTRAST };
export const PALM_OW = OW, PALM_OH = OH;
export type { Field };

function toImageData(source: HTMLImageElement | HTMLCanvasElement): { data: Uint8ClampedArray; sw: number; sh: number } {
  const W = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const H = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const scale = Math.min(1, 1024 / Math.max(W, H));
  const sw = Math.max(1, Math.round(W * scale)), sh = Math.max(1, Math.round(H * scale));
  const canvas = document.createElement("canvas");
  canvas.width = sw; canvas.height = sh;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, sw, sh);
  return { data: ctx.getImageData(0, 0, sw, sh).data, sw, sh };
}

/**
 * Run automatic principal-line detection. Returns observations in the (u,v) contract with provenance
 * AUTOMATICALLY_DETECTED + an EXPLICITLY UNCALIBRATED confidence. NOT_OBSERVED lines are omitted.
 * Lines whose in-palm path is too short to measure are returned NOT_VISIBLE.
 */
export function autoDetectLines(
  source: HTMLImageElement | HTMLCanvasElement,
  landmarks: HandLandmarks,
  frame: PalmFrame,
): { lines: Partial<Record<LineId, LineObservation>>; detectorVersion: string; ms: number } {
  const t0 = performance.now();
  const { data, sw, sh } = toImageData(source);
  const gray = rectify(data, sw, sh, frame);
  const mask = palmMask(frame, landmarks);
  const flat = flatten(gray);
  const enhanced = localContrast(flat);
  const { resp, ori } = valleyness(enhanced);

  const DET = { c: 7.5, cov: 0.6 }, LOW = { c: 5.5, cov: 0.45 };
  const lines: Partial<Record<LineId, LineObservation>> = {};
  (["heart", "head", "life", "fate"] as LineId[]).forEach((id) => {
    const cfg = CORRIDORS[id];
    const horizontal = cfg.axis === "h";
    const oResp = orientedResponse(resp, ori, mask, cfg.desired, cfg.oriFloor);
    const full = dpTrace(oResp, mask, cfg);
    if (!full) return;
    // Trim the full-corridor trace to the real crease extent, then measure on the TRIMMED span.
    const contrasts = pointContrasts(full, flat, horizontal);
    const span = trimToCrease(contrasts);
    if (!span) return; // no crease contrast anywhere → NOT_OBSERVED
    const pts = full.slice(span.start, span.end + 1);
    const { meanContrast, coverage } = statsOf(contrasts.slice(span.start, span.end + 1));
    const spanFrac = (span.end - span.start + 1) / full.length; // how much of the corridor the crease fills
    const minFrac = horizontal ? 0.35 : 0.3;

    const stepN = Math.max(1, Math.round(pts.length / 40));
    const path = pts.filter((_, i) => i % stepN === 0 || i === pts.length - 1)
      .map((p) => pixelToUV(p.r, p.c))
      .filter((q) => q.u >= 0 && q.u <= 1 && q.v >= 0 && q.v <= 1)
      .map((q) => ({ u: +q.u.toFixed(4), v: +q.v.toFixed(4) }));

    let detected = meanContrast >= DET.c && coverage >= DET.cov && spanFrac >= minFrac;
    const low = meanContrast >= LOW.c && coverage >= LOW.cov && spanFrac >= minFrac * 0.7;
    if (!detected && !low) return; // NOT_OBSERVED → omit
    if (detected && !AUTO_RELIABLE[id]) detected = false; // honest cap for life/fate

    if (path.length < 3) { lines[id] = { status: "NOT_VISIBLE", provenance: "NOT_VISIBLE" }; return; }
    const sig = creaseSignals(path, meanContrast, coverage, spanFrac, horizontal);
    const limitations = [
      `unvalidated auto-detection: confidence ${sig.confidence} is below the 0.6 evidence gate by design (no reference calibration yet) → shown, not used as definitive proof`,
      `signals — crease:${sig.creaseEvidence} coverage:${sig.coverageScore} completeness:${sig.pathCompleteness} anatomical:${sig.anatomicalConsistency}`,
    ];
    lines[id] = detected
      ? { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: sig.confidence, path, limitations }
      : { status: "UNCERTAIN", provenance: "AUTOMATICALLY_DETECTED", confidence: sig.confidence, path,
          limitations: [...limitations, AUTO_RELIABLE[id] ? "weak crease evidence" : "longitudinal lines are not reliably auto-detected yet"] };
  });

  return { lines, detectorVersion: CREASE_DETECTOR_VERSION, ms: performance.now() - t0 };
}

/** DIAGNOSTIC (Workstream A): returns the full per-line internals + fields for overlay rendering. Not used in
 *  production; exists so the detector's actual behaviour on real photos can be recorded with hard numbers. */
export function autoDetectDiagnostic(
  source: HTMLImageElement | HTMLCanvasElement,
  landmarks: HandLandmarks,
  frame: PalmFrame,
) {
  const { data, sw, sh } = toImageData(source);
  const gray = rectify(data, sw, sh, frame);
  const mask = palmMask(frame, landmarks);
  const flat = flatten(gray);
  const enhanced = localContrast(flat);
  const { resp, ori } = valleyness(enhanced);
  const DET = { c: 7.5, cov: 0.6 }, LOW = { c: 5.5, cov: 0.45 };
  const perLine: Record<string, unknown> = {};
  (["heart", "head", "life", "fate"] as LineId[]).forEach((id) => {
    const cfg = CORRIDORS[id];
    const horizontal = cfg.axis === "h";
    const oResp = orientedResponse(resp, ori, mask, cfg.desired, cfg.oriFloor);
    const full = dpTrace(oResp, mask, cfg);
    if (!full) { perLine[id] = { rejection: "no DP path (corridor empty/too small)" }; return; }
    const contrasts = pointContrasts(full, flat, horizontal);
    const fullStats = statsOf(contrasts);
    const span = trimToCrease(contrasts);
    if (!span) { perLine[id] = { rejection: "no crease contrast above ON threshold anywhere in corridor", fullCorridorMeanContrast: +fullStats.meanContrast.toFixed(2) }; return; }
    const pts = full.slice(span.start, span.end + 1);
    const { meanContrast, coverage } = statsOf(contrasts.slice(span.start, span.end + 1));
    const spanFrac = (span.end - span.start + 1) / full.length;
    const minFrac = horizontal ? 0.35 : 0.3;
    const uv = pts.map((p) => pixelToUV(p.r, p.c));
    const inPalm = uv.filter((q) => q.u >= 0 && q.u <= 1 && q.v >= 0 && q.v <= 1);
    const detected = meanContrast >= DET.c && coverage >= DET.cov && spanFrac >= minFrac && AUTO_RELIABLE[id];
    const low = meanContrast >= LOW.c && coverage >= LOW.cov && spanFrac >= minFrac * 0.7;
    const uSpan = { lo: Math.min(...uv.map((q) => q.u)), hi: Math.max(...uv.map((q) => q.u)) };
    const vSpan = { lo: Math.min(...uv.map((q) => q.v)), hi: Math.max(...uv.map((q) => q.v)) };
    const sig = creaseSignals(inPalm, meanContrast, coverage, spanFrac, horizontal);
    perLine[id] = {
      corridor: { axis: cfg.axis, vLo: cfg.vLo, vHi: cfg.vHi, uLo: cfg.uLo, uHi: cfg.uHi },
      meanContrast: +meanContrast.toFixed(2), coverage: +coverage.toFixed(3),
      spanFrac: +spanFrac.toFixed(3), spanTrimmedFrom: full.length, spanTrimmedTo: pts.length,
      signals: sig, confidence: sig.confidence,
      autoReliable: AUTO_RELIABLE[id],
      finalStatus: (!detected && !low) ? "NOT_OBSERVED(omitted)" : detected ? "DETECTED" : "UNCERTAIN",
      pathPointsInPalm: inPalm.length,
      uSpan: { lo: +uSpan.lo.toFixed(3), hi: +uSpan.hi.toFixed(3) }, vSpan: { lo: +vSpan.lo.toFixed(3), hi: +vSpan.hi.toFixed(3) },
      DET, LOW,
    };
  });
  return { perLine, OW, OH, detectorVersion: CREASE_DETECTOR_VERSION };
}
