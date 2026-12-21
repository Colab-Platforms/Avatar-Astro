# Bug tracker
Status at 17 Dec: B01 fixed (uncommitted), B02 and B03 partly fixed, all others open.
| ID | Sev | Feature / env | Reproduce | Expected / actual | Fix |
|---|---|---|---|---|---|
| B01 (Fixed) | High | Database, local | `prisma migrate deploy` on empty DB | builds / fails: `astrologer_profiles` missing | repair or baseline migration history |
| B02 (Partly: 0 critical; 3 backend, 2 frontend high left, need major upgrades) | High | Dependencies | `npm audit --omit=dev` | no high/critical / frontend 17 (1 critical, 13 high), backend 10 (1 critical, 7 high); exploitability not assessed | update react-router-dom, joi, prisma, zod, postcss |
| B03 (Partly: all files now run, 404 pass, 24 fail, plus blogApi.db not run) | High | Backend route tests, local | `npm run test:db:run -- "src/__tests__/routes/*.node-test.ts"` | pass / 67 fail (7 log `Life path error: PrismaClientKnownRequestError`, 5 time out at 240 s). CI does not run these, so some may be outdated | triage each: real bug or stale test; add to CI |
| B04 | Medium | i18n | frontend `vitest src/i18n` | complete / 9 languages miss strings; keys such as `dasha.*`, `kundali.results.*` are absent from English | add keys and translations |
| B05 | Medium | Performance, live | load home page | small initial script / 958 KB gzipped | split routes and heavy libraries |
| B06 | Medium | Muhurat, live and local | open /muhurat-finder | logo shows / `/images/muhurat-logo.png` does not exist | add file or point to `/images/tools/muhurat-finder.svg` |
| B07 | Medium | Live, seen once | open /muhurat-finder, /ratna-jyotish during a release | page renders / script request returned HTML, blank page. Did not reproduce on retry | reload once on `vite:preloadError` |
| B08 | Medium | Frontend tests | `vitest run` | all pass / 17 fail: i18n 10; palm gate, FAQ, 'Tools' wording, admin customer, dashboard overview, weekly design, vehicle 1 each | fix or update tests |
| B09 | Medium | Vehicle number | vehicle UI test | no availability or guarantee wording / results text matches that pattern | review wording |
| B10 | Medium | Auth | log out, reuse old access token on /api/wallet | 401 / 200 until expiry | short expiry or revocation check |
| B11 | Low | Security | 12 wrong passwords | throttled / all 401 (limit 50 per 15 min) | tighter per-account limit |
| B12 | Low | Security headers | inspect live frontend | CSP and frame options / not seen | add in `vercel.json` |
| B13 | Low | SEO | open /nope | HTTP 404 / 200 | serve a real 404 |
| B14 | Low | Accessibility | /faq; home | one h1; named controls / no h1; 3 unnamed controls | add |
| B15 | Low | Code quality | `eslint src` | clean / 91 errors, including 2 hooks-order errors in `ScrollStorytelling.tsx:845,852` | fix hooks first |
