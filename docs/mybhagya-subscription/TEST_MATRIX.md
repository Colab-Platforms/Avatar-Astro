# Test matrix

Kinds: **U** unit · **DB** real Postgres (`npm run test:db:*`, Docker, port 54329) · **UI** vitest + Testing Library ·
**B** browser on the local stack · **RZP** real Razorpay test mode. Only RZP rows count as "tested against Razorpay";
everything else uses a fake adapter. Status: ☐ not run · ☑ passed · ✖ failed · ⛔ blocked.

## Offers and pricing (Phase 1)

| # | Case | Kind | Status |
|---|---|---|---|
| P1 | "499", "499.50", "699" become 49900, 49950, 69900 | U | ☑ |
| P2 | Reject 0, negative, "1e3", "499.999", blank, above ceiling | U | ☑ |
| P3 | Saving a draft leaves the public offer unchanged | DB | ☑ |
| P4 | Publish ₹499 then ₹699: public price changes, old version row does not | DB | ☑ |
| P5 | Two simultaneous publishes: one wins, the other gets `STALE_REVISION` | DB | ☑ |
| P6 | Not started, ended, disabled or none published: not public, cannot be bought | DB | ☑ |
| P7 | Unknown gift requirement, zero quantity, duplicate code rejected | U | ☑ |
| P8 | USER and ADMIN tokens refused on every admin route | DB | ☑ |
| P9 | Admin creates the ₹499 offer with four gifts using only the screen | B | ☑ |
| P10 | ₹499 stays on sale until the scheduled ₹699 starts, then ₹699 is served, with no job running | U, DB | ☑ |
| P11 | Second schedule refused; cancelling a schedule leaves the live version alone | DB | ☑ |
| P12 | Published version ends: offer ends, an older version does not return | U | ☑ |
| P13 | Editing a plan does not change a published offer | DB | ☑ |
| P14 | Every admin change writes one audit row in the same transaction | DB | ☑ |
| P15 | Hand-written migration produces exactly the Prisma schema | DB | ☑ |
| P16 | Public response has no internal fields (author, revision, drafts, future price) | DB | ☑ |

## Checkout (Phase 2)

| # | Case | Kind | Status |
|---|---|---|---|
| C1 | Return to checkout after password, Google, register + OTP, and onboarding | UI | ☑ |
| C2 | Return path accepts only our own paths | U | ☑ |
| C3 | Missing phone is asked for and does not alter the profile | UI | ☑ |
| C4 | Double click, two tabs: one order | DB | ☑ |
| C5 | Price changed while viewing: new summary, second confirmation | DB, UI | ☑ |
| C6 | No offer: no banner, no price | UI | ☑ |
| C8 | Active subscription: checkout shows the new dates and that the old one is unchanged | UI | ☑ |
| C9 | No wording promises delivery everywhere or premium tools | UI | ☑ |
| C7 | 360 px, keyboard only, screen reader labels, slow network | B | ☑ |

## Payments (Phase 3): numbers follow the brief's matrix

| # | Case | Kind | Status |
|---|---|---|---|
| 1 | Normal capture | DB, RZP | ☑ DB, ⛔ RZP: no test keys |
| 2 | Failed attempt, then success on the same order | DB, RZP | ☑ DB, ⛔ RZP: no test keys |
| 3 | Authorized, not captured | DB | ☑ |
| 4 | Checkout closed: state unknown, not failed | DB, UI | ☑ |
| 5–6 | Offline after paying; lost or timed-out callback | DB, B | ☑ |
| 7–8 | Webhook first, callback first, both at once | DB | ☑ |
| 9–10 | Duplicate ids, `payment.captured` + `order.paid`, out of order | DB | ☑ |
| 11 | Bad checkout signature, bad webhook signature, altered body | DB | ☑ |
| 12 | Wrong amount, currency, order or user | DB | ☑ |
| 13 | Database down when a webhook arrives: non-2xx | DB | ☑ |
| 14–15 | Processing fails, process restarts: event still completes | DB | ☑ |
| 16 | Webhook never arrives: reconciliation finds the payment | DB, RZP | ☑ DB, ⛔ RZP: no test keys |
| 17 | Activation fails once: stays paid, then activates | DB | ☑ |
| 18 | Second checkout while the first is unresolved is refused | DB | ☑ |
| 19 | Two captured payments: both kept, flagged, one package | DB | ☑ |
| 20 | Partial and full refund, before and after dispatch | DB | ☑ |
| 21 | Wallet recharge and Dasha suites still pass | DB | ☑ |
| 22 | Offer payment never creates a wallet transaction | DB | ☑ |
| 23 | Order creation times out, order exists at Razorpay: reused | DB | ☑ |
| 24 | Price changed or offer disabled mid-payment: original amount honoured | DB | ☑ |
| 25 | Two separate orders for one offer both captured: one package, second flagged | DB | ☑ |
| 26 | Refund of an extra payment leaves the package alone; refund lands on the right payment row | DB | ☑ |
| 28 | Two orders finalized at the same moment, limit 1: one package | DB | ☑ |
| 29 | Limit counts purchases made under older versions of the offer | DB | ☑ |
| 30 | Replacement order refused while Razorpay cannot be reached | DB | ☑ |
| 31 | Webhook before the order id is linked: kept, then matched | DB | ☑ |
| 32 | Refund created but not processed: held, not cancelled | DB | ☑ |
| 33 | Refund event before capture event: not reactivated | DB | ☑ |
| 34 | Shipping refused while a refund is unresolved | DB | ☐ |
| 35 | Idle worker issues no queries until the next due job | DB | ☑ |
| 36 | `receipt` lookup and duplicate-receipt behaviour in the real API | RZP | ⛔ no test keys |
| 27 | Typed error `data` reaches the browser; existing errors still send `data: null` | DB, UI | ☑ |

## Gifts, admin and email (Phases 4–7)

| # | Case | Kind | Status |
|---|---|---|---|
| G1 | Finalize twice at once: one subscription, one gift order | DB | ☑ |
| G2 | Two devices adding the last family member: only one succeeds | DB | ☑ |
| G3 | Old order keeps its limit after the offer changes | DB | ☑ |
| G4 | Submit with 2 of 5: count confirmed, wording says what is unused | DB, UI | ☑ |
| G5 | Edit after Start preparing refused; reopen works and is audited | DB | ◐ Refusal done. The admin reopen and its audit belong to Phase 6 |
| G6 | Draft survives a dropped connection | UI, B | ☑ |
| A1 | Invalid fulfilment jumps refused | DB | ☐ |
| A2 | List response contains no address or birth fields | DB | ☐ |
| A3 | Printed count cannot exceed requested | DB | ☐ |
| A4 | CSV neutralises formulas | U | ☐ |
| E1 | Same event twice: one email | DB | ☐ |
| E2 | Provider down: retried with backoff, order unaffected | DB | ☐ |
| E5 | Reminder intervals change through the setting, no migration | DB | ☐ |
| E3 | Reminder cancelled after submit, refund or cancellation | DB | ☐ |
| E4 | No birth data or address in any template | U | ☐ |
