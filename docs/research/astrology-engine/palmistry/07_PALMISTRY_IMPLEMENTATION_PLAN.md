# 07 — Palmistry Implementation Plan — ASTRO-CP4 → CP6 (ASTRO-CP3 output)

Proposal for approval. **No production CV implementation begins until the architecture (`06`) + scope below
are approved.** Boundaries (directive §11) apply throughout. Each checkpoint: Goal · Acceptance · Tests ·
Compatibility · Rollback.

> **Proposed scope decision (needs your sign-off):** ship in **two stages** because no compliant palm-line
> dataset exists yet (`04`, `05`):
> - **Stage 1 (honest, shippable soon):** hand-shape + measurements + landmark overlay + image-quality gate +
>   traditional hand-shape interpretation. Palm lines shown ONLY as a clearly-labelled *illustrative* diagram
>   (not "your detected lines"), or hidden, per your choice. Billing for a real, validated result only.
> - **Stage 2 (after a compliant dataset + trained model pass accuracy review):** real heart/head/life
>   detection with per-line status/confidence + detection-derived overlay + line interpretations.
> This honors "do not advertise full palm-line analysis when only hand landmarks are available" (§9).

## ASTRO-CP4 — Palmistry CV & image-processing engine
- **Goal:** productionise the detection engine behind the existing `engine.analyze()` seam. Stage 1: return
  geometry + quality + (illustrative lines flagged non-authoritative). Stage 2: swap in the trained ONNX
  line model + landmark-region classification; emit versioned `PalmAnalysisResult` with per-line
  status/confidence (reuse CP2 `analysisResult` primitives). Image validation per §7.1 (format/size/MIME/
  decode/orientation/blur/occlusion/single-hand).
- **Acceptance:** no report from an invalid image; every drawn line originates from an authoritative result
  (no generic paths); unsupported features (mount elevation, fate/sun in Stage 1) marked NOT_SUPPORTED; AI
  cannot overwrite authoritative fields (guarded). Stage 2 gated on measured accuracy (IoU/line-localization
  on a held-out consented set) — no fabricated numbers.
- **Tests:** valid/invalid/oversized/blurry/multi-hand/left-right/partial images; overlay coordinate accuracy;
  status transitions; `assertAuthoritativePreserved` on the AI layer.
- **Compatibility:** reuse MediaPipe + preprocessing + palm-frame; browser-local (no upload) by default;
  feature stays flag-OFF.
- **Rollback:** feature flag; engine implementation swap is isolated to `analyze()`.

## ASTRO-CP5 — Traditional interpretation & report engine
- **Goal:** deterministic rule+template layer consuming `PalmAnalysisResult` (reuse the astrology
  deterministic-interpretation pattern, `../04_... CP0-D`). Versioned rules for hand shape, finger proportions,
  and (Stage 2) detected-line characteristics; sources per `08_...`. Basic report renders with **no LLM**;
  optional AI only for phrasing/translation, guarded so it cannot invent lines/measurements/sources/medical/
  lifespan claims. Life Line never = lifespan.
- **Acceptance:** every interpretation links to an actual detected/measured feature; missing/low-confidence
  features produce no invented text; contradictory rules handled transparently; localizable; 👁️ palmistry-
  expert review before any rule is presented as authoritative within a tradition.
- **Tests:** rule execution per feature; "no feature ⇒ no interpretation"; AI-boundary validation; i18n.
- **Compatibility:** preserve the current report's useful sections (hand-shape texts already exist).
- **Rollback:** flag; AI phrasing behind a sub-flag.

## ASTRO-CP6 — Product integration, privacy, billing, release
- **Goal:** full UX (upload/camera/preview/retake/quality feedback/progress/overlay/report/uncertainty/
  languages/history) preserving the devotional theme; backend auth/billing/metering via existing services;
  privacy (consent, browser-local or private storage + EXIF strip + retention + no training w/o consent + no
  biometric ID); billing (no charge for rejected/failed/mock/sub-minimum results; exactly-once; existing
  reservation release); comprehensive tests; release-readiness gate; feature flag until validated.
- **Acceptance (release gate, §9):** real analysis works; supported lines reliably detected (Stage 2) or
  honestly scoped (Stage 1); unsupported clearly marked; interpretations grounded; no fabricated analysis; no
  charge for failed/rejected; image privacy protected; mobile+desktop OK; rollback possible.
- **Tests:** the full §9 list (uploads, malformed, lighting, blur, multi-hand, orientation, segmentation,
  measurements, line detection, low-confidence, missing lines, overlay accuracy, rule execution, AI
  validation, unauthorized access, private image access, timeout, service failure, duplicate execution,
  reservation release, exactly-once billing, responsive UI). Disposable local Postgres only; never Neon.
- **Compatibility:** existing wallet/billing/auth/consultation untouched; no coin-price change / no paid
  pricing activation without approval; no separate wallet.
- **Rollback:** feature flag (default OFF) until the release gate passes.

## Dependencies & blockers (gated on approval)
- **Stage 2 needs a compliant annotated palm-line dataset** (`04`): license a research set ⚖️ OR build a
  consented in-house set. **No dataset/model purchase or training-on-unclear-rights data without approval.**
- 👁️ palmistry-expert review of interpretation rules (CP5) and of what detection quality is "good enough" to
  present.
- If browser ONNX inference proves inadequate → decision point to add a Python CV service (re-approval).

## Effort (relative, not padded)
- CP4 Stage 1: **low** (reuse existing pipeline; add schema/status + quality hardening).
- CP4 Stage 2: **medium–high** + **blocked on dataset** (data collection/licensing + training + accuracy review).
- CP5: **medium** (rule authoring + expert review). CP6: **medium** (UX + privacy + billing tests).

## Decisions requested before CP4
1. Approve the **two-stage scope** (Stage 1 honest ship; Stage 2 after validated model).
2. Approve the **browser-first architecture** (`06`); defer any Python CV service.
3. Approve the **dataset path** (license vs build consented set) + budget ⚖️, and engage a palmistry expert 👁️.
4. Confirm Stage-1 line presentation: illustrative-labelled diagram vs hidden until Stage 2.
