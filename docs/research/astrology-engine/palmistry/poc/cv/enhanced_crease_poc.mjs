/**
 * ASTRO-CP4A — ENHANCED classical crease extraction (pure Node, no deps, SYNTHETIC data).
 *
 * Improves on CP3's single-scale baseline (51.7% precision / 100% recall) using: (a) MULTI-SCALE valley
 * response (a true line must persist across scales -> suppresses thin wrinkles), (b) an anatomical palm-band
 * mask (ignore the outer frame, mimicking landmark-anchored region constraints), (c) connected-component
 * LENGTH filtering (major lines are long; wrinkles are short). Measures precision/recall vs known ground
 * truth. SYNTHETIC only — demonstrates whether enhanced classical CV improves separability; real-palm numbers
 * would be worse (documented). Still does NOT classify which line is heart/head/life.
 */
const W = 256, H = 256;
const img = new Float32Array(W * H).fill(0.82);
const gt = new Uint8Array(W * H);
const rng = (() => { let s = 12345; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function curve(p0, p1, p2, dark, width, major) {
  for (let t = 0; t <= 1; t += 0.001) {
    const mt = 1 - t;
    const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
    const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
    for (let dy = -width; dy <= width; dy++) for (let dx = -width; dx <= width; dx++) {
      const xi = Math.round(x + dx), yi = Math.round(y + dy); if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
      const fall = Math.max(0, 1 - Math.hypot(dx, dy) / (width + 0.5));
      img[yi * W + xi] = Math.min(img[yi * W + xi], 0.82 - dark * fall);
      if (major && fall > 0.4) gt[yi * W + xi] = 1;
    }
  }
}
curve([60, 70], [130, 55], [200, 78], 0.42, 1.4, true);
curve([60, 95], [140, 110], [205, 120], 0.40, 1.4, true);
curve([70, 85], [60, 150], [110, 205], 0.38, 1.4, true);
for (let i = 0; i < 40; i++) { const x0 = 50 + rng() * 160, y0 = 50 + rng() * 160; curve([x0, y0], [x0 + rng() * 40 - 20, y0 + rng() * 40 - 20], [x0 + rng() * 60 - 30, y0 + rng() * 60 - 30], 0.12 + rng() * 0.1, 0.6, false); }
for (let i = 0; i < W * H; i++) img[i] = clamp(img[i] + (rng() - 0.5) * 0.06, 0, 1);

// (a) multi-scale valley response: min across scales R in {2,3,4} so a response must persist.
const scales = [2, 3, 4];
const resp = new Float32Array(W * H);
for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
  let crossScaleMin = Infinity;
  for (const R of scales) {
    const c = img[y * W + x];
    const h = (img[y * W + x - R] + img[y * W + x + R]) / 2 - c;
    const v = (img[(y - R) * W + x] + img[(y + R) * W + x]) / 2 - c;
    const d1 = (img[(y - R) * W + x - R] + img[(y + R) * W + x + R]) / 2 - c;
    const d2 = (img[(y - R) * W + x + R] + img[(y + R) * W + x - R]) / 2 - c;
    crossScaleMin = Math.min(crossScaleMin, Math.max(0, Math.max(Math.max(h, v), Math.max(d1, d2))));
  }
  resp[y * W + x] = crossScaleMin;
}
// (b) anatomical palm-band mask: keep only the central palm region (exclude outer 18% frame).
const inBand = (x, y) => x > W * 0.18 && x < W * 0.82 && y > H * 0.18 && y < H * 0.86;
let mean = 0, n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inBand(x, y)) { mean += resp[y * W + x]; n++; } mean /= n;
let sd = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inBand(x, y)) sd += (resp[y * W + x] - mean) ** 2; sd = Math.sqrt(sd / n);
const thr = mean + 1.6 * sd;
const bin = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inBand(x, y) && resp[y * W + x] >= thr) bin[y * W + x] = 1;

// (c) connected-component LENGTH filter: drop components whose bbox diagonal < MIN_LEN (wrinkles are short).
const MIN_LEN = 60;
const lbl = new Int32Array(W * H).fill(0); let next = 1;
const det = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!bin[y * W + x] || lbl[y * W + x]) continue;
  const stack = [[x, y]]; lbl[y * W + x] = next; const comp = [];
  while (stack.length) {
    const [cx, cy] = stack.pop(); comp.push([cx, cy]);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (bin[ny * W + nx] && !lbl[ny * W + nx]) { lbl[ny * W + nx] = next; stack.push([nx, ny]); }
    }
  }
  next++;
  let minX = W, minY = H, maxX = 0, maxY = 0; for (const [px, py] of comp) { minX = Math.min(minX, px); minY = Math.min(minY, py); maxX = Math.max(maxX, px); maxY = Math.max(maxY, py); }
  if (Math.hypot(maxX - minX, maxY - minY) >= MIN_LEN) for (const [px, py] of comp) det[py * W + px] = 1;
}

// metrics (2px tolerance)
const near = (mask, x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xi = x + dx, yi = y + dy; if (xi >= 0 && yi >= 0 && xi < W && yi < H && mask[yi * W + xi]) return true; } return false; };
let tp = 0, detN = 0, gtN = 0, rec = 0;
for (let i = 0; i < gt.length; i++) if (gt[i]) gtN++;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (det[y * W + x]) { detN++; if (near(gt, x, y, 2)) tp++; }
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (gt[y * W + x] && near(det, x, y, 2)) rec++;
const precision = detN ? tp / detN : 0, recall = gtN ? rec / gtN : 0;
console.log("=== ENHANCED classical crease PoC (SYNTHETIC; multi-scale + band + length filter) ===");
console.log(`GT major-crease px ${gtN} | detected px ${detN}`);
console.log(`precision = ${(precision * 100).toFixed(1)}%  (CP3 baseline 51.7%)`);
console.log(`recall    = ${(recall * 100).toFixed(1)}%  (CP3 baseline 100%)`);
console.log(`false positives = ${detN - tp} px (${(((detN - tp) / (detN || 1)) * 100).toFixed(1)}% of detections)`);
console.log("STILL does NOT classify heart/head/life (needs landmark anatomical priors + per-line assignment).");
console.log("Real-palm numbers will be lower; synthetic result shows the DIRECTION of improvement only.");
