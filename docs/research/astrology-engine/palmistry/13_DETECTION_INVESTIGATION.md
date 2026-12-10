# 13 — Palm-Line Detection: Alternative-Model Investigation & Real-Image Protocol (Agent D)

**Scope (targeted).** This is NOT a re-run of CP4 (§11). It answers one question: does *another* commercially
suitable, TypeScript/WASM-runnable (ONNX Runtime Web / TensorFlow.js) pretrained palm-**line** (heart/head/
life[/fate]) **segmentation** model or approach exist, with clear commercial rights to **code AND weights AND
training data**? It then specifies a real-image **collection + annotation protocol** for the MyBhagya team.

**Method & honesty.** Research via WebSearch/WebFetch only. **No model weights were downloaded. No inference
was executed by me on any image.** Therefore every "accuracy"/"it works" statement about every candidate is at
best a vendor/author claim or an architectural inference — never a measured result. Nothing here validates
browser inference. No purchases, no training, no Python, no new services, no code edits, no git.

**Evidence classes used below:** **CONFIRMED** (I read it directly in the source), **OBSERVED** (stated in a
listing/snippet I saw but not opened at source), **INFERRED** (deduced from architecture/platform norms, not
stated), **UNKNOWN** (not determinable from public info without deeper access/purchase).

**Carried forward unchanged:** `samuelwbarber/palm-line-reader` remains **commercial-rights BLOCKED** (training
data scraped from r/PalmReading without consent; code/weights MIT does not cure that). See §11 and
`backend/src/modules/palmistry/detector.ts`.

---

## A. Candidate findings (each distinguished across the 8 required axes)

For every candidate: (a) architecture/format documented, (b) weights/assets actually downloadable, (c) **did I
run inference? NO** for all, (d) TS/WASM technical compatibility, (e) commercial clearance of **code / weights /
training data** (all three), (f) real-image accuracy (none validated by me), (g) mobile performance, (h)
production-approval status.

### Candidate 1 — `lilyth-y/handline` (YOLO11n-seg palm lines)
A YOLO11n-seg model targeting `heart_line / head_line / life_line / fate_line`; its own README references
`samuelwbarber/palm-line-reader`.
- (a) Architecture/format: Ultralytics **YOLO11n-seg**; weights dir lists `best.pt`, `last.pt`, **`best.onnx`** (Git LFS). **OBSERVED**.
- (b) Downloadable: `best.onnx` present via Git LFS. **OBSERVED** (not downloaded by me).
- (c) Inference run by me: **NO**.
- (d) TS/WASM: ONNX export → runnable in ONNX Runtime Web in principle. **INFERRED** (not tested).
- (e) Code/weights/data clearance: **BLOCKED.** YOLO11 = **Ultralytics → AGPL-3.0** unless a paid commercial
  licence is bought; AGPL is incompatible with our proprietary product. Training-data provenance **UNKNOWN**
  and, given it echoes palm-line-reader, presumed uncleared. **CONFIRMED (AGPL framework); UNKNOWN (data).**
- (f) Real-image accuracy: **none validated.** No trustworthy real benchmark seen. **UNKNOWN.**
- (g) Mobile perf: not measured. YOLO11n is small, so *plausibly* mobile-feasible. **INFERRED.**
- (h) Production status: **REJECTED** (AGPL + unresolved data). Matches §11's AGPL finding.

### Candidate 2 — Roboflow Universe palm-line models/datasets
Includes `palm-reading-test/palm-line-detection-9zzh0`, `napak/palm-detection-1` (instance seg), and
`dstu-dfliv/palm-lines-recognition` (**~2,959 images**, keypoint/polyline labels for **fate/head/heart/life**).
Roboflow Universe assets default to **CC BY 4.0**.
- (a) Architecture: typically **YOLOv11 seg / instance-seg** trained on Roboflow. **OBSERVED.** (Universe pages
  return HTTP 403 to WebFetch, so details are from search snippets, not opened at source.)
- (b) Downloadable: datasets/weights downloadable with a Roboflow account/export. **OBSERVED** (not downloaded).
- (c) Inference run by me: **NO.**
- (d) TS/WASM: Roboflow exports to ONNX/TFLite/TF.js; technically loadable in ORT Web / TF.js. **INFERRED.**
- (e) Clearance — the critical distinction:
  - **Code/export license:** CC BY 4.0 (attribution) — *permits* commercial use of the asset wrapper. **OBSERVED.**
  - **Underlying model framework:** if YOLOv11, still **AGPL via Ultralytics** for the trained network. **INFERRED.**
  - **Training-data provenance:** **BLOCKED in practice.** CC BY 4.0 is a label the *uploader* applies; Universe
    palm images are overwhelmingly user-uploaded/scraped hand photos. **An uploader cannot license rights to
    depicted individuals' likenesses they never obtained** — so CC BY 4.0 here does NOT establish consent or
    commercial clearance of the *people in the photos*. Same fundamental defect as palm-line-reader. **INFERRED
    (high confidence); consent records UNKNOWN / presumed absent.**
- (f) Accuracy: some pages show mAP, but on self-labelled splits — **not a real-image benchmark by us.** **UNKNOWN.**
- (g) Mobile: unmeasured. **UNKNOWN.**
- (h) Production status: **REJECTED** on data-provenance (and likely AGPL) grounds.

### Candidate 3 — `yeonsumia/palmistry` — "Fortune On Your Hand: View-Invariant Machine Palmistry"
- (a) Architecture/format: **U-Net** principal-line detector + **K-means** pixel→line assignment + MediaPipe
  landmarks for length thresholds. Pipeline documented; format (PyTorch vs ONNX) **not stated**. **CONFIRMED (method); UNKNOWN (format).**
- (b) Downloadable weights: **not stated** in README. **UNKNOWN.**
- (c) Inference run by me: **NO.**
- (d) TS/WASM: only if weights exist and are ONNX-exportable; unproven. **UNKNOWN.**
- (e) Clearance: **code Apache-2.0 (commercial-friendly) — CONFIRMED.** **Training-data source/consent: not
  stated → UNKNOWN**, so weights are NOT clearable today. Apache-2.0 on *code* does not clear *data*.
- (f) Accuracy: no numbers in README. **UNKNOWN.**
- (g) Mobile: **UNKNOWN.** (h) Production: **NOT USABLE as-is** (no clearable weights); the *method* is a
  reference only. Note: "classify lines by K-means" is unsupervised clustering, weaker than per-line labels.

### Candidate 4 — `opencv/palm_detection_mediapipe` (Hugging Face)
- (a) MediaPipe palm **detector** (bbox + palm landmarks), ONNX. **CONFIRMED.**
- (e) **Apache-2.0, commercially clean (code + weights). CONFIRMED.**
- **Decisive limitation:** this is palm **detection/landmarks**, **NOT palm-line segmentation** — no heart/head/
  life output. Useful only as an anatomical-prior/ROI stage (we already use `@mediapipe/tasks-vision`). Keep as
  helper; it does not answer the line-detection question. **CONFIRMED not-a-line-model.**

### Candidate 5 — Consented/commercial palm *image* datasets (NOT line models)
- **Unidata "Open Palm Hand Images"** (~500k images / ~50k participants, marketed **GDPR-compliant, consented**,
  dual-license free-sample + paid). **OBSERVED.** But it is a **hand-detection / gesture / biometric** dataset —
  **no palmistry heart/head/life/fate line annotations**. Could in theory be a *consented image source* to
  annotate ourselves, but (i) it carries no line labels, (ii) full set is **purchase-gated** (purchasing is out
  of scope per boundaries). **Not a drop-in; flagged for future licensing discussion only.**
- **"Palm43GB" (Kaggle, MIT-tagged)** and similar: **palmprint biometric** images; **no palmistry line labels**;
  real consent/provenance behind the MIT tag **UNKNOWN**. **Biometric ≠ palmistry.**
- **`facebookresearch/PALM`**: mostly **CC-BY-NC** → **non-commercial, BLOCKED**; also 3D scan/biometric, not lines.

### Candidate 6 — Commercial palm-reading APIs (Astrology-API, Traceline, Apify, KBY-AI)
Comparison only, as in §11. All require **uploading user palm photos to a third party** → conflicts with the
browser-first privacy posture and the "no 3rd-party upload without approval+consent" rule. KBY-AI is **biometric**,
not palmistry. **Not a dependency.** **CONFIRMED (upload model); accuracy vendor-claimed, UNKNOWN.**

---

## B. Verdict — is any candidate commercially clear?

**No.** No newly-found pretrained palm-**line** segmentation model clears **all three** of code + weights +
training-data rights for commercial use.

| Candidate | Code licence | Weights | **Training-data consent** | Is a line model? | Net |
|---|---|---|---|---|---|
| palm-line-reader (§11) | MIT ✅ | MIT ✅ | ❌ scraped r/PalmReading | Yes (H/H/L) | **BLOCKED** |
| handline (YOLO11n-seg) | **AGPL** ❌ | OBSERVED dl | ❌/UNKNOWN | Yes (H/H/L/F) | **REJECTED** |
| Roboflow Universe seg | CC BY 4.0 wrapper ⚖️ / AGPL if YOLO ❌ | OBSERVED dl | ❌ uploader can't clear likeness | Yes | **REJECTED** |
| yeonsumia/palmistry | **Apache-2.0** ✅ | UNKNOWN | UNKNOWN (unstated) | Yes (principal, K-means) | **method-ref only** |
| opencv palm_detection | Apache-2.0 ✅ | ✅ | ✅ | **No (detection)** | helper only |
| Unidata / Palm43GB / PALM | varies | n/a | Unidata consented ✅ (paid) / others ❌/UNKNOWN | **No line labels** | source-of-images lead only |

**Why the clean *code* licences don't rescue us:** MIT/Apache/CC-BY cover the *software and the asset file*.
They say nothing about whether the **people whose palms were photographed consented** to commercial use of their
biometric/likeness data. Every line-segmentation model found was trained on palm photos of **unknown,
presumptively non-consenting** individuals. That is a data-rights and privacy defect that a code licence cannot
fix. This is the same wall that blocks palm-line-reader.

**Consequence:** the only commercially clean path to automatic line detection remains **building our own
consented dataset and training on it** (future workstream) — or shipping the already-built **user-assisted
tracing** fallback (§11 approach D), which has honest provenance and works today. The pluggable
`PalmLineDetector` interface already lets a future, cleared model drop in without touching Engine B or the UI.

---

## C. Real-image collection + annotation protocol (for the MyBhagya team)

Prerequisite for ever enabling an auto-detector, and the only route to a commercially clean dataset.

### C.1 Feasibility pilot vs production sufficiency
- **Pilot:** **~20–30 consented adult palms** (both hands where offered; multiple captures per hand). Purpose:
  prove the capture/consent/annotation/eval pipeline end-to-end and get a *rough directional* read.
- **This is NOT production-sufficient — and must be stated as such.** 20–30 palms cannot cover the real variance
  (skin tone, age, calluses, scars, henna/mehndi, jewellery, wet/dry skin, lighting, phone cameras, hand size,
  dominant vs non-dominant, faint vs deep lines). Reliable training/validation needs **hundreds to low-thousands
  of participant-independent palms**, demographically diverse. Treat the pilot purely as a go/no-go on process,
  never as evidence of accuracy.

### C.2 Capture specification
- **Resolution:** ≥ 1080×1080 of the palm region (prefer 2–4 MP cropped to palm); no heavy compression.
- **Framing:** open palm fills the frame, fingers slightly spread, wrist-to-fingertip visible, palm roughly
  parallel to the sensor.
- **Lighting:** even, diffuse, no harsh single-side shadow, no blown-out highlights; avoid colored light.
- **Angle:** near-frontal (≤ ~15° tilt); capture a few deliberate off-angle + varied-lighting shots to measure
  robustness, labelled as such.
- **Variation to deliberately include:** left+right hands, multiple skin tones, age range, with/without henna,
  scars, a range of line faintness, several phone models **and** desktop-webcam captures.
- **Metadata per image (no PII beyond the consent record):** participant pseudo-ID, hand (L/R), device class,
  capture conditions, timestamp. Store image EXIF stripped of GPS/identifying fields.

### C.3 Consent, retention, deletion (hard requirements)
- **Written informed consent BEFORE capture**, adults only (18+, verified), explicitly covering: use for
  **training/evaluating a commercial palm-line model**, who stores it, how long, and the right to withdraw.
- **Explain** palm images are **sensitive biometric-adjacent data**; collect the minimum necessary.
- **Retention:** fixed, stated period; **encrypted at rest**, access-controlled, India/EU data-protection aware
  (DPDP Act / GDPR posture consistent with the existing privacy stance).
- **Deletion:** honor withdrawal and end-of-retention by deleting the image **and** any derived crops/masks, and
  **removing the sample from train/test splits** (document the re-split).
- **No third-party upload** of these images to external AI/vision APIs. Keep processing in-house.
- Maintain a **consent ledger** mapping participant-ID → consent scope → retention/deletion date.

### C.4 Annotation guideline (heart / head / life / fate polylines)
- Annotate each **principal line as an ordered polyline** (centerline) with a class label in
  **{heart, head, life, fate}**; mark **absent** explicitly when a line is not present (fate line is often
  absent — that is a valid label, not a miss).
- Define each line **anatomically and consistently** (anchor landmarks, where each line starts/ends) in a short
  written rubric with annotated reference examples, so annotators agree on ambiguous cases (branches, breaks,
  double lines, chaining). Record **start/end anchor**, **confidence**, and **ambiguity flag** per line.
- Keep the polyline on the **dominant crease**; note branches separately rather than merging them.
- Annotate in the **palm/normalized frame** (anchored to MediaPipe landmarks) so labels are comparable across
  hand sizes/positions and align with the existing detector contract.

### C.5 Reviewer process & quality
- **Two independent annotators per image**, then a **senior reviewer adjudicates** disagreements.
- Measure **inter-annotator agreement** (e.g., polyline IoU / mean distance between the two tracings); flag
  low-agreement images for rubric refinement.
- Version the rubric; re-review a sample after any rubric change.

### C.6 Train/test split
- **Participant-independent split** — all images of a given person live entirely in train **or** test, never
  both (prevents leakage/overfit to a hand). Stratify test to cover skin tone / device / line-faintness.
- Keep a **held-out test set untouched** until final evaluation.

### C.7 Metrics to compute (on the held-out real set)
- **Per-line precision / recall** (heart/head/life/fate), and **classification accuracy** (right line called
  right line).
- **Segmentation overlap: IoU and Dice** per line.
- **Localization error:** mean/95th-percentile distance between predicted and ground-truth polyline.
- **False-positive rate** (wrinkle/crease called a principal line) and **missed-line rate**.
- **User-correction rate** (how often a user must fix/retrace the auto result) and **retake rate**.
- **Mobile and desktop latency** (end-to-end, incl. preprocessing), **model size on wire**, and **failure rate**
  (no usable output). Capture on representative low/mid-tier phones, not just a flagship.

### C.8 Acceptance thresholds — set BEFORE results
- **Numeric acceptance thresholds for every metric in C.7 MUST be agreed and written down BEFORE anyone looks at
  held-out results.** No moving the bar to fit the outcome. If the cleared model (or a future in-house model)
  misses the pre-registered bar on the real held-out set, it does **not** ship enabled; user-assisted tracing
  remains the default. This preserves the honest-provenance posture of the whole workstream.

---

## D. Bottom line
- **No alternative palm-line segmentation model with clean code + weights + consented training data was found.**
- Every line model found fails on **AGPL (YOLO/Ultralytics)** and/or **non-consented training-data provenance**
  (Roboflow CC-BY wrappers do not cure likeness/consent). Apache/MIT **code** licences do not clear **data**.
- Consented commercial palm-image datasets exist (e.g. Unidata) but carry **no palmistry line labels** and are
  purchase-gated (out of scope).
- `palm-line-reader` stays **BLOCKED**. The pluggable detector interface is ready for a future cleared model.
- **Recommended path unchanged:** ship **user-assisted tracing** now; pursue a **consented in-house dataset**
  (protocol §C) as the only route to a commercially clean auto-detector, with **pre-registered acceptance
  thresholds** gating any future enablement.

### Sources
- https://github.com/lilyth-y/handline
- https://universe.roboflow.com/palm-reading-test/palm-line-detection-9zzh0
- https://universe.roboflow.com/napak/palm-detection-1
- https://universe.roboflow.com/dstu-dfliv/palm-lines-recognition
- https://github.com/yeonsumia/palmistry
- https://github.com/lakshay102/Palm-Astro-Application
- https://huggingface.co/opencv/palm_detection_mediapipe
- https://unidata.pro/datasets/open-palm-hand-images/ , https://huggingface.co/datasets/UniDataPro/open-palm-hand-images
- https://www.kaggle.com/datasets/saqibshoaibdz/palm43gbdataset
- https://github.com/facebookresearch/PALM
- https://arxiv.org/pdf/2102.12127 (U-Net Context-Fusion, method reference)
