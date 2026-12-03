# 03 — CV Library & Model Comparison (ASTRO-CP3)

Evaluated against the real need: (1) hand detection + landmarks, (2) image-quality + normalization,
(3) **major palm-line (heart/head/life) segmentation**, (4) overlay. Access date 2026-12-02.

> **Key distinction (directive):** palmprint **biometric recognition** (identity from vein/ridge texture) ≠
> palmistry **line classification** (which crease is the heart/head/life line). Most libraries/datasets target
> the former. And **MediaPipe's 21 hand landmarks do NOT include palm lines** — they locate the hand only.

## A. Hand detection / landmarks
| Tool | License | Runtime | Role | Verdict |
|---|---|---|---|---|
| **@mediapipe/tasks-vision (HandLandmarker)** | Apache-2.0 | Browser WASM (GPU) + Python/Node | 21 keypoints, handedness | **Already in production (keep).** Solves hand localization, scale, rotation. |
| MediaPipe Python | Apache-2.0 | Python | same, server-side | Only if analysis moves server-side. |

## B. Image processing (quality, crop, enhance)
| Tool | License | Runtime | Verdict |
|---|---|---|---|
| Canvas 2D (current) | n/a | Browser | **In use** (blur/contrast/sharpen/rotate) — sufficient for preprocessing. |
| OpenCV.js | Apache-2.0 | Browser WASM (~8–10 MB) | Adds Gabor/adaptive-threshold/morphology in-browser if a classical stage is wanted. |
| OpenCV (Python) | Apache-2.0 | Python | Full classical CV + model pre/post-processing (server). |
| Pillow / scikit-image / NumPy | HPND / BSD / BSD | Python | Standard server image stack. |

## C. Palm-LINE detection (the actual gap)
| Approach | License | Reliability for heart/head/life | Notes |
|---|---|---|---|
| **Classical CV** (Gabor + adaptive threshold + skeletonize) | Apache-2.0 (OpenCV) | **Low** — extracts crease pixels but CANNOT reliably separate major lines from wrinkles or classify them (`05_...`: 51.7% precision on *clean synthetic* data; research: "traditional edge detection cannot extract palm lines effectively") | Useful only as a pre-stage/feature, not a standalone detector. |
| **Trained U-Net segmentation** (e.g. arXiv 2102.12127 "U-Net Context Fusion"; U-Net+ResNet18, 4-class bg/life/head/heart, 256²/512², PyTorch + segmentation-models-pytorch) | model code typically MIT/Apache; **training DATA license is the catch** | **Medium-High for the 3 major lines** (published); fate/sun/branches/islands weak | The credible path. Needs an annotated palm-line dataset with commercial rights (`04_...`). Export to ONNX for inference. |
| **MediaPipe landmarks + anatomical-region priors** (current approach, minus the template) | Apache-2.0 | Localizes *where* each line should be; does not detect the actual crease | Combine with (classical or trained) detection to CLASSIFY detected pixels into heart/head/life by region. |
| **Vision-LLM** (send image to a multimodal model) | provider terms | Not verifiable; can hallucinate lines | **Rejected** for the authoritative detection layer (violates "AI must not invent measurements"). Fine only for phrasing over verified results. |

## D. Inference runtimes (for a trained model)
| Runtime | License | Where | Model size budget | Verdict |
|---|---|---|---|---|
| **ONNX Runtime Web (WASM/WebGPU)** | MIT | Browser | ~5–30 MB | Keeps analysis **browser-local** (privacy); U-Net exportable to ONNX. Preferred if perf OK. |
| TensorFlow.js | Apache-2.0 | Browser | similar | Alternative; heavier tooling. |
| ONNX Runtime / PyTorch | MIT / BSD | Python server | unrestricted | If the model is too heavy for browser or needs GPU. |
| TensorFlow Lite | Apache-2.0 | mobile/edge | small | Only relevant for a native app. |

## Recommendation (feeds `06_...`)
1. **Keep** MediaPipe (hand) + canvas preprocessing — both Apache-2.0/clean, already working, privacy-friendly.
2. For real lines, target a **trained U-Net (3 major lines) exported to ONNX**, run via **ONNX Runtime Web**
   in-browser first (keeps images local); fall back to a Python/ONNX service only if browser perf/accuracy
   fails. Classify detected pixels into heart/head/life using **landmark-anchored anatomical regions** (reuse
   the existing palm-frame from `lineEstimator`).
3. **Classical CV is NOT sufficient alone** (`05_...`). Use it only as optional pre-processing.
4. The blocker is **training data license**, not code license (`04_...`). Until that is resolved, a trained
   detector cannot ship — hence the staged release (`07_...`).
