# Palmistry AI Narrative Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an opt-in, coin-billed AI endpoint that rewrites the deterministic palm report as readable prose, grounded server-side so it can only rephrase rules the engine produced.

**Architecture:** New `POST /api/palm-reading/ai-narrative` behind the existing fail-closed palmistry preview gate. The client sends the validated observation; the server re-runs `generateStandardReport`, builds a grounded prompt, calls OpenRouter via the existing i18n helper, and bills coins with the reserve/settle/release pattern. A `GET …/price` read lets the report UI show the coin cost; the inline cost-labeled button charges on click. The free `/standard-report` is untouched.

**Tech Stack:** Node/Express/TypeScript, Prisma (ToolPrice/wallet), OpenRouter, React + Vitest, react-i18next.

**Spec:** `docs/superpowers/specs/2026-12-14-palmistry-ai-narrative-design.md`

## Global Constraints

- **Do not modify `/standard-report`** or the frontend `usedLLM !== false` guard. The AI layer is a separate endpoint; its response is `usedLLM: true`.
- **Server-side grounding:** the AI prompt is built from `generateStandardReport(observation)` computed on the server, never from client-supplied report text.
- **Safety leash (prompt):** use ONLY the given report items; possibility phrasing ("may", "tends to"); no health, lifespan, medical, or guaranteed-future claims; honor the report's own limitations.
- **Never charge for a non-result:** missing `OPENROUTER_API_KEY` → 503; provider/parse failure → `releaseToolExecution(... "RELEASED")` + 502. Only `settleToolExecution` after a parsed, valid narrative.
- **Billing is idempotent on the `Idempotency-Key` header** via `getExecutionId(req)`; `alreadySettled` returns the stored payload without re-calling the provider.
- **`skip: true` (no active `ToolPrice`) runs free** — a safety fallback, not the product default. 1 coin = 100 subunits = 100 paise.
- Tool key id must match its `aiFeatureCost` OPERATIONS id (`palm.narrative`) so price/cost reports join on one key.
- Gate every new route with `localPreviewOnly` + `auth("USER")` + a rate limiter, exactly like `/standard-report`.
- New user-facing i18n strings go in `en.json` with `defaultValue` fallbacks so other locales don't break.

## Review Focus

- **Replay with the same Idempotency-Key** (double-click / retry): must return the first result and charge exactly once. → Task 3 integration test.
- **Provider down or returns non-JSON / wrong-shape:** release the hold (wallet unchanged) and 502, never a half-charged or canned "reading". → Tasks 2 + 3 tests.
- **Insufficient coin balance on a priced tool:** 403, nothing charged, UI routes to recharge. → Task 3 test + Task 4 test.
- **Client tries to smuggle claims via the observation** (e.g. bogus characteristics): the server report only reflects validated observation + real rules, so the prompt can't contain client free-text. → Task 2 test (prompt built only from report fields).
- **Admin toggles the feature off / price inactive:** feature off → 503; no active price → runs free (`skip`) and does not debit. → Task 3 tests.

---

### Task 1: Register the tool (key, cost op, metering)

**Files:**
- Modify: `backend/src/modules/payment/toolKeys.ts`
- Modify: `backend/src/modules/admin/aiFeatureCost.ts` (OPERATIONS array)
- Modify: `backend/src/config/toolMeters.ts` (`palm-reading` entry)
- Test: `backend/src/config/__tests__/toolMeters.palmNarrative.node-test.ts`

**Interfaces:**
- Produces: `TOOL_KEYS.PALM_NARRATIVE = "palm.narrative"`; an OPERATIONS entry `{ id: "palm.narrative", feature: "palm-reading", label: "Palm AI Reading", operation: "AI narrative over the deterministic palm report" }`; a metered route `POST /api/palm-reading/ai-narrative` under key `palm-reading`.

- [ ] **Step 1: Write the failing test**

```ts
import { test } from "node:test"; import assert from "node:assert/strict";
import { matchMetered } from "../toolMeters.js";
import { TOOL_KEYS } from "../../modules/payment/toolKeys.js";
import { OPERATIONS } from "../../modules/admin/aiFeatureCost.js";

test("palm AI narrative is registered as a billable tool and metered route", () => {
  assert.equal(TOOL_KEYS.PALM_NARRATIVE, "palm.narrative");
  assert.ok(OPERATIONS.some((o) => o.id === "palm.narrative"), "cost registry has the key for admin pricing + joins");
  assert.ok(matchMetered("palm-reading", "POST", "/api/palm-reading/ai-narrative"));
});
```

- [ ] **Step 2: Run it — Expected: FAIL** (`npx tsx --test src/config/__tests__/toolMeters.palmNarrative.node-test.ts`), unknown `PALM_NARRATIVE`.
- [ ] **Step 3: Add the three registrations.** `PALM_NARRATIVE: "palm.narrative"` in `TOOL_KEYS`; the OPERATIONS entry (shape per Interfaces, matching the existing entry fields); a `{ method: "POST", path: /^\/api\/palm-reading\/ai-narrative$/, label: "POST /api/palm-reading/ai-narrative" }` row in `METERED["palm-reading"]`.
- [ ] **Step 4: Run it — Expected: PASS.**
- [ ] **Step 5: Commit** `feat(palm): register palm.narrative billable tool + metered route`.

---

### Task 2: Grounded prompt builder + response validator (pure)

**Files:**
- Create: `backend/src/modules/palmistry/narrative.ts`
- Test: `backend/src/modules/palmistry/__tests__/narrative.node-test.ts`

**Interfaces:**
- Consumes: `StandardReport` from `./report.js`.
- Produces:
  - `buildNarrativePrompt(report: StandardReport): string`
  - `parseNarrative(raw: string): { ok: true; value: PalmNarrative } | { ok: false }` where
    `PalmNarrative = { overview: string; sections: { title: string; body: string }[]; closing: string }`.

- [ ] **Step 1: Write the failing tests**

```ts
// grounded: prompt contains each report item's text + the limitations + the safety leash,
// and contains NO field the report didn't carry.
test("buildNarrativePrompt is grounded in the report", () => {
  const report = fakeReport([{ text: "A clearly etched head line suggests focus." }], ["Life Line gives no health info."]);
  const p = buildNarrativePrompt(report);
  assert.ok(p.includes("A clearly etched head line suggests focus."));
  assert.ok(p.includes("Life Line gives no health info."));
  assert.match(p, /ONLY/); assert.match(p, /may|possibility/i); assert.match(p, /not (a )?guarantee|lifespan|health/i);
});
test("parseNarrative accepts the fixed shape and strips code fences", () => {
  const good = "```json\\n" + JSON.stringify({ overview: "o", sections: [{ title: "t", body: "b" }], closing: "c" }) + "\\n```";
  const r = parseNarrative(good); assert.ok(r.ok && r.value.sections[0].title === "t");
});
test("parseNarrative rejects wrong shape", () => {
  assert.equal(parseNarrative("not json").ok, false);
  assert.equal(parseNarrative(JSON.stringify({ overview: "o" })).ok, false); // missing sections/closing
});
```

- [ ] **Step 2: Run it — Expected: FAIL** (module missing).
- [ ] **Step 3: Implement `buildNarrativePrompt` and `parseNarrative`** in `narrative.ts`. Prompt pins the exact output JSON shape and the safety instructions; iterate `report.sections[].items[].text` + `report.limitations` into the prompt. `parseNarrative` strips ```` ```json ```` fences, `JSON.parse`, and validates the three fields and the `sections` array shape; returns `{ ok: false }` on any miss.
- [ ] **Step 4: Run it — Expected: PASS.**
- [ ] **Step 5: Commit** `feat(palm): grounded AI-narrative prompt builder + response validator`.

---

### Task 3: The endpoints (price read + billed narrative POST)

**Files:**
- Modify: `backend/src/routes/palmReadingRoutes.ts`
- Test: `backend/src/modules/palmistry/__tests__/aiNarrativeApi.node-test.ts` (DB-backed integration; skips without `TEST_DATABASE_URL`)

**Interfaces:**
- Consumes: `TOOL_KEYS.PALM_NARRATIVE` (Task 1); `buildNarrativePrompt`, `parseNarrative` (Task 2); `validateObservation`, `generateStandardReport`; `getExecutionId`, `getActiveToolPrice`, `reserveToolExecution`, `settleToolExecution`, `releaseToolExecution`; `getOrCreateWallet`; `generateInLanguage`, `requestLanguage`, `tokenBudget`, `languageRule`.
- Produces:
  - `GET /api/palm-reading/ai-narrative/price` → `{ success: true, data: { priced: boolean; coins: number | null; walletCoins: number; canAfford: boolean } }`.
  - `POST /api/palm-reading/ai-narrative` → `{ success: true, data: { usedLLM: true; narrative: PalmNarrative } }`.

Both behind `localPreviewOnly` + feature gate + `auth("USER")` + rate limiter; POST also `limitObservationBody` + `express.json` + observation validation, mirroring `/standard-report`.

- [ ] **Step 1: Write the failing tests** (node:test integration file, same harness as `standardReportApi.node-test.ts` — spawn the real server with `PALMISTRY_LOCAL_PREVIEW=1`; `{ skip }` when no local DB). Cover:

```
- POST anon → 401 (route mounted, auth required)
- POST bad observation (authed) → 400
- GET /price (authed, no active price) → 200 { priced:false, coins:null, canAfford:true }
- POST (authed, no active price = skip, OPENROUTER_API_KEY="fake") → 502 (provider fails) and wallet unchanged
- With an ACTIVE ToolPrice + topped wallet + stubbed provider (PALM_NARRATIVE_STUB=1):
    POST → 200, data.usedLLM===true, wallet debited by exactly the price;
    POST replay with the SAME Idempotency-Key → 200 same payload, wallet NOT debited again;
    GET /price → { priced:true, coins:<n>, canAfford:true }
- With an active price + EMPTY wallet → POST → 403, wallet unchanged
- Feature disabled (platformSetting) → 503
```

Helpers to add in the test: set a `ToolPrice` row (`prisma.toolPrice.upsert`), credit the wallet, and read `getWalletSummary` balance. The provider stub is a narrow, documented test seam (next step).

- [ ] **Step 2: Run it — Expected: FAIL / SKIP.** Locally it SKIPS (no `TEST_DATABASE_URL`); where a DB is present it fails (routes missing). Record which you saw.
- [ ] **Step 3: Implement both handlers** in `palmReadingRoutes.ts`.
  - `GET /price`: `getActiveToolPrice(PALM_NARRATIVE)` + `getOrCreateWallet(userId)`; `coins = price ? price.coinPriceSubunits/100 : null`; `walletCoins = wallet.balancePaise/100`; `canAfford = !price || wallet.balancePaise >= price.coinPriceSubunits`.
  - `POST`: validate observation → `reserveToolExecution` (return stored payload if `alreadySettled`) → if no API key, release-if-not-skip + 503 → `generateStandardReport(obs)` → `buildNarrativePrompt` → provider call via `generateInLanguage` (gated by `PALM_NARRATIVE_STUB` env: when set, return a canned valid JSON instead of calling OpenRouter — the documented test seam) → `parseNarrative`; on failure release + 502; on success `settleToolExecution(id, { usedLLM:true, narrative })` (if not skip) and return it. Insufficient balance surfaces as the `reserveToolExecution` 403 (`ApiError`), mapped to `{ success:false }` 403.
- [ ] **Step 4: Run it — Expected: PASS** where a DB is available; SKIP locally. Also run `npx tsc --noEmit` (backend) — Expected: clean.
- [ ] **Step 5: Commit** `feat(palm): coin-billed AI-narrative endpoint + price read`.

---

### Task 4: Report UI — cost-labeled inline button + AI block

**Files:**
- Modify: `frontend/src/components/palm/PalmStandardReport.tsx`
- Create: `frontend/src/components/palm/useAiNarrative.ts` (hook: price read + generate + state)
- Modify: `frontend/src/i18n/locales/en.json` (new `palm.standard.ai.*` keys)
- Test: `frontend/src/components/palm/__tests__/PalmStandardReport.aiNarrative.test.tsx`

**Interfaces:**
- Consumes: the two endpoints from Task 3; existing `authedFetch`, `AUTH_API_BASE_URL`, and the wallet `RechargeModal` (`features/wallet/components/RechargeModal`).
- Produces: `useAiNarrative(observation)` → `{ price, narrative, loading, error, generate() }`; a cost-labeled button + rendered AI block in the report.

- [ ] **Step 1: Write the failing test** (Vitest + Testing Library, `fetch` mocked):

```
- renders the button labeled with the coin cost from GET /price (e.g. "Generate AI reading · 5 coins")
- clicking it POSTs to /ai-narrative and renders the returned overview + section titles in an AI block
- a 403 response opens the RechargeModal (assert its visible marker) and renders no AI block
- a 502 response shows a retry error and no AI block
```

- [ ] **Step 2: Run it — Expected: FAIL** (`cd frontend && npx vitest run src/components/palm/__tests__/PalmStandardReport.aiNarrative.test.tsx`), hook/button missing.
- [ ] **Step 3: Implement `useAiNarrative` + wire the button/AI block** into `PalmStandardReport` below the deterministic sections. Button label uses the price read (`· {coins} coins`, or `· free` when `priced:false`); a helper line states coins will be consumed. Charge on click (no modal) with a fresh `Idempotency-Key` (`crypto.randomUUID()`); render `narrative` in a clearly-labeled block with the limitations footer; on 403 open `RechargeModal`; map 503/502/429 to messages. Add the `palm.standard.ai.*` i18n keys (button, cost line, block title, errors) with `defaultValue`s.
- [ ] **Step 4: Run it — Expected: PASS.** Also `npx tsc --noEmit` — clean.
- [ ] **Step 5: Commit** `feat(palm): opt-in coin-billed AI reading on the report`.

---

### Task 5: End-to-end verification

**Files:** none unless a defect surfaces. Optionally extend the run skill driver to exercise the AI button.

- [ ] **Step 1: Backend palmistry + billing tests green where a DB exists; locally confirm the unit tests pass:** `cd backend && npx tsx --test src/modules/palmistry/__tests__/narrative.node-test.ts src/config/__tests__/toolMeters.palmNarrative.node-test.ts`. Expected: PASS. The DB-backed `aiNarrativeApi` test SKIPS locally — note that.
- [ ] **Step 2: Drive it in the browser** via `.claude/skills/run-palm-reading/driver.mjs`, extended to: intercept `GET …/price` (return a priced response) and `POST …/ai-narrative` (return a canned narrative), click the cost-labeled button, screenshot the rendered AI block. Confirm the standard report still shows `usedLLM:false` and the AI block is clearly labeled. **Look at the screenshot.**
- [ ] **Step 3: Confirm the money path reasoning** against Task 3's integration assertions (settle-once, release-on-failure, 403-on-empty) — record that they pass in a DB environment, or that they were run.

---

## Self-Review Notes

- **Spec coverage:** separate endpoint + grounding → Tasks 2,3; coin billing + skip fallback → Tasks 1,3; price read + cost-labeled inline button + recharge → Tasks 3,4; safety leash → Task 2; never-charge-on-failure → Task 3; `/standard-report` untouched → Global Constraints + Task 5. ✓
- **Type consistency:** `PalmNarrative`, `buildNarrativePrompt`, `parseNarrative` defined in Task 2 and consumed verbatim in Tasks 3–4; `/price` payload shape defined in Task 3 and consumed in Task 4. ✓
- **Review Focus:** all five mapped (idempotent replay, provider failure, insufficient balance, no client free-text in prompt, feature-off/unpriced). ✓
- **Proportion:** four implementation tasks over a multi-surface feature (billing + LLM + UI); steps carry signatures/assertions, not bodies. The one unavoidable test seam (`PALM_NARRATIVE_STUB`) is documented because the integration tests spawn a real server subprocess and can't inject a provider mock otherwise. ✓
