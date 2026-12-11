# Birth-Chart Accuracy — Implementation Log & Handoff

**Purpose of this file:** a self-contained, resumable record of the birth-chart
accuracy work so that *any* agent (or a fresh session) can pick up exactly where
we stopped using only this document. Update it as work proceeds. Newest status
at the top of "Progress log".

Branch: **dev-nikhil**. Commits allowed per checkpoint; **no push / no deploy**.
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
  (`chart.engine.ts: lahiriAyanamsa`). NOT the official ICRC/Swiss-Eph table
  (constant ~14.5″ offset — a convention, not a bug).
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
- Lahiri diff vs Swiss-Eph is a **constant ~14.5″** = convention (mean/IAU model vs ICRC table).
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

**Correction from doc 05 B2 (important):** the current default (23.85306°) ALREADY
tracks the Indian official **ICRC** Lahiri. The value that matches
**AstroSage / Jagannatha Hora / Swiss-Eph / Drik** is a different anchor,
**23.857092°** (exactly +14.52″, constant; same precession rate — NOT nutation).
So the implemented option is an "`sweph`" mode (competitor-matching), with the ICRC
default retained. See `chart.engine.ts: LAHIRI_ANCHOR_J2000`.

---

## 6. Progress log (newest first)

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
- Backend unit tests: `cd backend && npm test` (node:test).
- Engine tests only: `backend/src/modules/gemstone/__tests__/chart.test.ts`.
- Golden prod gate: `docs/research/astrology-engine/benchmarks/prod/` (run-prod.mts, golden.json).
- Frontend typecheck: `cd frontend && npx tsc --noEmit`.
- Frontend tests: `cd frontend && npm test`.
