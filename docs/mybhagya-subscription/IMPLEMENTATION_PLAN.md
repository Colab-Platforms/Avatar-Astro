# Implementation plan (phase level)

Design: `ARCHITECTURE.md` (approved). Task-by-task plans live in `plans/`, one per phase, written when the phase starts.
Current: `plans/phase-1-offers.md`. Each phase ends with its tests
passing, type checks clean, and `IMPLEMENTATION_PROGRESS.md` updated.

**Scope in:** admin-priced offers, checkout, reliable Razorpay confirmation, minimal plan and subscription, gift details,
manual fulfilment screens, email.
**Scope out:** wallet, coins, credits, Kundali engine or PDFs, WhatsApp, SMS, auto-renewal, final banner, core plan UI,
tax invoices, automatic refunds.
**Separate change:** wallet recharge recovery, on `fix/wallet-recharge-recovery`.

| Phase | Builds | Done when |
|---|---|---|
| 1 Offers | Migrations for plans, offers, versions, gifts; money parser; admin API; Promotional Offers screens; public read; typed error data | P1–P16, 27 |
| 2 Checkout | Temporary banner (since replaced by the ad from `main`); saved login return path; `/subscribe/:slug`; order creation | C1–C9 |
| 3 Payment | Purpose + link column, webhook inbox, finalizer, status page, worker, reconciliation | Payment rows 1–36. The gate stays open until the RZP rows run with test keys |
| 4 Activation | Subscription and gift order creation, My Gifts list, retry | G1 |
| 5 Gift details | Four-section form, family members, address, submit and lock | G2–G6 |
| 6 Admin orders | Separate Subscription Orders and Gift Fulfilment pages: list, detail, print view, transitions, notes, export | A1–A4 |
| 7 Email | Outbox, templates, reminders | E1–E5 |
| 8 Handover | Security and accessibility review, worst-case data pass, `HANDOFF.md` | All rows run or marked blocked with the reason |

Design skills are used where screens are built: `frontend-design` and `design-taste-frontend` for Phases 1, 2, 4, 5 and 6;
`fix-layout-shift`, `break-ui` and `web-design-guidelines` as checks before each of those phases closes.

## Migrations (additive, in this order)

1. Plans, offers, versions, gifts, partial unique indexes.
2. `ALTER TYPE "PaymentPurpose" ADD VALUE 'SUBSCRIPTION_OFFER'`, alone: Postgres cannot use a new enum value in the
   transaction that adds it.
3. Orders, subscriptions; on `payment_orders`: `subscription_order_id`, `provider_order_ref`, `duplicate_of_id`; webhook
   processing columns.
4. Gift orders, items, family members.
5. Email outbox.

Partial indexes are also added to `prisma/sql/custom_db_objects.sql`, which the test database uses.

**Rollback note:** once an order with the new purpose exists, older backend code cannot read that row. Roll back by disabling
the offer, not by deploying old code.

## Rules while building

- `backend/.env` points at a hosted database. Never run `prisma migrate`, `db push` or a seed with it. Use
  `test:db:*` (Docker) or `local:*` (embedded) only.
- No push, merge, deploy, real email or live Razorpay change without the owner's say-so.
- Leave the changed files under `.agents/skills/` and `.claude/skills/` alone; they are the owner's.
