# Palmistry Reading-as-Default Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the written interpretation the default output of "Generate standard report" — auto-generated on one click, plain-language, no "AI" framing — while keeping a free deterministic baseline when coins are short.

**Architecture:** Frontend-led. The report screen auto-triggers the existing `/ai-narrative` call (via `useAiNarrative`) when the user can afford it; the free `/standard-report` is unchanged. The written prose replaces the terse rule list as the interpretation; sources stay in the existing collapsible. One backend prompt-copy tweak for plainer language.

**Tech Stack:** React + Vitest, react-i18next; Node/Express (prompt only).

**Spec:** `docs/superpowers/specs/2026-12-14-palmistry-reading-as-default-design.md`

## Global Constraints

- **No new endpoints; `/standard-report` untouched** (stays `usedLLM:false`). Reuse `/ai-narrative` + `/price`.
- **Auto-generate fires at most once** per report mount, and **only when affordable**: if `price.priced && !price.canAfford`, do NOT call generate — show the top-up prompt.
- **Consent is the landing-page coin notice**; no confirm dialog (per the prior "charge on click" decision).
- **Remove** the "AI reading" heading/intro/footer, the terse "Traditional interpretations" rule list, and the "Reflect on your reading" section. Keep Hand geometry, Major palm lines, and the "Sources and limitations" collapsible.
- Written prose renders under a neutral heading ("Your reading") — never labeled AI.
- New/changed i18n strings go in `en.json` with `defaultValue` fallbacks.

## Review Focus

- **Re-render / React StrictMode double-invoke:** auto-generate must not fire twice and must not double-charge. → Task 2 test (asserts exactly one narrative POST).
- **Price read fails (best-effort):** affordability unknown → still allow generate (the POST's 403 is the real gate), don't hard-block. → Task 2 test.
- **Insufficient balance:** free report still renders; top-up prompt shown; no narrative POST issued. → Task 2 test.
- **Provider error after auto-generate:** show a retry affordance, not a blank interpretation. → Task 2 test.
- **Signed-out visitor on the landing page:** the coin notice still renders (it must not depend on the authed price read). → Task 3 test.

---

### Task 1: Plain-language narrative prompt

**Files:**
- Modify: `backend/src/modules/palmistry/narrative.ts` (`buildNarrativePrompt`)
- Test: `backend/src/modules/palmistry/__tests__/narrative.node-test.ts` (add one case)

**Interfaces:**
- Unchanged signatures (`buildNarrativePrompt`, `parseNarrative`, `narrativeStubAllowed`, `PalmNarrative`).

- [ ] **Step 1: Add a failing test** asserting the prompt instructs plain language:

```ts
test("buildNarrativePrompt asks for plain, everyday language", () => {
  const p = buildNarrativePrompt(fakeReport(["A clearly etched head line suggests focus."], []));
  assert.match(p, /simple|everyday|plain|short sentences|avoid jargon/i);
});
```

- [ ] **Step 2: Run it — Expected: FAIL** (`cd backend && npx tsx --test src/modules/palmistry/__tests__/narrative.node-test.ts`).
- [ ] **Step 3: Add a plain-language instruction** to the RULES block of `buildNarrativePrompt` (e.g. "Write in simple, everyday language — short sentences, no jargon; explain each point plainly."). Keep the grounding + safety leash lines unchanged.
- [ ] **Step 4: Run it — Expected: PASS** (all cases in the file).
- [ ] **Step 5: Commit** `feat(palm): plainer-language AI-narrative prompt`.

---

### Task 2: Report auto-generates the plain reading (no AI framing)

**Files:**
- Modify: `frontend/src/components/palm/useAiNarrative.ts`
- Modify: `frontend/src/components/palm/PalmStandardReport.tsx`
- Modify: `frontend/src/i18n/locales/en.json` (`palm.standard` block)
- Test: `frontend/src/components/palm/__tests__/PalmStandardReport.aiNarrative.test.tsx` (rewrite for auto-generate)

**Interfaces:**
- Consumes: `/ai-narrative/price` + `/ai-narrative` (unchanged); `RechargeModal`.
- Produces: `useAiNarrative(observation)` returns the existing fields plus `blockedNoCoins: boolean` (true once the price read shows `priced && !canAfford`). It auto-calls `generate()` exactly once when the price read resolves affordable (or when the price read fails/returns unpriced); it never auto-calls when `blockedNoCoins`.

- [ ] **Step 1: Rewrite the test file** for the new behavior (fetch mocked; `authedFetch` call for `/price` first, `/ai-narrative` second):

```
- auto-renders the reading on mount when affordable (no click): price → affordable, POST → narrative; findByText(overview) passes; the /ai-narrative POST was called exactly once.
- does NOT render the old button: queryByTestId("palm-ai-generate") is null.
- unaffordable (priced, canAfford:false): the recharge/top-up prompt (testid "palm-ai-topup") shows, authedFetch was NOT called for /ai-narrative (only /price).
- provider 502 after auto-generate: an error with a retry control (testid "palm-ai-retry") shows; no reading.
- no "Reflect on your reading" and no "AI reading" text is present in the output.
```

- [ ] **Step 2: Run it — Expected: FAIL** (`cd frontend && npx vitest run src/components/palm/__tests__/PalmStandardReport.aiNarrative.test.tsx`).
- [ ] **Step 3: Implement.**
  - `useAiNarrative`: add `blockedNoCoins` state; in the price effect, when the read resolves, set `blockedNoCoins = price.priced && !price.canAfford`; add an auto-generate effect (guarded by a `startedRef` so it runs once) that calls `generate()` unless `blockedNoCoins`. If the price read fails, leave `blockedNoCoins=false` and still auto-generate once.
  - `PalmStandardReport`: replace the whole AI `<section>` (the heading/intro/button/footer block) with: a neutral **"Your reading"** heading; while `ai.loading` a loading line; when `ai.narrative` the prose (overview, section bodies, closing) with NO AI label/footer; when `ai.blockedNoCoins` a top-up block (`data-testid="palm-ai-topup"`, states the coin cost, opens `RechargeModal`); when `ai.error` an error with a retry button (`data-testid="palm-ai-retry"` → `ai.generate()`). Remove the `report.sections.map` "Traditional interpretations" block and the "Reflect on your reading" section. Keep geometry, Major palm lines, and the Sources/limitations collapsible. Add/adjust `palm.standard.*` i18n keys (`yourReadingTitle`, `readingLoading`, `topUpToUnlock`, `retry`) with `defaultValue`s; drop reliance on the removed `ai.title/intro/footer/generate*` keys (leave them in en.json harmlessly or remove).
- [ ] **Step 4: Run it — Expected: PASS.** Then `npx tsc --noEmit` (frontend) — clean.
- [ ] **Step 5: Commit** `feat(palm): auto-generate the written reading as the default interpretation`.

---

### Task 3: Landing-page coin notice

**Files:**
- Modify: `frontend/src/pages/PalmReading.tsx` (landing stage)
- Modify: `frontend/src/i18n/locales/en.json`
- Test: `frontend/src/pages/__tests__/palmReadingLanding.test.tsx` (new)

**Interfaces:**
- Consumes: nothing new.
- Produces: a visible notice in the landing hero that generating uses AI and consumes wallet coins.

- [ ] **Step 1: Write the failing test** — render `PalmReading` (preview flag forced on, or render the landing section) and assert the coin-notice text is present. Mirror an existing page test's harness (router/i18n). If forcing the workflow gate is awkward, assert the notice via the `palm.standard.coinNotice` key rendered in the landing JSX.

```
- the /palm-reading landing shows a notice containing "coins" (the wallet-consumption disclosure), rendered for a signed-out visitor (no authed price read).
```

- [ ] **Step 2: Run it — Expected: FAIL.**
- [ ] **Step 3: Add the notice** near the upload/camera actions in the landing stage of `PalmReading.tsx`, using a new `palm.standard.coinNotice` key (`defaultValue`: "Generating your reading uses AI and consumes coins from your wallet."). Generic wording — no coin count (the exact count needs the authed price read and shows at the report step).
- [ ] **Step 4: Run it — Expected: PASS.** Then `npx tsc --noEmit` — clean.
- [ ] **Step 5: Commit** `feat(palm): disclose coin cost on the palm-reading landing`.

---

### Task 4: End-to-end verification

**Files:** none unless a defect surfaces.

- [ ] **Step 1: Backend + frontend unit tests green:** `cd backend && npx tsx --test src/modules/palmistry/__tests__/narrative.node-test.ts` and `cd frontend && npx vitest run src/components/palm/__tests__/PalmStandardReport.aiNarrative.test.tsx src/pages/__tests__/palmReadingLanding.test.tsx`. Expected: PASS.
- [ ] **Step 2: Drive it in the browser** via the run-palm-reading driver (extended to intercept `/price` affordable + `/ai-narrative`): one Generate click shows the report and the written reading **without** a second button, under "Your reading", with no "AI reading"/"Reflect" text; the landing shows the coin notice. **Look at the screenshots.** Confirm `/standard-report` still `usedLLM:false`.
- [ ] **Step 3: Confirm the unaffordable path** by intercepting `/price` with `canAfford:false`: the report renders, the top-up prompt shows, and no `/ai-narrative` POST is made.

---

## Self-Review Notes

- **Spec coverage:** auto-generate on Generate → Task 2; landing coin notice → Task 3; plain language → Task 1; remove AI framing / traditional list / Reflect → Task 2; unaffordable → free report + top-up → Task 2; sources collapsible kept → Task 2. ✓
- **Type consistency:** `blockedNoCoins` added in Task 2's hook and consumed in the same task's component; no cross-task type drift. ✓
- **Review Focus:** double-fire, price-read failure, insufficient balance, provider error, signed-out landing — all mapped to Task 2/3 tests. ✓
- **Proportion:** three small implementation tasks reshaping existing components; steps carry behavior + testids, not bodies. ✓
