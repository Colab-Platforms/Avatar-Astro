# 05 — Accuracy Benchmarks (Phase E)

**Method.** Standalone, reproducible scripts in `benchmarks/` compute MyBhagya's exact formulas (copied
verbatim from `chart.engine.ts`/`panchang.ts`, using the installed `astronomy-engine`) and compare them
to **Swiss Ephemeris 2.10.03** (`swisseph-wasm`, Moshier mode) as an independent reference engine, over
12 synthetic profiles (`profiles.json`) spanning boundary, historical, international and DST cases.
No production code touched. Re-run per `benchmarks/README.md`. Raw data: `results.json`,
`swisseph-compare.json`. **Dates generated:** 2026-12-02.

Evidence class: these are **OBSERVED/CONFIRMED** numerical outputs from two independent engines run
locally; not estimates.

> **UPDATE (ASTRO-CP0-B): production-bound harness added.** The original `run.mjs`/`compare.mjs` reproduced
> the formulas. A new **`benchmarks/prod/`** harness now imports the **actual production TypeScript functions**
> (`computeBirthChart`, `nakshatraOf`, `vimshottari`, `koota`, `limbsAt`, `resolveLocalInstant`) via `tsx` and:
> (a) `run-prod.mts` — a **portable golden-snapshot regression gate** (no Swiss Eph, no external deps; **12/12
> profiles comparable, 0 skipped, 249/249 invariants passed**) with sign/nakshatra/pada **boundary
> classification** + **timezone/historical** offset checks (IST +330, Kolkata-1942 +390, London-BST +60,
> NYC-EST −300 all verified); (b) `compare-prod.mts` — production vs Swiss-Eph with **component tolerances**
> (planet/Moon/node ≤2′, ascendant ≤5′), Swiss Eph **isolated** via dynamic import that skips cleanly if
> absent. Running it reproduced the numbers below from production code (max non-Moon Δ **0.6′**, ayanamsa Δ
> constant **14.52″**). **Moshier vs .se1:** the reference runs Swiss-Eph Moshier mode (no data files; ~<1″–few″,
> adequate); `.se1` data-file mode (~0.001″) is unnecessary here. **Known limitation:** ascendant-vs-Swiss-Eph
> is not yet wired (WASM `houses_ex` signature differs) — ascendant regressions are caught by the golden gate.
> See `benchmarks/README.md`. The copied-formula numbers below therefore now double as production-verified.

---

## B1. Planet longitudes — MyBhagya (astronomy-engine) vs Swiss Ephemeris

Δ = angular separation of sidereal longitudes, **arcminutes**, same resolved UTC instant, Lahiri sidereal.

| Profile | Sun | Moon | Mars | Merc | Jup | Ven | Sat | Rahu(mean) |
|---------|----|----|----|----|----|----|----|----|
| P01 Delhi noon | 0.49 | 0.49 | 0.47 | 0.49 | 0.48 | 0.48 | 0.48 | 0.24 |
| P02 Mumbai sunrise | 0.02 | 0.05 | 0.03 | 0.04 | 0.03 | 0.12 | 0.06 | 0.24 |
| P03 Chennai midnight | 0.06 | 0.04 | 0.12 | 0.02 | 0.02 | 0.04 | 0.16 | 0.24 |
| P04 Kolkata 1942 DST | 0.08 | 0.10 | 0.08 | 0.10 | 0.15 | 0.08 | 0.10 | 0.24 |
| P05 Delhi pre-1955 | 0.04 | 0.10 | 0.05 | 0.04 | 0.01 | 0.04 | 0.04 | 0.24 |
| P06 London BST | 0.14 | 0.15 | 0.15 | 0.20 | 0.09 | 0.14 | 0.10 | 0.24 |
| P07 London (DST edge) | 0.10 | 0.10 | 0.10 | 0.11 | 0.09 | 0.09 | 0.00 | 0.24 |
| P08 NYC EST | 0.35 | 0.36 | 0.36 | 0.33 | 0.44 | 0.34 | 0.30 | 0.24 |
| P09 Sydney | 0.31 | 0.32 | 0.37 | 0.36 | 0.31 | 0.31 | 0.35 | 0.24 |
| P10 Reykjavik | 0.02 | 0.01 | 0.01 | 0.09 | 0.02 | 0.02 | 0.08 | 0.24 |
| P11 Varanasi Sankranti | 0.54 | 0.51 | 0.54 | 0.54 | 0.60 | 0.54 | 0.34 | 0.24 |
| P12 Bengaluru new moon | 0.49 | 0.51 | 0.55 | 0.50 | 0.40 | 0.52 | 0.43 | 0.24 |

**Result: maximum planet Δ = 0.60 arcmin (0.01°).** Rahu (mean node) Δ is a constant **0.24′**.

**Interpretation.**
- For scale: 1 sign = 30°, 1 nakshatra = 13°20′ = 800′, 1 pada = 3°20′ = 200′, 1° = 60′. A 0.6′ error is
  **0.3 % of a pada**. It can only change a sign/nakshatra/pada assignment when a body sits within ~0.6′
  of an exact boundary.
- The Δ decomposes into: (a) the **constant 0.24′ (14.5″) ayanamsa-anchor offset** (see B2), present in
  every body; plus (b) small **ephemeris** differences between astronomy-engine and Swiss-Moshier (~0.1–0.4′),
  larger for profiles like P08/P09/P11/P12.
- **Conclusion:** `astronomy-engine` is accurate enough for Vedic astrology to sub-arcminute. It does **not**
  need to be replaced by Swiss Ephemeris on accuracy grounds. (Licensing reinforces this — see §07.)

## B2. Lahiri ayanamsa — observed offset at four sampled epochs

First-party Swiss-Eph `SE_SIDM_LAHIRI` vs MyBhagya mean-Lahiri (`LAHIRI_AYANAMSA_J2000 = 23.85306` +
IAU precession `(5028.796195·T + 1.1054348·T²)/3600`):

| Epoch | Swiss-Eph Lahiri | MyBhagya mean | Δ |
|-------|-----------------|---------------|---|
| 1900-01-01 | 22.460531° (22°27′37.9″) | 22.456498° (22°27′23.4″) | **14.52″** |
| 1950-01-01 | 23.158725° (23°09′31.4″) | 23.154693° | **14.52″** |
| 2000-01-01 12:00 | 23.857092° (23°51′25.5″) | 23.853060° (23°51′11.0″) | **14.52″** |
| 2025-01-01 | 24.206343° (24°12′22.8″) | 24.202311° | **14.52″** |

The offset varies by less than 0.1″ at these four samples over 125 years. The two references are:
- MyBhagya: 23.85306° — within **0.6″ of the ICRC/Indian-official Lahiri** J2000 value (23.853222°, per
  published references; CONFIRMED-secondary).
- Swiss-Eph implementation: 23.857092° (14.5″ higher; CONFIRMED first-party).

MyBhagya retains its ICRC-aligned default and offers 23.857092° as the alternative reference anchor,
using its existing precession polynomial in both modes. The fixed shift can move a longitude across
a nearby classification boundary and can change timing calculations such as the Vimshottari balance.
The sample agreement covers mean ayanamsa at the stated epochs. Planet and Ascendant comparisons
also depend on coordinate-frame, nutation and ephemeris conventions. Astrodienst documents its
standard Lahiri mode as used by the Indian Astronomical Ephemeris since 1985.
[Swiss Ephemeris programming manual](https://www.astro.com/swisseph/swephprg3.htm)

## B3. Tithi is ayanamsa-INVARIANT — PROVEN

`run.mjs` computes each profile's tithi three ways: from the tropical Moon−Sun elongation (`MoonPhase`),
and from the *sidereal* Moon−Sun difference using ayanamsa = 0 and ayanamsa = 99.1234°.

**All 12 profiles: identical tithi all three ways.** Because tithi is a *difference* of longitudes, any
uniform ayanamsa cancels exactly. ⇒ The Lahiri anchor question (B2) has **zero effect on tithi** (number,
name, paksha, and — since the boundary search is on the same elongation — start/end). It **does** affect
Panchang elements that are absolute sidereal longitudes: **nakshatra, pada, Moon Rashi, yoga**, and
**masa naming / Adhika** (sidereal Sun sign at the new-moon Sankranti). This corrects the audit's earlier
framing and confirms the user's hypothesis.

## B4. Geocentric vs topocentric Moon — a CONVENTION question, quantified

`astronomy-engine` (and the current engine) uses **geocentric** Moon. Topocentric Moon = geocentric minus
the observer's geocentric position vector (lunar parallax up to ~1°). Δ (topo − geo), sidereal:

| Profile | Δ (arcmin) | geo nakshatra/pada | topo nakshatra/pada | differs? |
|---------|-----------|--------------------|---------------------|----------|
| P01 Delhi noon | −52.55 | Rohini p4 | Rohini p3 | **pada** |
| P02 Mumbai sunrise | +40.21 | Purva Bhadrapada p4 | Purva Bhadrapada p4 | no |
| P03 Chennai midnight | −13.60 | Krittika p2 | Krittika p2 | no |
| P04 Kolkata 1942 | −41.86 | Mrigashira p3 | Mrigashira p3 | no |
| P05 Delhi pre-1955 | +25.49 | Mula p4 | Purva Ashadha p1 | **nakshatra** |
| P06 London BST | −31.55 | Shatabhisha p1 | Shatabhisha p1 | no |
| P08 NYC EST | −2.32 | Mula p3 | Mula p3 | no |
| P09 Sydney | −30.62 | Shatabhisha p3 | Shatabhisha p3 | no |
| P10 Reykjavik | −14.61 | Shravana p4 | Shravana p4 | no |
| P11 Varanasi Sankranti | +19.09 | Shravana p3 | Shravana p4 | **pada** |
| P12 Bengaluru new moon | +43.94 | Punarvasu p4 | Punarvasu p4 | no |

**Up to ~52′; flips nakshatra or pada in 3 of 12 boundary-stressed cases (25%).** This affects
nakshatra, pada, Baby-Name syllable, Vimshottari dasha start, and the Moon kootas in Ashtakoota —
**but only which convention is "correct" decides whether geo or topo is the defect.**

**Convention evidence (to firm up in Phase B / competitor RE):**
- The **Rashtriya Panchang / Indian Astronomical Ephemeris** "Drik Ganita" standard computes tithi,
  nakshatra, yoga, karana from **geocentric** apparent sidereal Sun/Moon; topocentric correction is
  applied to **rise/set** (moonrise/moonset), not to nakshatra/tithi. (INFERRED from multiple secondary
  sources; to be confirmed against AstroSage/Drik output in `02_...`.) ⇒ MyBhagya's **geocentric Moon is
  aligned with the mainstream Drik Vedic convention**; topocentric is a documented *option* some software
  (e.g. certain Lahiri-topocentric modes) offers but is **not** the default standard.
- **Do not treat geocentric as a defect.** Recommended: keep geocentric as default (matches Rashtriya
  Panchang); optionally expose topocentric as a labelled alternative. Decision belongs with a qualified
  astrologer (Phase I).

## B5. Timezone / DST handling

`birth.time.ts` logic (replicated in the harness) resolved all historical/international profiles via ICU
tzdata, including India's 1942 DST window and pre-1955 offsets (P04/P05 resolved to distinct UTC instants
with correct historical offsets). DST-gap rejection is implemented; note the sample profile P07
(1980-03-16 01:30 London) is **before** the 02:00 gap so it correctly resolves — to exercise rejection use
a time inside 02:00–03:00. No timezone discrepancies found. (ICU historical-offset accuracy inherits from
the Node runtime's tzdata; adequate and standard.)

---

## Benchmark conclusions (feed into §08 architecture, §09 roadmap)
1. **Keep `astronomy-engine`.** Sub-arcminute agreement with Swiss Eph; MIT-licensed; pure JS fits the TS
   backend; no native build, no Python service, no AGPL exposure. Use Swiss Eph as a **validation reference**
   in CI, not in production.
2. **Ayanamsa:** optional one-constant alignment is a *convention* decision (ICRC-official vs Swiss-Eph).
   Document whichever is chosen; expose it in result metadata. Current value is defensible (ICRC-official).
3. **Tithi** needs no change (ayanamsa-invariant).
4. **Geocentric Moon** is the correct default for Drik Vedic; topocentric optional, astrologer-decided.
5. **Mean vs true node:** pure convention (both widely used); make it a labelled option (see §04/§08).

## Open benchmark items (next sessions)
- Compare MyBhagya tithi/nakshatra/yoga/vara/masa **timings** vs Drik Panchang published values for the same
  dates (Phase B output comparison).
- Benchmark Vimshottari dasha start dates vs Jagannatha Hora / AstroSage for 2–3 profiles.
- Benchmark ascendant (Lagna) vs Swiss-Eph `houses_ex`/`armc` for the timed profiles.
- Ashtakoota total vs AstroSage/Prokerala for a fixed couple (expect convention-driven differences).
