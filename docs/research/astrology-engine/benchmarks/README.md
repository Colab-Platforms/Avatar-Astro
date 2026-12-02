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

## Results (2026-12-02 runs)
- **run-prod.mts:** 12 profiles total, **12 comparable, 0 skipped**, **249/249 invariants passed**, golden written.
- **compare-prod.mts:** **12/12 comparable**, max non-Moon planet Δ **0.6′**, ayanamsa Δ constant **14.52″**,
  all within component tolerances (planet ≤2′, Moon ≤2′, node ≤2′). Ascendant cross-check: **not available** —
  the WASM `houses_ex` signature differs and returned null (see Limitations); ascendant regression is covered
  by the golden gate instead.
- Component tolerances (arcmin): planet 2.0, Moon 2.0, ascendant 5.0, node 2.0; ayanamsa 60″.

## Harness limitations (be honest)
1. **Ascendant vs Swiss-Eph not yet wired** — `swisseph-wasm.houses_ex` arg/return shape differs from the
   native API; needs correct wiring (or `swe_houses_armc`) to cross-check Lagna. Golden gate covers regressions.
2. **Moshier mode** (not `.se1`) — see above; adequate, documented.
3. **Ayanamsa compared mean-vs-mean** (`get_ayanamsa_ut`); true/nutation (`get_ayanamsa_ex_ut`) is a separate
   convention — the 14.52″ is the mean-Lahiri anchor delta (ICRC-official vs Swiss-Eph implementation).
4. **Dasha/Ashtakoota** validated for internal determinism + golden, not yet against PyJHora/JHora reference
   values (see `02_...` open items; PyJHora is AGPL/Python — sandbox-only if attempted).
5. `profiles.json` is 12 synthetic profiles; broaden for wider coverage before production sign-off.

## Files
`profiles.json` (inputs) · `results.json`, `swisseph-compare.json` (Layer-2 outputs) ·
`prod/golden.json` (regression snapshot) · `prod/prod-results.json`, `prod/compare-prod-results.json`.
