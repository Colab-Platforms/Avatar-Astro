# 05 — Proof-of-Concept Results (ASTRO-CP3)

Experiments actually run (2026-12-02). Honest results; no fabricated accuracy. Reproducible scripts in
`poc/`. Where real-palm validation was not possible (no licensed annotated dataset, no consented images in
this environment), that is stated rather than guessed.

## PoC 1 — Hand detection + measurements (ALREADY IN PRODUCTION, verified by audit)
MediaPipe HandLandmarker is live in `frontend/src/lib/palmAnalysis/handLandmarkDetector.ts` and genuinely
produces 21 keypoints, handedness (geometric + MediaPipe cross-check), and downstream finger-ratio / thumb-
angle / hand-shape measurements (`lineEstimator.computeGeometry`). **Status: SOLVED** — these are real,
observable measurements, not templated. Image-quality gating (Laplacian blur, hand-size, confidence) also
real (`imagePreprocessing.ts`). Evidence: `01_CURRENT_PALMISTRY_AUDIT.md`. No separate PoC needed — the
shipped code is the proof.

## PoC 2 — Classical crease extraction (run) → confirms classical CV is INSUFFICIENT alone
Script: `poc/classical_crease_poc.mjs` (pure Node, no deps). Builds a **synthetic** 256×256 palm with three
known major creases + 40 fine wrinkles + sensor noise, then runs a valley/dark-line detector → adaptive
threshold (mean+1.6·std) → measures precision/recall vs the known major-crease mask (2 px tolerance).

**Actual output (synthetic, best-case clean data):**
```
major-crease GT pixels 980 | detected pixels 2518 | threshold 0.0810
precision (detected pixels on a MAJOR crease) = 51.7%
recall     (major-crease pixels recovered)    = 100.0%
false-positive pixels (wrinkles/noise)        = 1215 (48.3% of detections)
```
**Interpretation (honest):**
- Classical detection **recovers** the major creases (recall 100%) but **~48% of what it flags is wrinkle/
  noise** — even on clean synthetic data. Real palms (uneven skin tone, lighting, deep secondary creases)
  would be **worse**.
- It returns **anonymous dark-line pixels** — it does NOT know which blob is heart vs head vs life. Classifying
  them needs **anatomical priors (landmark-anchored regions)** and/or a **trained segmentation model**.
- Fate/Sun lines, branches, islands, chains, and line *depth* are **not separable** by this method.
- **Conclusion:** classical CV alone cannot deliver honest heart/head/life detection. It is at most a
  pre-processing/feature stage feeding a model. (Matches research: "traditional edge detection cannot extract
  palm lines effectively.")

## PoC 3 — Trained U-Net line segmentation (NOT run — blocked, documented)
A trained U-Net (bg/life/head/heart) is the credible detector (`03_...`, arXiv 2102.12127). **It was not
trained or benchmarked in this checkpoint** because:
- no commercially-licensed, palmistry-line-**annotated** dataset is available (`04_...`), and
- no consented real palm images are available in this environment, and training requires GPU + data approval.

This is a **genuine blocker**, not a skipped step. Reproduction plan when data is approved: fine-tune
U-Net+ResNet18 on an annotated set (256²), export to ONNX, benchmark IoU/line-localization on a held-out set,
classify pixels into heart/head/life via the existing landmark palm-frame, calibrate per-line confidence.

## Overall feasibility verdict
| Capability | Feasible now? | How | Confidence |
|---|---|---|---|
| Hand detection, handedness | ✅ shipped | MediaPipe | High (in production) |
| Image-quality gate, crop/align/enhance | ✅ shipped | canvas pixel ops | High |
| Finger ratios, thumb angle, **hand-shape (Earth/Air/Water/Fire)** | ✅ shipped | geometry | High |
| Mount **position** | ✅ (landmark region) | geometry | Medium |
| Mount **3-D elevation/prominence** | ❌ not from one photo | — | n/a (don't claim) |
| **Heart/Head/Life line DETECTION** | ⚠️ needs trained model + licensed data | U-Net→ONNX + anatomical priors | Medium (published), blocked on data |
| Fate/Sun lines, branches, islands, depth | ❌ unreliable even with current research | — | Low (don't claim) |

**Therefore:** a **staged release** is the honest path (`07_...`): ship the real measured parts now
(explicitly labelling drawn lines as illustrative, not detected); add validated major-line detection after a
compliant dataset + trained model clear accuracy review. Do **not** advertise "full palm-line analysis" until
PoC 3 is done and validated.
