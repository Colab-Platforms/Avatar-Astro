# Palmistry — make the written reading the default, plain-language report

**Date:** 2026-12-14
**Status:** Awaiting approval
**Area:** Palmistry report UX (frontend-led; one backend prompt copy tweak)
**Follows:** `2026-12-14-palmistry-ai-narrative-design.md` (turns the opt-in AI reading into the default)

## Intent

One click on **"Generate standard report"** should produce the full reading — the deterministic
facts plus a plain-language written interpretation — and debit coins, with the cost disclosed up
front. The written reading should read like a normal interpretation (no "AI" framing), in easier
language. Remove the generic filler.

## Decisions (from brainstorming)

- **No/insufficient coins:** the free deterministic report (hand geometry, detected lines, sources)
  still renders; the written interpretation shows a "top up coins to unlock your full reading"
  prompt + recharge. Never a dead-end.
- **Presentation:** the written prose IS the interpretation (no "AI reading" label). The terse
  sourced rule list is removed from the main flow; source **books** stay in the existing collapsible
  "Sources" area, so it's still traceable.

## Goals

- Clicking Generate: render the deterministic report, then automatically generate and show the
  written interpretation, charging coins once (the up-front notice is the consent — no second click).
- `/palm-reading` landing shows, up front, that generating consumes coins from the wallet.
- The interpretation reads in plain, everyday language.
- Drop the static "Reflect on your reading" section.
- Insufficient balance → free parts render + a recharge prompt for the written reading.

## Non-goals / anti-goals

- No new endpoints. Reuse `/standard-report` (free, `usedLLM:false`) + `/ai-narrative` (paid). Two
  calls on one click keeps the free report's zero-LLM guarantee intact.
- Don't charge twice, and don't charge when the written reading can't be produced (existing
  reserve/settle/release already guarantees this).
- Don't auto-charge a user who can't afford it — show the top-up prompt instead of calling generate.

## How it will be built (decided)

### Flow / billing (frontend)
- The written reading auto-generates when the report screen mounts, via the existing
  `useAiNarrative` hook: if `price.priced && !price.canAfford`, **don't** call generate — show the
  top-up prompt; otherwise call `generate()` once (guarded so it fires a single time).
- Consent is the landing-page notice; no confirm dialog (per the earlier "charge on click" choice).

### Landing notice (`PalmReading.tsx`, landing stage)
- A short line near the upload/camera actions: the reading uses AI and consumes coins from the
  wallet. Generic wording (the exact coin count needs auth + the price read, which isn't available
  to a signed-out visitor); the exact count still shows at the report step.

### Report presentation (`PalmStandardReport.tsx`)
- Remove the **"AI reading"** heading/intro/footer framing. The prose renders under a neutral
  heading (e.g. "Your reading") as the primary interpretation.
- Remove the rendered terse **"Traditional interpretations"** rule list; keep the existing
  "Sources and limitations" collapsible (book list) for traceability.
- Remove the **"Reflect on your reading"** section (`palm.standard.guidance*`).
- Keep **Hand geometry** and **Major palm lines** (free deterministic facts).
- Loading state while the reading generates; top-up prompt + `RechargeModal` when unaffordable;
  retry on provider error.

### Plainer language (`backend/.../narrative.ts`)
- Tighten the prompt: short, everyday sentences; avoid jargon; explain each point simply. Keep the
  existing grounding + safety leash unchanged.

## Left to the builder
- Exact neutral heading + landing copy (within the above).
- Whether to keep a one-line "based on traditional palmistry sources" note under the prose (builder's
  call; sources remain in the collapsible regardless).

## Verification
- Frontend tests: auto-generate fires once on mount when affordable; unaffordable → top-up prompt and
  no charge call; provider error → retry; no "AI reading"/"Reflect on your reading" text remains.
- Manual via the run-palm-reading skill (extended): one Generate click shows the report + the written
  reading in plain language; `/standard-report` still `usedLLM:false`; landing shows the coin notice.
