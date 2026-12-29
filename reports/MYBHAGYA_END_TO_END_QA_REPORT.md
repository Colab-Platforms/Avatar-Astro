# MyBhagya – End-to-End QA Report (17 Dec 2026)

## Executive summary
**Verdict: Ready with conditions** for the free calculators. **Not yet verified** for AI features and real payments.
**Readiness: about 62%** (unverified areas count as zero). About 72% of what could be tested.
No critical defect was confirmed. Chart calculations agree closely with Swiss Ephemeris.

**Update, same day:** the figures below are from the first run. Since then B01 is fixed, B02 and B03 are partly fixed; see the [feature report](MYBHAGYA_FEATURE_TEST_REPORT.md).

Correction: the first route-test run loaded the local `.env`, so it had real provider keys and the remote database address available. Read-only checks found no test users or test-user rows there; real provider calls cannot be ruled out.

## Environments
| Environment | Used for |
|---|---|
| Local code, branch `dev-komal` (f64a107) | unit, type and lint checks |
| Throwaway local Postgres, external services off | DB suites, demo user, API, browser journey |
| Live www.mybhagya.in and Render API | read-only page, header and public GET checks; anonymous or invalid POSTs that were rejected |

The deployed commit may differ from the local branch. No production data was changed and no account was created on production.
The local `.env` points at a Neon database; it was only queried with `prisma migrate status` (up to date).

Demo user (local only): `cmxr7nxq1000lbsfzblbed7t5`, synthetic birth data (1992-03-14 08:25, Pune).

## Test totals
| Suite | Passed | Failed | Skipped / not run |
|---|---:|---:|---|
| Backend unit | 679 | 0 | 0 |
| Backend DB suite (wallet, billing, chat, security, payments with mock provider) | 211 | 0 | 0 |
| Backend route/util suites | 232 | 67 | about 110 not run (stopped; slow timeouts) |
| Frontend unit | 1639 | 17 | 11 skipped |
| **Total** | **2761** | **84** | |

Type check: clean (backend, frontend). ESLint: 91 errors, 87 warnings (77 are `any`).
Browser: 30 routes × 4 viewports on live and local (240 page checks); 5/5 signed-in journey steps on mobile (login, reload, birth chart, Dasha, full report).

## Score
| Category | Weight | Score | Basis |
|---|---:|---:|---|
| Frontend and journeys | 15% | 75 | no overflow or load failures; test failures, missing translations, broken logo |
| Backend and APIs | 15% | 75 | core suites green; 67 route-test failures untriaged |
| Astrology accuracy | 20% | 85 | positions verified; rules and interpretation not independently verified |
| AI response quality | 15% | Not verified (0) | paid provider calls not approved |
| Payments and premium | 10% | 60 | mock-provider tests pass; no real checkout |
| Database integrity | 10% | 70 | schema up to date; fresh build from migrations fails |
| Security and privacy | 10% | 65 | access controls pass; dependency advisories |
| Performance and reliability | 5% | 50 | 958 KB gzipped main script; no load test |

Scores are my judgement from the evidence above, not measurements.

## API and security observations
- Passed: protected routes return 401 anonymous; normal user gets 403 on admin; forged token 401; bad JSON and invalid input 400; SQL-injection-style login rejected; passwords stored as bcrypt; refresh token rejected after logout; unknown origin gets no CORS header on the API; HSTS, nosniff and frame options on the API.
- Weak: access token still works after logout until it expires; 12 wrong passwords in a row were not throttled (limit is 50 per 15 min); no Content-Security-Policy seen on the frontend.
- Not tested: cross-user reading access (the demo user had no saved reading), CSRF, uploads, admin UI, bundle secret scan.

## Database
Constraints and wallet/payment integrity are covered by the passing DB suite. Neon reports the schema up to date.
`prisma migrate deploy` on an empty database fails: `relation "astrologer_profiles" does not exist`.

## Payments
Mock-provider tests (signature, amount, capture, duplicate callback, wallet) pass. Real Razorpay test checkout, webhook delivery and refunds: not run.
The Dasha Rs 49 code is dormant (report is free).

## Performance (test machine, no throttling)
Live page `load` median about 0.34 s, p95 0.59 s. Main JS 958 KB gzipped, CSS 53 KB. Built `dist` folder 357 MB (mostly media). No Lighthouse or load test.

## AI quality
**Not verified.** AI chat, Inner Voice, palm, tarot, compatibility analysis and life path need approval for paid calls. No scores are given.

## Recommendation
1. **How much is ready?** About 62% verified.
2. **Launch now?** The site is already public. Do not promote paid or AI features until the conditions below are met.
3. **Safe to expose:** birth chart, D1/D9, Vimshottari Dasha, panchang/muhurat timing, Guna Milan, lucky vehicle number, baby name, content pages.
4. **Label beta or hold:** AI chat/Inner Voice, palm, paid recharge (until one real test payment), non-English languages.
5. **Top issues:** see the bug tracker, in order.
6. **Independent astrology validation:** house and lordship rules, gemstone logic, Muhurat event rules, Guna Milan scoring, all interpretive text.
7. **Payment/security verification:** one Razorpay test-mode checkout with webhook; dependency updates; rate limit; CSP.
8. **Remaining risk after fixes:** AI output quality, load, live email/SMS delivery.
9. **Fix order:** B01, B02, B03, B04, B05, then the rest.
10. **Retest:** full route suite, frontend suite, fresh-database migration, payment flow, live smoke test.

## Not verified
OTP email/SMS, Google sign-in, password reset delivery, image uploads, admin UI workflows, scheduled jobs, webhooks from real providers, load, accessibility beyond basic checks, horoscope accuracy of content.
