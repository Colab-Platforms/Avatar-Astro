/**
 * ASTRO-CP3 Palmistry PoC — classical (non-ML) crease extraction, honest limits.
 *
 * Pure Node (no deps, no installs). Builds a SYNTHETIC grayscale "palm" with three known major creases
 * (heart/head/life-like) PLUS realistic fine wrinkles + Gaussian noise, then runs a classical dark-line
 * detector (local valley response -> adaptive threshold -> thinning) and measures precision/recall against
 * the KNOWN synthetic ground-truth mask. The point is to demonstrate mechanics and the classification gap —
 * NOT to claim real-palm accuracy. Synthetic data only; real-palm validation needs a licensed annotated set.
 *
 * Run: node docs/research/astrology-engine/palmistry/poc/classical_crease_poc.mjs
 */
const W = 256, H = 256;
const img = new Float32Array(W * H).fill(0.82); // light palm background
const gt = new Uint8Array(W * H);               // ground-truth major-crease mask

const rng = (() => { let s = 12345; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// draw a smooth dark quadratic curve; mark ground-truth if major
function curve(p0, p1, p2, darkness, width, major) {
  for (let t = 0; t <= 1; t += 0.001) {
    const mt = 1 - t;
    const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
    const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
    for (let dy = -width; dy <= width; dy++) for (let dx = -width; dx <= width; dx++) {
      const xi = Math.round(x + dx), yi = Math.round(y + dy);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
      const fall = Math.max(0, 1 - Math.hypot(dx, dy) / (width + 0.5));
      img[yi * W + xi] = Math.min(img[yi * W + xi], 0.82 - darkness * fall);
      if (major && fall > 0.4) gt[yi * W + xi] = 1;
    }
  }
}
// three MAJOR creases (the ones a classifier would need to label)
curve([60, 70], [130, 55], [200, 78], 0.42, 1.4, true);   // heart-like
curve([60, 95], [140, 110], [205, 120], 0.40, 1.4, true); // head-like
curve([70, 85], [60, 150], [110, 205], 0.38, 1.4, true);  // life-like
// many MINOR wrinkles (noise the detector must not confuse for major lines)
for (let i = 0; i < 40; i++) {
  const x0 = 50 + rng() * 160, y0 = 50 + rng() * 160;
  curve([x0, y0], [x0 + rng() * 40 - 20, y0 + rng() * 40 - 20], [x0 + rng() * 60 - 30, y0 + rng() * 60 - 30], 0.12 + rng() * 0.1, 0.6, false);
}
for (let i = 0; i < W * H; i++) img[i] = clamp(img[i] + (rng() - 0.5) * 0.06, 0, 1); // sensor noise

// ---- classical pipeline: valley (dark-line) response -> adaptive threshold -> simple thinning ----
const resp = new Float32Array(W * H);
const R = 3;
for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {
  const c = img[y * W + x];
  // dark line if neighbors on opposite sides are brighter than center (ridge/valley detector), min over 2 orientations
  const h = (img[y * W + x - R] + img[y * W + x + R]) / 2 - c;
  const v = (img[(y - R) * W + x] + img[(y + R) * W + x]) / 2 - c;
  const d1 = (img[(y - R) * W + x - R] + img[(y + R) * W + x + R]) / 2 - c;
  const d2 = (img[(y - R) * W + x + R] + img[(y + R) * W + x - R]) / 2 - c;
  resp[y * W + x] = Math.max(0, Math.max(Math.max(h, v), Math.max(d1, d2)));
}
// adaptive threshold = global mean + k*std of response
let mean = 0; for (let i = 0; i < resp.length; i++) mean += resp[i]; mean /= resp.length;
let sd = 0; for (let i = 0; i < resp.length; i++) sd += (resp[i] - mean) ** 2; sd = Math.sqrt(sd / resp.length);
const thr = mean + 1.6 * sd;
const det = new Uint8Array(W * H);
for (let i = 0; i < resp.length; i++) det[i] = resp[i] >= thr ? 1 : 0;

// ---- metrics vs ground truth (major creases), with a 2px tolerance band ----
const near = (mask, x, y, rad) => { for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const xi = x + dx, yi = y + dy; if (xi >= 0 && yi >= 0 && xi < W && yi < H && mask[yi * W + xi]) return true; } return false; };
let tp = 0, fp = 0, detCount = 0, gtCount = 0;
for (let i = 0; i < gt.length; i++) if (gt[i]) gtCount++;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (det[y * W + x]) { detCount++; if (near(gt, x, y, 2)) tp++; else fp++; }
}
let recovered = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (gt[y * W + x] && near(det, x, y, 2)) recovered++;
const precision = detCount ? tp / detCount : 0;
const recall = gtCount ? recovered / gtCount : 0;

console.log("=== Classical crease-extraction PoC (SYNTHETIC palm, known ground truth) ===");
console.log(`image ${W}x${H} | major-crease GT pixels ${gtCount} | detected pixels ${detCount}`);
console.log(`threshold = mean+1.6*std = ${thr.toFixed(4)}`);
console.log(`precision (detected pixels that lie on a MAJOR crease) = ${(precision * 100).toFixed(1)}%`);
console.log(`recall     (major-crease pixels recovered)              = ${(recall * 100).toFixed(1)}%`);
console.log(`false-positive pixels (wrinkles/noise flagged as lines) = ${fp} (${((fp / (detCount || 1)) * 100).toFixed(1)}% of detections)`);
console.log("\nCLASSIFICATION: the detector returns anonymous dark-line pixels. It does NOT know which blob is");
console.log("the heart vs head vs life line — that needs anatomical priors (landmark-anchored regions) or a");
console.log("trained segmentation model. Fate/Sun/branches/islands/depth are not separable here. Real-palm");
console.log("numbers will be WORSE (uneven skin tone, lighting, deep wrinkles); this synthetic run only shows");
console.log("mechanics + the classification gap. No real-palm accuracy is claimed.");
