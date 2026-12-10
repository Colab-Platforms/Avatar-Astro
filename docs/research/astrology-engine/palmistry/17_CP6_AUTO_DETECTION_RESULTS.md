# 17 — ASTRO-CP6-AUTO-R: Automatic Detection Diagnosis, Fixes & Honest Status

Automatic Palmistry is NOT marked complete. Public Palmistry stays disabled. Private photos + overlays are
git-ignored. No premium AI. This records the diagnosis of the two customer-reported failures, the fixes applied,
before/after evidence on the actual photographs, and the honest remaining limitations.

## 0. What the customer saw (reproduced)
The supplied `test-images/` hold `right-hand.jpg` (Fire, 0.737), `left-hand.jpg` (**Water, 0.767**), `back-side.jpg`.
**`left-hand.jpg` reproduces Photo 2 exactly** (Water 0.77; Heart & Head "medium, curved, 0.76"; Life/Fate
uncertain; **0 interpretations**). Photo 1 (Air, 0.86) is **not in the repo** — I could not reproduce that exact
image, but its failure mode (Heart not observed / Head uncertain) matches `right-hand.jpg` and the same root causes.

## 1. Root cause of each failure (evidence, not assumption)
Captured by `frontend/_diag.mjs` running the REAL detector in a real browser on the real photos, then the REAL
backend engine (`validateObservation`→`matchRules`→`generateStandardReport`). No mocks.

**Failure 1 — zero interpretations even for DETECTED lines.** Two compounding causes:
- **(1a) Uncalibrated confidence below the evidence gate.** The detector emitted `confidence = (meanContrast·coverage)/18`,
  which for a genuinely DETECTED line is ~0.25–0.35. The engine's `isDefinitiveEvidence` requires an
  `AUTOMATICALLY_DETECTED` line to have `confidence ≥ 0.6` (`observation.ts:214`, `DEFAULT_MIN_CONFIDENCE`).
  So **every** auto-detected line was treated as non-definitive → no rule could fire. Measured on Photo 2:
  heart conf **0.286**, head **0.289** — both DETECTED, both rejected as evidence.
- **(1b) Rule-coverage gap.** Even definitive, Photo 2's head `{average, curved, across}` matched nothing:
  `head.direction.across` required `shape:"straight"` (head was curved); the heart needed a `terminationRegion`
  the detector does not produce.

**Failure 2 — Heart and Head both report relative length 0.76.** The DP corridor tracer returns a path spanning
the **entire corridor edge-to-edge** (heart `vSpan=[0.12,1.0]`, head `[0.081,0.95]`), not the real crease extent.
Both corridors have nearly identical width, so both measured ~0.76. **The length was the corridor width, not the
crease.** (Checked the directive's other hypotheses against the data: paths are not literally reused; normalization/
aspect are correct; it is not a rounding artifact; identities are not swapped — it is specifically corridor-span.)

**Life/Fate** are `AUTO_RELIABLE:false` by design → capped at UNCERTAIN (honest; longitudinal corridors compete).

## 2. Fixes applied
**Detector (`creaseDetector.ts`):**
- **Trim to crease extent** (`trimToCrease`): after the full-corridor DP trace, keep the longest contiguous span
  with real crease contrast (≥ ON, bridging short gaps). The emitted path — and therefore the measured LENGTH —
  now reflects the actual crease. A `spanFrac` floor (≥0.35 transverse / 0.3 longitudinal) rejects tiny fragments.
- **Calibrate confidence** (`calibratedConfidence`): map the detector's OWN accept decision onto the engine's
  existing contract — DETECTED ⇒ conf ≥ 0.6, UNCERTAIN ⇒ [0.35,0.6). This does **not** lower the engine threshold
  and does **not** accept more lines; it makes a genuinely-detected crease usable as evidence, uncertain stays out.

**Knowledge (`catalogueExpansion.ts`, Workstream D):**
- **+4 observable, source-grounded rules** on characteristics auto-detection/tracing can actually establish:
  `head.direction.across.practical` ([across] → practical cast of mind; straight is a strengthening modifier;
  supersedes the stricter across+straight "business" rule via `conflictsWith`), `head.length.long.observed`,
  `head.length.short.observed`, `heart.length.long.observed`. Grounded in *Language of the Hand* +
  *Practical Cheirosophy*; no termination/fork/region invented.
- **Predicate corrections (directive §D):**
  - `fate.origin.wrist` — the predicate establishes only a wrist origin, so it is re-grounded on Heron-Allen
    (wrist origin → self-built career, **no Saturn required**); Cheiro's "straight up to Saturn" is now a
    future-gated modifier, not asserted.
  - `head.origin.separated` — re-grounded on Heron's width-independent "early self-reliance" reading (the
    predicate cannot measure the gap width); the very-wide-gap nuance stays in its own separate rule.
- The four-element hand classification is **kept distinct** from Cheiro's seven types (no unsourced mapping).

## 3. Before / after (actual data, `left-hand.jpg` = Photo 2)
| Line | BEFORE status·conf·length | AFTER status·conf·vSpan | 
|---|---|---|
| heart | DETECTED · 0.286 · len "average" (corridor 0.12–1.0) | DETECTED · **0.735** · span [0.291,0.848] (trimmed) |
| head  | DETECTED · 0.289 · len "average", across (0.081–0.95) | DETECTED · **0.645** · [0.081,0.95] (full is real here) |
| **interpretations** | **0** | **1** (`head.direction.across.practical`) |

Both lines were non-definitive before (conf < 0.6) → **0** interpretations; now definitive and head produces a
source-grounded reading. Heart/head lengths no longer collide (heart trimmed, head genuinely spans the palm).
Overlays: `frontend/e2e/reports/diag/*.overlay.jpg` (git-ignored — they embed the private photos).

## 4. Catalogue statistics (programmatic, `catalogueStats()`)
total **82** · production **17** (was 13) · inactive-unsupported 64 · illustrative 1 · internalEligible 17 ·
**publicEligible 0** (expert review pending) · `validateCatalogue()` = `[]`.

## 5. Honest limitations & remaining blockers (acceptance NOT fully met)
**⚠️ The overlay shows the detector is not yet anatomically faithful.** On `left-hand.jpg`, the drawn heart/head
paths are short strokes clustered in the mid-palm and do NOT track the hand's real principal creases (the clear
heart crease under the fingers and the head line are largely missed); life/fate are vertical strokes that don't
follow real creases either. So while the DOWNSTREAM bugs are fixed (length, confidence, interpretation gating),
the UPSTREAM detection quality is still poor: the corridor tracer latches onto whatever valley is strongest in
each search band, which is often not the true line. **Accurate automatic observation is NOT achieved with the
current classical detector.** The one interpretation now produced rests on a head path that is only roughly
correct — honest, but not yet trustworthy for customers. This is the core remaining gap.

This is a **material improvement to the pipeline, not a solve of detection accuracy**:
- **Interpretation count is still low** (Photo 2: 1; `right-hand.jpg`: 0) because these specific hands are
  characteristic-sparse (average/short, curved, across) AND auto-detection cannot establish the richest readings —
  heart **termination region**, fate **origin/direction**, forks/branches. Those need either the user-confirmation
  fallback (already in the workflow) or harder CV.
- **The classical detector still misses some lines** (head on `right-hand.jpg` trims to a 0.19 fragment → honestly
  omitted). Workstream B's larger ideas (skeletonization, connected-component/graph path extraction, multi-candidate
  selection) were **scoped but not implemented** this round — the fixes here are targeted (trim, calibrate,
  span-gate), not a CV rewrite.
- **n is tiny.** No accuracy is claimed from 2 photos. A consented, internally-annotated set is needed for a real
  before/after accuracy benchmark.
- **Viable alternatives** if classical CV plateaus: a commercially-clear pretrained segmentation model (none found
  yet — see `13_`), or lean on user-assisted correction (the workflow already supports tracing on top of
  auto-detection, so it is not mandatory tracing).

## 6. Changed files
`frontend/src/lib/palmAnalysis/creaseDetector.ts` (trim + calibrate + diagnostic export + import-path fix),
`backend/src/modules/palmistry/catalogueExpansion.ts` (+4 rules, 2 predicate corrections),
`backend/src/modules/palmistry/__tests__/palmistry.node-test.ts` (4 AUTO-R regressions + 1 updated conflict test),
`frontend/_diag.mjs` (diagnostic harness), this doc. Diagnostic output + overlays under
`frontend/e2e/reports/diag/` (git-ignored).

## 7. Roadmap (next, approval-gated)
1. Detect heart **termination region** (Jupiter/between/Saturn) from the trimmed endpoint position → unlocks the
   richest, already-catalogued heart rules.
2. Fate **origin region** from the trimmed base endpoint → unlocks fate origin rules on auto-detection.
3. Workstream-B CV upgrade (skeleton + connected-components + multi-candidate selection) for lines the corridor
   tracer misses — evaluated against an internally-annotated set, not customers.
4. Keep the user-correction fallback as the reliability backstop; never mandatory.
