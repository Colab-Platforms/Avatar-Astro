# Vedic-only conversion: conventions, ayanamsa comparison, monthly caching, incident note

Status: working notes for the local, uncommitted Vedic conversion. Nothing here has been deployed. Written 2026-12-10.

## 0. Update: the ayanamsa correction is implemented (2026-12-10)

Section 3 below is the earlier comparison, kept as the evidence trail. The decision it led to is now in the code.

**Exact convention** (also in the header of `chart.engine.ts`):

* Defined value: 23°15'00.658" on 21 March 1956, 0h TDT (JD 2435553.5). This is a TRUE value (it includes the nutation in longitude of that instant).
* MEAN ayanamsa(t) = MEAN(t0) + longitude of the mean equinox of t measured on the mean ecliptic of t0 (IAU 2006 / P03 precession, Fukushima-Williams angles). MEAN(t0) = defined value − nutation(t0) = 23.245513°.
* TRUE ayanamsa(t) = MEAN(t) + nutation in longitude (IAU 2000B, `Astronomy.e_tilt`).
* Planets and the Ascendant are referred to the TRUE equinox of date, so sidereal = tropical − TRUE ayanamsa (equivalently mean-equinox longitude − MEAN ayanamsa: nutation cancels). Rahu and Ketu are mean-node values referred to the MEAN equinox, so they use the MEAN ayanamsa.
* Before: the engine subtracted the MEAN ayanamsa from TRUE-equinox longitudes and used 23.85306° at J2000 (14.4" below the standard value). Both are fixed. Verified that the engine's tropical longitudes are true-equinox: they equal the independently computed mean-equinox longitude plus Δψ to 0.01" at six epochs.
* Resulting values (mean / true): 1900-01-01 22.4605° / 22.4653°; 2000-01-01 23.8570° / 23.8531°; 2025-01-01 24.2063° / 24.2064°; 2026-01-01 24.2203° / 24.2218°.

**What it was checked against, and what that does and does not prove**

| Check | Result | Limits |
|---|---|---|
| Swiss Ephemeris output recorded in this repo (`docs/research/astrology-engine/benchmarks/prod/compare-prod-results.json`: swisseph-wasm 2.10.03, Moshier mode, `SE_SIDM_LAHIRI`, generated 2026-12-03) for 11 charts, 1942–2026, latitudes −34° to +64° | Sun ≤ 1.0" (mean −0.1"), mean Rahu ≤ 0.3", sidereal Ascendant ≤ 0.2", Moon ≤ 3.9"; Mars/Mercury/Venus/Jupiter/Saturn ≤ 13.6" with mean error < 1" (zero-mean scatter between two planetary models). The previous engine was off by up to 32" on the Sun. | RECORDED, not regenerated: Swiss numbers from an earlier benchmark, taken on trust, 11 charts only. Superseded by the LIVE run in section 0.1. |
| NASA JPL Horizons planet positions, 8 epochs 2000–2027 | ≤ 0.003° | Proves planet positions, not the ayanamsa. |
| Independent formulation (general precession p_A, different coefficients) every 10 years 1900–2100 | agrees to 0.0005° | Proves the matrix code, not that the definition is the one to follow. |
| 1900 value recalled from the Indian Astronomical Ephemeris (22°27'37.7") | within 0.001° | Recalled, not fetched. |
| Spica (Chitra) placement stated in the Swiss documentation (179°58'58" in 2000) | within 0.004° | Star coordinates entered from memory. |
| Drik Panchang published values (24.213073°, 24.227035°) | engine is 0.0064° below on both dates (offset stable) | Drik appears to use the zero-at-285-CE constant; Sun ingress about 9 minutes earlier than Drik, Moon boundaries about 0.7 minute. Existing Drik pada-boundary test: 0.1–1.1 minutes. |

**Is it independently verified?** Yes, as of 2026-12-10, by a LIVE Swiss Ephemeris run (section 0.1). The recorded comparison in the table above is the older, second-hand evidence and is kept for the record.

### 0.1 Live independent comparison with Swiss Ephemeris (2026-12-10)

**Tool and isolation.** `swisseph-wasm` 0.1.0 from npm, which reports Swiss Ephemeris **2.10.03**, installed with `npm install` into a throwaway folder in the session's temporary scratch directory, OUTSIDE the repository. Nothing was added to any `package.json` or lockfile, no binary is in the repository, and Swiss Ephemeris is not used by the application at run time. Licence: the wrapper is GPL-3.0-or-later; the Swiss Ephemeris itself is AGPL-3.0 or the paid Swiss Ephemeris Professional Licence (Astrodienst). Using it locally as a reference tool distributes nothing; shipping it in, or serving it from, MyBhagya would trigger those terms (see `docs/research/astrology-engine/07_LICENSING_AND_COST_ANALYSIS.md`).

**Matching settings.** `SE_SIDM_LAHIRI`; `SEFLG_SIDEREAL`; Moshier ephemeris (no `.se1` files); geocentric, apparent positions (Swiss default: light time, aberration, deflection, nutation); mean node (`SE_MEAN_NODE`); Ascendant from `swe_houses_ex(SEFLG_SIDEREAL, "W")`; the same UT instant and the same geographic coordinates on both sides, each library applying its own Delta-T. True ayanamsa = `swe_get_ayanamsa_ex_ut(jd, SEFLG_MOSEPH)`, mean = with `SEFLG_NONUT`.

**Sample.** 400 pseudo-random instants (fixed seed), 1900–2100, every hour of the day, at 10 places (Delhi, Mumbai, Chennai, London, New York, Sydney, Helsinki, Quito, Reykjavik, Cape Town; latitude −34° to +64°). Boundary checks: 6,000 more instants for the Sun, Moon, Mars, Saturn and Rahu. Script: `docs/research/astrology-engine/benchmarks/prod/live-swiss-lahiri.mts` (skips unless `SWISSEPH_WASM` points to a sandbox install).

**Results, engine minus Swiss, arcseconds** (mean / mean of |d| / 95th percentile of |d| / max |d|):

| Quantity | mean | mean abs | p95 | max |
|---|---|---|---|---|
| Lahiri ayanamsa, TRUE | −0.18 | 0.18 | 0.30 | 0.40 |
| Lahiri ayanamsa, MEAN | −0.17 | 0.17 | 0.17 | 0.17 |
| Mean Rahu / Ketu | 0.11 | 0.11 | 0.16 | 0.16 |
| Sidereal Ascendant | 0.63 | 0.63 | 2.33 | 3.63 |
| Sun | 0.76 | 1.03 | 4.16 | 5.63 |
| Moon | 10.65 | 10.78 | 53.49 | 69.01 |
| Mercury | 0.67 | 2.35 | 6.22 | 12.14 |
| Venus | 0.73 | 2.21 | 6.42 | 17.05 |
| Mars | 1.14 | 1.66 | 5.24 | 12.08 |
| Jupiter | 0.40 | 2.86 | 6.85 | 9.77 |
| Saturn | −0.30 | 3.18 | 8.47 | 12.97 |

Rashi / Nakshatra / pada disagreements in 6,000 instants: Sun 0 / 1 / 1, Moon 0 / 0 / 5, Mars, Saturn and Rahu 0 / 0 / 0. Every one of them is a position closer to the boundary than the two calculations differ (checked automatically; no unexplained case).

**What explains the differences**

1. **Ayanamsa: a constant 0.17" anchor offset, not a formula difference.** The engine reproduces the defined value exactly (TRUE 23.250183° = 23°15'00.658" at 21 March 1956). Swiss's own `SE_SIDM_LAHIRI` gives 23.250221° at that epoch, 0.14" higher, from its own realisation of the anchor (its nutation value and frame path). The offset is the same from 1900 to 2100 (mean ayanamsa: exactly 0.172" at every instant), so precession agrees. Spot values (UT 0h, Swiss / engine, TRUE): 1900-01-01 22.465373 / 22.465336; 2000-01-01 23.853203 / 23.853126; 2025-01-01 24.206398 / 24.206362; 2100-01-01 25.255182 / 25.255131. The convention was NOT changed to remove 0.17": it is 1/20,000 of a pada.
2. **Moon and Sun after about 2020: Delta-T, not the engine.** astronomy-engine extrapolates Delta-T (TT−UT) to 75.3 s in 2026, 93.8 s in 2050 and 203.7 s in 2100; Swiss uses 68.8 s, 74.7 s and 93.4 s. Up to 2000 they agree within 1 s. Evaluating the engine at the same TT as Swiss removes the effect: Moon max 3.8", Sun max 1.8", Rahu max 0.26". Today the effect is about 2.5" on the Moon (the observed Delta-T in 2026 is about 69 s, so here Swiss is closer). For 2075–2100 it reaches about 30–65" on the Moon, i.e. Moon-based times (Nakshatra ends) about 1–2 minutes off. Future Delta-T is a prediction in both libraries; astronomy-engine's only alternative model holds Delta-T at 70 s after 2020, which is not better. Left unchanged and documented.
3. **Other planets: up to 18"** is the difference between astronomy-engine's shortened planetary theory and Swiss's Moshier theory (the earlier JPL Horizons check gave ≤ 0.003° = 11"). Zero-mean scatter, far below any sign, Nakshatra or pada scale.

**No calculation defect was found, so the engine was not changed.** The only code changes from this audit are naming and documentation (`ayanamsaTrueDegrees` added next to `ayanamsaDegrees`, which stays the MEAN value for compatibility).

Tests: `modules/gochar/__tests__/lahiri.reference.test.ts` (defined value, p_A cross-check 1900–2100, nutation cancellation, recorded Swiss comparison, Spica), `reference.test.ts` (JPL, Drik offset), `gemstone/__tests__/chart.test.ts`.

### 0.2 Sun ingress dates and English display names (2026-12-11)

**Before:** the Rashi pages, cards, wheel and selectors showed a fixed table of Sun-transit ranges ("Apr 14 - May 14" ...), stored twice (`frontend/src/data/zodiacData.ts` and `routes/zodiacRoutes.ts`). The table was the sidereal one, but a fixed table cannot be right every year: the engine gives Makara 2025 ending on 12 Feb (table: 13 Feb) and several 2027 boundaries a day later than the table.

**Now:** `modules/gochar/sunIngress.ts` uses the existing `findIngresses(from, to, ["Sun"])` (sidereal apparent Sun, true Lahiri ayanamsa, 12 h scan + bisection to 30 s; no engine change, no new library) to find the twelve Sun ingresses (Surya Sankranti) of a calendar year in IST. The IST time shown is rounded to the nearest minute. Dhanu (entered in December) ends at the next year's Makara Sankranti in January. Years outside 1900–2100 are refused, and if the engine does not return exactly one ingress per Rashi the route answers 503: the frontend then says the dates could not be calculated and shows no fallback dates.
- `GET /api/zodiac/sun-ingress?year=YYYY` (public, cacheable) gives each Rashi's `entersAt`/`entersIst` and `leavesAt`/`leavesIst`.
- `GET /api/zodiac/signs` keeps its shape; `dates` is now computed for the current IST year (`dates_year`), in the old "Apr 14 - May 14" form (entry date to the day before the next ingress date). New field `english`.
- The frontend stores no dates: `lib/sunIngress.ts` fetches the year, `components/zodiac/SunTransit.tsx` shows a range ("15 Jun – 16 Jul 2026", both years across the new year) on cards and selectors, and the full entry and exit moments in IST, with a year selector, on each Rashi profile.

**Independent check (sandbox only, Swiss Ephemeris 2.10.03 via swisseph-wasm, Moshier, `SE_SIDM_LAHIRI`, sidereal apparent Sun):** every 2026 ingress agrees within 0.77 minutes; over the years 1900, 1925, ..., 2100 the largest difference is 2.07 minutes (Delta-T, see 0.1). Engine 2026 ingresses, IST: Makara 14 Jan 15:07, Kumbha 13 Feb 04:09, Meena 15 Mar 01:03, Mesha 14 Apr 09:33, Vrishabha 15 May 06:22, Mithuna 15 Jun 12:54, Karka 16 Jul 23:40, Simha 17 Aug 07:59, Kanya 17 Sep 07:54, Tula 17 Oct 19:52, Vrishchika 16 Nov 19:43, Dhanu 16 Dec 10:25 (until Makara 14 Jan 2027 21:11). Published Panchang Sankranti times can differ by a few minutes because they use slightly different ayanamsa realisations; the Lahiri convention here was not changed to match any of them.

**Display names (frontend only, `lib/rashiNames.ts`):** English shows the familiar English name first ("Gemini") with the Vedic name beside it ("Mithuna Rashi · मिथुन"); lords are shown as "Mercury (Budha)". The other nine languages keep their own Rashi names as the primary name (मिथुन, மிதுனம்) with "Mithuna · मिथुन" beside it (just "Mithuna" in Hindi and Marathi, where the primary already is the Devanagari name). Internal ids ("Gemini"), URL keys ("mithuna"), API fields and every calculation are unchanged and sidereal: the English names are labels only.

Tests: `modules/gochar/__tests__/sunIngress.test.ts`, `routes/__tests__/vedicRoutes.test.ts`, frontend `lib/__tests__/rashiNames.test.ts`, `pages/__tests__/zodiacDetailAllSigns.test.tsx`. The frontend fixture `src/lib/__fixtures__/sun-ingress.json` is the route's real 2026/2027 output.

### 0.3 Merge with main (2026-12-12): the ayanamsa option and the two horoscope validators

**Ayanamsa.** Main added an `ayanamsa` option ("icrc" | "sweph") and a `node` option ("mean" | "true") on top of the OLD engine, whose "icrc" anchor was 23.85306 deg at J2000 and whose "sweph" anchor was 23.857092 deg. This engine is the corrected one (section 0): its mean value at J2000 is 23.857045 deg, a constant 0.17" below Swiss Ephemeris SE_SIDM_LAHIRI (at 1900, 1950, 2000 and 2025) and 14.3" above the old "icrc" anchor. So the corrected default already IS the Swiss-aligned value.
- The `ayanamsa` parameter is still accepted and echoed (`method.ayanamsaMode`), so the API and tests of main keep working, but "icrc" and "sweph" are ONE calculation: identical longitudes, ascendant, dasha and labels. Nothing reverts to the old anchor, and the Birth Chart form no longer offers a choice between them (it would have presented one calculation as two). The result line states the single convention and its Swiss agreement.
- `node: "true"` is available (default stays "mean"). The true node is measured in the true-equinox ecliptic, so it uses the TRUE ayanamsa, like the planets and the Ascendant; the mean node uses the MEAN ayanamsa. It stays within 1.75 deg of the mean node and moves no other planet.
- Boundary checks after the merge: Delhi 1990-05-06 06:20, Moon 159.99577 deg against Swiss 159.99580 deg (0.1"), Uttara Phalguni in both; the 1974-08-17 unknown-time Sun is ambiguous Cancer/Leo for both options; the independent Swiss/classical audit gives the same results as before the merge.
- Main added no Swiss Ephemeris package (only a numeric constant); none is a dependency of this application.

**Validators.** Both run, in this order, and BOTH must pass: (1) the Vedic facts validator (`modules/gochar/validate.ts`), then (2) `services/horoscopeChecks.ts`. The `claimsPlanets()` of main rejects any reading that names a graha, which is right for a reading with no calculation behind it and wrong for ours (it would reject every valid Vedic reading). It is kept for that case, and the Vedic path uses `uncalculatedAstronomyClaims()`: eclipses and outer planets are never allowed, "full moon" / "new moon" only when the tithi of the facts is Purnima / Amavasya. Graha, retrograde and combust claims are left to the facts validator, which checks them against the same facts. `composeVerifiedReading(... extraChecks)` runs the second check only after the first has passed and feeds either complaint back to the model on a retry. `luckyFor()` (a hash, not a calculation) is kept but not shown: lucky details appear only where calculated data supports them. Server-side chart calculation remains the source of truth; `/api/birthchart/chat` and `/analyze` are retired by main (410 unless `LEGACY_AI_ROUTES=true`) and still carry the server-side Janma Rashi hardening when enabled.

### Test safety (why `prisma.ts` matters)

`prisma.ts` begins with `import "dotenv/config"`, so importing it from any module loads the real `.env` into the process. Any test that reaches billing or a service that imports it could therefore reach the configured database.

* `src/__tests__/helpers/forbidDatabase.cjs`: a preload that points dotenv at a missing file, replaces DATABASE_URL with an unreachable address, blanks secrets, and refuses every non-loopback connection or any connection to the database port (exit code 97 if anything was attempted). `npm run test:safe` uses it and passes 476/476 with nothing blocked.
* `src/__tests__/helpers/noDatabase.ts`: the same protection for tests run directly; imported first by the `aiRoutes`, `tarotRoutes` and `responseLanguage` integration tests, which previously set no database address at all.
* `gemstone/route.auth.test.ts` and `admin/astrologers/route.auth.test.ts` now stub billing and Prisma (Node's `mock.module`, flag `--experimental-test-module-mocks`, added to their npm scripts) and make any Prisma use throw.
* Audit of all 81 backend test files, each run alone under the guard: 5 tried to reach a database (`aiRoutes`, `responseLanguage`, `tarotRoutes`, `socketHardening` (deliberately dead address), and the admin `route.auth` test, now fixed). The `*.node-test.ts` suites that need a database skip unless `TEST_DATABASE_URL` is a local address.

## 1. What "Vedic" means in this code

| Item | Convention used |
|---|---|
| Zodiac | Sidereal. 12 Rashis from Mesha (0°) to Meena (330°). |
| Ayanamsa | Standard Lahiri (ICRC 1956 / IAE 1985), nutation-consistent: see section 0. `chart.engine.ts` `lahiriAyanamsa()` (mean) and `lahiriAyanamsaTrue()`. |
| Positions | Geocentric, apparent (astronomy-engine). Not topocentric. |
| Rahu / Ketu | Mean node (Meeus ch. 47). Not the true node. |
| Houses | Whole sign, counted from the Lagna (Kundali) or from the Rashi (Gochar). |
| Janma Rashi | The Moon's sidereal sign at birth. A Rashi horoscope is a general reading for everyone with that Moon sign. |
| Reference time of a "today" reading | 06:00 IST on the first day of the period (daily, weekly Monday, monthly 1st). |
| Day boundary | Asia/Kolkata calendar date. |

## 2. Reference checks that exist (what they do and do not prove)

* `modules/gochar/__tests__/reference.test.ts`: planet longitudes against NASA JPL Horizons (geocentric, apparent, ecliptic of date) for Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn at 8 epochs between 2000 and 2027. Worst difference 0.0027°, test tolerance 0.005°. This proves planet *positions*, not the ayanamsa.
* The same file compares the engine's ayanamsa with the two Drik Panchang values and asserts the (documented) offset. See section 3.
* Sign ingress and retrograde/direct station dates are checked to the nearest day against published 2025 almanac dates. Those dates were recalled, not fetched, because the Drik transit pages returned 404.

## 3. Lahiri ayanamsa: the earlier reference comparison (evidence trail; the engine has since been corrected, see section 0)

### 3.1 The numbers (1 January 2025 and 2026, 00:00 UT, TT = UT + 69.2 s)

| Convention | 2025-01-01 | 2026-01-01 | Difference from the engine, 2025 |
|---|---|---|---|
| Spica (Chitra) at sidereal 180° ("true Chitrapaksha", computed here from Hipparcos-based star data) | 24.1903° | 24.2043° | −0.0120° |
| **Engine today** (23.85306° at J2000 + IAU 2006 general precession) | **24.2023°** | **24.2163°** | 0 |
| Swiss Ephemeris standard Lahiri, SE_SIDM_LAHIRI (IAE 1985), **mean** (no nutation) | 24.2063° | 24.2203° | +0.0040° |
| Same, **true** (mean + nutation in longitude) | 24.2064° | 24.2218° | +0.0041° |
| Drik Panchang "Lahiri Ayanamsha" (published, decimal degrees, no time stated) | 24.213073° | 24.227035° | +0.0108° |
| "Zero at the 285 CE equinox" definition (Swiss "Lahiri VP285", #44), reproduced here | 24.2127° | 24.2266° | +0.0104° |

Notes on how each row was obtained:

* Drik: read from `https://www.drikpanchang.com/panchang/day-panchang.html?date=01/01/2025` and `...2026`, "Other Calendars and Epoch". The page states no time and no convention.
* Swiss: the definition was read from the Swiss Ephemeris documentation (`https://www.astro.com/swisseph/swisseph.htm`, section 2.8.5, and `swephprg.htm`, section on sidereal modes) and the algorithm from `sweph.c` (`swi_get_ayanamsa_ex`, `get_aya_correction`). Verbatim facts used: standard Lahiri is "23°15' 00.658" 21 March 1956, 0:00 TDT"; the value "is true, not mean" (it includes nutation); the ayanamsha is measured on the ecliptic of t0; `swe_get_ayanamsa` returns it without nutation, `swe_get_ayanamsa_ex` includes nutation unless `SEFLG_NONUT` is set. The numeric rows are **my reproduction of that algorithm with IAU 2006 precession**, not values returned by the Swiss Ephemeris library, which is not installed here. They are a falsifiable prediction: someone with `swetest`/pyswisseph should get 24.2063° (mean) and 24.2064° (true) for JD 2460676.5 UT. The struct/table row with the stored `ayan_t0` constant could not be read verbatim; I derived the mean value as 23°15'00.658" minus the nutation in longitude at 1956-03-21 (16.8", IAU 2000B), which agrees with the 0.004658° I remembered from the source.
* VP285 row: JD 1825235.164583 as t0 with ayan_t0 = 0 is **recalled, not verified**. It is included only because it reproduces Drik so closely (below).
* Spica row: Hipparcos-based J2000 coordinates and proper motion entered from memory (RA 201.298247°, Dec −11.161322°, μα* −42.35 mas/yr, μδ −30.67 mas/yr). As a cross-check, the Swiss documentation says its standard Lahiri puts Spica at 179°58'58" in 2000, i.e. 0.0172° below the star-based value; the computed gap at 2025 is 0.0160°, consistent to a few arcseconds.

### 3.2 Why the engine is 0.0108° (38.7") below Drik

It is not noise and it is not nutation:

* The offset is identical on both dates to 1e-6° (0.010762 and 0.010763). Nutation in longitude changes by 5.2" between 1 Jan 2025 (0.2") and 1 Jan 2026 (5.5") (astronomy-engine, IAU 2000B), so Drik's value contains no nutation term.
* The yearly rate is identical (the engine and Drik both rise 0.013962° in a year), so the precession rate is the same. The difference is in the **epoch constant**.
* Tried against Drik: the engine's constant (−0.0108°), Swiss standard mean (−0.0068°), Swiss standard true (−0.0067° and −0.0053°, i.e. not constant, so not Drik), the IAE value used as if it were mean (−0.0021°), the ICRC value 23°15'00" as mean (−0.0023°), and the zero-at-285-CE definition (**−0.0004°, constant to 1e-6°**).
* So the best-supported reading is that **Drik's "Lahiri" is the zero-at-285-CE (Surya-Siddhantic Chitrapaksha) epoch constant, not the 1956 ICRC/IAE value**. This is an inference from the numbers; Drik does not state it. The remaining 1.45" is within what differing precession models and time scales explain.
* The engine's 23.85306° at J2000 (23°51'11") matches **none** of these: it is 0.0040° below Swiss standard (14") and 0.0108° below Drik.

### 3.3 A second, independent finding: nutation is not cancelled in sidereal longitudes

`tropicalLongitudeOfDate()` returns the longitude of the **true** equinox of date (it agrees with JPL's ecliptic-of-date to 0.003°, which includes nutation). `computePlanets()` then subtracts the **mean** ayanamsa. The physically meaningful sidereal longitude is `mean-equinox longitude − mean ayanamsa`, equivalently `true-equinox longitude − (mean ayanamsa + Δψ)`. As written, every sidereal longitude carries an extra +Δψ.

* Δψ over 2000–2030: up to 17.7" (0.0049°), mean 11.4" (0.0032°). On 2026-12-10 it is 9.3" (0.0026°).
* Effect: Sun ingress times shift by up to about 7 minutes, Moon by about 0.5 minute, Nakshatra/Rashi boundaries by the same. Rahu and Ketu (mean node, tropical of date) are affected the same way.
* This is an engine defect independent of which Lahiri constant is chosen. **It has not been fixed** (instruction: do not change the Lahiri calculation yet).

### 3.4 Recommendation

**Adopt the Swiss Ephemeris standard Lahiri (`SE_SIDM_LAHIRI`, IAE 1985: 23°15'00.658" true at 1956-03-21 0:00 TDT, measured on the ecliptic of t0), and subtract the true ayanamsa (mean + Δψ) from true-equinox tropical longitudes.**

Evidence for choosing it:

1. It is the official Indian definition: the ICRC 1956 / IAE 1985 value that the Rashtriya Panchang follows, with documented constants.
2. It is the default "Lahiri" of the Swiss Ephemeris, the most widely used open reference, so results can be independently reproduced by anyone with `swetest` or pyswisseph.
3. It can be derived from first principles with open math (reproduced here to the arcsecond-level checks above), unlike the engine's present constant, whose source is not documented.
4. The alternative that matches Drik (zero at 285 CE) is not the official value and its constant is not verified here.

Cost, stated plainly: moving from the engine to Swiss standard raises the ayanamsa by 0.0040° (Sun ingress about 5.8 minutes later, Moon boundaries about 0.4 minute later). It stays 0.0064° (23") below Drik, so Sun ingress and Sankranti times would differ from Drik by about 9 minutes and Moon boundaries by about 0.7 minute. If **matching Drik** is the product requirement, choose the zero-at-285-CE definition instead and record in the code that it is chosen for Drik parity; the numbers above show it would then agree to about 1.5" (0.0004°).

Measurable tolerances to put in tests when the change is approved:

| Check | Tolerance |
|---|---|
| Ayanamsa vs the documented algorithm (Swiss-style, IAU 2006), 1900–2100 | ≤ 0.0005° (1.8") |
| Ayanamsa vs Swiss Ephemeris output (once a reference table from `swetest` is added to the repo) | ≤ 0.0005° |
| Ayanamsa vs Drik Panchang published values | ≤ 0.008° (documented offset 0.0064°) |
| Sidereal longitude vs the mean-equinox formulation (nutation cancelled) | ≤ 0.0003° |
| Sun sign ingress vs Drik Sankranti time | ≤ 12 minutes |
| Moon Nakshatra/pada boundary vs Drik (existing test) | ≤ 3 minutes |

Not claimed: that any of these constants is "more correct" in an absolute sense. Lahiri is a convention; the choice is which authority the product follows.

## 4. Monthly horoscope: current limitation and what durable caching needs

`services/monthlyHoroscopeService.ts` keeps each finished monthly reading **in process memory** only. No migration was created (instruction).

Limitations:

* A server restart or deploy loses every stored monthly reading; the next request regenerates it (one AI call per Rashi).
* Two server instances can hold different wording for the same Rashi and month, so users on different instances can see different text.
* Nothing can be audited or reviewed after the fact (no stored text, model or facts).
* There is no frontend tab for monthly yet; only the API exists (`GET /api/interpretation/horoscope/monthly/:sign`).

What durable caching will eventually require (not done, needs separate approval): a `monthly_horoscopes` table with the same shape as `weekly_horoscopes` (`sign`, `month_start` date, `content` JSON, `model`, `created_at`, unique on `(sign, month_start)`), a Prisma model, and the same create-then-read-winner pattern the weekly service uses to resolve races between instances. Until then the daily and weekly readings are the durable ones.

## 5. Incident note: failed wallet upsert during regression testing (2026-12-10)

What happened: while running the existing gemstone test folder, `src/modules/gemstone/__tests__/route.auth.test.ts` was included. The test says "no database is used", but `/calculate` now bills through `reserveToolExecution`, which calls `getOrCreateWallet`. With the backend's configured `DATABASE_URL` (the remote Neon database, per the earlier environment audit) the test process connected and issued `db.wallet.upsert()` for the fake user id `test-user`. It failed with Prisma `P2003`, foreign key constraint `wallets_user_id_fkey` (no such user). The test run printed the failure and exited normally.

What this does and does not show:

* The failed statement inserted nothing: a foreign-key violation rejects the insert.
* The same stack trace shows the failure occurred at the wallet upsert at `wallet.service.ts:48`, called from `toolBilling.service.ts:64` and `gemstone.route.ts:79`. Anything done before that call inside `reserveToolExecution` is not visible in the output; whether any earlier statement ran was **not** investigated and the database was **not** reconnected to check (instruction). The `/kundali` variant of the same test did not fail in the same run.
* No other test in that run is known to touch the database.

Corrective steps taken: all later backend test processes ran with `DATABASE_URL` set to an unreachable local address; pure code was moved out of services that import Prisma so tests do not load it; the backend and Vite servers running from this repository were stopped on instruction; no `.env` value was read or displayed.

Recommended follow-up (not done): make `route.auth.test.ts` stub `reserveToolExecution` or run only under a disposable local database, so a "no database" test cannot reach a configured database again.
