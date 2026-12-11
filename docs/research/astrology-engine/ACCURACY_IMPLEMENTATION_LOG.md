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
