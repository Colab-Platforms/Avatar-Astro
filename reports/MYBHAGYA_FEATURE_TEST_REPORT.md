# MyBhagya – Feature-wise Testing Report (17 December 2026)

## Summary
The free astrology calculators work and their planetary calculations agree with Swiss Ephemeris. AI features and real payments have **not** been verified.

**Status key:** **PASS** – tested and working. **PARTIAL** – only part was tested, or a defect is open. **NOT VERIFIED** – not tested.

**Where tested:** an isolated local copy with a throwaway database and a synthetic demo user; the live site read-only. Browser pages were checked at 1366, 1440, 768 and 390 px wide.

## At a glance
| Feature | Result |
|---|---|
| Registration and login | PARTIAL |
| Birth chart (D1, D9) | PASS |
| Vimshottari Dasha | PASS |
| Guna Milan matching | PARTIAL |
| Muhurat finder | PARTIAL |
| Lucky vehicle number | PARTIAL |
| Baby name | PARTIAL |
| Ratna / gemstone | PARTIAL |
| Daily and weekly horoscope | PARTIAL |
| Wallet, billing and payments | PARTIAL |
| Astrologer chat | PARTIAL |
| AI chat / Inner Voice | NOT VERIFIED |
| Palm reading | NOT VERIFIED |
| Tarot | NOT VERIFIED |
| Compatibility AI analysis, Life Path, Name Destiny | NOT VERIFIED |
| Puja, Chadhawa, temples | PARTIAL |
| Devotion, blog, Darshan, content pages | PARTIAL |
| Admin panel | PARTIAL |
| Shop | Disabled on purpose |

## 1. Registration and login – PARTIAL
| Test | Result |
|---|---|
| Register with all fields | Pass |
| Missing fields, weak password | Pass (rejected with clear messages) |
| Duplicate of a verified email | Pass (409) |
| Wrong password | Pass (401) |
| Login and session after page reload | Pass |
| Refresh token after logout | Pass (rejected) |
| Forged token; normal user opening admin | Pass (401; 403) |
| Old access token after logout | **Fail** – still works until it expires |
| 12 wrong passwords in a row | **Weak** – not slowed (limit is 50 per 15 minutes) |

Not tested: OTP email and SMS, Google sign-in, password reset delivery.

## 2. Birth chart – PASS
| Test | Result |
|---|---|
| Full birth details, chart returned | Pass |
| Without birth time | Pass |
| Invalid date, missing birthplace | Pass (rejected) |
| Mobile form to result, no sideways scroll | Pass |
| Sun to Saturn, Ascendant, against Swiss Ephemeris (11 profiles) | Pass (largest difference 0.23 arcmin) |
| Moon, nakshatra, Moon's D9 sign, tithi (1,000 random births) | Pass (no mismatches) |

Not verified: house lordship and dignity rules, D9 for other planets, written interpretation.

## 3. Vimshottari Dasha – PASS
| Test | Result |
|---|---|
| Report from the demo user's details | Pass |
| Short result and full report on mobile | Pass |
| First Mahadasha end date, 1,000 births | Pass (within 0.47 days of the value from the reference Moon) |
| Signed-out request | Pass (401) |

Not verified: Antardasha and Pratyantardasha dates against a second program. The reading text is rule-based, not AI.

## 4. Guna Milan matching – PARTIAL
Calculation returned a result, and swapping the two people gave the same total (25.5).
Not tested: the browser journey. Not verified: scoring rules against an outside source.

## 5. Muhurat finder – PARTIAL
| Test | Result |
|---|---|
| Search over a date range | Pass |
| End date before start date | Pass (rejected) |
| Sunset against Swiss Ephemeris (24 dates) | Pass (within 0.04 minutes) |
| Page logo | **Fail** – image file is missing (B06) |
| Page load on live | Failed once during a release, passed on retry (B07) |

Not verified: event rules, Rahu Kaal, yoga, karana.

## 6. Lucky vehicle number – PARTIAL
The calculation returned a result. One screen test **fails**: the results text matches a pattern meant to block availability or guarantee wording (B09).

## 7. Baby name – PARTIAL
The calculation returned a result. Name suggestions were not checked for quality; the browser journey was not run.

## 8. Ratna / gemstone – PARTIAL
Input validation works (name and gender required). A complete recommendation was not produced in testing, so it is not verified.

## 9. Daily and weekly horoscope – PARTIAL
| Test | Result |
|---|---|
| Live daily and weekly request | Pass (returned data) |
| Unknown sign | Pass (rejected) |
| Local copy without an AI key | Shows "not available" message, as expected |
| Route tests | 6 pass, 2 fail (lucky details; cause not yet established) |

Not verified: the quality or accuracy of the written text.

## 10. Wallet, billing and payments – PARTIAL
| Test | Result |
|---|---|
| Wallet ledger, reservations, tool billing, free allowance | Pass (database tests) |
| Signature, amount, capture and duplicate callback | Pass (simulated payment provider) |
| Real Razorpay test checkout, webhook delivery, refunds | **Not tested** |

## 11. Astrologer chat – PARTIAL
Session states and billing pass in database tests. The chat screens were not tested.

## 12. AI features – NOT VERIFIED
AI chat, Inner Voice, palm, tarot, compatibility analysis, Life Path and Name Destiny. Testing them means paid calls to AI providers, which were not approved. No quality scores are given. Some automated tests for these routes currently fail (see section 16).

## 13. Puja, Chadhawa and temples – PARTIAL
Listings load on live. Booking was not tested.

## 14. Devotion, blog, Darshan and content pages – PARTIAL
Pages load on all four screen sizes. Forms, audio, video and downloads were not tested. FAQ has no main heading.

## 15. Admin panel – PARTIAL
Signed-out and normal users are blocked. Admin screens and workflows were not tested in a browser.

## 16. Automated tests
| Suite | Passed | Failed |
|---|---:|---:|
| Backend unit | 679 | 0 |
| Backend database suite | 211 | 0 |
| Frontend unit | 1,639 | 17 (11 skipped) |
| Route and utility tests | 404 | 24 (plus 1 file not run) |

Route tests were run file by file with outbound network blocked. Most earlier failures were test setup problems: tests rotated IP addresses although request limits count per user, and some had no test database. The 24 left are not yet explained: account management 5, admin panel 4, AI cost pipeline 4, user library 4, daily horoscope 2, AI routes 2, reply language 1, tool limits 1, audio narration 1. `blogApi.db` needs its own settings and did not run.

## 17. Across the whole site
| Check | Result |
|---|---|
| Sideways scroll on any tested page | None |
| Translations | **Fail** – nine languages are missing some text (B04) |
| Main script size | 958 KB compressed (slow on weak connections) |
| Unknown address | Returns 200, not 404 |

## 18. Fixes made since the first report (not committed)
| Bug | Status |
|---|---|
| B01 – empty database could not be built | **Fixed.** Two new migrations; an empty database now matches the schema. Not applied to the live database. |
| B02 – package advisories | **Partly fixed.** No critical ones left. Backend 10 → 3, frontend 17 → 6; the rest need major version upgrades. |
| B03 – failing route tests | **Partly fixed.** 24 failures left. |

## 19. Before wider launch
1. Run one real Razorpay test-mode payment.
2. Approve a small AI test run and review the answers.
3. Have an astrologer check the rules and interpretation text.
4. Add the Muhurat logo and missing translations.
5. Sort out the 24 remaining route-test failures.
