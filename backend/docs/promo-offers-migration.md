# Promotional offers: migration, rollback and integration notes

Owner: promotional banner module. The subscription plans, pricing, checkout and activation belong to the subscription module and are **not** part of this migration.

## What the migration does

`prisma/migrations/20261228120000_add_promo_offers/migration.sql` creates two new tables and nothing else:

- `promo_offers` (marketing copy, schedule, status, frozen published snapshot)
- `promo_offer_gifts` (gifts of an offer; `offer_id` references `promo_offers` with `ON DELETE CASCADE`)
- plus indexes and CHECK constraints (status, gift type, quantity 1..100, `ends_at > starts_at`)

It does not alter, drop or read any existing table, and it does not depend on the subscription schema:
`promo_offers.subscription_plan_id` is a plain `TEXT` column. Add a foreign key to the plan table in a **later** migration once that table exists and its name is agreed.

## Applying it (development database only)

1. Confirm `DATABASE_URL` points at a **development** database. Never run this against production without written approval.
2. If the subscription developer's migration is also pending, apply theirs first (ours does not need it, but the order keeps the history tidy).
3. Run `npx prisma migrate status`. If it reports migrations in the database that are missing locally (history drift from other branches), do **not** use `migrate dev` (it may offer to reset the database). Use only:

   ```
   npx prisma migrate deploy
   ```

   `migrate deploy` applies only the migrations that have not been applied yet and never resets data.
4. Verify: `\dt promo_*` shows both tables, and `SELECT count(*) FROM promo_offers;` returns 0.

## Rollback

The migration only adds tables, so rolling back removes only promotional data. Run in this order:

```sql
-- ONLY on the database where the migration was applied
BEGIN;
DROP TABLE IF EXISTS "promo_offer_gifts";
DROP TABLE IF EXISTS "promo_offers";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261228120000_add_promo_offers';
COMMIT;
```

Then delete the migration folder and `prisma/schema/promoOffer.prisma` in the same commit, so the history stays consistent. Nothing else references these tables.

## Integration contract with the subscription module

- Provider: `src/modules/promoOffer/subscriptionPlan.provider.ts` (`getPlan`, `listPlans`). Today it returns a clearly marked mock plan; the subscription module replaces it with `setSubscriptionPlanProvider(...)`.
- `checkoutPath` is `null` until the real route exists. For development only, `SUBSCRIPTION_CHECKOUT_PATH_DEV` (backend, ignored when `NODE_ENV=production`) and `VITE_SUBSCRIBE_DEV_ROUTE` (frontend, ignored in production builds) can supply a placeholder. With neither set, Subscribe Now is shown but does not navigate.
- Checkout should send only `offerId`; the purchase record copies the offer's published snapshot (`offerId`, `version`, gifts). The price is always read from the plan.

## Admin navigation

One shared **Subscription Management** group in `features/admin/components/adminNav.ts`. This module owns three entries: Promotional Banners, Gift Management, Banner Placements. The subscription developer adds Subscription Plans, Active Subscribers and Subscription Transactions to the same `items` list. `AdminSidebar.test.tsx` lists every destination, so both developers add their routes there too.
