/**
 * ASTRO-CP6-AUTO — Classical-CV palm principal-line (crease) detector.
 *
 * Browser-compatible, dependency-free. Operates in the NORMALIZED PALM FRAME defined by the
 * existing geometry (wrist = u0, middle-MCP = u1; thumb->pinky = v axis), so every output polyline
 * is expressed in the same (u,v) contract that `observation.ts` / `buildPalmFrame` already use.
 *
 * This is NOT a template generator: every extracted path follows actual bright/dark pixel evidence
 * (multiscale Hessian valley detection) and is dropped when the image lacks sufficient evidence.
 *
 * Pipeline: rectify -> grayscale -> illumination flatten -> local contrast -> multiscale Hessian
 * valleyness -> adaptive threshold (within palm mask) -> morphology -> skeletonize (Zhang-Suen) ->
 * connected components -> polyline extraction -> anatomically-constrained classification.
 *
 * All stage buffers are returned for visual proof (the 8 debug outputs).
 */

export const DETECTOR_VERSION = "crease-cv@0.1.0";

// ---- normalized-frame sampling window (u along wrist->fingers, v thumb->pinky) ----
export const U_MIN = -0.05, U_MAX = 1.18, V_MIN = -0.22, V_MAX = 1.08;

// ---------- palm frame (mirrors frontend geometry.ts buildPalmFrame) ----------
export function buildFrame(lm, width, height) {
  const px = (p) => ({ x: p.x * width, y: p.y * height });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const wrist = px(lm.wrist), middle0 = px(lm.middle[0]);
  const thumb0 = px(lm.thumb[0]), index0 = px(lm.index[0]), pinky0 = px(lm.pinky[0]);
  const up = sub(middle0, wrist);
  const length = Math.hypot(up.x, up.y) || 1e-6;
  const ux = up.x / length, uy = up.y / length;
  const across = { x: -uy, y: ux };
  if (dot(across, sub(pinky0, index0)) < 0) { across.x *= -1; across.y *= -1; }
  const start = Math.min(dot(across, sub(thumb0, wrist)), dot(across, sub(index0, wrist)));
  const end = dot(across, sub(pinky0, wrist));
  const palmWidth = (end - start) || 1e-6;
  return {
    length, palmWidth, ux, uy, across, wrist,
    // (u,v) -> normalized photo (x,y) in [0,1]
    toPhoto(u, v) {
      const offset = v * palmWidth + start;
      return { x: (wrist.x + ux * u * length + across.x * offset) / width,
               y: (wrist.y + uy * u * length + across.y * offset) / height };
    },
    // normalized photo point -> (u,v)
    toPalm(p) {
      const rel = sub(px(p), wrist);
      return { u: (rel.x * ux + rel.y * uy) / length, v: (dot(rel, across) - start) / palmWidth };
    },
  };
}

// ---------- small field helpers ----------
const F = (w, h) => ({ data: new Float32Array(w * h), w, h });
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function bilinear(src, sw, sh, fx, fy) {
  // src: Uint8ClampedArray RGBA; returns luminance
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, sw - 1), y1 = Math.min(y0 + 1, sh - 1);
  const ax = fx - x0, ay = fy - y0;
  const lum = (x, y) => {
    const i = (y * sw + x) * 4;
    return 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
  };
  const a = lum(clamp(x0, 0, sw - 1), clamp(y0, 0, sh - 1));
  const b = lum(x1, clamp(y0, 0, sh - 1));
  const c = lum(clamp(x0, 0, sw - 1), y1);
  const d = lum(x1, y1);
  return a * (1 - ax) * (1 - ay) + b * ax * (1 - ay) + c * (1 - ax) * ay + d * ax * ay;
}

/** Rectify the source photo into the normalized palm frame (fingers at top). */
export function rectify(srcRGBA, sw, sh, frame, OW, OH) {
  const g = F(OW, OH);
  for (let r = 0; r < OH; r++) {
    const u = U_MAX - (r / (OH - 1)) * (U_MAX - U_MIN);
    for (let c = 0; c < OW; c++) {
      const v = V_MIN + (c / (OW - 1)) * (V_MAX - V_MIN);
      const p = frame.toPhoto(u, v);
      const fx = p.x * sw, fy = p.y * sh;
      g.data[r * OW + c] = (fx < 0 || fy < 0 || fx >= sw || fy >= sh) ? -1 : bilinear(srcRGBA, sw, sh, fx, fy);
    }
  }
  return g;
}
export const pixelToUV = (r, c, OW, OH) => ({
  u: U_MAX - (r / (OH - 1)) * (U_MAX - U_MIN),
  v: V_MIN + (c / (OW - 1)) * (V_MAX - V_MIN),
});

/** Palm region mask in the rectified frame, from the landmark palm polygon (in u,v). */
export function palmMask(frame, lm, OW, OH) {
  const poly = [lm.wrist, lm.thumb[0], lm.thumb[1], lm.index[0], lm.middle[0], lm.ring[0], lm.pinky[0]]
    .map((p) => frame.toPalm(p));
  // expand polygon slightly outward from its centroid so creases at the edge survive
  const cx = poly.reduce((s, p) => s + p.u, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.v, 0) / poly.length;
  const exp = poly.map((p) => ({ u: cx + (p.u - cx) * 1.15, v: cy + (p.v - cy) * 1.18 }));
  const mask = new Uint8Array(OW * OH);
  const inside = (u, v) => {
    let c = false;
    for (let i = 0, j = exp.length - 1; i < exp.length; j = i++) {
      const a = exp[i], b = exp[j];
      if ((a.v > v) !== (b.v > v) && u < ((b.u - a.u) * (v - a.v)) / (b.v - a.v) + a.u) c = !c;
    }
    return c;
  };
  for (let r = 0; r < OH; r++) for (let c = 0; c < OW; c++) {
    const { u, v } = pixelToUV(r, c, OW, OH);
    mask[r * OW + c] = inside(u, v) ? 1 : 0;
  }
  return mask;
}

// ---------- separable gaussian ----------
function gaussKernel(sigma) {
  const rad = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * rad + 1);
  let sum = 0;
  for (let i = -rad; i <= rad; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + rad] = v; sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return { k, rad };
}
export function gaussian(field, sigma) {
  const { w, h, data } = field;
  const { k, rad } = gaussKernel(sigma);
  const tmp = new Float32Array(w * h), out = F(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -rad; i <= rad; i++) s += data[y * w + clamp(x + i, 0, w - 1)] * k[i + rad];
    tmp[y * w + x] = s;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -rad; i <= rad; i++) s += tmp[clamp(y + i, 0, h - 1) * w + x] * k[i + rad];
    out.data[y * w + x] = s;
  }
  return out;
}

/** Fill invalid (-1, out-of-photo) samples with the local mean so filters don't see a hard edge. */
function fillInvalid(g) {
  let sum = 0, n = 0;
  for (const v of g.data) if (v >= 0) { sum += v; n++; }
  const mean = n ? sum / n : 128;
  const out = F(g.w, g.h);
  for (let i = 0; i < g.data.length; i++) out.data[i] = g.data[i] < 0 ? mean : g.data[i];
  return { field: out, mean };
}

/** Illumination flatten: subtract a heavily-blurred background, recentre to 128. */
export function flatten(g) {
  const { field } = fillInvalid(g);
  const bg = gaussian(field, Math.max(g.w, g.h) / 11);
  const out = F(g.w, g.h);
  for (let i = 0; i < field.data.length; i++) out.data[i] = clamp(field.data[i] - bg.data[i] + 128, 0, 255);
  return out;
}

/** Local contrast normalization (CLAHE-ish): (x-localMean)/localStd remapped to 0..255. */
export function localContrast(g, sigma = 14) {
  const mean = gaussian(g, sigma);
  const sq = F(g.w, g.h);
  for (let i = 0; i < g.data.length; i++) sq.data[i] = g.data[i] * g.data[i];
  const meanSq = gaussian(sq, sigma);
  const out = F(g.w, g.h);
  for (let i = 0; i < g.data.length; i++) {
    const varr = Math.max(1, meanSq.data[i] - mean.data[i] * mean.data[i]);
    const z = (g.data[i] - mean.data[i]) / Math.sqrt(varr);
    out.data[i] = clamp(128 + z * 48, 0, 255);
  }
  return out;
}

/**
 * Multiscale Hessian valleyness. Palm creases are dark grooves: across a crease the intensity has a
 * positive second derivative (bright-dark-bright), so the largest Hessian eigenvalue lambdaMax > 0.
 * response = sigma^2 * max(0, lambdaMax) * anisotropy, taken as the max over scales.
 * Also returns the along-line orientation (radians) at the winning scale.
 */
export function valleyness(g, scales = [1.4, 2.1, 3.0, 4.2]) {
  const { w, h } = g;
  const resp = F(w, h), ori = F(w, h);
  for (const sigma of scales) {
    const s = gaussian(g, sigma);
    const d = s.data;
    const g2 = sigma * sigma;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const Hxx = d[i + 1] - 2 * d[i] + d[i - 1];
      const Hyy = d[i + w] - 2 * d[i] + d[i - w];
      const Hxy = (d[i + 1 + w] - d[i - 1 + w] - d[i + 1 - w] + d[i - 1 - w]) / 4;
      const tr = Hxx + Hyy;
      const diff = Math.sqrt(Math.max(0, ((Hxx - Hyy) / 2) ** 2 + Hxy * Hxy));
      const lMax = tr / 2 + diff;   // most positive eigenvalue
      const lMin = tr / 2 - diff;   // smallest eigenvalue (≈ along-line curvature)
      if (lMax <= 0) continue;
      const aniso = 1 - Math.abs(lMin) / (Math.abs(lMax) + 1e-6); // suppress blobs
      const R = g2 * lMax * Math.max(0, aniso);
      if (R > resp.data[i]) {
        resp.data[i] = R;
        // eigenvector for lMin gives the along-line direction
        const vx = Hxy, vy = lMin - Hxx;
        ori.data[i] = Math.atan2(vy, vx);
      }
    }
  }
  return { resp, ori };
}

export function robustMax(field, mask, pct = 0.99) {
  const vals = [];
  for (let i = 0; i < field.data.length; i++) if ((!mask || mask[i]) && field.data[i] > 0) vals.push(field.data[i]);
  if (!vals.length) return 1;
  vals.sort((a, b) => a - b);
  return vals[Math.min(vals.length - 1, Math.floor(vals.length * pct))] || 1;
}

/** Adaptive threshold within the palm mask: keep pixels above mean + k*std of the response. */
export function threshold(resp, mask, k = 0.55) {
  let sum = 0, sq = 0, n = 0;
  for (let i = 0; i < resp.data.length; i++) if (mask[i] && resp.data[i] > 0) { sum += resp.data[i]; sq += resp.data[i] ** 2; n++; }
  const mean = n ? sum / n : 0;
  const std = n ? Math.sqrt(Math.max(0, sq / n - mean * mean)) : 0;
  const T = mean + k * std;
  const bin = new Uint8Array(resp.data.length);
  for (let i = 0; i < resp.data.length; i++) bin[i] = mask[i] && resp.data[i] >= T ? 1 : 0;
  return { bin, T };
}

// ---------- morphology ----------
function morph(bin, w, h, op) {
  const out = new Uint8Array(bin.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let hit = op === "erode" ? 1 : 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = clamp(x + dx, 0, w - 1), ny = clamp(y + dy, 0, h - 1);
      const v = bin[ny * w + nx];
      if (op === "dilate") hit = hit || v; else hit = hit && v;
    }
    out[y * w + x] = hit ? 1 : 0;
  }
  return out;
}
export function close(bin, w, h, n = 1) { let b = bin; for (let i = 0; i < n; i++) b = morph(b, w, h, "dilate"); for (let i = 0; i < n; i++) b = morph(b, w, h, "erode"); return b; }

export function removeSmall(bin, w, h, minSize) {
  const lab = new Int32Array(bin.length).fill(-1);
  const out = new Uint8Array(bin.length);
  let cur = 0;
  const stack = [];
  for (let s = 0; s < bin.length; s++) {
    if (!bin[s] || lab[s] >= 0) continue;
    stack.length = 0; stack.push(s); lab[s] = cur;
    const members = [];
    while (stack.length) {
      const p = stack.pop(); members.push(p);
      const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (bin[q] && lab[q] < 0) { lab[q] = cur; stack.push(q); }
      }
    }
    if (members.length >= minSize) for (const m of members) out[m] = 1;
    cur++;
  }
  return out;
}

// ---------- Zhang-Suen skeletonization ----------
export function skeletonize(bin, w, h) {
  const img = Uint8Array.from(bin);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img[y * w + x]);
  let changed = true;
  const toClear = [];
  while (changed) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      toClear.length = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        if (!img[y * w + x]) continue;
        const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const B = p.reduce((a, b) => a + b, 0);
        if (B < 2 || B > 6) continue;
        let A = 0;
        for (let i = 0; i < 8; i++) if (p[i] === 0 && p[(i + 1) % 8] === 1) A++;
        if (A !== 1) continue;
        const [N, E, S, W2] = [p[0], p[2], p[4], p[6]];
        if (step === 0) { if (N * E * S !== 0 || E * S * W2 !== 0) continue; }
        else { if (N * E * W2 !== 0 || N * S * W2 !== 0) continue; }
        toClear.push(y * w + x);
      }
      if (toClear.length) { changed = true; for (const idx of toClear) img[idx] = 0; }
    }
  }
  return img;
}

// ---------- polyline extraction from a skeleton component ----------
function neighbors(idx, w, h, img) {
  const x = idx % w, y = (idx / w) | 0, out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const q = ny * w + nx;
    if (img[q]) out.push(q);
  }
  return out;
}

/** Longest geodesic path through a skeleton component (double-BFS), returned as pixel indices. */
function longestPath(members, w, h, img) {
  const set = new Set(members);
  const bfs = (start) => {
    const dist = new Map([[start, 0]]);
    const prev = new Map();
    const q = [start];
    let far = start;
    while (q.length) {
      const p = q.shift();
      for (const n of neighbors(p, w, h, img)) {
        if (!set.has(n) || dist.has(n)) continue;
        dist.set(n, dist.get(p) + 1); prev.set(n, p); q.push(n);
        if (dist.get(n) > dist.get(far)) far = n;
      }
    }
    return { far, prev };
  };
  const a = bfs(members[0]).far;
  const { far: b, prev } = bfs(a);
  const path = []; let cur = b;
  while (cur !== undefined) { path.push(cur); cur = prev.get(cur); }
  return path;
}

export function extractPolylines(skel, w, h, minLen = 24) {
  const lab = new Int32Array(skel.length).fill(-1);
  const comps = [];
  const stack = [];
  for (let s = 0; s < skel.length; s++) {
    if (!skel[s] || lab[s] >= 0) continue;
    stack.length = 0; stack.push(s); lab[s] = comps.length;
    const members = [];
    while (stack.length) {
      const p = stack.pop(); members.push(p);
      for (const n of neighbors(p, w, h, skel)) if (lab[n] < 0) { lab[n] = comps.length; stack.push(n); }
    }
    comps.push(members);
  }
  const polylines = [];
  for (const members of comps) {
    if (members.length < minLen) continue;
    const path = longestPath(members, w, h, skel);
    if (path.length < minLen) continue;
    // sample every few px into (row,col) + arclength
    const pts = [];
    const step = Math.max(1, Math.round(path.length / 48));
    for (let i = 0; i < path.length; i += step) pts.push({ c: path[i] % w, r: (path[i] / w) | 0 });
    const last = path[path.length - 1];
    pts.push({ c: last % w, r: (last / w) | 0 });
    polylines.push({ pts, pixelLen: path.length, size: members.length });
  }
  return polylines;
}

// ---------- anatomically-constrained classification ----------
/** Convert a polyline (row,col) to (u,v) + descriptive stats. */
function describe(poly, OW, OH) {
  const uv = poly.pts.map((p) => pixelToUV(p.r, p.c, OW, OH));
  const us = uv.map((p) => p.u), vs = uv.map((p) => p.v);
  const uMin = Math.min(...us), uMax = Math.max(...us), vMin = Math.min(...vs), vMax = Math.max(...vs);
  const meanU = us.reduce((a, b) => a + b, 0) / us.length;
  const meanV = vs.reduce((a, b) => a + b, 0) / vs.length;
  const du = uMax - uMin, dv = vMax - vMin;
  // orientation: transverse (across v) vs longitudinal (along u)
  const transverse = dv / (du + dv + 1e-6); // ~1 horizontal, ~0 vertical
  return { uv, uMin, uMax, vMin, vMax, meanU, meanV, du, dv, transverse };
}

const PRIORS = {
  // each returns a score 0..~1 for how well a described polyline matches the line's anatomy
  heart: (d) => band(d.meanU, 0.82, 0.14) * d.transverse * span(d.dv, 0.28) * (d.meanV > 0.25 ? 1 : 0.5),
  head: (d) => band(d.meanU, 0.62, 0.14) * d.transverse * span(d.dv, 0.28),
  life: (d) => thumbArc(d),
  fate: (d) => band(d.meanV, 0.5, 0.22) * (1 - d.transverse) * span(d.du, 0.3),
};
const band = (x, c, half) => Math.max(0, 1 - Math.abs(x - c) / half);
const span = (x, target) => clamp(x / target, 0, 1);
function thumbArc(d) {
  // life line hugs the thumb (low v), spans a long u range, and curves
  const onThumbSide = band(d.meanV, 0.18, 0.28);
  const vertical = 1 - d.transverse;
  return onThumbSide * span(d.du, 0.45) * (0.5 + 0.5 * vertical) * (d.vMin < 0.35 ? 1 : 0.4);
}

export function classify(polylines, OW, OH, minScore = 0.18) {
  const described = polylines.map((p) => ({ poly: p, d: describe(p, OW, OH) }));
  const lines = ["heart", "head", "life", "fate"];
  // score matrix
  const scored = [];
  for (const item of described) for (const line of lines) {
    const s = PRIORS[line](item.d);
    if (s >= minScore) scored.push({ line, item, s });
  }
  scored.sort((a, b) => b.s - a.s);
  const usedLine = new Set(), usedPoly = new Set();
  const result = {};
  for (const { line, item, s } of scored) {
    if (usedLine.has(line) || usedPoly.has(item.poly)) continue;
    usedLine.add(line); usedPoly.add(item.poly);
    result[line] = { ...item.d, score: s, poly: item.poly };
  }
  return result; // keys present only for assigned lines
}

// ---------- anatomically-constrained corridor tracing (DP seam on valleyness) ----------
const rowForU = (u, OH) => clamp(Math.round((U_MAX - u) / (U_MAX - U_MIN) * (OH - 1)), 0, OH - 1);
const colForV = (v, OW) => clamp(Math.round((v - V_MIN) / (V_MAX - V_MIN) * (OW - 1)), 0, OW - 1);

/**
 * Corridor priors for the four principal lines, in normalized (u,v).
 *  axis "h" = transverse (progress along v, state = u/row); "v" = longitudinal (progress along u, state = v/col).
 *  center/half define the anatomical band; the DP is softly pulled toward center but follows real creases.
 */
export const CORRIDORS = {
  heart: { axis: "h", vLo: 0.12, vHi: 1.0, center: 0.86, half: 0.18, pull: 0.5, slope: 2, desired: 0, oriFloor: 0.0 },
  head:  { axis: "h", vLo: 0.08, vHi: 0.95, center: 0.62, half: 0.19, pull: 0.5, slope: 2, desired: 0, oriFloor: 0.0 },
  // life line is a strong curved arc hugging the thumb: bias to the thumb side, allow curvature, and
  // use a soft orientation floor so the diagonal upper arc is not suppressed.
  life:  { axis: "v", uLo: 0.05, uHi: 0.95, center: 0.1,  half: 0.26, pull: 0.3, slope: 3, desired: Math.PI / 2, oriFloor: 0.45 },
  fate:  { axis: "v", uLo: 0.08, uHi: 0.9,  center: 0.52, half: 0.16, pull: 0.8, slope: 2, desired: Math.PI / 2, oriFloor: 0.2 },
};

/** Orientation-selective response: weight the valley response by how well its along-line direction
 *  matches the corridor's desired direction (transverse for heart/head, longitudinal for life/fate).
 *  oriFloor keeps a baseline weight so curved lines (life) survive where they run diagonally.
 *  Returns a 0..255 normalized field. */
function orientedResponse(resp, ori, mask, OW, OH, desired, oriFloor = 0) {
  const out = F(OW, OH);
  for (let i = 0; i < resp.data.length; i++) {
    if (!mask[i]) continue;
    const base = Math.cos(ori.data[i] - desired) ** 2;   // 1 aligned, 0 perpendicular (angle mod π)
    const w = oriFloor + (1 - oriFloor) * base;
    out.data[i] = resp.data[i] * w;
  }
  const rmax = robustMax(out, mask, 0.985) || 1;
  for (let i = 0; i < out.data.length; i++) out.data[i] = clamp(out.data[i] / rmax * 255, 0, 255);
  return out;
}

function dpTrace(respNorm, mask, OW, OH, cfg) {
  const R = respNorm.data;
  const BIG = 1e9;
  const horizontal = cfg.axis === "h";
  // progress axis = steps; state axis = states
  const steps = horizontal ? [colForV(cfg.vLo, OW), colForV(cfg.vHi, OW)] : [rowForU(cfg.uHi, OH), rowForU(cfg.uLo, OH)];
  const sA = Math.min(steps[0], steps[1]), sB = Math.max(steps[0], steps[1]);
  const nStep = sB - sA + 1;
  const centerState = horizontal ? rowForU(cfg.center, OH) : colForV(cfg.center, OW);
  const halfState = horizontal
    ? Math.round(cfg.half / (U_MAX - U_MIN) * (OH - 1))
    : Math.round(cfg.half / (V_MAX - V_MIN) * (OW - 1));
  const lo = Math.max(0, centerState - halfState), hi = Math.min((horizontal ? OH : OW) - 1, centerState + halfState);
  const nState = hi - lo + 1;
  const idx = (step, state) => step * nState + state;
  const accum = new Float32Array(nStep * nState).fill(BIG);
  const back = new Int32Array(nStep * nState).fill(-1);
  const nodeCost = (step, state) => {
    const r = horizontal ? lo + state : null;
    const c = horizontal ? sA + step : null;
    const rr = horizontal ? (lo + state) : (sA + step);
    const cc = horizontal ? (sA + step) : (lo + state);
    const p = rr * OW + cc;
    if (!mask[p]) return BIG;
    return (255 - R[p]) + cfg.pull * Math.abs((horizontal ? rr : cc) - centerState);
  };
  for (let s = 0; s < nState; s++) accum[idx(0, s)] = nodeCost(0, s);
  for (let step = 1; step < nStep; step++) {
    for (let s = 0; s < nState; s++) {
      const nc = nodeCost(step, s);
      if (nc >= BIG) continue;
      let best = BIG, bk = -1;
      for (let d = -cfg.slope; d <= cfg.slope; d++) {
        const ps = s + d; if (ps < 0 || ps >= nState) continue;
        const prev = accum[idx(step - 1, ps)];
        if (prev >= BIG) continue;
        const cost = prev + Math.abs(d) * 14;
        if (cost < best) { best = cost; bk = ps; }
      }
      if (bk >= 0) { accum[idx(step, s)] = nc + best; back[idx(step, s)] = bk; }
    }
  }
  // best end state
  let endS = -1, endCost = BIG;
  for (let s = 0; s < nState; s++) { const c = accum[idx(nStep - 1, s)]; if (c < endCost) { endCost = c; endS = s; } }
  if (endS < 0) return null;
  const pts = []; let respSum = 0, onCrease = 0, n = 0;
  let s = endS;
  for (let step = nStep - 1; step >= 0; step--) {
    const rr = horizontal ? (lo + s) : (sA + step);
    const cc = horizontal ? (sA + step) : (lo + s);
    pts.push({ r: rr, c: cc });
    const resp = respNorm.data[rr * OW + cc];
    respSum += resp; if (resp >= 70) onCrease++; n++;
    const b = back[idx(step, s)]; if (b < 0) break; s = b;
  }
  pts.reverse();
  return { pts, meanResp: respSum / n, coverage: onCrease / n, n };
}

/** Mean perpendicular crease-contrast of a path on the (contrast-normalized) enhanced image.
 *  Creases are dark grooves: flankMean - center > 0. This is an ABSOLUTE measure (enhanced has a fixed
 *  contrast scale), so it discriminates real grooves from the DP stitching across flat skin/noise. */
function pathContrast(pts, enhanced, OW, OH, horizontal, off = 4) {
  let sum = 0, on = 0, n = 0;
  const E = enhanced.data;
  for (const p of pts) {
    const r = p.r, c = p.c;
    const aR = horizontal ? r - off : r, aC = horizontal ? c : c - off;
    const bR = horizontal ? r + off : r, bC = horizontal ? c : c + off;
    if (aR < 0 || bR >= OH || aC < 0 || bC >= OW) continue;
    const center = E[r * OW + c];
    const flank = (E[aR * OW + aC] + E[bR * OW + bC]) / 2;
    const contrast = flank - center;            // >0 means center is darker (a groove)
    sum += contrast; if (contrast >= 6) on++; n++;
  }
  return { meanContrast: n ? sum / n : 0, coverage: n ? on / n : 0 };
}

/** Trace all four corridors; status gated by ABSOLUTE perpendicular crease-contrast + coverage.
 *  `contrastImg` should be the illumination-flattened image (true groove depth preserved, so the
 *  score separates deep principal lines from faint wrinkles — unlike the amplitude-equalized enhanced image). */
export function traceLines(resp, ori, contrastImg, mask, OW, OH) {
  const out = {};
  for (const id of ["heart", "head", "life", "fate"]) {
    const cfg = CORRIDORS[id];
    const oResp = orientedResponse(resp, ori, mask, OW, OH, cfg.desired, cfg.oriFloor ?? 0);
    const t = dpTrace(oResp, mask, OW, OH, cfg);
    if (!t) { out[id] = null; continue; }
    const stepN = Math.max(1, Math.round(t.pts.length / 40));
    const pts = t.pts.filter((_, i) => i % stepN === 0 || i === t.pts.length - 1);
    const { meanContrast, coverage } = pathContrast(t.pts, contrastImg, OW, OH, cfg.axis === "h", 5);
    out[id] = { pts, meanResp: t.meanResp, meanContrast, coverage };
  }
  return out;
}

/** Full pipeline. Returns stage fields (for debug images) + per-line observations. */
export function detect(srcRGBA, sw, sh, lm, OW = 360, OH = 460) {
  const t0 = performance.now();
  const frame = buildFrame(lm, sw, sh);
  const gray = rectify(srcRGBA, sw, sh, frame, OW, OH);
  const mask = palmMask(frame, lm, OW, OH);
  const flat = flatten(gray);
  const enhanced = localContrast(flat, 13);
  const { resp, ori } = valleyness(enhanced);
  const rmax = robustMax(resp, mask);
  const respNorm = F(OW, OH);
  for (let i = 0; i < resp.data.length; i++) respNorm.data[i] = clamp((resp.data[i] / rmax) * 255, 0, 255);
  // candidate mask (debug only) — shows where valleyness fires
  const { bin, T } = threshold(resp, mask, 0.5);
  const cleaned = removeSmall(close(bin, OW, OH, 1), OW, OH, 40);

  // PRINCIPAL LINES via anatomically-constrained, orientation-selective corridor tracing
  const traced = traceLines(resp, ori, flat, mask, OW, OH);
  const ms = performance.now() - t0;

  // Status gate (EXPLICITLY UNCALIBRATED, per directive §7). Combines groove depth on the flattened
  // image with the fraction of the traced path that sits on a groove. These cutoffs are a documented
  // feasibility heuristic from n=3 images — NOT a calibrated probability, and NOT validated for production.
  // NOTE: this does NOT distinguish palm-from-back (knuckle grooves score similarly); the workflow's
  // facing-confirmation step owns that. See 17_* results doc.
  const DET = { c: 7.5, cov: 0.6 }, LOW = { c: 5.5, cov: 0.45 };
  const classified = {};   // id -> { poly:{pts} } for debug overlays
  const lines = {};
  for (const id of ["heart", "head", "life", "fate"]) {
    const t = traced[id];
    if (!t) { lines[id] = { status: "NOT_OBSERVED", scoreUncalibrated: 0, meanContrast: 0, coverage: 0 }; continue; }
    const path = t.pts.map((p) => pixelToUV(p.r, p.c, OW, OH));
    let status = "NOT_OBSERVED";
    if (t.meanContrast >= DET.c && t.coverage >= DET.cov) status = "DETECTED";
    else if (t.meanContrast >= LOW.c && t.coverage >= LOW.cov) status = "LOW_CONFIDENCE";
    if (status !== "NOT_OBSERVED") classified[id] = { poly: { pts: t.pts } };
    lines[id] = {
      status,
      scoreUncalibrated: +(t.meanContrast * t.coverage).toFixed(2), // NOT a probability
      meanContrast: +t.meanContrast.toFixed(1),   // groove depth on the illumination-flattened image
      coverage: +t.coverage.toFixed(2),           // fraction of the traced path sitting on a groove
      path: status === "NOT_OBSERVED" ? undefined : path,
      lengthUV: +arclen(path).toFixed(3),
    };
  }
  return {
    detectorVersion: DETECTOR_VERSION, ms, OW, OH, threshold: T,
    stages: { gray, flat, enhanced, respNorm, bin, cleaned, mask },
    frame, lines, classified,
    // all four raw traces (even rejected) for the centerline debug view
    polylines: Object.values(traced).filter(Boolean).map((t) => ({ pts: t.pts })),
  };
}

function arclen(path) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i].u - path[i - 1].u, path[i].v - path[i - 1].v);
  return L;
}
