# 04 — Dataset & Licensing Analysis (ASTRO-CP3)

The code licenses are easy; the **training-data license is the real constraint** for a trained palm-line
detector. Access date 2026-12-02. ⚖️ = needs legal confirmation before commercial use/training.

## Code / model / runtime licenses (clean)
| Component | License | Commercial-proprietary OK? |
|---|---|---|
| `@mediapipe/tasks-vision` (+ hand_landmarker.task model) | Apache-2.0 | ✅ |
| OpenCV / OpenCV.js | Apache-2.0 (4.x) | ✅ |
| Pillow (HPND), scikit-image (BSD), NumPy (BSD) | permissive | ✅ |
| ONNX Runtime (MIT), TensorFlow.js (Apache-2.0), segmentation-models-pytorch (MIT) | permissive | ✅ |
| U-Net architecture / published method (arXiv 2102.12127) | method is not copyrightable; author code varies | ✅ to re-implement; ⚖️ check any copied code |

## Palm datasets — and why most DON'T fit
| Dataset | Content | Annotated for palm LINES? | License for commercial training | Fit |
|---|---|---|---|---|
| CASIA Palmprint, PolyU, Tongji, BJTU_PalmV2, XINHUA | palmprint **biometric** (identity) | ❌ (ridge/vein texture, no heart/head/life labels) | mostly **research-only / by request** | ❌ wrong task + usually non-commercial ⚖️ |
| 11k Hands (Afifi) | hand images, gender/biometric | ❌ no line labels | academic | ❌ |
| arXiv 2102.12127 authors' set | palm images w/ line masks | ✅ (the right task) | **not clearly released for commercial use** | ⚠️ ⚖️ — ask authors / likely research-only |
| yeonsumia/palmistry, lakshay102 repos | code + small sample data | partial | repo code license varies; **sample data provenance unclear** | ⚠️ code reference only; do NOT assume data rights |

**Finding:** there is **no readily-available, commercially-licensed, palmistry-LINE-annotated dataset**
[CONFIRMED by survey]. Biometric palmprint datasets are the wrong task and usually non-commercial. This is
the primary blocker for a trained heart/head/life detector.

## Options to obtain training data (all need approval — no purchase without sign-off)
1. **License a research dataset for commercial use** (contact dataset authors / the arXiv 2102.12127 team). ⚖️
2. **Build our own annotated set** — collect consented palm photos (explicit consent, not customer uploads
   without separate opt-in per directive), annotate heart/head/life masks. Cost = collection + annotation
   labour; full commercial rights. Slowest but cleanest.
3. **Synthetic + augmentation** to bootstrap, then fine-tune on a small real consented set.
4. **Partner** with a palmistry expert to both source consented images and validate interpretation (`08_...`).

## Hard privacy/consent rules (directive §9)
- **Do NOT use customer palm photographs as training data without separate, explicit, informed consent.**
- Current product is **browser-local (no upload)** — preserve that where possible; if a server model is
  adopted, add explicit upload consent, private storage, EXIF strip, retention policy, no training-by-default.
- No biometric identity recognition. Palmprint-biometric datasets/models must not be repurposed for ID.

## Recommendation
- Ship CP-staged WITHOUT a trained line model first (hand shape + measurements + illustrative lines), since
  no compliant line dataset exists yet (`07_...`).
- In parallel, pursue **option 2 (own consented dataset)** as the sustainable path to real line detection,
  with **option 1** as a faster interim if a commercial license can be secured. Both need explicit approval
  (budget + legal). Do not train on unclear-rights data.
