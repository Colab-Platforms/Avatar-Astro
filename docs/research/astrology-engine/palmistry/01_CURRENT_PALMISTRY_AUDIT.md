# 01 — Current Hasta Rekha (Palmistry) Audit (ASTRO-CP3)

Audit date 2026-12-02. Read-only inspection of the actual code. Evidence class in brackets.

> **Headline:** Hasta Rekha is **already a real, client-side computer-vision pipeline** — not a stub and not
> pure AI. It genuinely detects the hand (MediaPipe), gates image quality, and measures hand shape/proportions.
> **However, the five palm "lines" (and mounts/minor marks) it draws are classical TEMPLATE curves placed by
> landmark geometry — they are NOT detected from the user's actual palm creases.** The code is internally
> honest about this and marks the exact seam where a real crease-segmentation model would slot in. This
> defines CP3/CP4 precisely: keep the genuinely-measured parts, replace the templated line layer with real
> detection (or ship a clearly-scoped first release).

## Where it lives (all client-side)
| Area | File | Lines |
|------|------|-------|
| Page / UX | `frontend/src/pages/PalmReading.tsx` | 847 |
| Live scan UX | `frontend/src/components/palm/ScanSequence.tsx` | 218 |
| Education | `frontend/src/components/palm/PalmEducation.tsx` | 95 |
| Engine (orchestrator) | `frontend/src/lib/palmAnalysis/engine.ts` | 79 |
| Hand landmarks (MediaPipe) | `frontend/src/lib/palmAnalysis/handLandmarkDetector.ts` | 112 |
| Image preprocessing | `frontend/src/lib/palmAnalysis/imagePreprocessing.ts` | 247 |
| Line/mount geometry | `frontend/src/lib/palmAnalysis/lineEstimator.ts` | 227 |
| Result types | `frontend/src/lib/palmAnalysis/types.ts` | 115 |
| CV dependency | `frontend/package.json` → `@mediapipe/tasks-vision@^0.10.17` | — |

- **Backend:** `/api/palm-reading` is declared in `backend/src/config/features.ts` + `config/readingFeatures.ts`,
  but is **NOT mounted** in `backend/src/index.ts` [CONFIRMED — grep]. `PalmReading.tsx:240` POSTs
  `/palm-reading/check` (a per-24h tool-limit meter, same pattern as name-analysis). The actual analysis is
  **100% in the browser**; no palm image is uploaded for analysis in the current flow.
- **Feature flag:** `frontend/src/lib/featureFlags.ts` gates `/palm-reading` behind the `palm-reading` flag
  [CONFIRMED]. `palm.reading` tool-billing key is **dormant/inactive** (`toolKeys.ts`) [CONFIRMED].
- **No image storage / Cloudinary** in the current palm flow [CONFIRMED — no upload to backend]. Privacy-friendly
  by default (browser-local), which is a strong starting point for CP6 privacy requirements.

## What is GENUINELY computed (keep) [CONFIRMED by source]
- **Hand detection:** `@mediapipe/tasks-vision` HandLandmarker (WASM, GPU delegate; model + wasm lazy-loaded
  from jsDelivr/Google CDNs). 21 keypoints, `numHands:1`, confidence gates. `handLandmarkDetector.ts`.
- **Handedness:** geometric cross-product method (robust to photo rotation + mirroring), with MediaPipe's own
  label used only as a cross-check; `handednessCertain` when strength ≥ 0.25.
- **Image-quality gate (`engine.checkQuality`):** no-hand, low-confidence (<0.55), handedness-unsure,
  too-blurry (Laplacian variance < 45), hand-too-small (<12% of frame). Returns actionable messages.
- **Preprocessing (`imagePreprocessing.ts`):** Laplacian-variance blur score, landmark bounding box,
  rotate-to-upright (wrist→middle-MCP vertical), padded crop, percentile contrast stretch + brightness lift,
  unsharp-mask sharpen. Real pixel operations. (Note: used for *display/normalization*, not crease extraction.)
- **Measured geometry (`lineEstimator.computeGeometry`):** finger-length ratios (index/middle/ring/pinky ÷
  palm length), palm width:length, thumb splay angle, and **hand-shape classification** Earth/Air/Water/Fire
  from real thresholds (`SQUARE_PALM_MIN=0.85`, `LONG_FINGERS_MIN=0.78`).
- **UX honesty:** real-time skeleton overlay follows actual joints; hand-shape texts are fixed "traditional"
  descriptions chosen by the measured shape; a results disclaimer (`palm.results.disclaimer`) is shown.

## What is TEMPLATED, not detected (the gap) [CONFIRMED by source]
- **Palm lines (heart, head, life, fate, sun):** `lineEstimator.buildLines` emits **hardcoded classical (u,v)
  control-point curves** inside a landmark-anchored "palm frame". They scale/rotate/translate with the real
  hand but are **not extracted from the user's creases**. The module states this outright (lines 9-12: *"This
  is NOT learned crease segmentation … it's geometry anchored to real detection. `PalmAnalysisEngine.analyze()`
  is the single seam where a future real line-segmentation model would replace this module."*).
- **Minor marks (marriage, wrist/rascettes):** likewise templated.
- **Mounts:** positions templated; **strengths** derived from real ratios (finger ratios, thumb angle,
  palm-width ratio). So mount *prominence* is a proxy from geometry, not measured 3-D elevation.
- **Line metrics** (`length`, `straightLength`) are computed from the template curve, so any
  "your heart line is long/curved" statement reflects the **template**, not the person's palm.

## Risk / honesty assessment (drives CP3-CP6)
- The internal code is honest, but **a user could reasonably believe the drawn lines are their own lines.**
  Per directive §7.4/§8 this must not ship as "full palm-line analysis." Either (a) add real crease detection
  (CP4), or (b) ship a **clearly-scoped first release**: hand shape + measurements + landmark overlay +
  *educational* line diagram explicitly labelled as illustrative, not detected.
- The `PalmAnalysisResult` schema (`types.ts`) is a good base but lacks per-line **detection status**
  (DETECTED/LOW_CONFIDENCE/NOT_VISIBLE/NOT_SUPPORTED) and per-feature **confidence** — CP4 must add these
  (and the CP2 `analysisResult` primitives give the status/confidence/version vocabulary to reuse).
- Life Line is currently a template; the directive forbids presenting it as lifespan — current texts avoid
  that, but any new line interpretation (CP5) must keep that rule.

## Output fields today (`PalmAnalysisResult`)
`landmarks` (21 pts), `geometry` (handType, dominance, thumbAngleDeg, fingerLengthRatios, palmWidthToLengthRatio),
`lines{heart,head,life,fate,sun}` (id,label,color,svg path,length,straightLength), `minorMarks[]`, `mounts[]`
(name,planet,point,strength), `palmBoundary[]`, `landmarkPoints[]`. Supported languages: via i18n (`palm.*`).

## CP4 §22 issue verification (2026-12-02) — verified against actual code
| # | Potential issue | Verdict | Evidence |
|---|-----------------|---------|----------|
| 1 | `numHands:1` prevents multi-hand handling | **TRUE** | `handLandmarkDetector.ts` `numHands:1`; multiple hands → only first used; no "multiple hands" rejection. |
| 2 | Pipeline distinguishes palm vs back-of-hand | **NO (gap)** | No palm-facing/dorsal check anywhere; `handednessFromGeometry` assumes palm-facing and flips on back-of-hand. |
| 3 | Handedness / mirroring handled | **MOSTLY** | Geometric cross-product handedness is rotation/mirror-robust; MediaPipe label used only as cross-check. OK. |
| 4 | Hand **dominance** inferred from handedness | **TRUE (bug)** | `lineEstimator.ts:195` maps handedness Right→"Right (Active)"/Left→"Left (Receptive)". Violates §7.5 — fix in CP5A. |
| 5 | Line lengths originate from template geometry | **TRUE** | `lineEstimator.buildLines` hardcoded (u,v); `length`/`straightLength` computed from the template curve. |
| 6 | Mount "strength" presented as real prominence | **TRUE (misleading)** | Strengths are geometric proxies (finger ratios/thumb angle), positions templated; not measured 3-D elevation. |
| 7 | Confidence values empirically justified | **NO** | `confidence = MediaPipe handedness score ?? 0.75` — a landmark/handedness score, not a line-detection confidence (lines aren't detected). Arbitrary 0.75 fallback. |
| 8 | `/palm-reading/check` mounted & functional | **YES (corrects CP3)** | `backend/src/routes/palmReadingRoutes.ts` → `POST /api/palm-reading/check` via `registerApiRoutes.ts:92`. It is a per-24h **tool-limit meter** (feature("palm-reading")+auth), NOT an analysis route. CP3 said "not mounted" because only `index.ts` was grepped — **correction: routes register via `registerApiRoutes.ts`.** |
| 9 | Feature flag configured | **YES** | `featureFlags.ts` maps `/palm-reading`→`palm-reading` flag (gated). |
| 10 | Dormant `palm.reading` billing key | **CONFIRMED dormant/inactive** | `toolKeys.ts` (excluded from launch; price inactive). |
| 11 | AI guards prevent semantic hallucination | **PARTIAL** | `panchang.birth.ts` guards exist for other features; CP2 `analysisResult.ts` adds reusable guards. **No palm-specific AI yet** (premium is CP5C). |
| 12 | Report fields contain unsupported/fabricated measurements | **TRUE (the core issue)** | Palm *lines*, minor marks, mount positions are templated, not detected; must not be presented as detected (Decision 1 / §12). |

**Net §22:** confirmed — templated lines (#5/#12), dominance-from-handedness (#4), mount-proxy mislabel (#6),
no palm-facing/multi-hand handling (#1/#2), non-empirical confidence (#7). Correction: the backend meter route
**is** mounted (#8). These define the Engine-A fixes in CP5A; none is a wallet/auth/payment issue.

## Implications for the plan
- **Reuse, don't rewrite:** keep `handLandmarkDetector`, `imagePreprocessing`, `computeGeometry`, the engine
  seam, and the overlay. The CP4 work is a new `analyze()` implementation that returns **detected** lines with
  status+confidence, replacing `estimatePalmFeatures`' templated lines.
- **Backend:** decide if analysis stays browser-local (privacy win, no upload) or moves server-side (needed if
  a heavier model can't run in-browser). This is the core CP3 architecture question (§06 doc).
