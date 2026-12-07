# 17 — ASTRO-CP6-AUTO: Executed Automatic Palm-Line Detection Results

**Status: actual experiments executed** (not a research-only checkpoint). Real Chromium + real MediaPipe
hand landmarks + a real classical-CV crease detector were run on the three private test photographs. Per-image
debug images, per-line observations and timings below were produced by the implemented algorithms — not mockups.

> Acceptance criterion (per directive §13) = *demonstrated automatic palm-line detection on actual
> photographs, with a clear path toward an upload-to-report workflow.* This document reports exactly what the
> running code does, including where it fails.

---

## 1. What was actually built and run

- **`cv-experiments/detector.mjs`** — dependency-free, browser-compatible classical-CV detector (no OpenCV.js,
  no model weights). Pipeline: normalized-frame rectification → illumination flatten → local contrast (CLAHE-ish)
  → **multiscale Hessian valley detection** (scales 1.4–4.2 px, eigen-analysis, dark-groove response) →
  orientation-selective response → **anatomically-constrained corridor tracing** (per-line dynamic-programming
  seam on the valleyness map) → absolute perpendicular crease-contrast gating. Outputs polylines in the existing
  normalized palm frame `(u,v)`.
- **`cv-experiments/page.html`** — in-browser harness: runs the **existing production MediaPipe HandLandmarker**
  (same CDN model/wasm as `frontend/src/lib/palmAnalysis/handLandmarkDetector.ts`), builds the palm frame
  (replicating `geometry.ts buildPalmFrame`), runs the detector, renders the 8 debug canvases.
- **`cv-experiments/run.mjs`** — Playwright + Chromium runner. For each private image: real MediaPipe landmarks →
  detector → writes 8 PNGs + `results.json` to `cv-experiments/out/` (git-ignored, derived from private photos).

**Run environment:** Node 24, Playwright 1.56 driving locally-installed Chromium 1254, headless. MediaPipe model
(`hand_landmarker.task`, float16) + wasm fetched from the same CDN the app already uses. No Python, no new
backend service, no paid API, no model-weight download, no production/Neon access.

**Reproduce:** `node docs/research/astrology-engine/palmistry/cv-experiments/run.mjs`

---

## 2. Executed per-image results (sample size = 3; feasibility, NOT accuracy validation)

Three images: `left-hand.jpg`, `right-hand.jpg` (palms), `back-side.jpg` (back of a hand — a deliberate
negative/edge case). MediaPipe returned exactly one hand and 21 well-placed landmarks on all three
(see `*__2_landmarks.png`). Detector latency **≈ 0.7–0.95 s/image** at a 1024-px working size + 360×460
normalized frame, single-threaded JS in Chromium (no SIMD/worker tuning yet).

`scoreUncalibrated = meanContrast × coverage` is an **explicitly uncalibrated** feasibility score (directive §7),
NOT a probability. Status cutoffs (DET: contrast≥7.5 & coverage≥0.6; LOW: ≥5.5 & ≥0.45) are a documented
heuristic tuned on these 3 images only — they are not validated and must not be treated as production thresholds.

| Image | Line | Status | contrast | coverage | Visual verdict (vs the photo) |
|---|---|---|---|---|---|
| left-hand | heart | DETECTED | 8.7 | 0.61 | follows a real upper transverse crease ✅ |
| left-hand | head | DETECTED | 7.9 | 0.71 | follows the mid transverse crease ✅ |
| left-hand | life | LOW_CONFIDENCE | 7.7 | 0.59 | follows *a* real vertical crease, not the canonical thumb arc ⚠️ |
| left-hand | fate | DETECTED | 8.6 | 0.71 | central vertical crease; plausibly fate but unverified ⚠️ |
| right-hand | heart | DETECTED | 8.5 | 0.74 | tracks the upper transverse crease well ✅ |
| right-hand | head | NOT_OBSERVED | 5.6 | 0.40 | honest miss — head trace broke up below threshold ⚠️ |
| right-hand | life | DETECTED | 12.3 | 0.71 | curves left onto a real crease toward the thumb ✅/⚠️ |
| right-hand | fate | DETECTED | 9.5 | 0.78 | central vertical crease ⚠️ |
| back-side | heart | DETECTED | 11.2 | 0.70 | **FALSE POSITIVE** — knuckle creases, not palm lines ❌ |
| back-side | head | DETECTED | 13.5 | 0.84 | **FALSE POSITIVE** ❌ |
| back-side | life | DETECTED | 12.9 | 0.80 | **FALSE POSITIVE** ❌ |
| back-side | fate | DETECTED | 10.6 | 0.71 | **FALSE POSITIVE** ❌ |

Visual proof per image (git-ignored, under `cv-experiments/out/`): `1_original`, `2_landmarks`, `3_normalized`,
`4_enhanced`, `5_candidate_mask`, `6_classified`, `7_centerlines`, `8_overlay` (distinct colors — heart red,
head blue, life green, fate purple, mapped back onto the original photo).

---

## 3. Honest findings

**What works (demonstrated on real photos):**
1. **Rectification + illumination flatten + local contrast produces an excellent crease map** (`*__4_enhanced.png`)
   — the three principal creases are crisply isolated on both palms, including an older, heavily-wrinkled hand.
   This is the strongest, most reusable result.
2. **Principal *transverse* lines (Heart, Head) are reliably located** and the traced centerlines visibly follow
   the actual creases (2/2 palms for heart; 1/2 for head, with the miss honestly reported as NOT_OBSERVED).
3. **Multiscale Hessian valley detection + orientation-selective corridor tracing** yields smooth centerlines
   that follow real pixel evidence (no template paths). Orientation weighting was decisive in stopping the
   tracer from hopping onto crossing wrinkles.
4. End-to-end runs **entirely in the browser stack** (MediaPipe + canvas CV), matching the production target.

**What does NOT work yet (blockers, stated plainly):**
1. **Longitudinal lines (Life, Fate) are unreliable.** Their corridors overlap in the central palm and several
   vertical creases compete; the tracer often locks onto *a* real crease that is not the canonical Life/Fate
   line. Life/Fate separation is the main unsolved classical-CV problem here.
2. **No calibrated confidence, and no palm-vs-back rejection.** Crease-contrast on the back of a hand (deep
   knuckle grooves) scores *as high as or higher than* palm principal lines → the detector produced four
   confident FALSE POSITIVES on `back-side.jpg`. The detector **cannot self-validate that it is looking at a
   palm.** The workflow's existing facing-confirmation step (user confirms palm vs back) must own this; the
   score must be surfaced as uncalibrated/provisional, never as proof.
3. **Thresholds are overfit to n=3.** With only 3 images, any status cutoff is a feasibility heuristic. Real
   accuracy requires the consented dataset + pre-registered thresholds already specified in §13 C.7–C.8.

---

## 4. Model / library comparison (based on executed vs. non-executable options)

| Approach | Executed here? | Result | Commercial/privacy | Verdict |
|---|---|---|---|---|
| **Classical CV (this work)** | **YES, on 3 real photos** | heart/head reliable; life/fate weak; no palm-vs-back | fully clean (our code, no external data) | **viable for heart/head now**; best near-term path |
| `samuelwbarber/palm-line-reader` (ONNX UNet, H/H/L) | **NO** | n/a | **BLOCKED** — weights trained on non-consented r/PalmReading scrapes (code MIT ≠ data cleared) | not evaluated — see §5 |
| `lilyth-y/handline`, Roboflow YOLO11-seg | NO | n/a | **REJECTED** — AGPL (Ultralytics) + uncleared likeness data | no |
| `yeonsumia/palmistry` (U-Net+K-means) | NO | n/a | code Apache-2.0 but **no clearable weights** | method reference only |
| MediaPipe hand landmarks | **YES (production)** | 21 accurate landmarks on 3/3 | Apache-2.0, clean | keep — it is the anatomical prior, not a line model |

Classical CV is the **only approach that is both runnable today and commercially/ethically clean**. No
pretrained palm-**line** segmentation model clears code + weights + **training-data consent** (full analysis in
`13_DETECTION_INVESTIGATION.md`, unchanged).

---

## 5. Decision needed — pretrained-model evaluation (not taken unilaterally)

Directive §4 permits *isolated local evaluation where the applicable terms allow it*, but also: *"Do not use a
model even for evaluation if its applicable terms prohibit that use"* and *"an MIT licence does not resolve every
training-data concern."* `palm-line-reader`'s weights derive from **palm photos of non-consenting individuals**
(biometric-adjacent data the author withholds for provenance reasons). Downloading those weights — even for a
local benchmark — means materially benefiting from non-consented biometric data. That is a judgment call with
ethical/legal weight, so **I did not download or run it**. **Open question for the owner:** authorize an
isolated, non-shipping local benchmark of `palm-line-reader` purely to quantify the accuracy ceiling, or keep it
fully excluded? (It can never ship regardless — the training-data defect blocks deployment.) My recommendation:
**keep it excluded**; invest in the consented dataset instead.

---

## 6. Recommended automatic-detection architecture

1. **Keep MediaPipe** landmarks as the anatomical prior + normalized palm frame (done, production).
2. **Ship the classical-CV crease map + heart/head corridor tracer** as the first automatic observation source,
   behind the local preview gate, producing lines in the existing observation contract. Heart/Head as the
   initial auto-supported lines; **Life as LOW_CONFIDENCE provisional; Fate NOT auto-asserted** until separation
   improves.
3. **Automatic-first, correction-optional UX:** auto-detect runs after landmarks; the user sees the overlay and
   can accept, nudge a line, or retake — **no mandatory tracing, no palmistry terminology required**. Tracing
   (`PalmTraceEditor`) is retained only as optional correction / internal annotation.
4. **Medium term:** build the consented dataset (§13 C) and train a small in-house segmentation model to replace
   the weak Life/Fate step via the already-pluggable `PalmLineDetector` interface — the one clean route to
   commercial auto-detection. Classical CV remains the fallback and the annotation bootstrapper.

---

## 7. Commercial-rights & privacy status

- All detector code is ours; no external weights, datasets, or APIs are used or bundled. **Fully clean to ship.**
- No pretrained palm-line model is commercially clear (code+weights+**consented data**). Unchanged from §13.
- Private test images stayed **local and git-ignored**; derived debug outputs are git-ignored too; nothing was
  uploaded to any external vision service. No model licences purchased, no training started.

---

## 8. Remaining limitations & exact resources required

- **Life/Fate separation** is unsolved by classical CV alone on this sample → needs reference annotations to tune
  or a trained model.
- **No calibrated confidence / no palm-vs-back self-check** → facing-confirmation stays mandatory; score shown as
  provisional.
- **Sample size = 3** is feasibility only. **Required to progress:** the consented, demographically-diverse
  dataset of **hundreds–low-thousands of participant-independent palms** with heart/head/life/fate polyline
  reference annotations (capture/consent/annotation protocol already written in `13_DETECTION_INVESTIGATION.md`
  §C), plus **pre-registered acceptance thresholds** set before looking at held-out results. Until then, Life/Fate
  stay provisional and public Palmistry stays disabled.

---

## 9. Changed/added files

- `docs/research/astrology-engine/palmistry/cv-experiments/detector.mjs` (new) — classical-CV detector.
- `docs/research/astrology-engine/palmistry/cv-experiments/page.html` (new) — in-browser harness.
- `docs/research/astrology-engine/palmistry/cv-experiments/run.mjs` (new) — Playwright runner.
- `docs/research/astrology-engine/palmistry/cv-experiments/out/` (git-ignored) — 8 debug PNGs + JSON per image.
- `.gitignore` — ignore the derived `out/` directory.
- Frontend port + integration + tests: see §10 and the companion changes (`creaseDetector.ts`, `PalmReading.tsx`).
