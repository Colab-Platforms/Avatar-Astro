# MyBhagya Astrology Engine Research — Task Tracker

> **Purpose.** Persistent, resumable tracker for the research checkpoint defined in
> `docs/research/ASTROLOGY_RESEARCH_MASTER_PROMPT.md`. Any agent can read this file plus
> the deliverables in this directory and continue without repeating work.
>
> **Hard boundary (from master prompt §17):** research only. Do NOT modify production code,
> DB schema, migrations, payments, wallet, auth, or consultation. No deploy. No commit/push
> without approval. No purchased licences/APIs. No fabricated findings.

**Last updated:** 2026-12-02 (Palmistry-priority re-plan; CP1–CP3 approved)
**Status:** ASTRO-CP0 ✅ COMPLETE (committed + merged, PR #46). **Roadmap re-sequenced to Palmistry-priority
order (ASTRO-CP0..CP14, Palmistry = CP3–CP6) per `docs/research/PALMISTRY_PRIORITY_IMPLEMENTATION.md`.**
User pre-approved **CP1 → CP2 → CP3** to run sequentially; **STOP after CP3** for Palmistry architecture approval.

> **CP1/CP2 now permit production-code changes** (CP0 was research-only). Boundaries still: no Neon data, no
> Razorpay/wallet-logic/auth/consultation changes, no migration repair, no paid deps/datasets without approval,
> no deploy/push without approval, no activating unvalidated Palmistry. Commits organised per checkpoint; no push.

### Current execution state (resumable)
- [x] Housekeeping: roadmap `09` → CP0..CP14; tracker reconciled; `docs/research.zip` untracked + gitignored. (commit 6c5c60a)
- [x] **ASTRO-CP1 — production benchmark + CI harness.** `benchmarks/prod/` runs real production TS (golden
  gate: 11 resolved +1 expected DST-reject, 346 invariants; Swiss-Eph ref: Moon/node/ascendant/ayanamsa all
  within tolerance). `.github/workflows/astro-benchmark.yml` added (DB-free golden gate + isolated swisseph-ref).
  (commit 7edab2f)
- [x] **ASTRO-CP2 — AI integrity fixes + reusable validation.** Removed dead AI sun-sign compat path (route/
  controller/service/hook/meter/cost/key) + the 402→mock chart-interp fallback; added `backend/src/utils/
  analysisResult.ts` (+tests). Typecheck + unit tests pass. DB-backed route tests repointed; run in backend-ci.
  (commit 98dc828)
- [x] **ASTRO-CP3 — Palmistry research/feasibility.** 8 docs in `astrology-engine/palmistry/` + `poc/`
  classical crease PoC (run). Verdict: existing pipeline is REAL hand-detection+measurements but TEMPLATED
  lines; real line detection needs a trained U-Net + a compliant dataset (blocker) → staged release proposed.
  **STOP here for architecture approval (per directive §12).**
- Palmistry build CP4–CP6 and astrology CP7–CP14: NOT started (gated on approval).

### ASTRO-CP4A/4B/4C — COMPLETE (2026-12-02, research-only; commit pending)
Per `docs/research/PALMISTRY_MASTER_REQUIREMENTS.md` (knowledge-driven, line-first, 3 engines, TS/browser-first,
no Python/new-service/RAG). Ran CP4A/B/C in parallel.
- **CP4C (rule engine)** ✅ `palmistry/poc/rule-engine/` — 15 source-grounded rules (Cheiro 1916 Ch II/III +
  Benham + Samudrika), matching/priority/conflict/school logic, deterministic NO-LLM report; **6/6 tests pass**;
  distinct reports per profile. Spec: `palmistry/10_...`.
- **CP4B (literature)** ✅ `palmistry/09_...` — verified public-domain sources (Cheiro *Palmistry for All*
  Gutenberg #20480; Benham 1900 Archive), licensing matrix, Indian/Western comparison, taxonomy.
- **CP4A (CV + tracing)** ✅ `palmistry/11_...` + `poc/cv/enhanced_crease_poc.mjs` (synthetic 51.7%→**100%**
  precision via multi-scale+band+length-filter; honest: real palms worse, still no classification) +
  `poc/tracing/` (user-assisted tracing PoC, **4/4 tests**, full trace→report loop). **Found** candidate models
  correcting CP3: MIT ONNX `palm-line-reader` (browser-runnable via ONNX RT Web), PLSU dataset (academic ⚖️),
  YOLO11-seg (AGPL ⚠️); commercial APIs = comparison only.
- **§22 verified** → `palmistry/01_...` (correction: `/api/palm-reading/check` IS mounted via
  `registerApiRoutes.ts`; dominance-from-handedness bug; templated lines; no palm-facing/multi-hand; non-empirical
  confidence).
- **Final architecture** (`palmistry/06_...`): 3 engines (A observation ONNX+tracing / B deterministic rules /
  C premium AI), browser-first, $0 extra infra, no Python/service/RAG. Roadmap → CP5A/5B/5C/6/6A (`09_...`).

CP4A/B/C approved (ASTRO-CP5 master requirements). 3-engine architecture approved.

### ASTRO-CP5A + CP5B — IMPLEMENTED (2026-12-02, UNCOMMITTED for review per directive §17)
Production code (feature flag-OFF, route unmounted, no push). Full detail: `palmistry/12_...`.
- **Engine A contract + validation** ✅ `backend/src/modules/palmistry/observation.ts` (provenance≠confidence,
  handedness≠dominance, mountsSupported:false, client-data re-validation).
- **Engine B** ✅ `rules.ts` (13 rules; 10 production-eligible [8 source-grounded Cheiro Ch II/III + 2 life +
  3 heart consensus + 1 Indian]; combo.simian → inactive-unsupported; illustrative excluded), `engine.ts`
  (evidence gating, executable exceptions/modifiers, STABLE conflict resolution, school filtering, versioning),
  `report.ts` (deterministic, **zero-LLM**, source-traceable), `sources.ts`, `detector.ts` (replaceable
  interface + **gated** ONNX adapter), `__tests__/palmistry.node-test.ts` (**11/11**).
- **CP5A.1 production tracing** ✅ `frontend/src/lib/palmAnalysis/tracing.ts` (validation, aspect-ratio scale,
  curvature≠direction, no field-override, confirmation≠confidence) + `tracing.node-test.mts` (**5/5**).
- **Template lines isolated** ✅ `lineEstimator.ts` deprecation header (full UI rewire = CP6).
- **CP5A.2 model licence** ✅ palm-line-reader = MIT code/weights BUT training data scraped r/PalmReading,
  **no consent → production BLOCKED** pending legal + benchmark. I/O recorded in `detector.ts`.
- **Verification:** backend `tsc` 0 errors; **21/21** tests (11 palmistry + 5 tracing + 5 CP2 regression);
  CP1 golden gate still PASS (no astrology regression). Real-image benchmark BLOCKED (no consented images).

### ASTRO-CP5R + CP6A — IMPLEMENTED (2026-12-02, UNCOMMITTED for review). Detail: `palmistry/12_...` top banner.
- **CP5R.1** strict runtime validation (no cast; constructs allow-listed object; recomputes path chars; never
  throws) `observation.ts` + `measure.ts`. **CP5R.2** evidence-gated exceptions/modifiers `engine.ts` +
  multi-dim rule status + programmatic `catalogueStats()` `rules.ts`. **CP5R.3** Fate-line + general-Heart
  source-grounded rules added (Cheiro Ch V, Benham Ch V read); heart-termination + Indian rules downgraded to
  sourceVerified:false (internal-only).
- **Stats (generated):** 17 rules; 15 production; sourceVerified 12 / pending 5; expertReviewed 0;
  observationSupported 16; **internalEligible 15 · publicEligible 0** (expert review pending).
- **CP6A** `POST /api/palm-reading/standard-report` (validate→Engine B→deterministic report; no LLM/upload/
  billing; `feature()`-gated internal) in `palmReadingRoutes.ts`.
- **Verify:** backend tsc 0 err; **24/24** unit tests; CP1 gate PASS. NOT run: Vite build, DB suite, browser
  E2E, real-image benchmark. **Frontend `PalmReading.tsx` rewire NOT done** (template display still live on the
  flag-OFF page) — remaining CP6A/CP6B frontend work.

### ASTRO-CP6A completion — IN PROGRESS (2026-12-04, UNCOMMITTED). Detail: `palmistry/14_CP6A_COMPLETION.md`.
Prior-agent work already present: catalogue expanded to **74 rules** (`catalogueExpansion.ts`), `PalmReading.tsx`
rewired to the new pipeline (tracing→observation→standard-report), `/api/palm-reading/standard-report` endpoint,
local books added under `palmistry/books/` (gitignored).
- **Workstream A (frontend) ✅ Done+Verified:** template-free (consumes only user-traced paths; never
  `analyze()`/`lineEstimator`), schema-valid observation (handDominance explicit, mountsSupported:false),
  rejects responses unless `usedLLM===false`. Dev-access instructions in `14_...`.
- **Verification ✅ ran:** backend tsc + `npm run build` PASS; frontend tsc + **Vite build PASS**; 21/21
  palmistry+tracing unit tests; validateCatalogue clean; CP1 gate + CP2 tests PASS. **BLOCKED (Docker daemon
  off):** DB-backed suite + full-workflow E2E — exact errors recorded in `14_...`; ready E2E spec at
  `frontend/e2e/palmistry.spec.ts`.
- **Agent D ✅:** no commercially-clear palm-line model (all have AGPL or scraped-provenance defects) →
  `13_DETECTION_INVESTIGATION.md`; palm-line-reader stays blocked; tracing is the working path.
- **Agent B (local-book extraction) ✅ DONE:** wrote `SOURCE_MANIFEST.md`, `extraction-tracker.md`, and 16
  `extracted-knowledge/*.md` (rule-ready, EN+HI, exact refs). ~120 interpretations; ~44 ACTIVE on traceable
  major lines; Samudrika/mounts/secondary = inactive. Metadata corrections to apply: local Heron-Allen book =
  *Practical Cheirosophy* (1887), NOT "Manual of Cheirosophy" (1885); local Cheiro book = `cheiro-loth-1897`
  (Language of the Hand), distinct from `cheiro-pfa-1916`. (PDF plates unseen — no renderer; OCR noisy.)
- **Agent C (rule integration) ✅ DONE (inline, 2026-12-07, UNCOMMITTED):** integrated local-book knowledge
  into `catalogueExpansion.ts`. Catalogue now **77 rules** (`validateCatalogue()` []; `catalogueStats()` in
  `14_...`). Per the directive's "dedupe, retain all source refs, don't blind-append ~120": the local books
  (Cheiro *Language of the Hand* `cheiro-loth-1897`, Heron-Allen *Practical Cheirosophy*
  `heron-allen-practical-1887`) **corroborate** the existing observable head rules, so they were attached as
  `additionalReferences` to the 5 observable head rules (cross-source verification) rather than duplicated; 3
  genuinely-new local-book interpretations (`loth.head.continuity.chained`, `heron.head.fork.moon`,
  `loth.head.branch.to-mount`) were added **inactive-unsupported** (§3: a traced polyline can't establish a
  chain/fork/branch target). production/internalEligible unchanged at 12; publicEligible 0.
- **§2 source fix ✅:** added `heron-allen-practical-1887` (1887) distinct from `heron-allen-1885` (1885).
- **§5 release gate ✅ FAIL-CLOSED + tested:** `palmPreviewAllowed` (dev + `PALMISTRY_LOCAL_PREVIEW=1` +
  loopback, else 404); `releaseGate.node-test.ts` 4/4 (enabled/disabled/missing/failed matrix).
- **§6 DB-backed ✅ (Docker 29.9.3 up):** full suite 201/201; new `standardReportApi.node-test.ts` 4/4
  (mounted; anon→401; malformed→400; valid→200 `usedLLM:false` source-grounded; admin-disable→503).
- **§7 Browser E2E ◑:** landing + report-render contract 2/2 in real Chromium vs live Vite (screenshot
  captured). Full CV workflow on a real palm photo NOT RUN — needs a **consented real palm image** (ask user).
- **§11 regression ✅:** backend+frontend builds PASS; CP1 golden 346/346; CP2 5/5; 16/16 palmistry unit.

### RESUME POINT — CP6A COMPLETE incl. real-image acceptance round (uncommitted)
Acceptance round (consented `test-images/` supplied, git-ignored): LIVE browser workflow proven end-to-end on
real photos — upload → **real MediaPipe** → trace → authenticated backend → report (EN + Hindi) — `palmistry.spec.ts`
3/3 in real Chromium, **18 screenshots** in `frontend/e2e/reports/live/`. Integration extended to heart/life/fate
(78 rules, +`fate.origin.wrist` new production rule). §8 hardened: `/check` now fail-closed; 120kb body guard
added + tested. Full reconciliation `15_KNOWLEDGE_RECONCILIATION.md` (all 176 items) + capability-gap plan
`16_OBSERVATION_CAPABILITY_GAPS.md`. All builds/tests green (see `14_`). Remaining: 👁️ practitioner review
(publicEligible stays 0); optional capability unlocks (`16_`, approval-gated); automatic detection stays blocked
(`13_`). Live-test command: `cd frontend && npm run test:palm:live` (needs Docker test DB up + the test images).

**STOP — everything UNCOMMITTED for review; do NOT deploy/push/change pricing/access Neon/enable Palmistry
publicly; do NOT start CP5C.**

> **ASTRO-CP0 results (2026-12-02):**
> - **C (audits)** ✅ all 15 features traced to source; Muhurat ranking, chart-chat, Groq AI-proxy, scripture
>   guards, shloka/baby-name provenance confirmed (`01` §6). Numerology FE letter-table spot-check carried to CP-later.
> - **E (AI integrity trace)** ✅ `06` CP0-E: sun-sign AI-% endpoint is **dead on the frontend** (safe remove);
>   mock-fallback chart interp is **live** (Kundali reading) but **not charged** today (prices inactive);
>   failures release reservations; mock is the only "fake-as-real" path. Historical-usage SQL noted (not run — no Neon).
> - **B (production benchmark)** ✅ `benchmarks/prod/` imports REAL production TS via tsx; golden gate
>   12/12 profiles, 249/249 invariants; Swiss-Eph ≤0.6′ from production code; Moshier-vs-.se1 documented;
>   component tolerances; tz/boundary tests. Limitation: ascendant-vs-SwissEph not yet wired.
> - **A (competitors)** ✅/⚠️ Drik Panchang 2024-01-15 near-exact match (`02` §3a); positions validated via
>   Swiss-Eph proxy (competitors use Swiss Eph). Blockers (NOT bypassed): Drik reCAPTCHA on historical date;
>   AstroSage/Prokerala need POST/API-key; JHora GUI-only; PyJHora AGPL/Python not installed.
> - **D (deterministic interpretation)** ✅ `04` CP0-D: classical rule+template engine spec (→ ASTRO-CP7).
> - **F (roadmap)** ✅ `09` rewritten to ASTRO-CP0..CP11 with acceptance/tests/compat/rollback.
>
> **User decisions recorded (2026-12-02):** retain astronomy-engine; Swiss Eph = validation reference only
> (no prod dep, no CHF 700 now); retain current Lahiri anchor, geocentric, mean node, whole-sign; retain
> current dasha/varga/gemstone conventions pending research+🔬; datasets must be public-domain/permissive/
> in-house (no purchases without approval); palmistry → genuine CV long-term, keep dormant until validated;
> AI for interpretation/translation/chat only, never facts; AI integrity fixes approved **in direction** but
> land in **ASTRO-CP2** (not yet). Do NOT start ASTRO-CP1+ without explicit approval.

> **KEY REASSESSMENT (2026-12-02):** The premise "codebase made without proper research" is NOT
> supported. The deterministic core (`modules/gemstone/*`, `modules/muhurat/*`) is a careful,
> honest, astronomy-engine-based engine that already separates calculation from AI interpretation.
> Real gaps are *precision* (mean-Lahiri ayanamsa, geocentric Moon, mean node), the palmistry
> grounding gap, and an external horoscope API — NOT a naive AI build. See audit §Headline + §4.

> **KEY REASSESSMENT (2026-12-02):** The premise "codebase made without proper research" is NOT
> supported. The deterministic core (`modules/gemstone/*`, `modules/muhurat/*`) is a careful,
> honest, astronomy-engine-based engine that already separates calculation from AI interpretation.
> Real gaps are *precision* (mean-Lahiri ayanamsa, geocentric Moon, mean node), the palmistry
> grounding gap, and an external horoscope API — NOT a naive AI build. See audit §Headline + §4.

---

## Deliverable status

| # | Deliverable | File | Status |
|---|-------------|------|--------|
| — | Task tracker (this file) | `00_TASK_TRACKER.md` | ✅ created |
| 00 | Executive summary + 15-feature matrix | `00_EXECUTIVE_SUMMARY.md` | ✅ done |
| 01 | Current implementation audit | `01_CURRENT_IMPLEMENTATION_AUDIT.md` | ✅ done (incl. 2nd-pass corrections) |
| 02 | Competitor reverse engineering | `02_COMPETITOR_REVERSE_ENGINEERING.md` | 🟡 in progress |
| 03 | Library & API research | `03_LIBRARY_AND_API_RESEARCH.md` | ✅ done |
| 04 | Feature calculation specs | `04_FEATURE_CALCULATION_SPECIFICATIONS.md` | ✅ done |
| 05 | Accuracy benchmarks | `05_ACCURACY_BENCHMARKS.md` | ✅ done (first-party Swiss Eph) |
| 06 | AI dependency analysis | `06_AI_DEPENDENCY_ANALYSIS.md` | ✅ done |
| 07 | Licensing & cost analysis | `07_LICENSING_AND_COST_ANALYSIS.md` | ✅ done |
| 08 | Recommended architecture | `08_RECOMMENDED_ARCHITECTURE.md` | ✅ done |
| 09 | Implementation roadmap | `09_IMPLEMENTATION_ROADMAP.md` | ✅ done |
| 10 | Research sources | `10_RESEARCH_SOURCES.md` | ✅ done |
| — | Final feature comparison matrix (§15) | in `00_EXECUTIVE_SUMMARY.md` | ✅ done |

**ALL 11 deliverables + matrix + benchmark harness complete (2026-12-02).** Remaining work is optional
depth (noted in each doc's "open items"): competitor output-comparison runs, varga/Shadbala validation vs
PyJHora, Muhurat `search.ts` deep read, scripture/name dataset licensing decisions — all gated on the
approval decisions in `00_EXECUTIVE_SUMMARY.md`.

**Benchmark harness complete** (`benchmarks/`): run.mjs, engine.mjs, ref.mjs, compare.mjs, profiles.json,
results.json, swisseph-compare.json. Headline: astronomy-engine vs Swiss Eph ≤0.6′; ayanamsa constant
14.5″ (convention); tithi ayanamsa-invariant (proven); geo-vs-topo Moon up to 52′ (convention).

---

## Phase checklist (master prompt §4–§13)

- ✅ **Phase A — Audit current implementation.** `01_...` (incl. 2nd-pass corrections).
- ✅ **Phase B — Competitor reverse engineering.** `02_...` (documented + output-comparison; REA note included).
- ✅ **Phase C — Astronomical library research.** `03_...`.
- ✅ **Phase D — Feature-specific calculation research** (15 features). `04_...`.
- ✅ **Phase E — Experimental benchmarking.** `05_...` + `benchmarks/` (first-party Swiss Eph).
- ✅ **Phase F — AI-dependency elimination analysis.** `06_...`.
- ✅ **Phase G — Architecture alternatives.** `08_...`.
- ✅ **Phase H — Licensing & financial feasibility.** `07_...`.
- ✅ **Phase I — Proposed calculation standards.** `08_... §3`.
- 🟡 **Phase J — Proof of concept.** Benchmark harness in `benchmarks/` serves as the PoC (planetary calc,
  Swiss-Eph comparison, tithi-invariance, geo/topo). Further PoCs (Ashtakoota/numerology/muhurat sandboxes)
  optional, gated on approval; NOT built into production.

---

## Feature inventory (15) — audit progress

Source of truth being mapped: `backend/src/modules/gemstone/*`, `backend/src/modules/muhurat/*`,
`backend/src/routes/*`, `backend/src/services/*`, `backend/src/controllers/*`.

| # | Feature | Primary code located | Deterministic? | Audited |
|---|---------|---------------------|----------------|---------|
| 1 | Tarot Prediction | `routes/tarotRoutes.ts` | FE draw + AI-interp (cards validated, never from model) | ✅ |
| 2 | Daily Horoscope | `services/dailyHoroscopeService.ts` (OpenRouter, cached) + `astroApiService` (EXT) | AI-generative generic sun-sign; 2 paths | ✅ |
| 3 | Janma Kundali | `modules/gemstone/kundali.ts`, `chart.engine.ts`, `analysis.ts` | ✅ deterministic (astronomy-engine) | ✅ |
| 4 | Love Compatibility | `modules/gemstone/ashtakoota.ts`, `match.ts` | ✅ deterministic 36-pt Ashtakoota | ✅ |
| 5 | Hasta Rekha (Palmistry) | NONE in backend (config/billing only) | ⚠️ no CV/deterministic backend — grounding gap | ✅ (neg) |
| 6 | Ratna Jyotish (Gemstone) | `modules/gemstone/gemstone.service.ts`, `recommendation.ts` | ✅ det. rule engine + AI explanation | ✅ |
| 7 | Namank Jyotish (Lucky Name) | FE `NameDestinyReport/*`; backend route is legacy shim | ✅ det. (frontend numerology) | 🟡 (verify FE maps) |
| 8 | Baby Name Jyotish | `modules/gemstone/babyName.ts` + FE `features/babyName/*` | ✅ det. Panchang + FE dataset | ✅ |
| 9 | Lucky Vehicle Number | `modules/gemstone/vehicleNumber.ts` | ✅ det.; refuses to invent rule | ✅ |
| 10 | Muhurat Finder | `modules/muhurat/search.ts`, `rules.ts` | ✅ det. (deep read pending) | 🟡 |
| 11 | Know Your Karma | FE `components/karma/KarmaBot.tsx`; backend TBD | TBD | ⬜ |
| 12 | Divya Margdarshak / AI Guru | `routes/innerVoiceRoutes.ts` | AI-interp grounded in birth+today Panchang (RAG-like) | 🟡 |
| 13 | Karma Sankhya | TBD (locate) | TBD | ⬜ |
| 14 | Bhavishya Marg | TBD (locate) | TBD | ⬜ |
| 15 | Divya Shloka | FE `data/shlokaCatalog.ts` | curated catalog (verify provenance/copyright) | 🟡 |

---

## Confirmed facts so far (with evidence)

- **Backend stack:** Express + TypeScript (ESM), Prisma 7 + `@prisma/adapter-pg` (Neon PG),
  Razorpay, Socket.io, Sentry. `backend/package.json`. No Python anywhere in repo
  (`find` for requirements/pyproject/Pipfile → none).
- **Astronomical engine in use:** `astronomy-engine` ^2.1.19 (pure JS/TS, VSOP87-class analytical).
  Used only inside `modules/gemstone/*` and `modules/muhurat/festivals.ts`.
  **No Swiss Ephemeris anywhere.**
- **Kundali/chart conventions (`chart.engine.ts`):**
  - Sidereal (Nirayana), **Lahiri** ayanamsa, J2000=23.85306°, advanced by IAU general
    precession in longitude `(5028.796195·T + 1.1054348·T²)/3600`. This is a **mean/precession
    approximation of Lahiri**, NOT the ICRC/Swiss-Eph SIDM_LAHIRI definition → accuracy delta to verify.
  - **Rahu/Ketu = MEAN node** (Meeus ch.47), Ketu opposite.
  - **Houses = whole sign only.**
  - Planets **geocentric** (not topocentric); Moon parallax up to ~1° unhandled on boundaries.
  - Latitudes beyond ±66° rejected.
  - Navamsa via continuous `floor(lon·9/30)%12` mapping (needs validation vs standard varga rules).
  - Only D1 + D9; no other vargas, no Shadbala, no Ashtakavarga.
- **AI providers:** OpenRouter / OpenAI-style, configured in `config/aiModels.ts`, `aiPricing.ts`.
  Wallet/coin tool-billing wraps AI feature calls. (details pending audit)

## Open questions / to verify

- Exact numeric delta between the code's "mean Lahiri" and true Lahiri (benchmark in Phase E).
- Where each AI-driven feature gets its *structured* data vs free AI generation.
- `astroApiService.ts` — does it call an external astrology API? (209 lines, not yet read)
- Palmistry, Know Your Karma, Karma Sankhya, Bhavishya Marg, Divya Shloka, Divya Margdarshak — locate code.

## User direction (2026-12-02) — DECIDED

- **Priority = ACCURACY-FIRST.** Do Phase C (Swiss Ephemeris + library research) + Phase E
  (benchmark harness: mean-Lahiri vs true Lahiri, geocentric vs topocentric Moon) now.
- **Competitors (Phase B) = may include public JS/network inspection** via REA browser tools where
  competitor ToS permits (plus official/API docs + output comparison). Deferred until after accuracy track.

### Phase C/E work log
- Sandbox benchmark harness lives in `docs/research/astrology-engine/benchmarks/` (standalone Node
  scripts importing the already-installed `backend/node_modules/astronomy-engine`; NO new prod deps,
  NO manifest change). Node v24.13.1, astronomy-engine 2.1.19 confirmed available.

## Resume instructions

1. Read this tracker + `01_CURRENT_IMPLEMENTATION_AUDIT.md`.
2. Continue reading unaudited feature files listed above.
3. Then proceed Phase B/C using WebSearch/WebFetch + REA browser tools for public competitor JS/network.
4. Update this tracker's tables after each work block.
