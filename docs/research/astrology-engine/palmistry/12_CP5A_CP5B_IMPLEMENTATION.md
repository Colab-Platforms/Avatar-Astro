# 12 — ASTRO-CP5A/CP5B (+ CP5R remediation, CP6A integration) Implementation

> ## CP5R + CP6A UPDATE (2026-12-02) — read first
> Remediation of the CP5A/CP5B review findings + standard-report integration. **Uncommitted for review.**
>
> **CP5R.1 strict validation (§4):** `observation.ts validateObservation` rewritten — now CONSTRUCTS a fresh
> allow-listed object (no cast), validates every enum/number/geometry, caps array sizes, enforces status↔
> provenance↔confidence consistency, **recomputes path-derived length/shape/direction** via `measure.ts`
> (overriding wrong client labels, recorded as warnings), strips unknown fields, and **never throws**. Tested.
>
> **CP5R.2 evidence gating + stats (§5/§9):** `engine.ts` now evidence-gates EXCEPTIONS and MODIFIERS (an
> UNCERTAIN/low-confidence/unsupported observation can neither suppress nor modify a rule) — tested. `rules.ts`
> has **multi-dimensional status** (`sourceVerified / commercialRightsUS / expertReviewed / observationSupported`)
> with `internalEligible`/`publicEligible` derivations + **programmatic `catalogueStats()`** (single source of
> truth). `DEFAULT_MIN_CONFIDENCE=0.6` is explicitly NOT presented as validated; auto-detection stays disabled.
>
> **CP5R.3 knowledge expansion (§6–§8):** extracted + added **source-grounded Fate-line rules** (Cheiro Ch V
> "Line of Destiny", read) — observation-supported via user-tracing despite the ONNX model lacking a fate class;
> added a **verified general Heart rule** (Benham Ch V, read); **downgraded** the 3 heart termination/shape rules
> to `sourceVerified:false` (Benham "Part 2" not yet read → internal-only, NOT public); Indian rule also
> `sourceVerified:false` pending a named edition. combo.simian stays inactive-unsupported; illustrative excluded.
>
> **Programmatic rule statistics (generated, not hand-counted):** total **17** · production 15 / inactive 1 /
> illustrative 1 · by school West 16 / Indian 1 · by source Cheiro 11, Benham 4, Samudrika 1, Heron-Allen 1 ·
> by feature head 7, life 2, heart 3, fate 3, combination 2 · **sourceVerified 12 / pending 5** · **expertReviewed
> 0 / pending 17** · observationSupported 16 / unsupported 1 · **internalEligible 15 · publicEligible 0**
> (nothing public until expert review — honest).
>
> **CP6A standard-report endpoint:** `POST /api/palm-reading/standard-report` added to `palmReadingRoutes.ts`
> (strict validation → Engine B → deterministic report; **no LLM, no image upload, no billing**; gated by
> `feature("palm-reading")` so it is NOT publicly reachable; auth + rate-limited). Compiles + registered.
>
> **NOT done this turn (honest — do not mark complete):** the **frontend `PalmReading.tsx` rewire** to the new
> pipeline (camera/upload/quality-gate/tracing-UI/overlays/explicit-dominance-input, switching OFF the template
> line *display*) is the remaining CP6A frontend work — the live flag-OFF page STILL uses `lineEstimator`
> template lines; I only isolated the module + proved the *backend* pipeline is template-free. Browser-level
> tests, full Vite production build, and the DB-backed HTTP integration test of the new route were NOT run
> (see §Test results). CP3 "hand-shape-only / template-as-detected / tracing-first" recommendations remain
> reconciled (superseded) per §CP3 reconciliation below.
>
> **Verification (this turn):** backend `tsc --noEmit` 0 errors; **24/24** unit tests (14 palmistry incl.
> validation/evidence-gating/stats + 5 tracing + 5 CP2 regression); CP1 golden gate PASS (no astrology
> regression). Not run: full Vite build, DB-backed backend suite, browser E2E, real-image benchmark (blocked).
>
> ---

# 12 — ASTRO-CP5A + CP5B Production Implementation (status, model licence, benchmark, coverage)

Implementation checkpoint. **Changes are left UNCOMMITTED for review (directive §17).** Feature stays
flag-OFF; route unmounted; no push/deploy; no schema/pricing/wallet/auth changes. Status legend:
**[Implemented]** code written · **[Tested]** automated test passing · **[Validated]** against real data ·
**[Experimental]** · **[Blocked]** · **[Not-supported]** · **[Pending-review]** (palmistry expert 👁️).

## Status summary
| Area | Status |
|------|--------|
| Production observation contract + backend validation (`observation.ts`) | **[Implemented][Tested]** |
| Deterministic rule engine — evidence gating, executable exceptions/modifiers, stable conflict resolution, school filtering, versioning (`engine.ts`,`rules.ts`) | **[Implemented][Tested]** |
| Deterministic standard report — zero LLM, source-traceable (`report.ts`) | **[Implemented][Tested]** |
| Replaceable detector interface + gated ONNX adapter (`detector.ts`) | **[Implemented]** (auto-detect **[Blocked]**) |
| User-assisted tracing (production, `frontend/.../tracing.ts`) | **[Implemented][Tested]** |
| Template-line module isolation (`lineEstimator.ts` deprecation) | **[Implemented]** (full UI rewire = CP6) |
| Automatic palm-line detection in production | **[Blocked]** — model training-data provenance (see §Model) |
| Real-image accuracy | **[Blocked]** — no consented/licensed images yet (protocol below) |
| P1/P2 knowledge (secondary lines, signs, mounts) | **[Not-supported]** yet — catalogued inactive |
| All interpretation rules | **[Pending-review]** 👁️ (expertReviewStatus:unreviewed) |

## Changed files (uncommitted)
Backend (new): `src/modules/palmistry/{observation,rules,engine,report,sources,detector,index}.ts` +
`__tests__/palmistry.node-test.ts`. Frontend (new): `src/lib/palmAnalysis/tracing.ts` +
`tracing.node-test.mts`. Frontend (edit): `src/lib/palmAnalysis/lineEstimator.ts` (deprecation header only).
Docs: this file + tracker/roadmap updates. **No production wiring, no route mount, no flag enabled.**

## §22 issues corrected (in the NEW pipeline)
- Dominance ≠ handedness: contract has separate `handedness` (photo) and `handDominance` (user-supplied); report surfaces both. (§22 #4)
- No template lines presented as detected: lines come only from detection/tracing with explicit provenance; `lineEstimator` template lines isolated + deprecated. (§22 #5/#12)
- Mount prominence not claimed: `mountsSupported:false` enforced by validation; report lists it unsupported. (§22 #6)
- Confidence ≠ provenance: confidence only valid for `AUTOMATICALLY_DETECTED`; validation rejects otherwise; no fabricated 0.9 on traces. (§22 #7, §4.6)
- Palm-vs-back / multi-hand: contract carries `imageQuality`; gating is Engine A's job in CP5A.2/CP6 (documented; not yet wired to live UI). (§22 #1/#2 — partial, UI in CP6)

## Model licence findings — `samuelwbarber/palm-line-reader` (CP5A.2, inspected from the actual repo)
- **Code + released ONNX weights: MIT** (commercial OK as artifacts).
- Architecture **UNet mit_b0 (SMP), 5.55M params**; **input RGB 512×512 ImageNet-norm NCHW**; **output 4-class
  logits [background, heart, head, life] → argmax mask** (no fate/sun); files `student_fp16.onnx` 11 MB /
  int8 5.7 MB; runtime **onnxruntime-web**. Recorded in `detector.ts PALM_LINE_READER`.
- **TRAINING DATA: scraped from r/PalmReading, no consent/licence**; author excludes source photos "for
  provenance reasons." ⇒ **The MIT tag does NOT clear commercial use** (directive §4.3 warning). **PRODUCTION
  GATE: BLOCKED** pending legal review of training-data provenance + a real-image benchmark. The adapter is
  implemented behind the detector interface but **not bundled / disabled**.
- Alternatives recorded: PLSU dataset (academic-only ⚖️), YOLO11-seg (AGPL ⚠️). None cleanly commercial.

## Real-image benchmark protocol (for our team; §5/§13) — no images collected here (honest blocker)
Pilot ~20–30 **consented adult** palm photos (feasibility, NOT production-sufficient). Capture: palm facing
camera, whole palm in frame, even lighting, no flash glare, ~20–30 cm, ≥1080px, both L/R hands, varied skin
tones/ages. Consent: explicit written, states purpose + retention + no-training-without-separate-consent.
Annotation: a qualified practitioner marks Heart/Head/Life polylines per a written guideline; second-reviewer
check; record annotator disagreement. Handling: private storage, EXIF-stripped, encrypted at rest, documented
retention + deletion; **never** Neon; no third-party upload. Metrics (participant-independent split): per-line
precision/recall, classification accuracy, IoU/Dice, localization error, FP/missed/uncertain rates, retake +
user-correction rates, mobile/desktop latency, memory, model download size, failure rate. **Set acceptance
thresholds BEFORE seeing held-out results.** Do not report synthetic numbers as real accuracy.

## Rule counts (by stage / provenance / school)
Total catalogue 13. **Production-eligible (loaded): 10** — Western 9 (6 head + 2 life **source-grounded** from
Cheiro Ch II/III; 3 heart **traditional-consensus** from Benham Ch V, pending verbatim verify) + Indian 1
(traditional-consensus). **Inactive-unsupported: 1** (Simian — needs real merged-crease obs). **Illustrative
(excluded): 1**. **Research: 0.** All `expertReviewStatus: unreviewed`.

## Knowledge coverage matrix (P0 core; P1/P2 catalogued-inactive)
| Feature | Observable now | Source | Production rules | Status |
|---------|----------------|--------|------------------|--------|
| Head line: length/direction/origin | via tracing or (gated) ONNX | Cheiro Ch II (grounded) | 6 | **[Implemented][Tested]** |
| Life line: sweep | tracing/ONNX | Cheiro Ch III (grounded) | 2 | **[Implemented][Tested]** |
| Heart line: termination/shape | tracing/ONNX | Benham Ch V (consensus) | 3 | **[Implemented][Tested]**, verbatim-verify pending |
| Fate line | partial (ONNX has no fate class) | — | 0 | **[Not-supported]** core; backlog |
| Hand shape / finger geometry | yes (existing measurements) | Cheiro/Benham | (geometry, not rules yet) | reuse in CP6 |
| Secondary lines / special signs / mounts (P1/P2) | no | catalogued | 0 (inactive) | **[Not-supported]**, backlog |
| Simian crease | no (needs merged-crease detection) | Benham | inactive | **[Blocked]** on Engine A |

## Standard report examples (deterministic, zero LLM)
Two profiles with the SAME absence of hand-type but DIFFERENT lines produce different reports (proven by the
test "different observed lines → meaningfully different reports"). Example (head: long+sloping+separated, Water
hand) yields mentality items (long reasoning; imaginative, +Water modifier), personality (independence) — each
with Cheiro Ch II citation + `unreviewed`. Absent/NOT_VISIBLE/NOT_SUPPORTED lines yield NO items; mounts listed
unsupported. Full runnable demo: the CP4 `poc/rule-engine/run.mts` (same engine shape); production tests in
`backend/src/modules/palmistry/__tests__`.

## No-LLM proof
`report.generateStandardReport` imports no AI provider; output `usedLLM:false`; test asserts it. Engine B has
zero network/AI imports (`engine.ts`/`rules.ts`/`report.ts`). Premium AI (Engine C) is a SEPARATE CP5C module.

## Expert-review checklist (prepare for 👁️; do not mark reviewed until done)
Per rule: (1) interpretation faithful to the cited chapter? (2) no health/intelligence/lifespan/guaranteed
claim? (3) correct traditional school? (4) exceptions/modifiers sound? (5) Western vs Indian kept separate?
(6) wording = association, not fact? On sign-off set `expertReviewStatus:"reviewed"` + reviewer id/date.

## Test results (exact, this checkpoint)
- Backend typecheck `tsc --noEmit`: **pass** (0 errors). Frontend typecheck: no errors in new `tracing.ts`.
- `palmistry.node-test.ts`: **11 pass / 0 fail**. `tracing.node-test.mts`: **5 pass / 0 fail**.
  `analysisResult.node-test.ts` (CP2 regression): **5 pass / 0 fail**. **Consolidated 21 pass / 0 fail.**
- CP1 golden gate `run-prod.mts`: **PASS** (no astrology regression). CP4 PoC tests remain green.
- Not run this turn (documented): full backend DB-backed suite (needs disposable Postgres; runs in backend-ci),
  full frontend Vite build, real-image benchmark (blocked — no consented images).

## Remaining blockers
⚖️ palm-line-reader training-data provenance (legal) → auto-detection blocked; real-image benchmark (needs
consented images from team); 👁️ expert rule review; Benham heart-line verbatim verification; P1/P2 extraction.

## Requirements for our team
(1) Legal review of palm-line-reader training-data provenance (or decide to commission a consented dataset).
(2) Collect the consented pilot image set per the protocol above. (3) Engage a palmistry practitioner for rule
review. (4) Approve enabling automatic detection only after ⚖️ + benchmark pass.

## CP5C premium AI plan (after CP5A/CP5B review)
Backend Engine C: input = validated observation + provenance + matched rules + standard report + source
metadata + unsupported/limitations + language. Reuse `analysisResult.ts` guards (`assertAuthoritativePreserved`
on observation fields; `textMentionsForbidden` seeded with NOT_VISIBLE/NOT_SUPPORTED line names). Structured
in/out contract; server-side premium authorization; existing wallet settlement AFTER output validation;
standard report survives AI failure (CP2 release pattern); no RAG. No AI in the standard path.

## CP6 integration plan
Rewire `PalmReading.tsx` to the new pipeline (Engine A observation → backend validate → Engine B report →
optional Engine C premium); add camera/upload/quality-gate/overlay/tracing-UI/explicit-dominance-input;
privacy (browser-local, consent, EXIF strip, retention); billing reuse (no charge for rejected/failed/mock/
sub-minimum; exactly-once); remove the template-line display; full regression + release gate; flag stays OFF
until the release-readiness criteria (§24) pass.

## CP3 reconciliation (resolve contradictions, directive §16)
Superseded by the approved line-first architecture: (a) CP3 §05/§07 "staged release = hand-shape + illustrative
lines" is **downgraded** — hand-shape-only is explicitly NOT an acceptable product (Decision 1); the shippable
interim is **line analysis via user-assisted tracing** (not hand-shape-only, not template lines). (b) Any CP3
note implying template lines could be shown as detected is void (§4.1). (c) Python CV service remains rejected.
(d) Primary customer workflow = auto-detect → confirm/correct → tracing fallback (not tracing-first).
