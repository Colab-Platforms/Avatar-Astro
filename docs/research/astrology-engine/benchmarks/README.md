# Accuracy benchmark harness (Phase E / ASTRO-CP0-B)

Reproducible scripts that validate MyBhagya's calculation engine. **Research only — no production code or
deps are modified.** Two layers:

## Layer 1 — PRODUCTION-BOUND harness (authoritative) · `prod/`
Imports the **actual production functions** from `backend/src/modules/gemstone/*` via `tsx` (which the backend
already has) — NOT copied formulas — so it protects against real production-code regressions.

- `prod/run-prod.mts` — runs production `computeBirthChart`, `nakshatraOf`, `vimshottari`, `koota`, `limbsAt`,
  `resolveLocalInstant` over `profiles.json`; checks invariants + sign/nakshatra/pada boundary classification +
  timezone/historical offsets; diffs against a committed **`golden.json`** snapshot (epsilon 1e-6). **This is
  the portable CI regression gate — no Swiss Ephemeris, no external deps.** Exit 1 on regression/invariant fail.
  - Run: `cd backend && npx tsx ../docs/research/astrology-engine/benchmarks/prod/run-prod.mts`
  - After an *intended* calc change: `GOLDEN_UPDATE=1 … run-prod.mts` to re-snapshot.
  - Determinism: dasha uses a fixed reference `NOW=2026-01-01`; Ashtakoota uses a fixed partner Moon (100°).
- `prod/compare-prod.mts` — production functions vs **Swiss Ephemeris** reference (component tolerances, not a
  gate). Swiss Eph is **isolated**: dynamic-imported from `$SWISSEPH_WASM`; if unset/missing it **skips (exit 0)**
  so it never becomes a production or CI dependency.
  - Run (dev only): install `swisseph-wasm` in a throwaway sandbox OUTSIDE the repo, then
    `cd backend && SWISSEPH_WASM="<sandbox>/node_modules/swisseph-wasm/src/swisseph.js" npx tsx ../docs/research/astrology-engine/benchmarks/prod/compare-prod.mts`
  - Outputs `prod/compare-prod-results.json`.

## Layer 2 — approach-validation scripts (secondary) · root of `benchmarks/`
`run.mjs`, `engine.mjs`, `ref.mjs`, `compare.mjs` reproduce the formulas independently (copied from the source).
Useful to validate the *mathematical approach* and for the tithi-invariance / geo-vs-topo experiments, but
**not** the production regression gate (Layer 1 is). Repo paths are now derived from the script location
(override with `$REPO_ROOT`); `compare.mjs` needs `swisseph-wasm` on its module path.

## Swiss Ephemeris: Moshier mode vs data-file mode (IMPORTANT)
`swisseph-wasm` here runs in **Moshier analytic mode** (no `.se1` ephemeris data files bundled). Accuracy:
- Moshier: ~<1″ for the Sun, ~a few arcseconds for Moon/planets over modern centuries — **far** below the
  arcminute scale that matters for sign/nakshatra/pada. Adequate as a convention/accuracy reference.
- Data-file mode (`SEFLG_SWIEPH` + `.se1` files, JPL DE-derived): ~0.001″. Not needed for this comparison;
  would only matter for sub-arcsecond work. If ever required, download `.se1` files and set the ephe path.
The 0.6′ production-vs-Swiss deltas we see are **dominated by the 14.52″ ayanamsa-anchor convention + the
astronomy-engine-vs-Moshier model difference**, not by Moshier's own error.

## CI gate (ASTRO-CP1)
`.github/workflows/astro-benchmark.yml` (additive; does not touch `backend-ci.yml`):
- **golden-gate** job — runs `run-prod.mts` (production calc vs golden). No DB, no credentials, no Swiss Eph.
- **swisseph-ref** job — installs `swisseph-wasm` into a throwaway temp dir (AGPL, **never** in
  `backend/package.json`) and runs `compare-prod.mts`; fails on tolerance breach. Explicitly-enabled,
  isolated reference — kept separate so a reference-tool issue can't mask the golden gate.

## Results (2026-12-02, CP1)
- **run-prod.mts (golden gate):** 12 declared | manifest 12 | **11 resolved + 1 expected DST-gap rejection
  (P07)** | **346/346 invariants passed** | golden matches → **PASS (exit 0)**. Fails on: manifest drift
  (missing/unexpected/duplicate id), unexpected skip/calc error, invariant failure, **missing golden**, or any
  regression. Golden updates ONLY via `GOLDEN_UPDATE=1` (CI never self-updates).
- **compare-prod.mts (reference):** **11/12 comparable** (P07 = expected DST-gap skip). All four required
  comparisons present and within tolerance: **Moon ≤0.51′, Node (Rahu mean) 0.24′, Ascendant ≤0.53′,
  Ayanamsa 14.52″**; max non-Moon planet Δ **0.6′** → **REFERENCE PASS (exit 0)**. Breach ⇒ exit 1.
- Component tolerances: planet 2.0′, Moon 2.0′, ascendant 5.0′, node 2.0′, ayanamsa 60″.

## Harness limitations (honest) + deferred reference comparisons
1. **Ascendant comparison WIRED** (fixed): `houses_ex(jd, SEFLG_SIDEREAL, lat, lon, "W").ascmc[0]`. ≤0.53′.
2. **Moshier mode** (no `.se1`) — ~<1″–few″, adequate; documented. `.se1` data-file mode unnecessary here.
3. **Ayanamsa compared mean-vs-mean** (`get_ayanamsa_ut`); the 14.52″ is the mean-Lahiri anchor delta
   (ICRC-official vs Swiss-Eph implementation) — a convention, not an error.
4. **DEFERRED (explicitly scheduled, NOT silently passed):** Dasha dates, Navamsa/varga, and Ashtakoota
   per-koota totals are validated for internal determinism + golden only — **not yet** cross-checked against
   an independent reference (PyJHora/JHora; AGPL/Python, sandbox-only). These must be added **before**
   ASTRO-CP9/CP10 modify compatibility/varga logic. Tracked in `00_TASK_TRACKER.md` + `02_...` open items.
5. `profiles.json` is 12 synthetic profiles; broaden before production sign-off (ASTRO-CP14).

## Files
`profiles.json` (inputs) · `results.json`, `swisseph-compare.json` (Layer-2 outputs) ·
`prod/golden.json` (regression snapshot) · `prod/prod-results.json`, `prod/compare-prod-results.json`.
