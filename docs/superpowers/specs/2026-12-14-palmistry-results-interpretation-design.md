# Palmistry results — show only detected lines + real interpretation after auto-detection

**Date:** 2026-12-14
**Status:** Awaiting approval
**Area:** Palmistry standard-report workflow (frontend-driven; zero backend engine changes)

## Intent and why

After auto-detection, the results screen today (a) lists all four principal
lines whether or not they were found, and (b) shows an essentially empty
"Traditional insights" interpretation. Both read as broken. We want the UI to
surface only the lines that were actually detected, and to produce a real,
source-traceable interpretation from an auto-detected palm — without reversing
the project's deliberate zero-LLM, evidence-gated design.

## The core constraint (discovered during recon)

Interpretation is **not** empty because characteristics are missing. It is empty
because the auto-detector caps its `confidence` **below 0.6 by design**
(`creaseDetector.ts` — "held <0.6 until validated"), and the rule engine's
`isDefinitiveEvidence` (`observation.ts:212`, `engine.ts`) refuses to fire any
rule for an `AUTOMATICALLY_DETECTED` line below `DEFAULT_MIN_CONFIDENCE = 0.6`.
This is intentional: the engine will not produce "definitive interpretations"
from unvalidated CV. The directive's sanctioned escape hatch is **explicit user
confirmation** (manual tracing already uses this, via `USER_TRACED`).

Therefore: to interpret an auto-detected line we must turn it into *definitive
evidence* through an explicit user confirmation — not by lowering the gate.

## Goals

- Results UI (detected screen + final report line list) shows only lines with
  status `DETECTED` or `UNCERTAIN`; never `NOT_OBSERVED`/`NOT_VISIBLE` filler.
- The old "all four lines" rendering is preserved but commented out, with a note,
  so it can be restored later.
- Accepting the auto-detected lines yields a genuine rule-engine interpretation.
- No change to the rule engine, the confidence gate, the backend route, or the
  `usedLLM: false` guarantee.

## Non-goals / anti-goals

- **No LLM in this phase.** The AI-narrative layer is explicitly deferred (see
  Future). Shipping anything that sets `usedLLM: true` or re-opens the retired,
  billing-entangled AI reading routes is a failure.
- Not lowering the 0.6 confidence gate or weakening `isDefinitiveEvidence`.
- Not promoting `UNCERTAIN` lines (typically life/fate, which the detector
  cannot resolve reliably) — they stay shown but uninterpreted; "Adjust lines"
  remains their path to interpretation.

## Approaches considered

1. **Derive characteristics + feed engine (naïve).** Rejected on its own: the
   confidence gate still blocks every auto-detected line, so interpretation stays
   empty. Characteristics alone are not enough.
2. **Lower the confidence threshold for auto-detection.** Rejected: reverses a
   deliberate safety decision and the directive's evidence gating.
3. **Promote-on-accept (chosen).** Treat the user clicking **Generate** on the
   detected screen as the explicit confirmation of the DETECTED lines. On that
   action, for each DETECTED line: derive `length`/`shape`/`direction` from its
   path with the existing `measureTrace`, set provenance to `USER_CONFIRMED`,
   and drop the now-forbidden `confidence`. The line becomes definitive evidence,
   so the unchanged engine interprets it. One click, lowest friction (chosen over
   a per-line confirm UI).

## How it will be built (decided)

### Part A — show only detected lines

- **`PalmReading.tsx`, `detected` stage (~L518-550):** the `ids.map(...)` status
  list renders only ids whose `lines[id]?.status` is `DETECTED` or `UNCERTAIN`.
  The current full-four-line `<ul>` is wrapped in a block comment with a
  `// Previous behavior: listed all four lines regardless of detection …` note.
- **`PalmStandardReport.tsx` lines section (~L60-85):** iterate only lines that
  exist in `observation.lines` with status `DETECTED`/`UNCERTAIN` instead of the
  full `PALM_LINES` loop; comment out the old loop with the same note. The palm
  overlay (`paths`) is unaffected — it already keys off present paths.

### Part B — promote-on-accept + enrichment

- In `PalmReading.tsx` `generateReport()`, before `validateObservation`, map
  `lines` through a new helper (new file, e.g.
  `frontend/src/lib/palmAnalysis/promoteDetected.ts`):
  - For each line with `status === "DETECTED"` and
    `provenance === "AUTOMATICALLY_DETECTED"` and a valid `path`:
    run `measureTrace(path, geometry.palmWidthToLengthRatio)`; attach
    `characteristics: { length, shape, direction? }` (direction only for `head`,
    mirroring `traceToObservation`); set `provenance: "USER_CONFIRMED"`; remove
    `confidence`. Guard `measureTrace` in try/catch — on throw, leave the line as
    detected-but-unenriched (no promotion) rather than failing the report.
  - `UNCERTAIN`/other lines pass through unchanged.
- The promoted observation flows through the existing route unchanged; the engine
  fires length/shape/direction rules and the report renders real sections.
- Honesty note: `measureTrace` yields `length`/`shape`/`direction` only. Rules
  needing confirmed discrete facts (heart `terminationRegion`, head
  `originWithLife`, etc.) still won't fire from auto-detection — that's correct;
  those require the manual Adjust step. Interpretation will be partial but real.

### i18n

- Reuse existing keys. If the detected-screen empty state needs wording tweaks,
  adjust existing `palm.standard.*` keys across locales; no new user-facing
  concepts are expected. Any new key added in `en.json` gets a fallback via
  `defaultValue` so other locales don't break.

## Left to the builder

- Exact styling of the trimmed list (spacing when 1-2 rows instead of 4).
- Whether to show `UNCERTAIN` rows with a distinct "needs confirmation" affordance
  or just a muted status — builder's call, keep consistent with current styles.

## Future (phase 2, not now)

Optional AI-narrative layer **on top of** the finished deterministic report: a
separate, clearly-labeled, opt-in endpoint that takes the already-generated
`StandardReport` and rewrites it as prose. Must be isolated from the
`usedLLM: false` standard report, cost-gated, and routed through its own gate —
a distinct project that comes back through design + the billing/safety review.

## Verification

- Unit: `promoteDetected` — DETECTED→USER_CONFIRMED with characteristics and no
  confidence; UNCERTAIN untouched; malformed path → left unenriched.
- Existing palmistry node tests + frontend `e2e/palmistry.spec.ts` stay green.
- Manual: run the local preview, upload a palm, confirm (a) only detected lines
  listed, (b) report shows non-empty traditional insights, (c) `usedLLM` still
  false.
