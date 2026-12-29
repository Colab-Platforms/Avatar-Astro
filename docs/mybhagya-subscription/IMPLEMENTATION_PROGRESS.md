# Progress

Newest status on top. Read this first when resuming, then `DECISIONS.md` and `IMPLEMENTATION_PLAN.md`.

## Now

**Phases 1 and 2 are done. Phase 3 (confirming payment) is built and verified against a fake Razorpay; it stays open until the
RZP rows run against Razorpay's real test mode, which needs keys.** **Phase 4 (activation) is done.** Next: Phase 5 (gift details).

Everything is uncommitted on `dev-nikhil`. Nothing has been pushed, deployed or applied to a hosted database.

| Phase | State |
|---|---|
| 0 Audit and design | Approved with conditions, 2026-12-28 |
| 1 Offers | Done |
| 2 Checkout | Done |
| 3 Payment | Built and verified with a fake Razorpay. Open: RZP rows 1, 2, 16, 36 |
| 4 Activation | Done |
| 5 Gift details | Not started |
| 6 Admin orders | Not started |
| 7 Email | Not started |
| 8 Handover (`HANDOFF.md`) | Not started |

**Do not switch an offer on before Phase 7.** Payment and activation work, but customers cannot send their gift details yet
(Phase 5), the team has no order screen (Phase 6), and confirmation emails are queued but not sent (Phase 7).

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

For Phase 5: the order page says "we need a few details" for every active order with gifts. Make it follow the form's status.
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

- **2026-12-29** Owner confirmed that buying while a subscription is active is allowed. Phase 4 built: activation, parcels,
  queued confirmation email, refunds after activation, My Gifts, overlap notice at checkout.
- **2026-12-29** Phase 2 closed. Phase 3 built: finalizer, webhook inbox, refunds and disputes, reconciliation, sleeping worker,
  order page states, admin Payments column.
- **2026-12-28** Phase 1 built and verified. Phase 2 backend: three migrations so far, order creation, wallet guards.
- **2026-12-28** Audited payments, admin, auth, email, tests and the app shell. Searched all fetched remote branches: no
  subscription or plan code. Checked Razorpay's public documentation on orders, signatures, retries and webhooks. Owner
  chose O1–O4. Wrote the design, API contract, decisions, plan and test matrix. Re-read the design as its builder and
  closed gaps: storage of extra payments, two paid orders for one offer, refund matching, typed error data, languages.
