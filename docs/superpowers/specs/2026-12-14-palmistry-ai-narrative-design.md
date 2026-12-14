# Palmistry AI narrative layer — design

**Date:** 2026-12-14
**Status:** Awaiting approval
**Area:** Palmistry — a NEW paid AI endpoint layered on top of the deterministic standard report
**Follows:** `2026-12-14-palmistry-results-interpretation-design.md` (this is its deferred "Phase 2")

## Intent and why

The deterministic standard report is accurate and traceable but terse. We want an optional,
richer, more readable **AI-written** interpretation on top of it — without weakening the
free report's zero-LLM guarantee or inventing claims beyond what the rules produced.

## Goals

- A new endpoint that takes the user's validated palm observation, re-computes the
  deterministic report server-side, and uses an LLM to rewrite it as warm, readable prose.
- The AI output is **strictly grounded** in the server-computed report: it may rephrase and
  connect the report's items, never introduce a line, characteristic, or claim the rules
  didn't make.
- Wired as a **paid coin tool** (reserve/settle/release): the AI call costs us money, so it
  debits the user's coin wallet. The report UI makes the cost explicit — a button/confirm
  that says how many coins it will consume and the current balance — and routes to top-up
  when the balance is short.
- Opt-in from the report UI; the free standard report is unchanged and still rendered first.

## Non-goals / anti-goals

- **Do not touch `/standard-report`.** It stays `usedLLM: false`; the frontend's
  `usedLLM !== false` rejection guard is unchanged. The AI layer is a separate endpoint.
- Do not let the client supply the report text the AI sees (prompt-injection / over-claim
  risk). The server regenerates the report from the validated observation.
- No health, lifespan, medical, or guaranteed-future claims; no fabrication beyond the
  report. Failure = any AI text asserting something the deterministic report did not.
- No new LLM provider or billing primitive — reuse what the repo already has.

## Constraints (from the codebase)

- LLM: OpenRouter, called through `utils/responseLanguage.ts` (`generateInLanguage`,
  `languageRule`, `tokenBudget`) so output respects the user's language; model from the
  existing `config/aiModels.ts`.
- Billing: `reserveToolExecution(userId, TOOL_KEYS.PALM_NARRATIVE, executionId)` →
  `settleToolExecution` on success / `releaseToolExecution("RELEASED")` on provider failure
  or no-AI, idempotent on the `Idempotency-Key` header (`getExecutionId`).
  `skip: true` (no active price) ⇒ run free, never settle/release.
- Gating: reuse the fail-closed palmistry preview gate (`palmPreviewAllowed`) + `auth("USER")`
  + a rate limiter, exactly like `/standard-report`.
- Never serve canned text as an AI reading, and never charge when the provider is down or
  unconfigured (mirror `nameAnalysisRoutes` `/narrative`: 503 when no API key, release + 502
  on provider/parse failure).

## Approaches considered

1. **Client sends the finished report; AI rewrites it.** Rejected: the browser could inject
   arbitrary "report" text into the prompt → unsafe/over-claiming output.
2. **Client sends the observation; server regenerates the report, then calls the AI
   (chosen).** The AI is grounded only in server-computed rules. Reuses `validateObservation`
   + `generateStandardReport` already on the route path. Slightly more server work; worth it.
3. **Fold AI into `/standard-report` behind a flag.** Rejected: breaks the `usedLLM:false`
   boundary and the frontend guard; conflates free and paid.

## How it will be built (decided)

### Backend

- **Tool key:** add `PALM_NARRATIVE` to `modules/payment/toolKeys.ts`.
- **Metering:** add the route to `config/toolMeters.ts` under `palm-reading`.
- **Route:** `POST /api/palm-reading/ai-narrative` in `routes/palmReadingRoutes.ts`,
  middleware order mirroring `/standard-report`: `localPreviewOnly`, `limitObservationBody`,
  rate limiter, `trackFeature`/`featureGate`, `auth("USER")`, `express.json`, observation
  validation. Handler:
  1. `validateObservation(req.body.observation)` → 400 on failure.
  2. `reserveToolExecution(userId, TOOL_KEYS.PALM_NARRATIVE, getExecutionId(req))`; if
     `alreadySettled`, return the stored payload.
  3. If no `OPENROUTER_API_KEY`: release (if not skip) and 503 — never canned.
  4. `generateStandardReport(observation)` server-side.
  5. Build a grounded prompt from that report (items, their sources, the report's
     limitations), with the name-analysis safety idiom: *use ONLY the given interpretations;
     possibility phrasing; no health/lifespan/guaranteed claims; respect the limitations.*
  6. `generateInLanguage(...)` → parse JSON → `settleToolExecution` (if not skip) → return.
     On provider/parse failure: release + 502.
- **Response shape:** `{ usedLLM: true, narrative: { overview, sections: [{ title, body }],
  closing } }` — a small fixed JSON contract the prompt pins, parsed and validated before
  settling.

### Price exposure (new, small)

The admin pricing route is superadmin-only and there is no user-facing price read today. Add
one so the UI can show the cost before charging:
- `GET /api/palm-reading/ai-narrative/price` (auth USER, behind the preview gate) →
  `{ priced: boolean, coins: number | null, walletCoins: number, canAfford: boolean }`,
  derived from `getActiveToolPrice(PALM_NARRATIVE)` (subunits ÷ 100) and the user's wallet.
  `priced:false` means no active price → the action runs free (preview).

### Frontend

- On `PalmStandardReport`, add an opt-in **"Generate AI reading"** action below the existing
  deterministic sections. On the report load (or button press) it reads the price endpoint and
  labels the button with the cost — e.g. **"Generate AI reading · 5 coins"** (or "· free" when
  unpriced) — and shows the wallet balance.
- **Inline charge on click (no confirm modal):** the cost-labeled button itself is the
  consent. Clicking it POSTs the `observation` (with a fresh `Idempotency-Key`) to
  `/ai-narrative` and charges immediately. A short helper line near the button states it will
  consume N coins from the wallet, so the cost is visible before the click.
- It shows a loading state and renders the returned prose in a clearly-labeled "AI reading"
  block that carries the same limitations footer. A disabled/"Top up" state shows instead when
  the balance is short (`canAfford:false` from the price read, and as a fallback the POST's
  403 opens the existing `RechargeModal`).
- Error handling mirrors the standard-report guards plus billing: 403 insufficient balance →
  open recharge; 503 → "not available" (and nothing charged); 502 → "try again"; 429 → rate
  limit.

### Pricing / testing

- `PALM_NARRATIVE` is a real priced tool: a superadmin sets its `coinPriceSubunits` and
  activates it via the existing admin pricing route (the starting coin price is a business
  decision set there, not hard-coded). The build ships the full paid path.
- **Testing:** with an active price, top up the test user's wallet with coins and exercise the
  real debit. The `skip` path (no active price) remains a safety fallback that runs free — so
  if pricing is ever misconfigured, users are not blocked, just not charged.

## Left to the builder

- Exact prompt wording within the safety constraints above.
- The precise JSON sub-shape for `sections` (titles) — keep it small and fixed so parsing is
  robust; reject/release on any shape mismatch.
- Whether the AI block replaces or sits beside the deterministic "Traditional
  interpretations" (default: sits beside/below it — keep the traceable rules visible).

## Verification

- Unit: the prompt builder is grounded (given a report with N items, the prompt contains
  those items and the limitations; contains the safety instructions).
- Route tests (mirroring `standardReportApi.node-test.ts`): 400 on bad observation; 503 with
  no API key (and nothing charged); `skip`-path (no price) returns AI output without billing;
  **priced path debits the wallet on success and the replay returns the stored payload without
  double-charging; insufficient balance → 403 and nothing charged; provider failure releases
  the reservation (no charge) and 502s.**
- Price endpoint test: returns coins + wallet balance + `canAfford`; `priced:false` when no
  active price.
- Manual (via the run-palm-reading skill, extended): with an active price and a topped-up test
  wallet, generate the standard report, confirm the coin cost, see the wallet debited and
  grounded prose rendered; confirm `/standard-report` still `usedLLM:false`.
