# 19 — ASTRO-CP6-CV: Automatic Detection Upgrade — Results & Honest Verdict

Public Palmistry disabled; private photos + derived overlays git-ignored; no Python/new services/model
purchases/training; no Neon/deploy/push. Workstreams A (classical CV) + B (pretrained models) run in parallel.

## Verdict up front
**Fully-automatic, faithful palm-line detection is still NOT achieved**, by either route — reported with evidence,
not hidden behind tuned thresholds (directive §11). What IS fixed: the invalid confidence handling (§1), honest
evidence separation, the length bug, and the misleading "Confirmed trace" wording. The near-term honest product is
**auto-detect (shown, non-definitive) + optional user correction**; reliable auto-interpretation needs a consented
in-house dataset (the only clean route — see §B).

## §1 — Confidence handling CORRECTED (the main correctness fix)
The AUTO-R calibration was invalid: it bumped the score to clear the engine's 0.6 gate on paths that don't follow
real creases. Replaced with **separated signals** (`creaseDetector.ts → creaseSignals`), each independent:
`creaseEvidence` (pixel groove depth) · `coverageScore` · `pathCompleteness` (corridor fill) ·
`anatomicalConsistency` (on-axis straightness). The emitted `confidence` is now an **explicitly UNVALIDATED**
aggregate **capped < 0.6 by design** — so an auto-detected line is an observation to SHOW, never definitive
evidence, until a reference-annotation calibration exists. Measured: Photo 2 heart/head now read conf 0.43/0.47
(< 0.6) → non-definitive → **no fabricated interpretations**. The engine's 0.6 gate is untouched. Length-trimming
and the AUTO-R rule corrections are preserved. `crease-cv@0.1.0 → 0.2.0`.

## §2 — Versioned baseline + reusable comparison harness
Baseline = the corridor detector (`crease-cv@0.2.0`, trimmed + honest signals). Harness `frontend/_compare.mjs`
runs BOTH detectors on every local photo and writes side-by-side overlays + `comparison.json`
(status/confidence/points/ms per line). Add photos to `test-images/` and re-run — identical inputs, reproducible.
Outputs in `frontend/e2e/reports/cv-compare/` (git-ignored). Diagnostic harness `frontend/_diag.mjs` dumps the
full per-line record (candidate path, contrast, coverage, spanFrac, signals, status, overlay).

## §3 — Workstream A: graph-based detector (implemented + evaluated)
New `creaseGraphDetector.ts` (`crease-graph@0.1.0`): enhance (reused) → percentile-keep threshold → morphological
closing → remove small components → **Zhang-Suen skeletonization** → **junction-split into polyline segments** →
measure each (orientation, extent, centroid, contrast) → **anatomical classification** (position + orientation
score, greedy non-overlapping assignment, min-score gate, lines may be absent). It classifies REAL skeleton
segments; it does not synthesize corridor paths.

**Result on the 3 real photos (Air 0.86, Water 0.767, Fire 0.737): it UNDER-detects** — only 0–6 skeleton
segments survive, so it finds FEWER lines than the baseline and does not follow the real creases either. Root
cause: the dependency-free ridge/valley enhancement does not produce clean, connected crease ridges; the response
is broken along each crease, so the skeleton shatters into sub-threshold fragments. Morphological closing trades
fragmentation for blobbing (right-hand → 0 segments). **Three principled iterations (threshold → percentile-keep →
closing) did not make it beat the baseline.** Per §11 I stopped rather than tune indefinitely. The module is kept
as a documented experiment; **production still uses the corridor baseline** (which at least locates the transverse
band). Overlays: `cv-compare/*.graph.jpg` vs `*.baseline.jpg`.

**What a real fix needs (next, if approved):** a proper curvilinear-structure detector — Frangi vesselness with
hysteresis, Gabor filter banks, or OpenCV.js `ximgproc` ridge filtering — to get connected ridges before the graph
step. That is a larger R&D effort; evaluate against a reference-annotated set, not customers.

## §B — Workstream B: pretrained-model investigation (parallel subagent)
Full report: `18_CP6_CV_MODEL_INVESTIGATION.md`. **Bottom line: no commercially-suitable, TypeScript-runnable
pretrained palm-LINE segmentation model exists.** Strongest = sun-asterisk U-Net (arXiv:2102.12127, F1≈99%
claimed) — BLOCKED (no code licence = all-rights-reserved; Python/Jupyter, no shipped ONNX; trained on academic-only
PLSU/11K Hands). `handline` (YOLO11n-seg, has `best.onnx`) — AGPL-3.0 + academic-only data. The dominant corpus,
**11K Hands**, is "FREE for reasonable academic fair use" with no commercial likeness consent → taints nearly every
public model. No `onnxruntime-web/-node`/`tfjs` in our stack either. Synthetic-palmprint generators produce the
wrong output (biometric texture, not labelled lines). **No candidate permitted an actual isolated-inference test.**

## §5 — Hybrid: not evaluated (no suitable model to hybridize). Deferred until §B yields a clean model.

## §6/§7 — Reference annotations & evaluation
No expert reference annotations exist yet, so per-line accuracy metrics (centerline distance, coverage, endpoint
error, precision/recall) **cannot be computed honestly** — reported as a gap, not invented. The existing tracing
editor can serve as the internal annotation tool; a dataset manifest (anonymous IDs, hand side, conditions,
dev/held-out split at participant level) is the next concrete step. **No accuracy % is claimed from 3 photos.**
Runtime measured: baseline ~0.85–1.05 s, graph ~0.72–0.80 s per image (browser-local, no network).

## §8 — Knowledge engine: unchanged this round (82 rules, 17 production, `validateCatalogue` []). No arbitrary
count growth. With confidence honestly < 0.6, auto-detection currently activates 0 definitive rules (correct);
rules re-activate once detection is validated or a line is user-confirmed (USER_CONFIRMED is definitive).

## §9 — Frontend terminology fixed
`PalmStandardReport.tsx`: an `AUTOMATICALLY_DETECTED` line now reads **"Automatically detected (unconfirmed)"**,
not "Confirmed trace" (which stays for USER_TRACED/CONFIRMED). en + hi strings added; other locales fall back.
Auto-detect-first upload→report flow preserved; no mandatory tracing; no template paths.

## §12 — Deliverables status
1 corrected confidence ✅ · 2 baseline+harness ✅ · 3 graph CV implemented+evaluated ✅ (does not beat baseline) ·
4 model investigation ✅ (none suitable) · 5 before/after overlays ✅ (`cv-compare/`) · 6 annotation protocol ⏳
(tool identified, not built) · 7 per-line metrics ⛔ (no reference annotations — honest gap) · 8 dev/held-out ⛔
(dataset not yet built) · 9 runtime ✅ · 10 recommended architecture → **below** · 11 capability improvements:
honest signals + terminology · 12 reliable reports: none from auto alone (correct) · 13 tests/build ✅ · 14 changed
files → below · 15 blockers → below · 16 resources → below.

## Recommended architecture (honest)
Short term: **auto-detect (shown as unconfirmed, non-definitive) + optional one-tap user correction** → confirmed
lines become definitive and drive source-grounded rules. This is automatic-first and needs no drawing. Medium term:
a **consented in-house dataset** (50–200 consented palms, internally annotated via the tracing editor) → train a
small segmentation model elsewhere → export ONNX → run via `onnxruntime-web` (a new, licence-clean dependency).
This is the only route the evidence supports to true hands-free auto-interpretation.

## Remaining blockers / exact resources required
- **A reference-annotated evaluation set** (even 20–40 internally-annotated palms, participant-split) — without it
  no detector can be measured, only eyeballed.
- **A consented image dataset** for any model route (11K Hands/PLSU are academic-only; using them commercially is
  not permissible).
- **Approval to add `onnxruntime-web`** (licence-clean) IF/when a clean model or in-house-trained ONNX exists.
- **Approval for a larger classical-CV R&D spike** (Frangi/Gabor/OpenCV.js ximgproc) if staying model-free.

## Changed files
`frontend/src/lib/palmAnalysis/creaseDetector.ts` (separated signals, honest <0.6 confidence, shared `enhancePalm`
export, version bump), `creaseGraphDetector.ts` (NEW experiment), `components/palm/PalmStandardReport.tsx`
(terminology), `i18n/locales/en.json`+`hi.json` (autoDetected string), `_compare.mjs`+`_diag.mjs` (harnesses),
`18_`/`19_` docs. Overlays/records under `e2e/reports/` (git-ignored). Backend unchanged this round.
