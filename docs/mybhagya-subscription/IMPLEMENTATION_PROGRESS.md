# Progress

Newest status on top. Read this first when resuming, then `DECISIONS.md` and `IMPLEMENTATION_PLAN.md`.

## Now

**Phases 1 and 2 are done. Phase 3 (confirming payment) is built and verified against a fake Razorpay; it stays open until the
RZP rows run against Razorpay's real test mode, which needs keys.** **Phases 4 (activation), 5 (gift
details), 6 (admin orders and fulfilment) and 7 (email) are done.** `main` is merged and its ad design is connected to our
offer. Next: Phase 8 (handover).

Phases 1 to 7 are committed on `dev-nikhil` (`e9a6593`), and so is the merge of `main` (`7349e20`). Connecting the ad and removing the
duplicate offers system is uncommitted. `backup/before-main-merge-20261229` marks the branch before the merge. Nothing has been pushed by this work, deployed or applied to a hosted database.

| Phase | State |
|---|---|
| 0 Audit and design | Approved with conditions, 2026-12-28 |
| 1 Offers | Done |
| 2 Checkout | Done |
| 3 Payment | Built and verified with a fake Razorpay. Open: RZP rows 1, 2, 16, 36 |
| 4 Activation | Done |
| 5 Gift details | Done |
| 6 Admin orders | Done |
| 7 Email | Done, tested with a pretend mailbox. No real email has been sent |
| 8 Handover (`HANDOFF.md`) | Not started |

**Before an offer goes on sale**, set `SUBSCRIPTION_EMAILS_ENABLED=true` on the live server (with Resend and an https
`FRONTEND_URL`), and send one test purchase to a team address. Until then emails wait and the admin screens say so.

## Needed from others

| What | Needed for | Blocks |
|---|---|---|
| Razorpay **test-mode** key id, secret and webhook secret, plus a way for Razorpay to reach the local webhook | RZP rows in `TEST_MATRIX.md` | Closing Phase 3 |
| The other developer's answers on the plan table (`API_CONTRACT.md`) | Merging | Merge |
| `order.paid` added to the webhook's events in the Razorpay Dashboard | Second confirmation signal | Launch |
| The six launch blockers in `DECISIONS.md` | Launch | Launch |

## Separate change: wallet recharge recovery

Branch `fix/wallet-recharge-recovery`, local commit `f645874`, not pushed. Set `PAYMENT_RECOVERY_FROM` to the go-live time when
deploying it. The read-only report of past expired orders has **not** been run.

## Merge of `main` and the ad (2026-12-29)

| Check | Result |
|---|---|
| Pop-up tests | 8 pass; 3 safeguards removed on purpose, all caught |
| Browser: 320, 375, 768, 812 (sideways) and 1366 px | The ad fits and its pictures load. Ad, sign-in, pretend payment and active subscription work; the subscriber then sees no ad |
| Subscription suites on real Postgres | 161 pass. `adminPanel`: 40 pass, the same 5 fail |
| Subscription unit tests | 38 pass |
| Frontend unit tests | 9 baseline `i18n` failures, plus 1 that came with `main`: `zodiac.landing.eyebrow` is not in `en.json` (visitors see the built-in text). `zodiacDetailAllSigns` timed out once on a busy computer and passes alone |
| Type checks, lint, builds | Same as the baseline, plus 2 lint warnings from the ad files |
| `20261230120000_remove_duplicate_promo_offers` | On a scratch database: refuses with a row present, removes both tables when empty. No difference from the Prisma schema |

Not run: the wallet, chat and payment suites (no backend source file differs from `e9a6593`), and `prisma migrate deploy`. Whether `main`'s
migration was ever run on the hosted database is unknown.

## Phase 7 verification (2026-12-29)

| Check | Result |
|---|---|
| All six subscription suites on real Postgres | 161 pass, none skipped (26 are new) |
| Wallet, chat, payment and security suites | 210 of 211 in the full run. The other one measures real seconds and passes alone |
| `adminPanel` suite | 40 pass, the same 5 fail as before our work |
| Backend unit suites | 637 pass; subscription unit tests 38 pass |
| Frontend unit tests | Only the 9 baseline `i18n` tests fail. `backJourneys` and `navigation` are near their 5 second limit and fail when the computer is busy; alone they pass |
| Type checks, lint, builds | Same as the baseline |
| Browser at 360, 768 and 1440 px | Admin orders 84 checks, gift details 78, checkout 114, no page errors |
| Every email drawn at 360 and 720 px, with normal and extreme texts | 48, none too wide |
| Safeguards removed on purpose | All 14 caught, 3 of them only after the tests were made stricter |
| Migration `20261230110000_email_sending` | One new column. Applied to the two local databases; no difference from the Prisma schema |

Not run: a real email through Resend, how the emails look in Gmail or Outlook, Razorpay test mode, `prisma migrate deploy`.

## Phase 6 verification (2026-12-29)

| Check | Result |
|---|---|
| Admin orders, offers, orders, payments and gift details on real Postgres | 135 pass, none skipped (22 are new) |
| Wallet, chat, payment and security suites on real Postgres | 211 pass |
| `adminPanel` suite | 40 pass, the same 5 fail as before our work |
| Backend unit suites | 637 pass; subscription unit tests 28 pass |
| Frontend unit tests | 1793 pass, 9 fail (the baseline `i18n` ones), 11 skipped |
| Type checks, lint, builds | Same as the baseline |
| Browser at 360, 768 and 1440 px | Admin orders 66 checks, gift details 78, checkout 114, no page errors |
| Safeguards removed on purpose | All 10 caught; the same 11 tests pass on the untouched code |
| Migration `20261230100000_gift_fulfilment` | Additive. Applied to the two local databases; no difference from the Prisma schema |

Not run: Razorpay test mode (no keys), `prisma migrate deploy`, printing on a real printer (checked with the browser's print view).

Found and fixed on the way: quick ticks on prepared gifts were lost while the first one was being saved; a long address pushed the
phone layout sideways; a second payment that did not match an order replaced the record of the first, and a failed check could
hide it.

For Phase 7: `POST /orders/:id/emails/:emailId/retry` and its button belong with sending. "Ask the customer" and "Mark as sent"
do not queue an email yet.

## Phase 5 verification (2026-12-29)

| Check | Result |
|---|---|
| Offers, orders, payments, activation and gift details on real Postgres | 113 pass, none skipped (26 are new) |
| Wallet, chat, payment and security suites on real Postgres | 211 pass |
| `adminPanel` suite | 40 pass, the same 5 fail as before our work |
| Backend unit suites | 637 pass; subscription unit tests 28 pass |
| Frontend unit tests | 1775 pass, 9 fail (the baseline `i18n` ones), 11 skipped. Two saved-Ratna tests timed out beside other work and passed alone |
| Type checks, lint, builds | Same as the baseline |
| Browser at 360, 768 and 1440 px | Gift details 78 checks, checkout 114, no page errors: lost connection, lost answer, two devices, preparation starting while the form is open |
| Safeguards removed on purpose | Tests fail without the lock, the "preparing" check, the revision check, the owner check or the reduced error log |
| Migration `20261229120000_gift_details` | Applies to the old schema; no difference from the Prisma schema |

Found in the browser and fixed: a section that was open when preparation started kept a Save button that could never work; My
Gifts still showed five Kundalis after two were confirmed; the "time not known" tick was too small for a thumb.

For Phase 6: every parcel change must take `lockOrder`. "Ask the customer" sets `formStatus = NEEDS_CLARIFICATION` and
`clarification`; the customer's form already shows it. "Start preparing" must require a confirmed form.

**Running tests:** never call `tsx --test` without file names. It then runs every test it finds, without the test database. Use
`test:safe`, `test:db:run -- <files>`, or `--require ./src/__tests__/helpers/forbidDatabase.cjs`. This happened once on
2026-12-29. The same files were then repeated with all connections blocked: none tried to connect to anything.

## Phase 4 verification (2026-12-29)

| Check | Result |
|---|---|
| Offers, orders, payments and activation on real Postgres | 87 pass, none skipped |
| Wallet, chat, payment and security suites on real Postgres | 211 pass |
| `adminPanel` suite | 40 pass, the same 5 fail as before our work |
| Backend unit suites | 637 pass; subscription unit tests 28 pass |
| Frontend unit tests | 1753 pass, 9 fail (the baseline `i18n` ones), 11 skipped. One `backJourneys` test timed out beside the backend suite and passed alone |
| Type checks, lint, builds | Same as the baseline |
| Browser at 360, 768 and 1440 px | 114 checks pass, no page errors: payment to active, My Gifts, lost connection, overlapping dates |
| Safeguards removed on purpose | Tests fail if a sent parcel can be cancelled, the live plan is used, the limit is ignored or other people's gifts are listed |
| Migration `20261229100000_subscription_activation` | Applies to the old schema; no difference from the Prisma schema |

For Phase 6: every parcel status change must take the order lock (`lockOrder`), so it cannot cross a refund.

## Phase 2 and 3 verification (2026-12-29)

| Check | Result |
|---|---|
| Offers, orders and payments on real Postgres | 69 pass, none skipped |
| Wallet, chat, payment and security suites on real Postgres | 211 pass |
| `adminPanel` suite | 40 pass, the same 5 fail as before our work |
| Subscription unit tests | 28 pass |
| Backend unit suites (`test:safe`) | 637 pass |
| Frontend unit tests | 1737 pass, 9 fail (the baseline `i18n` ones), 11 skipped |
| Type checks, lint, builds | Same as the baseline: backend 0 errors; frontend 1; lint 98 errors and 90 warnings; both builds pass |
| Browser (Chrome, production build, local server, fake Razorpay) at 360, 768 and 1440 px | 105 checks pass, no page errors: failed attempt, pending payment, confirmation by a signed webhook, extra payment, second tab |
| Safeguards removed on purpose | Tests fail without the purchase lock, the order lock, the refund order rule, the reduced webhook storage and the "could not ask is not unpaid" rule |
| Migration | Applies to the old schema; no difference from the Prisma schema |
| Razorpay test mode | **Not run: no test keys** |

Run `backJourneys`, `navigation` and the Muhurat timing test apart from other heavy work: they time out on a busy machine. The
subscription suites silently skip on any database except `mybhagya_test`, so always read the skipped count.

## Phase 1 verification (2026-12-28)

| Check | Result |
|---|---|
| Offer unit tests | 23 pass |
| Offer API on real Postgres | 17 pass |
| Payment and wallet suites on real Postgres | All pass |
| `adminPanel` suite | 40 pass, 5 fail. The same 5 fail on the last commit, so they are not ours: overview counts, integrations status, auth events (401 instead of 404), Users API counts, Activity API (429) |
| Backend unit suites (`test:safe`) | 637 pass, as in the baseline |
| Backend type check and build | Pass |
| Frontend unit tests | 1685 pass, 9 fail (the baseline `i18n` ones), 11 skipped. The 4 `backJourneys` tests that failed in the baseline passed in both runs |
| Frontend type check and lint | Same as the baseline: 1 error; 98 errors and 90 warnings |
| Frontend production build | Pass |
| Browser (Chrome, production build, isolated local server) | 26 checks pass at 360, 768 and 1440 px: create, publish ₹499, change to ₹699, schedule, turn off and on, keyboard, focus, worst-case text, layout shift |

Found in the browser and fixed: the editor and the review dialog grew wider than a phone screen with long names; hidden
screen-reader text made the page taller than the screen; focus was lost after closing a dialog and while saving.

## Baseline before any change (2026-12-28, branch `dev-nikhil`)

| Check | Result |
|---|---|
| Backend type check | Pass |
| Backend unit tests (gemstone, gochar, muhurat, astrologer, admin astrologers, chat, me, services, routes) | 637 pass, 0 fail |
| Backend lint | Cannot run: no ESLint configuration found |
| Backend database suites | Not run: Docker was not running |
| Frontend type check | 1 error: `features/astrologer/pages/ApplicationWizardPage.tsx:222`, `reason` missing on `FaceCheckResult` |
| Frontend unit tests | 1660 pass, 13 fail, 11 skipped. Same totals in two runs |
| Frontend lint | 98 errors, 90 warnings |
| Production builds | Not run |

The 13 failures: four in `__tests__/backJourneys.test.tsx` (Lucky Vehicle Number, Muhurat Finder, Namank Jyotish, Ratna
Jyotish) and nine in `i18n/__tests__/i18n.test.tsx` (mr, ta, te, gu, bn, kn, ml, pa translations, and the missing English
key `zodiac.landing.eyebrow`). A later failure outside this list is ours.

Faster frontend run: three parallel shards, `npx vitest run --shard=N/3 --maxWorkers=2 --minWorkers=1`.

## Log

- **2026-12-29** Phase 7 built: twelve emails, reminders, retries, email list and "Send again" for the team. Off until switched on.
- **2026-12-29** Phase 6 built: Subscription Orders, Gift Fulfilment, order page, print sheet, address export, flags closed with a note.
- **2026-12-29** Phase 5 built: gift details form, family members, confirming, changing until preparation starts.
- **2026-12-29** Owner confirmed that buying while a subscription is active is allowed. Phase 4 built: activation, parcels,
  queued confirmation email, refunds after activation, My Gifts, overlap notice at checkout.
- **2026-12-29** Phase 2 closed. Phase 3 built: finalizer, webhook inbox, refunds and disputes, reconciliation, sleeping worker,
  order page states, admin Payments column.
- **2026-12-28** Phase 1 built and verified. Phase 2 backend: three migrations so far, order creation, wallet guards.
- **2026-12-28** Audited payments, admin, auth, email, tests and the app shell. Searched all fetched remote branches: no
  subscription or plan code. Checked Razorpay's public documentation on orders, signatures, retries and webhooks. Owner
  chose O1–O4. Wrote the design, API contract, decisions, plan and test matrix. Re-read the design as its builder and
  closed gaps: storage of extra payments, two paid orders for one offer, refund matching, typed error data, languages.
