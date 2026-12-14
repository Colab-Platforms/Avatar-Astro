# Birth-Chart Accuracy — Implementation Log & Handoff

**Purpose of this file:** a self-contained, resumable record of the birth-chart
accuracy work so that *any* agent (or a fresh session) can pick up exactly where
we stopped using only this document. Update it as work proceeds. Newest status
at the top of "Progress log".

Branch: **dev-nikhil**. Current integration checkpoint requires review before any commit, push or deployment.
Hard boundaries (from `ASTROLOGY_RESEARCH_MASTER_PROMPT.md` §17 and the research
checkpoint): **no payment/wallet/auth/consultation changes, no DB schema / Prisma
migration, no paid licences/APIs, no fabricated findings.**

---

## 1. What the Birth-Chart feature actually is (verified 2026-12-11)

There are **two** things historically called "birth chart". Only one is live.

### (A) LIVE — deterministic Vedic (sidereal) engine
- Route in UI: `/birth-chart` → `frontend/src/pages/BirthChart.tsx` (active code).
- It imports the real kundali feature: `frontend/src/features/kundali/*`
  (`api.ts`, `KundaliPanels`, `KundaliSummary`, `KundaliAiReading`, `KundaliGrowthGuide`).
- API: `kundaliApi.calculate()` → `POST /api/gemstone-calculator/kundali`
  (auth-gated under the `birth-chart` admin feature limit, `registerApiRoutes.ts:63`).
- Backend: `buildKundali()` in `backend/src/modules/gemstone/kundali.ts`
  → `computeBirthChart()` in `backend/src/modules/gemstone/chart.engine.ts`.
- Stateless; no AI for the chart math (AI only interprets, `KundaliAiReading`).

**Engine conventions (current defaults):**
- Ephemeris: `astronomy-engine` (pure JS, MIT). Geocentric, aberration on.
- Zodiac: sidereal, **Lahiri (Chitrapaksha) MEAN** ayanamsa =
  `23.85306°` at J2000 + IAU general precession in longitude
  (`chart.engine.ts: lahiriAyanamsa`). This ICRC-aligned anchor is the default.
  The optional SWEph reference anchor uses the same precession model.
- Rahu/Ketu: **mean** lunar node (Meeus). A `trueNodeTropical` + `PlanetOptions.node`
  path already exists in `chart.engine.ts` but is **not surfaced** (app always "mean").
- Houses: **whole-sign** only.
- Moon: **geocentric** (not topocentric; up to ~1° parallax, rarely flips a
  sign/nakshatra boundary — engine already flags "within 1° of nakshatra edge").
- Divisional charts: **D1 + D9 (Navamsa) only**.
- Dasha: Vimshottari, 120-yr cycle, **365.25-day year** (`analysis.ts`).
- Also computed: nakshatra/pada, dignity (natural friendship only), retrograde
  (numeric ±12h sampling), combustion, conjunctions, Parashari graha drishti,
  functional benefic/malefic, Panchang.
- Deliberately NOT computed (UI says so): Shadbala, Ashtakavarga, other vargas,
  temporal friendship, neecha-bhanga, node aspects.

### (B) DEAD / RETIRED — AI zodiac+life-path "cosmic reading"
- Backend `backend/src/routes/birthChartRoutes.ts` — `POST /api/birthchart/analyze`
  and `/chat`, wrapped in `retiredRoute`, rate-limited. Only ever used
  name/zodiac/lifePath prose via OpenRouter; **never computed a real chart.**
- **DO NOT naively delete.** These routes are entangled with billing/metering and
  are exercised by tests. See §4.

---

## 2. Accuracy assessment (from `benchmarks/prod/` + docs 05/01)
- `astronomy-engine` agrees with Swiss Ephemeris to **≤ 0.6 arc-minutes** (golden CI gate).
- The default mean ayanamsa differs from the archived SWEph mean reference by about 14.5″ at the sampled epochs.
- Tithi proven ayanamsa-invariant; Drik Panchang 2024-01-15 near-exact.
- **Verdict: the engine is correct and honest for its stated method.** Remaining
  work is *precision conventions + coverage*, not a rewrite.

---

## 3. Flaws / candidate improvements (priority order)
1. **Mean ayanamsa, not official Lahiri** (~14.5″ drift vs what AstroSage/Drik show).
2. **Geocentric Moon** (up to ~1° vs topocentric; Moon drives nakshatra/dasha/Chandra rashi).
3. **Mean node only** (true node differs up to ~1.75°; code exists, not surfaced).
4. Whole-sign houses only (no bhava-chalit / cusp systems).
5. D1+D9 only (no D10/D7/D12/D30…); no Shadbala/Ashtakavarga.
6. Dasha year = 365.25 d (vs true solar / 360-d savana debate).
7. Birth-time sensitivity (~1°/4min); no rectification tool.
8. >66° latitude unsupported (inherent to whole-sign ascendant near poles).

**⚠️ Prior-approval constraint:** the research checkpoint records the user APPROVED
*retaining* geocentric / mean-node / whole-sign / J2000 anchor as deliberate
conventions. So items 1–3 must either be shipped as **optional precision modes**
(not new defaults) OR require fresh approval to change the defaults. This is an
open decision — see §5.

---

## 4. Why the retired `/api/birthchart` routes are NOT safe to delete
Removing them touches billing/metering config (boundary-adjacent) and breaks tests.
References found (grep `birthchart|BIRTHCHART`):
- `backend/src/routes/registerApiRoutes.ts:9,69` (import + mount)
- `backend/src/config/features.ts:17` (`birth-chart` feature, `mount:/api/birthchart`
  — NOTE the `birth-chart` feature key is SHARED with the live kundali route; keep it)
- `backend/src/modules/payment/toolKeys.ts:8,9` (`BIRTHCHART_ANALYZE/CHAT`)
- `backend/src/config/toolMeters.ts:16,19,20` (legacy meter regexes)
- `backend/src/modules/admin/aiFeatureCost.ts:71,72` (admin cost catalog)
- `backend/src/modules/library/readingSpecs.ts:110`
- Tests actively hitting them: `__tests__/routes/responseLanguage.node-test.ts`
  (also imports the router directly), `toolLimits.node-test.ts:55`,
  `aiPipeline.node-test.ts:147`, `userLibrary.node-test.ts:131`.
→ **Decision: leave retired routes in place** (harmless) unless the user explicitly
   authorizes the billing-config + test surgery. Not done.

---

## 5. DECISION (resolved 2026-12-11)
User chose **(a) Optional modes, keep defaults.** All precision upgrades are opt-in;
default output stays byte-identical. First target: **official Lahiri as an option.**

Document 05 B2 records the existing ICRC-aligned default (23.85306°) and the
alternative SWEph mean reference (23.857092°). MyBhagya applies the same
precession approximation to both. See `chart.engine.ts: LAHIRI_ANCHOR_J2000`.

---

## 6. Progress log (newest first)

### 2026-12-12 — Financial integrity Phase 2: settlement review, metering failures, historical audit

- **Billing settlement checkpoint commit.** `ea57726b3cd8dc3eff8f628d250cfd9d46617698`
  ("fix the transaction wallet issue"). It was **already committed and already on
  `origin/dev-nikhil`** (branch HEAD `587a95f` is a merge containing it), so it was NOT
  re-committed or rewritten — history was left intact. It touches exactly three files:
  `toolBilling.service.ts`, `src/__tests__/financial/toolScoping.node-test.ts`, and this log.
- **Settlement review (all 7 confirmation points verified in code):**
  1. *Same transaction client* — `settleToolExecution`/`releaseToolExecution` open one
     `prisma.$transaction`; `settleFromReservation`, `releaseReservation` and
     `toolExecution.update` all receive that `tx`. `wallet.service.ts`'s `isOpenTransaction`
     test (no `$connect`) correctly joins the open tx instead of opening a sibling.
  2. *No provider calls inside the tx* — the route calls the AI provider BEFORE
     `settleToolExecution`; the tx body is pure DB work.
  3. *Release/settlement cannot race* — both take `SELECT … FOR UPDATE` on the
     `tool_executions` row (`lockPendingToolExecution`) and no-op on an already-terminal row.
  4. *Rollback preserves both coin buckets* — fault-injection test (`CHECK` rejecting a
     marked payload) proves balance 600 / promo 150 / purchased 450 / reserved 400 / 0 debits
     restored, execution `COINS_RESERVED`, reservation `HELD`.
  5. *Lost HTTP response → no second deduction* — `reserveToolExecution` returns
     `alreadySettled` with the stored `resultPayload`; replay test confirms one debit.
  6. *Failed cleanup is recoverable* — `releaseToolExecution("FAILED")` + retry; the
     legacy-debit path reuses idempotency key `tool-exec:<id>` and releases the new hold
     without a second charge (regression test present).
  7. *Optional library archive can't double-charge or void a paid result* —
     `readingCapture.ts` archives AFTER settlement via response middleware; a save failure
     only sets `X-Reading-Saved:false` and never touches the wallet or `resultPayload`.
- **Six aiPipeline metering failures — reproduced** on the disposable UTF-8 Postgres 17
  (`src/__tests__/routes/aiPipeline.node-test.ts`, 15 tests → 9 pass / 6 fail before fixes).
  All six are **pre-existing** (the files involved — `gemstone.route.ts`, `toolMeters.ts`,
  `modelFallback.ts`, `tarotRoutes.ts`, the test itself — were last changed by `6216496`,
  the `toolMeters` commits and `bc71c37`, i.e. BEFORE the settlement/Lahiri work; none were
  touched by `ea57726`/`55fb9ff`/`8da45a9`/`a875db1`/`c8f241a`). Root causes:

  | # | Test | Expected | Actual | Root cause | Category |
  |---|---|---|---|---|---|
  | 1 | `every AI feature …` | provider reached for all 9 cases | gemstone anon case HTTP 401, aiRows 8≠9 | `/calculate` is now a **paid, auth-gated** premium tool (`auth("USER")`); anonymous no longer reaches a provider | anonymous-access (approved policy) |
  | 2 | `Admin cost summary …` | `totalAiRequests` 9 | 8 | same as #1 (one fewer AI row) | aggregate count (downstream of #1) |
  | 3 | `failed provider call …` | `ai.calls` 1 | 2 | tarot does one **fallback-model** attempt on a 5xx (`modelFallback.ts`); `ai.calls` counts real attempts, so 2 is correct. User NOT charged (reservation released) | provider fallback — outdated expectation |
  | 4 | `anonymous visitor stays anonymous` | 200 | 401 | same as #1 | anonymous-access (approved policy) |
  | 5 | `bad/expired/forged token … public route` | 200 | 401 | same as #1 | anonymous-access (approved policy) |
  | 6 | `gemstone non-AI … kundali` | kundali row under `gemstone` | none (row is under `birth-chart`) | `/kundali` is the live Birth Chart, mounted under `feature("birth-chart")` and metered as `birth-chart` (registerApiRoutes.ts:63, toolMeters.ts) | feature attribution — outdated expectation |

  None affect real users negatively: #3 never charges; #6 is attribution only; #1/#2/#4/#5
  reflect the deliberate decision that the gemstone AI explanation is a paid premium tool.
- **Fixes applied (test-only, UNCOMMITTED per restriction 11).** `aiPipeline.node-test.ts`:
  (a) #6 — look up the `/kundali` row under `birth-chart`, not `gemstone`; (b) #3 — expect
  `ai.calls === 2` (primary + one fallback attempt), with a comment. After the fixes: **15
  tests → 11 pass / 4 fail**. No business rule, meter, price, auth or retry policy changed.
- **Needs approval (NOT applied) — the remaining 4 failures (#1/#2/#4/#5).** They all encode
  the OLD contract that gemstone `/calculate` is a public/anonymous AI route. Realigning them
  (anonymous request → expect 401; the signed-in case already passes) changes an
  **anonymous-access expectation**, which is approval-gated. Proposed change for review:
  make the gemstone CASE in the main loop authenticated (`t.alice`, `customer:true`), and
  replace the two dedicated anonymous-gemstone tests with assertions that `/calculate` now
  requires auth (HTTP 401) while the public routes (`/locations`, `/products/:stone`) stay
  200. Confirm this matches the intended product rule before editing.
- **Historical billing audit (read-only) — designed + validated.** New folder
  `docs/research/astrology-engine/audit/`:
  - `historical-billing-audit.sql` — Q0 headline + Q1–Q9 read-only `SELECT`s covering: SETTLED
    reservation on a non-SETTLED execution (Q1, core victim), debit without a settled result
    (Q2), SETTLED execution with null payload (Q3), debit without execution (Q4), duplicate
    debits (Q5), stuck-HELD reservations (Q6), wallet/ledger invariants (Q7a/b/c), refunds +
    duplicate refunds (Q8), and the un-refunded remediation candidate list (Q9). Built-in
    false-positive guards for free executions, rule-based/provider-failed releases, report
    reuse/replay, post-fix legacy-debit recovery, chat billing, and in-flight reservations.
    Needs only `SELECT` on the public schema; run inside `BEGIN; SET TRANSACTION READ ONLY; …
    ROLLBACK;`. Index scans / hash joins, sub-second expected; `EXPLAIN` first on prod.
  - `validate-audit.mts` — seeds synthetic historical scenarios into the disposable test DB
    only (refuses any non-54329 target), runs the queries, asserts each flags exactly the
    right rows, cleans up. Result 2026-12-12: `Q0={q1:2,q2:2,q3:0,q4:0,q5:1,q6:1,q7a:0}`,
    `Q9=[B]` → **ALL ASSERTIONS PASSED**. Not run against production.
- **Historical remediation proposal — `audit/README.md`.** Reuses `refundTransaction`
  (mirrors the original promotional/purchased split, idempotent on
  `refund:<txnId>`); dry-run default + `--apply`; per-row `prisma.$transaction` with the
  wallet `FOR UPDATE` lock; skips already-refunded candidates (Q9 filter re-checked in-tx);
  SUPERADMIN-gated; append-only ledger trail. NOT implemented or executed.
- **Regression (all on disposable Postgres 17 @ 127.0.0.1:54329 unless noted):**
  - `npm run test:calculations` → **358/358**.
  - Golden ICRC gate (`benchmarks/prod/run-prod.mts`) → **346/346**, default snapshot
    unchanged (the runner's `generatedAt` timestamp bump in `prod-results.json` was reverted).
  - `test:db:run` default set (walletLedger, walletReservations, freeAllowance, toolBilling,
    chatStateMachine, billingFormula, `financial/*`, `security/*`) → **207/207 pass, 0 fail**.
    (The runner's process exit was 1 solely because the security suite's *deliberate*
    process-exit-code subtests spawn non-zero children; every assertion passed.)
  - `financial/*` alone (incl. `toolScoping` settlement) → **117/117**.
  - `toolLimits + userLibrary + toolBilling` → **26/26**.
  - `aiPipeline` → **11/15** (4 approval-gated failures above).
  - Backend `tsc --noEmit` clean; backend `npm run build` OK.
  - Frontend Kundali suite → **113/113**; frontend `tsc --noEmit` clean; frontend `npm run
    build` OK.
  - Frontend full `npm test` → **96/107 files pass; 11 files / 20 tests fail** — all
    pre-existing and unrelated to this phase (i18n, AdminSidebar, vehicleNumber UI,
    weeklyDesign, dashboard library, AdminPages, voiceConsultation, karmaDashboard,
    faqAndGender, authGate); no frontend source was changed this session.
- **Remaining risks.** (1) The 4 approval-gated aiPipeline tests stay red until the
  anonymous-access expectation is confirmed and realigned. (2) The pre-existing frontend UI
  failures are untriaged (out of scope here). (3) The historical audit has only been run on
  synthetic data; real counts are unknown until it is run (with approval) against a replica.
- **Production rollout considerations.** The settlement fix (`ea57726`) is already on the
  branch and verified; it is forward-only and needs no migration. Before enabling more paid
  tools: run the read-only audit on a replica, triage any Q9 candidates through the
  dry-run remediation, and resolve the anonymous-access expectation. Rollback for the
  settlement change is a plain revert of `ea57726` (no data migration to undo).
- **Git status at handoff.** Working tree: `M backend/src/__tests__/routes/aiPipeline.node-test.ts`
  (2 permitted test-fixture fixes) + untracked `docs/research/astrology-engine/audit/`. No new
  commit, push or deployment. The settlement commit remains `ea57726`.
- **Recommended next phase.** Get the anonymous-access decision, then finish the aiPipeline
  realignment and commit the metering test fixes as a reviewed, separate checkpoint; run the
  audit against a replica. Only after financial sign-off, resume the approved astrology
  sequence (Phase 2: expose True Node as an option, Mean Node default) from §6 below.

### 2026-12-11 — Atomic premium-tool settlement

- **Checkpoint.** Local commit `c8f241a0760d1c789152a80d8796797da0097e6b` records the verified Lahiri work in `55fb9ff` and `8da45a9` and the wallet-fixture fix in `a875db1`. The 29 focused Kundali, auth and report checks and the 346-invariant golden gate passed before settlement changes. Billing work is a separate uncommitted diff.
- **Deterministic reproduction.** `toolScoping.node-test.ts` used real UTF-8 PostgreSQL and a temporary CHECK constraint that rejects a marked `result_payload`. Before the fix, one debit survived the failed write. The 600-subunit balance fell to 200, promotional coins fell from 150 to zero, the hold became `SETTLED`, the execution was still `COINS_RESERVED`, and the result was null. The route's existing error handler would then mark the execution failed, as observed in the previous investigation.
- **Fix.** `toolBilling.service.ts` now locks the execution row before settling or releasing. Each finalization runs inside a single Prisma transaction. Wallet balance, promotional/purchased allocations, reservation, debit ledger, report JSON and execution status are changed via the transaction client. An execution that has already finished is left alone. A retry that encounters a debit created by the earlier implementation can use the existing ledger idempotency key and release its new hold without another debit. This does not scan or reconcile old production rows.
- **Persistence boundary.** The durable paid result is `ToolExecution.resultPayload`, used for same-execution replay. Where applicable, `readingCapture.ts` archives an additional library reading or conversation using its existing response middleware. Archive write errors leave the durable execution result available and set the existing library save indicator. Live consultations use `modules/chat/settlement.ts` and their own transaction for per-minute billing, sharing only the wallet reservation primitive. Razorpay recharges and reconciliation are separate.
- **Verification.** The full local UTF-8 run passed 152/152 with zero skips. It covered `src/__tests__/financial/*.node-test.ts`, wallet ledger and reservations, tool billing, free allowance, gemstone/Kundali auth, and report tests, serially with `tsx --test --test-concurrency=1 --test-timeout=240000`. The fault-injection test confirmed rollback of both coin buckets, the ledger and the reservation status. Retry, simultaneous settlement, concurrent release, historical-debit recovery, and both paid interpretation modes passed. Backend `npm run build` and `tsc --noEmit` passed. The prior AI metering failures remain a separate checkpoint and were not rerun here.

#### Paid route impact matrix

Every shared-service entry below was exposed to the debit-without-result failure when its provider path succeeded and an active tool price was reserved. Retired routes have exposure only when enabled. The shared rollback and replay tests cover the common write path. The last column identifies useful route-level coverage beyond that shared test.

| Feature | API route | Billing and durable persistence | Exposure | Existing tests | Additional route regression |
|---|---|---|---|---|---|
| Ratna Jyotish AI explanation | `POST /api/gemstone-calculator/calculate` | Tool settlement, result JSON and library reading capture | Active paid AI path | `astrologyToolBilling`, `route.auth`, `userLibrary` | Force result-write failure after an accepted explanation |
| Birth chart interpretation | `POST /api/interpretation/birth-chart` | Tool settlement, mode-tagged result JSON and library reading capture | Active paid path | `astrologyToolBilling`, `kundali.report`, `userLibrary` | Force persistence failure for each mode and replay by request ID |
| Tarot | `POST /api/tarot/reading` | Tool settlement, reading JSON and library reading capture | Active paid path | `tarotRoutes`, `responseLanguage`, `userLibrary` | Retry a paid reading after a result-write failure |
| AI Guru, Karma and Shloka proxy | `POST /api/ai/chat` | Tool settlement, completion JSON and applicable library reading/conversation capture | Billable proxy operations | `aiRoutes`, `responseLanguage`, `userLibrary` | Exercise paid proxy replay and confirm one ledger debit |
| Main and Inner Voice TTS | `POST /api/tts`, `POST /api/inner-voice/tts` | Tool settlement and audio-response JSON | Active paid paths | `aiPipeline` and shared tool tests | Inject write failure for audio results, then retry |
| Inner Voice life path | `POST /api/inner-voice/life-path` | Tool settlement, response JSON and library reading capture | Active paid path | `userLibrary`, shared tool tests | Verify persistence rollback and retry with a valid provider payload |
| Inner Voice legacy tools | `POST /api/inner-voice/{diagnose,guru-chat,analyze-journal,wisdom}` | Tool settlement, response JSON and applicable library capture | Flag-gated | `userLibrary` for diagnosis and wisdom, shared tool tests | Exercise paid replay with legacy flag enabled |
| Legacy birth chart | `POST /api/birthchart/{analyze,chat}` | Tool settlement, response JSON and applicable library capture | Flag-gated | `responseLanguage`, `userLibrary`, shared tool tests | Verify paid replay for analysis and chat with legacy flag enabled |
| Legacy interpretation chat | `POST /api/interpretation/chart-chat` | Tool settlement and response JSON | Flag-gated | Shared tool tests | Verify paid replay with legacy flag enabled |
| Legacy compatibility and name narrative | `POST /api/compatibility/analyze`, `POST /api/name-analysis/narrative` | Tool settlement, response JSON and library reading capture | Flag-gated | `responseLanguage`, `userLibrary` | Verify result-write failure releases each paid route's reservation |
| Live astrologer consultations | Chat-session APIs | Per-minute chat settlement, session status and ledger under its own transaction | Independent of premium-tool execution settlement | `chatSettlement`, `walletConcurrency`, chat lifecycle tests | Existing shared-wallet concurrency tests cover interaction |
| Admin billing recovery | Billing-failures execution and reservation release endpoints | Execution release uses `releaseToolExecution`; direct reservation release uses the wallet service | Execution release shares the finalization lock; these endpoints create no paid result | `adminBillingRoute` | Exercise an admin execution release racing paid result settlement |

### 2026-12-11 — Wallet fixture investigation after Lahiri integration

- **Checkpoint inventory.** The next session found the completed Lahiri engine option in `55fb9ff`, the end-to-end integration in `8da45a9`, and the fixture corrections and paid-route tests in `a875db1`, already at the tip of `dev-nikhil`. Review of the integration and fixture diffs found the intended implementation, tests and documentation. This handoff records those existing commits without rewriting the branch. The settlement fix belongs to a separate checkpoint.
- **Git and scope.** `dev-nikhil` started at `d03c297`, aligned with its remote-tracking branch. The Lahiri integration was already committed as `8da45a9`. The only pre-existing workspace change was the untracked `.claude/settings.local.json`. This checkpoint changes tests and this log. No commit, push, deployment, application schema migration or production billing code change was made.
- **Original failure.** `backend/src/modules/gemstone/__tests__/route.auth.test.ts`, test `/calculate: a signed-in user gets the result`. Expected HTTP 200, `status: true` and data. The status assertion instead got 500 with the route's “We could not complete the calculation. Please try again.” response. Fresh loopback PostgreSQL reproduction used one synthetic active `gemstone.explain` price (150 subunits), a test JWT for `test-user` and the test account checker that accepts it. No user with that ID existed. Prisma raised `P2003: Foreign key constraint violated on the constraint: wallets_user_id_fkey`.
- **Stack and cause.** `gemstone.route.ts:79` → `toolBilling.service.ts:64` → `wallet.service.ts:48` (`db.wallet.upsert`) → PostgreSQL foreign-key check → test assertion at its then-line 66. The missing fixture is the parent user record. An existing user's wallet is created on demand. The fault occurs before coin reservation, chart calculation, provider use or report reuse. Selecting a database with no active price masked the issue. The paid branch was introduced by `6216496`; the test used the same synthetic ID at `55fb9ff`, and `gemstone.route.ts` is identical between `55fb9ff` and current HEAD. The production account checker reads active, non-deleted users from the database. No evidence links this specific failure to real-user deductions, a generated Prisma-client mismatch or Lahiri.
- **Fixture changes.** The auth test explicitly provides the inactive-price lookup result for its synthetic user and keeps its original HTTP/data assertions. Its rule-based response runs without a Groq key. `backend/src/__tests__/financial/astrologyToolBilling.node-test.ts` independently exercises the real authentication, routes, Prisma, wallet and tool-execution state against the guarded disposable database. Only provider replies are stubbed there. The fixtures verify wallet initialization, insufficient funds, precise promo/purchased allocation, single debit and replay, gemstone fallback, paid ICRC/SWEph interpretation, conflicting cross-mode replay, and provider-402 release.
- **Separate payment integrity finding, approval required.** The first disposable Windows cluster inherited WIN1252. A paid report containing Hindi triggered a result-write failure (`P2039`, PostgreSQL `22P05`) after the ledger transaction committed. A separate synthetic diagnostic verified the outcome: starting balance 300, ending balance 150, one debit, zero held subunits, `SETTLED` reservation, `FAILED` execution, and null report. The encoding was peculiar to that test cluster. Any error on the separate result write can create the same inconsistency because `settleToolExecution` commits the debit before updating the execution row. Treat as high severity for premium tools if triggered. Production incidents or frequency were not measured. Proposed fix for review is to settle the wallet and persist the execution payload/status in one database transaction, with a rollback fault-injection test and retry/deduction regression tests. Existing coin allocation rules and prices would stay in place.
- **Isolation.** Docker was offline, so PostgreSQL 17 binaries were installed outside the repo in a temporary directory. The test schema was provisioned fresh on loopback from the current schema and existing custom SQL, without migrations. The repository catalog verifier also opened its configured external database in a read-only transaction and compared schema catalog entries. It did not query application data or balances. Subsequent verification uses the disposable local target only.
- **Verification.** Calculation suite 358/358. Default golden 346/346 and original snapshot unchanged. Frontend Kundali 113/113. Both TypeScript checks and production builds passed. DB-free auth and report fixtures 12/12 with an unreachable DB address. The focused route/report group passed 14/14 on a fresh loopback UTF-8 cluster. Wallet ledger, reservations, tool billing, concurrency, transactions, free allowance and billing formula passed 39/39. Tool limits and user library passed. The temporary PostgreSQL processes were stopped after their runs.
- **Separate regression results.** The combined metering/library run passed 29/35. All six failures came from `aiPipeline.node-test.ts`: three assertions expected anonymous or invalid-token gemstone requests to reach a provider (HTTP 401), the aggregate usage total missed that provider call (8 vs 9), one failure fixture observed two provider attempts instead of one, and the Kundali attribution check looked under `gemstone` while the established route is mounted under `birth-chart`. The test file, route registration, gemstone router, tool meters and wallet logic were unchanged from `55fb9ff`. The signed-in gemstone metering assertion passed on the clean cluster. No test expectations or meters were changed in this checkpoint.
- **Next action.** The Lahiri and wallet-fixture changes are ready for review as a focused Git checkpoint. A clean billing sign-off requires review of the separate settlement issue and the older metering suite failures. Pause True Node and related astrology work until review.

### 2026-12-11 — Lahiri integration checkpoint

- **Recovered state.** Branch `dev-nikhil` was one commit ahead of its remote-tracking branch. Local commit `55fb9ff` contains the previous frontend cleanup and the two engine anchors. The historical “not committed” entries below reflect the earlier session. There were no staged or unstaged tracked changes. The untracked `.claude/settings.local.json` belongs to the existing workspace. No repository-level `CLAUDE.md` or `AGENTS.md` was present.
- **Baseline.** `npm run test:calculations` equivalent via local `tsx`: 354/354, including the eight option tests. `tsx ../docs/research/astrology-engine/benchmarks/prod/run-prod.mts`: 346/346 invariants and unchanged default golden snapshot. Frontend `tsc --noEmit` passed. Backend `tsc --noEmit` showed existing missing generated Prisma blog delegates and related implicit-any errors. The new authenticated `/kundali` test reproduced the missing mode metadata before implementation. The unrelated authenticated `/calculate` route test depends on tool pricing and failed with a wallet foreign-key error for its fixture user in the configured environment. Run the Kundali cases with `--test-name-pattern='^/kundali'` to isolate the stateless path.
- **Approved calculation defaults.** Sidereal/Nirayana, ICRC-aligned Lahiri anchor 23.85306°, geocentric planets, mean node, whole-sign houses and Astronomy Engine. SWEph uses the existing alternative reference anchor 23.857092° (+14.5152″), with the same MyBhagya precession polynomial. Astrodienst documents its own mode as an Indian Lahiri implementation. The ICRC display name identifies the existing product convention, whose anchor is an approximation of the historical reference discussed in Document 05. Exact equivalence over the supported range is unverified. See [Astrodienst's programming manual](https://www.astro.com/swisseph/swephprg3.htm).
- **Implementation.** `kundali.ts` validates the optional request field and returns `method.ayanamsaMode` in the existing metadata. `chart.engine.ts`, `limited.chart.ts` and `panchang.ts` carry the convention through sidereal Sun evaluations, whole-day sign samples, sunrise and boundary snapshots, and lunar month/Vikram Samvat labels. Month tables are cached by UTC year and mode. Tithi and Karana use Moon–Sun elongation. D1/D9, houses, Dasha and the frontend's chart-derived rules consume the resulting chart. Supported birth dates remain 1900 through today.
- **Reports.** `BirthChart.tsx` and the English/Hindi dictionaries expose a collapsed selector and display the returned convention. `KundaliAiReading.tsx` sends the returned mode with birth details for trusted recomputation in `chart.facts.ts`. `interpretationController.ts` adds server-owned mode metadata to the existing output JSON and rejects cross-mode settled replays for the same execution ID. Pre-option reports are treated as ICRC for replay. `readingSpecs.ts` copies mode into existing library input metadata and scopes alternative-mode library request IDs separately. The same report JSON serves replay and the library. No database migration is needed.
- **ASTRO-CP2 status.** The live sun-sign compatibility handler and hook are already removed from `interpretationRoutes.ts`, `interpretationController.ts` and `useInterpretation.ts`. The historical library capture spec remains. `chatgptService.ts` already throws on provider 402 and the controller's existing failure path releases the reservation. See the completed ASTRO-CP2 entry in the task tracker. The retired `/api/birthchart` routes and their dependencies remain.
- **Next approved sequence.** Phase 2, expose True Node independently and keep Mean Node as default. Phase 3, research optional Topocentric Moon and verify Nakshatra, Pada and Dasha, retaining geocentric default. Phase 4, research and add a separate Bhava Chalit chart alongside the whole-sign Rashi chart. Phase 5, current coverage is D1 and D9. Assess and prioritize D2, D3, D4, D7, D10, D12, D16, D20, D24, D27, D30, D40, D45 and D60 against tradition, mathematical correctness and product needs. Phase 6, research and seek approval separately for Shadbala, Ashtakavarga and Birth Time Rectification. Existing Ashtakoota compatibility is independent of Ashtakavarga.
- **Verification.** Calculation suite 358/358, golden gate 346/346 with the original snapshot, isolated authenticated Kundali route suite 5/5, mocked interpretation/reuse and library capture 2/2, Kundali frontend suite 113/113 (9 files). The calculation tests cover a Moon Nakshatra change at a known birth instant and a midnight Sankranti that changes the Sun's possible Rashis for an unknown birth time. Frontend TypeScript and production build passed. Backend `npm run build` ran the normal `prisma generate` prebuild and passed. Backend `tsc --noEmit` passed with the regenerated local client, without blog or schema edits. Matchmaking retains the default through the shared birth-details parser.
- **Reference comparison.** Alternative mean ayanamsa residuals at the four Document 05 B2 epochs (1900, 1950, J2000 and 2025) were −0.002354″, −0.000493″, +0.000102″ and −0.000919″. Against the archived Swiss Ephemeris 2.10.03 Moshier outputs for 11 resolved synthetic profiles, maximum absolute differences were 0.358′ for non-Moon planets, 0.285′ for Moon, 0.0036′ for mean Rahu and 0.306′ for Ascendant. The archive uses geocentric sidereal positions and mean nodes. The residuals include frame/nutation and ephemeris differences and rounding in the archived positions. This is a comparison with existing numerical results. No Swiss Ephemeris software, ephemeris files or runtime dependency were added. Independent Dasha and D9 reference validation and agreement outside the sampled epochs remain open. These checks evaluate astronomical calculations.
- **Status.** Lahiri integration and tests are in the working tree for review. The pre-existing untracked Claude settings remain. No new commit, push or deployment.

### 2026-12-11 — Lahiri ayanamsa option (engine layer) — DONE, verified, NOT committed
Implemented opt-in ayanamsa mode in the engine, test-first (TDD). Default unchanged.
- **Engine (`backend/src/modules/gemstone/chart.engine.ts`):**
  - Added `export type AyanamsaMode = "icrc" | "sweph"` and
    `export const LAHIRI_ANCHOR_J2000 = { icrc: 23.85306, sweph: 23.857092 }`.
  - `lahiriAyanamsa(date, mode = "icrc")` — new optional 2nd arg.
  - `PlanetOptions` gained `ayanamsa?: AyanamsaMode`.
  - `computePlanets(date, { node, ayanamsa })` and
    `computeBirthChart(date, lat, lon, { node, ayanamsa })` thread it through
    (ascendant + planets use the same ayanamsa → chart stays internally consistent).
  - `LAHIRI_AYANAMSA_J2000 = 23.85306` kept (equals the icrc anchor) for back-compat.
- **Tests (`backend/src/modules/gemstone/__tests__/options.test.ts`):** 3 new tests
  (TDD: written first, watched fail, then implemented) — anchor constant offset &
  default==icrc; sweph J2000 == 23.857092; computeBirthChart applies mode to value+ascendant.
- **Verification:** options 8/8 pass; full `npm run test:calculations` = **354/354 pass**
  (defaults unchanged); backend `tsc --noEmit` clean for gemstone (pre-existing blog/Prisma
  errors are unrelated); **golden gate PASS, snapshot unchanged** (346/346 invariants).
- **STILL ENGINE-ONLY — not yet reachable from the UI.** To make it a user feature, plumb
  `ayanamsa` through: `kundali.ts` (`parseKundaliInput`/`buildKundali` + `method.ayanamsa`
  label) → `gemstone.route.ts` `/kundali` body → `features/kundali/types.ts` + `api.ts`
  → a UI toggle in `BirthChart.tsx` + i18n (en/hi). Do this test-first too. Also decide the
  default the UI sends (should stay `icrc` to match current behaviour).

### 2026-12-11 — session start
- **DONE (safe, verified):** removed the ~1056-line dead commented block at the top of
  `frontend/src/pages/BirthChart.tsx` (old AI zodiac/life-path UI; everything above the
  `//komal vedya` marker / line 1057). File 1994 → 938 lines. Active code untouched.
  `npx tsc --noEmit` (frontend) exits 0. **Not committed yet.**
- Confirmed live-vs-dead architecture (§1), billing entanglement of retired routes (§4).
- Created this log.
- **NEXT:** get §5 decision, then implement the first accuracy item test-first
  (benchmarks/prod golden gate is the regression net; `backend/.../__tests__/chart.test.ts`
  encodes the current conventions and will need deliberate updates if defaults change).

---

## 7. Key commands
- Paid astrology billing with real ledger and stubbed providers: `cd backend && npm run test:db:run -- src/__tests__/financial/astrologyToolBilling.node-test.ts` with the disposable UTF-8 database initialized.
- DB-free auth and report fixtures: `cd backend && npx tsx --test src/modules/gemstone/__tests__/route.auth.test.ts src/modules/gemstone/__tests__/kundali.report.test.ts`.
- Calculation suite: `cd backend && npm run test:calculations`.
- Isolated authenticated Kundali HTTP tests: `cd backend && npx tsx --test --test-name-pattern='^/kundali' src/modules/gemstone/__tests__/route.auth.test.ts`.
- Report generation, replay and library metadata with mocked I/O: `cd backend && npx tsx --test src/modules/gemstone/__tests__/kundali.report.test.ts`.
- Kundali page, API payload and reading tests: `cd frontend && npm test -- src/features/kundali/__tests__`.
- Production builds: `npm run build` in `backend` and `frontend`. Backend's normal prebuild regenerates the local Prisma client.
- Backend unit tests: `cd backend && npm test` (node:test).
- Engine tests only: `backend/src/modules/gemstone/__tests__/chart.test.ts`.
- Golden prod gate: `cd backend && npx tsx ../docs/research/astrology-engine/benchmarks/prod/run-prod.mts`. The runner refreshes the timestamp in `prod-results.json`; this checkpoint carries no benchmark artifact changes.
- Frontend typecheck: `cd frontend && npx tsc --noEmit`.
- Frontend tests: `cd frontend && npm test`.
