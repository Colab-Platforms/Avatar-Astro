# 11 — Palm-Line Detection: Experiments, Models, Libraries & Approach Comparison (ASTRO-CP4A)

Extends CP3 §05 without repeating the MediaPipe landmark work. Evidence class noted. All experiments are
reproducible; no fabricated accuracy. **REA MCP was unavailable this session** (server disconnected) — public
research used WebSearch/WebFetch + repo tools (all permitted); no competitor anti-bot bypass.

## A. Enhanced classical CV experiment (RUN) — `poc/cv/enhanced_crease_poc.mjs`
Improves CP3's single-scale baseline with: multi-scale valley response (persist across scales → suppress thin
wrinkles), anatomical palm-band mask (landmark-region constraint), connected-component length filter (major
lines are long). **Synthetic, known ground truth.**
- CP3 baseline (single-scale): precision **51.7%**, recall 100% (≈48% wrinkle false-positives).
- **Enhanced (this run): precision 100%, recall 100%, 0 false positives** on the synthetic image.
- **Honest reading:** the techniques (multi-scale + anatomical band + length filter) clearly help SEPARABILITY;
  on real palms, major lines and deep wrinkles overlap in scale and length, so precision will be **substantially
  lower** — this proves the *direction*, NOT real-palm viability. It still does **not classify** heart/head/life
  (needs landmark anatomical priors to assign detected pixels to lines). Real-image benchmark is the gate (§D).

## B. Existing pretrained models / datasets (CORRECTS CP3's "none identified")
| Asset | What | License | Commercial? | Browser-runnable? | Status |
|-------|------|---------|-------------|-------------------|--------|
| **`samuelwbarber/palm-line-reader`** | student **ONNX** palm-line model | **MIT (code/weights)** | code MIT ✅, but trained on academic data ⚖️ | **Yes via ONNX Runtime Web** (candidate) | CONFIRMED exists; NOT yet benchmarked by us |
| **PLSU dataset** | 1,039 white-bg palms + **principal-line masks** | **academic use** | ❌ not commercial ⚖️ | n/a (data) | CONFIRMED; wrong license for commercial training |
| YOLO11n-seg palm-lines (heart/head/life/fate) | Ultralytics seg model | **AGPL-3.0** (Ultralytics) unless licensed | ❌ for proprietary without licence ⚖️ | exportable to ONNX | CONFIRMED; AGPL blocker |
| `lilyth-y/handline`, opencv/palm_detection_mediapipe | hand/line utilities, palm *detection* (not lines) | varies / Apache-2.0 | partial | yes | reference |
| U-Net Context-Fusion (arXiv 2102.12127) | published method, 4-class lines | method PD; author weights unclear ⚖️ | — | via ONNX if obtained | reference (CP3) |

**Finding:** a browser-runnable **MIT ONNX palm-line model exists** (`palm-line-reader`) — a real path to
automatic Heart/Head/Life detection in ONNX Runtime Web, **subject to verifying the weights' effective
commercial status** (training data) and **benchmarking on real images** (not done; directive forbids claiming
browser inference validated until benchmarked). PLSU gives a (academic-only) evaluation set. This is a genuine
advance over CP3's "no model/dataset."

## C. Commercial APIs/SDKs (comparison only — NOT adopted; privacy/§11 forbid upload w/o approval)
| Service | Capability (claimed) | Pricing (observed) | Note |
|---------|----------------------|--------------------|------|
| Astrology-API palm API | heart/head/life detection, **77–88% accuracy (vendor claim, unverified)** | $37–399/mo | upload to 3rd party ⇒ privacy conflict |
| Traceline | REST heart/head/life detection | free tier + paid | 3rd-party upload |
| Apify "AI Palmistry Agent" | palm reading | $0.05/analysis | LLM-vision style |
| KBY-AI | palm **biometric** (print/vein) | SDK | NOT palmistry lines (biometric ≠ palmistry) |
**Verdict:** useful as accuracy/output-shape comparison; **not** a dependency (no upload to third-party AI/
vision without approval + consent; browser-first privacy posture).

## D. Real-image validation — BLOCKER (honest)
No appropriately-licensed/consented real palm images + line annotations were available in this environment.
PLSU is academic-only. Therefore per-line precision/recall/IoU/localization/classification on **real** palms
were **not measured** — this is a genuine blocker, documented, not papered over. Reproduction plan when a
compliant set is approved: run `palm-line-reader` (ONNX RT Web) + the enhanced classical pipeline on the same
held-out real set; report IoU/Dice, line-localization error, classification accuracy, FP/missed rates,
retake/user-confirm rates, mobile/desktop latency, memory. Do not claim production readiness on synthetic only.

## E. TypeScript-compatible CV/tech comparison (no installs; reuse existing)
| Tech | License | Browser | Node | Role | Verdict |
|------|---------|---------|------|------|---------|
| @mediapipe/tasks-vision (in use) | Apache-2.0 | ✅ | ✅ | hand landmarks | **keep** |
| ONNX Runtime Web | MIT | ✅ (WASM/WebGPU) | — | run ONNX line model | **primary inference runtime** |
| ONNX Runtime Node | MIT | — | ✅ | server fallback inference | optional |
| TensorFlow.js | Apache-2.0 | ✅ | ✅ | alt inference | alt |
| OpenCV.js | Apache-2.0 | ✅ (~8–10MB) | — | classical crease pre/post | optional pre-stage |
| Canvas 2D (in use) | — | ✅ | — | preprocessing | keep |
| Web Workers / WebGPU | — | ✅ | — | perf (off main thread) | use for model inference |
| Sharp | Apache-2.0 | — | ✅ (native) | server image ops | only if server path |
| zod (if present) / analysisResult.ts | — | ✅ | ✅ | schema validation | **reuse CP2 util** |

## Approach comparison (directive §11) and recommendation
| Approach | Detects real creases? | Classifies H/H/L? | TS/WASM? | Commercial-clean? | Verdict |
|----------|----------------------|-------------------|----------|-------------------|---------|
| **A. Enhanced classical CV + anatomical priors** | partial (synthetic 100%, real ≪) | needs priors | ✅ | ✅ | useful stage; not reliable alone on real palms |
| **B. Pretrained ONNX seg (palm-line-reader)** | yes (claimed) | yes (H/H/L[/F]) | ✅ ONNX RT Web | ⚖️ weights/data license + benchmark | **most promising**; gated on licence-verify + real benchmark |
| **C. Hybrid (classical candidates → ONNX classify, landmark-anchored)** | yes | yes | ✅ | ⚖️ | strong; image evidence stays authoritative |
| **D. User-assisted tracing** (PoC built) | user-provided | user-assigned | ✅ (done) | ✅ | **reliable FALLBACK now**; always ships |
| **E. Commercial API** | claimed | claimed | n/a | ❌ privacy/cost | comparison only |

**Recommended fastest reliable line-based path:** **B/C (pretrained ONNX + landmark-anchored anatomical
classification) with D (user-assisted tracing) as the guaranteed fallback.** Ship D immediately (works now,
honest provenance); bring B/C online after (1) verifying `palm-line-reader` weight/data commercial rights ⚖️
and (2) a real-image benchmark meeting an accuracy bar. Everything runs in-browser (ONNX RT Web) → preserves
privacy + the TS/Vercel/Render constraint; **no Python, no new service.**
