# 06 — AI Dependency Analysis (Phase F)

Classifies every component into the master-prompt categories and states where AI can be **eliminated**,
**reduced**, or **retained**. Categories: **A** deterministic math · **B** traditional rule engine ·
**C** knowledge retrieval · **D** computer vision · **E** AI-assisted interpretation (over verified data).

> **Starting point (from §01):** MyBhagya is *already* mostly AI-light. The calculations are deterministic;
> AI is mostly confined to interpretation with structured validation (Tarot, Horoscope). The work here is
> (1) close the **two** genuine "AI-does-calculation" leaks, (2) harden validation on the weak AI paths, and
> (3) keep AI where it genuinely adds value (phrasing, conversation).

---

## Feature-wise table

| Feature | Current calc | Current AI role | Category | AI verdict | Proposed replacement |
|---------|--------------|-----------------|----------|------------|----------------------|
| Janma Kundali | deterministic | interpretation prose | A+B→E | **Retain (E) only** | Keep calc; harden interp validation |
| Daily Horoscope (generic) | none (AI text) | generates whole reading | E (C optional) | **Reduce** | Curated template DB per sign, or AI phrasing over fixed theme; keep cache |
| Daily Horoscope (personalised) ➕ | — | — | A+B+E | **New** | Transit+dasha+Panchang (A/B) → AI phrasing (E) |
| **Compat — Ashtakoota** | deterministic 36-pt | interpretation | A+B→E | **Retain (E) only** | Keep calc; AI prose over scores |
| **Compat — Sun-sign "percentage"** (`chatgptService`) | **AI invents a %** | invents score+text | **A leak** | **ELIMINATE** | Remove, or replace % with a deterministic rule; route users to Ashtakoota |
| Palmistry | none (dormant) | — (would be AI vision) | D (+E) | **Decide scope** | CV metrics (D) + interpretation DB (C/E); never AI-measure silently |
| Gemstone | deterministic rules | explanation | B→E | **Retain (E) only** | Keep rule engine; AI explanation |
| Namank numerology | deterministic (FE) | legacy canned fallback | A | **Eliminate AI** | Fixed tables only; delete/stub legacy AI route |
| Baby Name | deterministic Panchang | — | A+C | **No AI for calc** | Fixed name/meaning DB (no AI meanings) |
| Vehicle Number | deterministic | — | A | **None needed** | Keep |
| Muhurat | deterministic rules | — | A+B | **None needed** | Keep; extend rules |
| Tarot | deterministic draw | interpretation of validated cards | B/C→E | **Retain (E) only** | Keep; add card-meaning DB + reversed |
| Know Your Karma (score) | deterministic symbolic | — | A | **None needed** | Keep |
| Karma/Guru chat | Panchang-grounded | conversation | C+E | **Retain (E)** | Upgrade to verified RAG |
| **Chart interpretation** (`chatgptService` birth chart) | deterministic chart in | AI prose, **402→mock fallback** | E (with **integrity leak**) | **Retain (E) + FIX** | Remove mock fallback; structured field validation; never settle mock as real |
| Bhavishya Marg ➕ | transit/dasha (available) | interpretation | A+B+E | **Reduce to E** | Compute events deterministically; AI phrasing only |
| Divya Shloka | catalog retrieval | select/explain | C+E | **Retain (E) + verify** | Fixed verse DB; AI never generates verses/refs |

## The genuine AI leaks to close (priority)
1. **Sun-sign "compatibility percentage"** (`services/chatgptService.ts generateCompatibilityAnalysis`,
   route `/api/interpretation` `interp.compat`): AI fabricates a numeric score with no deterministic basis.
   **Category-A violation.** → eliminate or replace with a transparent rule; steer to the real 36-pt Ashtakoota.
2. **Chart-interpretation mock fallback** (`generateHumanReadableInterpretation` 402→hardcoded text, settled
   as real per `interpretationController.ts:37-42`): not a calc leak but an **integrity leak** (mock served
   as genuine output). → remove the mock branch; fail loudly like Tarot/Horoscope do.

## Validation hardening (make the constraint real, not prompt-only)
- Adopt the **Tarot/Horoscope pattern everywhere**: deterministic server-side field extraction + all-or-
  nothing validation + **no invented fallback** + facts injected, never requested from the model.
- Chart chat / Guru: enforce `contradictsFacts` as a hard reject, and for scripture require every quote to
  resolve to a DB row (citation verification), else drop the claim.

## CP0-E — Full trace of the two AI integrity issues (reachability + billing)

Traced end-to-end on 2026-12-02 (read-only; **no production data accessed**). Billing mechanics confirmed
from `modules/payment/toolBilling.service.ts` + `prisma/schema/toolBilling.prisma`.

**Billing baseline (applies to both):** `ToolPrice.isActive` **defaults `false`** (schema line 12).
`reserveToolExecution` → `getActiveToolPrice` returns a price **only if a row exists AND `isActive=true`**;
otherwise it returns `{skip:true}` and the caller **proceeds with NO reservation and NO charge**. `toolKeys.ts`
states these interp keys are wired but "should stay inactive." So **unless an admin activated a price row,
no coins are reserved or charged** for either path today. On thrown errors, `releaseToolExecution("FAILED")`
releases any hold. (I cannot read Neon to see if a price row was activated — boundary — see "historical" below.)

### Issue 1 — AI sun-sign "compatibility percentage" (`chatgptService.generateCompatibilityAnalysis`)
- **Route:** `GET /api/interpretation/compatibility?sign1&sign2` (mounted, `interpretationRoutes.ts` → `interp.compat`).
- **Reachability:** **DEAD on the live frontend.** The only caller would be `useAICompatibility`
  (`hooks/useInterpretation.ts:106`), which **no component imports or invokes** (grep: definition only).
  The live Love Compatibility page (`/compatibility` → `features/kundali/GunaMilanPanel.tsx`) uses the
  **deterministic 36-pt Ashtakoota** via `/api/compatibility`. A separate `useApi.useCompatibility` →
  `/zodiac/compatibility` is also unused, and `/api/zodiac` has **no `/compatibility` handler** (only
  `/signs`, `/signs/:sign`) so it would 404 anyway.
- **Charge risk:** none today (price inactive → skip). If activated, it would bill for an AI-invented score.
- **Safe removal:** delete the route + `generateCompatibilityAnalysis` + unused hook. **No live feature
  depends on it** (deterministic Ashtakoota is untouched). Zero user-facing impact.

### Issue 2 — OpenRouter 402 → mock chart interpretation (`chatgptService.generateHumanReadableInterpretation`)
- **Route:** `POST /api/interpretation/birth-chart` (mounted → `interp.birth-chart`).
- **Reachability:** **LIVE.** Called by `useInterpretBirthChart` (`hooks/useInterpretation.ts:36`), used by
  `features/kundali/KundaliAiReading.tsx` (the "AI reading" shown over the deterministic Kundali).
- **The flaw:** on OpenRouter **HTTP 402** the function **returns hardcoded mock text** (`chatgptService.ts:108-129`)
  instead of throwing. Because it returns "successfully," `interpretationController.ts:43-45` **settles it as a
  real result** (`settleToolExecution(executionId, interpretation)`), and the comment at lines 37-42 admits
  the mock "is settled as if it were real AI output." The user is shown **fabricated generic text as a genuine
  reading.**
- **Charge risk:** today none (price inactive → skip, nothing stored). **Latent danger:** if `interp.birth-chart`
  pricing is ever activated *without first removing the mock branch*, users would be **charged for fabricated
  text**, and the mock would be stored as the settled `resultPayload` (served again on retry).
- **Failure handling otherwise:** real errors (non-402) throw → `releaseToolExecution("FAILED")` releases the
  hold (no charge). So **failed output is not charged**; only the **mock masquerades as success**.
- **Safe removal:** delete the 402 mock branch; let 402/any error throw so the controller releases the hold and
  the UI shows a real error (same pattern Tarot/Horoscope/chart-chat already use). The deterministic Kundali
  chart (`/api/birthchart`) and GunaMilan are untouched; only the AI prose layer changes behaviour on provider failure.

### Historical usage (read-only, cannot run here)
A read-only operator query on the (non-production-in-this-session) DB would reveal any past settlements:
`SELECT tool_key, status, created_at FROM tool_executions WHERE tool_key IN ('interp.birth-chart','interp.compat') AND status='SETTLED';`
**I did not and must not run this against Neon** (boundary). If the price rows were never activated, there
will be no rows (reserve skipped). Recommend an operator run it read-only before CP2 to quantify exposure.

### Positive finding — AI constraint IS code-enforced elsewhere (answers master-prompt point #8)
Beyond prompts, `modules/gemstone/panchang.birth.ts` enforces hard rejects on model output:
`namesUnverifiedCalendarFact` (rejects a tithi/nakshatra not supplied), `citesScripture` (rejects
model-originated chapter/verse — scripture must come from the catalog), `contradictsFacts` (rejects a wrong
life-path number). `shlokaCatalog.ts` stores fixed verses ("AI only chooses a verse by id… never writes a
verse"). Tarot `sanitizeReading` and Horoscope `sanitizeSections` validate structured fields with no invented
fallback. **So the two issues above are the exceptions, not the rule** — most AI paths already have real,
code-level guards. CP2 brings the two laggards up to the same standard.

## What stays AI (genuine value — Category E)
- Natural-language **interpretation/phrasing** over verified structured results (kundali, compat, gemstone,
  tarot, horoscope, bhavishya).
- **Conversational** guidance (Guru/Karma chat) grounded in computed Panchang + verified knowledge (RAG).
- **Translation/localisation** (Hinglish/Hindi/other) of fixed content.
AI must receive verified structured data and must not originate placements, scores, dates, verses or cards.

## Expected effects (no invented percentages — master §9)
- **Accuracy/consistency:** eliminating the two leaks makes those outputs reproducible and auditable (today
  the sun-sign % and mock interpretation are non-deterministic/possibly fake).
- **Cost:** the model in use (`google/gemma-3-27b-it`) is already cheap; removing AI from the two leak paths
  saves *their specific* token cost — pull the real figure from `modules/admin/aiFeatureCost.ts` before
  quoting. The main win is correctness, not spend.
- **Complexity:** low — the deterministic engine already exists; this is mostly deletion + validation, not new math.
