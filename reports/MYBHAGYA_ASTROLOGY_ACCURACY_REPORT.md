# Astrology accuracy report

## Conventions
Sidereal zodiac, Lahiri ayanamsa, mean node, whole-sign houses as implemented, local birth time converted with the birthplace IANA zone, Vimshottari year of 365.25 days.

## Independent checks (reference: Swiss Ephemeris, Moshier mode, Lahiri)
| Calculation | Sample | Largest difference | Verdict |
|---|---|---|---|
| Sun to Saturn and node longitudes | 11 profiles | 0.23 arcmin | Verified |
| Ascendant | 11 profiles | under 0.01 arcmin | Verified |
| Ayanamsa | 11 profiles | 0.17 arcsec | Verified |
| Moon longitude | 1000 random births, 1945-2025, 5 Indian cities | 0.062 arcmin | Verified |
| Moon nakshatra, Moon D9 sign, tithi | same 1000 | 0 mismatches | Verified |
| First Mahadasha end date (from reference Moon) | same 1000 | 0.47 days | Consistent; method shares the 365.25-day convention |
| Sunset | 24 dates | 0.04 min | Verified |
| DST gap (London) | 1 | rejected as expected | Passed |

Golden and invariant checks: 346/346 passed.

## Not independently verified
Antardasha and Pratyantardasha against a second program, D9 for planets other than the Moon, house/lordship and dignity rules, yoga and karana, Rahu Kaal, Muhurat event rules, Guna Milan scoring, gemstone and numerology logic, all interpretive text.
No accuracy percentage is claimed.
