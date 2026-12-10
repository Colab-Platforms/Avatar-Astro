# 18 — CP6-CV Workstream B: Pretrained Palm-Line Model Investigation (TS/ONNX/TF.js runnable?)

**Scope.** One question: does a **commercially-suitable, TypeScript-runnable** (browser via
`onnxruntime-web`/`@tensorflow/tfjs`, or Node via `onnxruntime-node`) **pretrained** palm principal-line
(heart / head / life / fate) **segmentation or detection** model exist that we could later evaluate — with
clear commercial rights to **code AND weights AND training-data provenance**? Palmprint-ROI and
palm-crease/principal-line segmentation were both treated as in-scope. **Investigation only.** No application
code was modified, no model was integrated.

**Method & honesty.** WebSearch/WebFetch + GitHub API only. **No model weights were downloaded. No inference
was run by me on any image.** Every accuracy/"it works"/"it's compatible" statement is therefore a
**claimed** author/vendor statement or an architectural **inference** — never a **verified** measurement by
me. Labels used: **CONFIRMED** (read directly at source), **OBSERVED** (seen in a listing/snippet, not opened
at source), **INFERRED** (deduced from architecture/platform norms), **UNKNOWN** (not determinable publicly).

**Relationship to doc 13.** Doc 13 (Agent D) already established: YOLO11 lineage = AGPL; Roboflow CC-BY
wrappers don't cure likeness/consent; `palm-line-reader` = MIT code but non-consented r/PalmReading training
data → **BLOCKED**. This workstream goes **beyond** those: it adds the **canonical U-Net Context-Fusion
research repo**, two more GitHub implementations, a 2025 classical-ML paper, the 2024-25 **synthetic-palmprint
generator** line of work, an HF **palm-ROI** model, and — most importantly — **nails the actual training-data
provenance** (11K Hands / PLSU) that sits underneath nearly every "white-background palm line" model, including
`handline`. One **correction to doc 13** is recorded below (handline's data is PLSU/11K Hands + palm-line-reader
pseudo-labels, **not** Reddit).

---

## 0. Our TS environment (verified in-repo)

- `grep` of all `package.json` → the **only** relevant CV dependency present is
  **`@mediapipe/tasks-vision": "^0.10.17"`** (frontend). 
- **No `onnxruntime-web`, no `onnxruntime-node`, no `@tensorflow/tfjs`** anywhere in the repo. **CONFIRMED.**
- Consequence: running *any* ONNX or TF.js model would **first require adding a new runtime dependency**
  (`onnxruntime-web`/`-node` or `@tensorflow/tfjs`). That is a prerequisite for *any* candidate below, not a
  per-candidate differentiator.
- Hard constraints respected: no Python runtime acceptable (a Python-only model is unsuitable unless it
  exports to ONNX/TF.js); no purchases; no training; no bundling unresolved models; no downloading of weights
  whose terms forbid our evaluation.

---

## 1. The decisive thread: training-data provenance (11K Hands → PLSU)

Almost every public palm-**line** model traces back to **one** image source, so its rights are the rights that
matter most:

- **11K Hands** (Mahmoud Afifi; `sites.google.com/view/11khands`, repo `mahmoudnafifi/11K-Hands`): 11,076 hand
  images of **190 subjects**. The official page's **verbatim** terms: *"The dataset is **FREE** for reasonable
  academic fair use."* and footer *"©2019 This page contains files that could be protected by copyright. They
  are provided here for reasonable academic fair use."* → **academic-fair-use only; commercial use NOT
  granted. CONFIRMED.** (Note: the repo's `LICENSE.md` shows an **MIT** text — but that covers the **code**;
  the **dataset page** governs the *images*, and it is academic-fair-use-only. The 190 subjects "were asked to
  pose their hands" for a **research** dataset — **no commercial likeness/biometric consent is stated**.
  CONFIRMED the research framing; consent-for-commercial = **UNKNOWN / presumed absent**.)
- **PLSU** ("Palm-Line Segmentation … U-Net", Sun* Asterisk): **1,039 white-background palm photos built from
  11K Hands**, each with a binary principal-line mask, download `link.sun-asterisk.vn/palmlinedataset`.
  Reported as **CC BY-SA 4.0**. **OBSERVED.** Two problems: (i) **CC BY-SA is copyleft/share-alike** — viral
  on derivatives, awkward-to-hostile for a proprietary product; (ii) it is a **derivative of 11K Hands**, whose
  images are **academic-fair-use-only** — an uploader cannot grant commercial rights it never held. So the
  CC-BY-SA label does **not** clear the underlying images for commercial use. **INFERRED (high confidence).**

**Bottom line of §1:** the dominant palm-line training corpus is **academic-only at the root**. Any model
trained on PLSU/11K Hands is **commercially blocked on training-data provenance** regardless of how permissive
its *code* licence is. This is the same class of wall doc 13 hit with palm-line-reader — now traced to its
actual source.

---

## 2. Candidate-by-candidate table

| # | Candidate | Line model? | Classes | Arch | Weights avail? | Format / ONNX·TF.js | Size | **Code licence** | **Weights licence** | **Training-data provenance** | Commercial? | Independent eval? | Class |
|---|-----------|-------------|---------|------|----------------|---------------------|------|------------------|---------------------|------------------------------|-------------|-------------------|-------|
| 1 | `sun-asterisk-research/privacy-dataset-research` (U-Net **Context-Fusion**, canonical paper arXiv:2102.12127) | **Yes** | principal lines (binary mask; multitask variants) | U-Net + CFM bottleneck | **Not as released ONNX**; repo is **Jupyter/Python notebooks**, no weights file seen in `multitask_learning/` | PyTorch/Python; **no ONNX export shipped** → conversion+Python needed | n/a | **NONE — `license: null`, all-rights-reserved. CONFIRMED (GitHub API)** | n/a (no licence) | **PLSU → 11K Hands (academic-only). CONFIRMED source** | **No** | Paper claims F1≈99.4%, mIoU 0.584 on *own* split — **not verified by me** | **BLOCKED** |
| 2 | `lakshay102/Palm-Astro-Application` | **Yes** | Background/Life/Head/Heart (4-class) | U-Net + ResNet18 encoder (`segmentation-models-pytorch`) | **No** — `results/best_model.pth` only if **you train it yourself**; no download | PyTorch; no ONNX; **no shipped weights** | n/a | **"educational purposes" only; no OSI licence. CONFIRMED** | n/a (none to ship) | Recommends *you* source Roboflow / **Kaggle 11k Hands** → academic-only / CC-BY-defective | **No** | None | **BLOCKED / not-usable-as-is** |
| 3 | `parkjichung/palm-line-detection` (fork of `MuntahaShams/palm-line-detection`) | **Yes** | Heart/Head/Life/Fate (bboxes) | **YOLO11n** (`yolo11n-seg.pt`, `yolo11n.pt`) | weights in repo root | PyTorch; ONNX-exportable in principle | small (n) | **No licence stated; YOLO11 base ⇒ Ultralytics AGPL-3.0. CONFIRMED (AGPL framework)** | AGPL-encumbered | **Undocumented. UNKNOWN (presumed uncleared)** | **No** | None | **BLOCKED (AGPL + data)** |
| 4 | `lilyth-y/handline` (doc 13 Cand. 1, **re-examined**) | **Yes** | Heart/Head/Life/Fate | YOLO11n-seg | `best.pt`,`last.pt`,**`best.onnx`** (Git LFS) | ONNX present → ORT-Web runnable in principle | small (n) | **AGPL-3.0 via Ultralytics. CONFIRMED framework** | AGPL-encumbered | **CORRECTION to doc 13:** data is **PLSU (11K Hands)** + **palm-line-reader** student model for pseudo-labels — **not Reddit**. CONFIRMED (README). Both sources defective: 11K Hands academic-only; palm-line-reader already BLOCKED | **No** | None | **BLOCKED (AGPL + academic-only/blocked data)** |
| 5 | arXiv:2509.02248 "Palmistry (Informed) ML" (2025) | Yes (classical) | heart/head/life/fate | **No DL** — Canny + HSV + RandomForest/SVM | **No code, no weights, no repo** | n/a | n/a | Paper CC BY 4.0; **no code artifact** | none | 400 images, **no source/consent stated. UNKNOWN** | n/a | RF "near-perfect" on own data — **meaningless externally** | **UNRESOLVED (nothing to run)** |
| 6 | Synthetic palmprint generators — **Diff-Palm** (CVPR'25), **Canny2Palm**, **RPG-Palm** | **No** (generate palmprint *images* for **biometric recognition**, not labelled palmistry line masks) | n/a (texture/creases, not H/H/L/F classes) | Diffusion / Pix2Pix / GAN | some weights released | PyTorch/Python | — | varies | **Diff-Palm = CC BY-NC-ND 4.0 → non-commercial + no-derivatives. OBSERVED** | NC | synthetic (no real subjects — the one genuinely consent-clean angle) | **No (NC licence)** | recognition metrics only | **RESEARCH-ONLY / future-data lead** |
| 7 | `neitpm/ssdlite-palm-vein-roi` (Hugging Face) | **No** (palm **ROI** bbox, biometric vein pipeline) | ROI box only | SSDLite320 + MobileNetV3-L | **Yes** + **ONNX export** present | **ONNX, 320×320**, in-graph NMS | small (mobile) | OBSERVED (needs confirming at source) | OBSERVED | palm-vein benchmark (biometric) | likely | benchmark-internal | **not-a-line-model (helper/ROI only)** |
| 8 | `opencv/palm_detection_mediapipe` (doc 13 Cand. 4) | **No** (palm detect + landmarks) | n/a | MediaPipe BlazePalm | Yes, ONNX | ONNX | small | Apache-2.0 ✅ | Apache-2.0 ✅ | clean ✅ | **Yes** | — | **helper only — not a line model** (we already use `@mediapipe/tasks-vision`) |

---

## 3. Classification + reason (per candidate)

1. **sun-asterisk U-Net Context-Fusion — BLOCKED.** This is the *canonical* palm-line segmentation research and
   the most tempting lead, but: **code has NO licence** (`license: null` via GitHub API → default
   all-rights-reserved, not usable), the release is **Python/Jupyter with no shipped ONNX weights** (fails the
   no-Python / TS-runnable constraint without a conversion we can't even perform legally), and training data is
   **PLSU/11K Hands = academic-only**. Triple failure.
2. **Palm-Astro — BLOCKED / not usable as-is.** No shipped weights (train-it-yourself), **"educational
   purposes" only** (no commercial licence), PyTorch (no ONNX), and it points you at academic-only / CC-BY
   datasets. Nothing to evaluate.
3. **parkjichung/palm-line-detection — BLOCKED.** YOLO11 ⇒ **AGPL-3.0** (incompatible with proprietary
   product), no licence stated on the fork, undocumented training data.
4. **handline — BLOCKED.** Same AGPL wall; data now confirmed as **PLSU (academic-only) + palm-line-reader
   (already blocked)**. The ONNX file existing does not change the licence/consent verdict.
5. **arXiv:2509.02248 — UNRESOLVED.** Classical RF/SVM, **no code, no weights, no repo** — there is literally
   nothing to run or evaluate; data provenance unstated.
6. **Synthetic generators (Diff-Palm etc.) — RESEARCH-ONLY.** Genuinely interesting because synthetic images
   have **no real-subject consent problem**, but (i) they are **palmprint-recognition** generators, **not
   labelled heart/head/life/fate segmenters** — wrong output; and (ii) licences are **non-commercial**
   (Diff-Palm CC BY-NC-ND). Logged as a **future data-generation lead**, not a usable model.
7. **`ssdlite-palm-vein-roi` — not a line model.** Clean, ONNX, mobile-sized, but outputs a **palm ROI box**
   for a vein-biometric pipeline — no line classes. At best a cropping/ROI helper, which `@mediapipe/tasks-
   vision` already covers.
8. **`opencv/palm_detection_mediapipe` — helper only** (unchanged from doc 13): Apache-2.0 clean but
   detection/landmarks, not lines.

---

## 4. Overall recommendation

**Is there a commercially-suitable palm-LINE model we can actually use in TS today? — NO.**

Nothing found clears **all three** of {code licence, weights licence, training-data provenance} for commercial
use **and** is TS-runnable. The failures cluster into two walls, both of which doc 13 predicted and this
investigation now backs with primary-source evidence:

- **Code-licence wall:** every DL palm-line implementation is either **AGPL-3.0** (anything on YOLO11/
  Ultralytics — handline, parkjichung), **no licence at all** (sun-asterisk canonical repo → all-rights-
  reserved), or **"educational only"** (Palm-Astro). None is commercial-clean.
- **Training-data wall:** the dominant corpus is **11K Hands** ("free for **reasonable academic fair use**" —
  *not* commercial, 190 research subjects, no commercial likeness consent) and its derivative **PLSU**
  (CC BY-SA, copyleft, and cannot grant rights 11K Hands never held). The one consent-clean source —
  **synthetic** palmprints — produces the **wrong output** (recognition textures, not labelled palmistry
  lines) and ships under **non-commercial** licences.

**Does any candidate permit actual isolated inference in our TS env? — NO.** For a clean evaluation we'd need
(a) a model whose terms permit our evaluation **and** (b) ONNX/TF.js weights. The only ONNX line-model
(`handline`) is **AGPL + academic-only data** (terms do not permit our commercial evaluation → per the
hard-constraint we did **not** download it); the only clean ONNX models (`opencv/palm_detection_mediapipe`,
`ssdlite-palm-vein-roi`) are **not line models**. The canonical U-Net has **no licence and no ONNX**. So there
is no candidate for which I can responsibly outline "download + run on a local test image" — and our repo would
**also** need `onnxruntime-web/-node` or `tfjs` added first (currently only `@mediapipe/tasks-vision` is
present).

**Recommended path (unchanged from doc 13, now better-evidenced):**
- **Ship the existing classical crease detector / user-assisted tracing** (`frontend/src/lib/palmAnalysis/
  creaseDetector.ts`) as the honest-provenance default. Keep the pluggable `PalmLineDetector` interface so a
  future cleared model drops in without touching Engine B or the UI.
- The **only** commercially-clean route to an auto-detector remains a **consented in-house dataset** (doc 13
  §C protocol) and training on it — with **pre-registered acceptance thresholds** gating any enablement.
- **New, worth flagging to the team:** the **synthetic-palmprint** literature (Diff-Palm / Canny2Palm /
  RPG-Palm) is a legitimate future way to avoid the real-subject-consent problem — but only if (a) we can
  obtain or reproduce a generator under **commercial** terms (current ones are NC), and (b) we solve the
  *labelling* gap (these produce recognition textures, not heart/head/life/fate class masks). Not actionable
  now; logged as a research direction.

---

## 5. Honest gaps / caveats

- **No weights downloaded, no inference run** → all accuracy and all "ONNX loads in ORT-Web" claims are
  **claimed/inferred, not verified**. In particular handline's `best.onnx` *existing* is OBSERVED, not a
  verification that it loads or is accurate.
- **11K Hands licence duality unresolved at the edges:** the dataset **page** says academic-fair-use-only while
  the **repo** carries an MIT `LICENSE.md`. I read the MIT text as covering the **code/CNN**, not the **images**
  — but a definitive commercial clearance would require written confirmation from the author; treat as
  **academic-only** until then.
- **PLSU's exact licence** is reported as CC BY-SA 4.0 from search snippets; I did not open the Sun* download
  page itself (gated), so this is **OBSERVED**, and in any case does not cure the 11K Hands root.
- Roboflow Universe pages remain **403 to WebFetch** (as in doc 13), so those remain snippet-level — unchanged
  verdict (data-provenance + likely AGPL).
- `ssdlite-palm-vein-roi` licence fields were OBSERVED via search, not confirmed at the HF model card — but
  it's moot since it is **not a line model**.

---

## Sources
- https://github.com/sun-asterisk-research/privacy-dataset-research (+ GitHub API: `license: null`, default branch `decoder`, folders `ductt`/`multitask_learning`/`noisy_container`, Jupyter notebooks)
- https://arxiv.org/abs/2102.12127 , https://arxiv.org/pdf/2102.12127 (U-Net Context-Fusion; F1≈99.4% claimed; PLSU dataset; code at the repo above)
- https://link.sun-asterisk.vn/palmlinedataset (PLSU download, reported CC BY-SA 4.0)
- https://sites.google.com/view/11khands ("FREE for reasonable academic fair use"), https://github.com/mahmoudnafifi/11K-Hands , https://github.com/mahmoudnafifi/11K-Hands/blob/master/LICENSE.md (MIT — code)
- https://github.com/lakshay102/Palm-Astro-Application (U-Net+ResNet18; "educational purposes"; no shipped weights)
- https://github.com/parkjichung/palm-line-detection (YOLO11n; fork of MuntahaShams/palm-line-detection; no licence)
- https://github.com/lilyth-y/handline (YOLO11n-seg; `best.onnx`; data = PLSU + palm-line-reader, NOT Reddit)
- https://arxiv.org/html/2509.02248v1 (classical RF/SVM palmistry; no code/weights)
- https://arxiv.org/html/2503.18312 (Diff-Palm, CC BY-NC-ND), https://arxiv.org/abs/2505.04922 (Canny2Palm), https://arxiv.org/pdf/2307.14016 (RPG-Palm) — synthetic palmprint *recognition* generators
- https://huggingface.co/neitpm/ssdlite-palm-vein-roi (SSDLite320+MobileNetV3-L palm **ROI**, ONNX — not a line model)
- https://huggingface.co/opencv/palm_detection_mediapipe (Apache-2.0 palm detector — helper only)
- In-repo: `frontend/package.json` (`@mediapipe/tasks-vision@^0.10.17`; no onnxruntime/tfjs); `frontend/src/lib/palmAnalysis/creaseDetector.ts`
