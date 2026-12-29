-- Database objects that `prisma db push` cannot represent from the Prisma schema: CHECK constraints and
-- the chat partial unique indexes. (The two astrologer partial unique indexes live in
-- astrologer_partial_indexes.sql, which is applied together with this file.)
--
-- This project builds its schema with `prisma db push`. After a push into a NEW/EMPTY database (the
-- disposable test database — see scripts/test-db), run this file so the database enforces the same rules
-- as production:  node scripts/test-db/init.mjs   does both steps.
--
-- The definitions were read from the live catalog (read-only) and verified identical; scripts/test-db/verify.mjs
-- re-checks that on demand. Every statement is idempotent. NEVER run this against a database you did not
-- create for testing without reviewing it first — production already has all of these objects.

-- ---- wallet integrity -------------------------------------------------------------------------------
ALTER TABLE "wallets" DROP CONSTRAINT IF EXISTS "wallet_purchased_nonneg";
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_purchased_nonneg" CHECK ((purchased_balance_paise >= 0));
ALTER TABLE "wallets" DROP CONSTRAINT IF EXISTS "wallet_promotional_nonneg";
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_promotional_nonneg" CHECK ((promotional_balance_paise >= 0));
ALTER TABLE "wallets" DROP CONSTRAINT IF EXISTS "wallet_reserved_nonneg";
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_reserved_nonneg" CHECK ((reserved_balance_paise >= 0));
ALTER TABLE "wallets" DROP CONSTRAINT IF EXISTS "wallet_bucket_sum_check";
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_bucket_sum_check" CHECK ((balance_paise = (purchased_balance_paise + promotional_balance_paise)));
ALTER TABLE "wallets" DROP CONSTRAINT IF EXISTS "wallet_reserved_within_balance";
ALTER TABLE "wallets" ADD CONSTRAINT "wallet_reserved_within_balance" CHECK ((reserved_balance_paise <= balance_paise));

ALTER TABLE "wallet_ledger_allocations" DROP CONSTRAINT IF EXISTS "wallet_ledger_allocations_amount_positive";
ALTER TABLE "wallet_ledger_allocations" ADD CONSTRAINT "wallet_ledger_allocations_amount_positive" CHECK ((amount_paise > 0));

ALTER TABLE "wallet_reservations" DROP CONSTRAINT IF EXISTS "wallet_reservations_amount_nonneg";
ALTER TABLE "wallet_reservations" ADD CONSTRAINT "wallet_reservations_amount_nonneg" CHECK ((amount_paise >= 0));

-- ---- pricing / limits -------------------------------------------------------------------------------
ALTER TABLE "tool_prices" DROP CONSTRAINT IF EXISTS "tool_prices_price_nonneg";
ALTER TABLE "tool_prices" ADD CONSTRAINT "tool_prices_price_nonneg" CHECK ((coin_price_subunits >= 0));

ALTER TABLE "tool_limits" DROP CONSTRAINT IF EXISTS "tool_limits_per_user_limit_check";
ALTER TABLE "tool_limits" ADD CONSTRAINT "tool_limits_per_user_limit_check" CHECK (((per_user_limit IS NULL) OR ((per_user_limit >= 1) AND (per_user_limit <= 100000))));

-- ---- chat / free allowance --------------------------------------------------------------------------
ALTER TABLE "chat_sessions" DROP CONSTRAINT IF EXISTS "chat_sessions_free_seconds_nonneg";
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_free_seconds_nonneg" CHECK ((free_seconds_used >= 0));

ALTER TABLE "astrologer_profiles" DROP CONSTRAINT IF EXISTS "astrologer_profiles_complimentary_max_seconds_positive";
ALTER TABLE "astrologer_profiles" ADD CONSTRAINT "astrologer_profiles_complimentary_max_seconds_positive" CHECK (((complimentary_max_seconds IS NULL) OR (complimentary_max_seconds > 0)));

ALTER TABLE "chat_free_allowances" DROP CONSTRAINT IF EXISTS "chat_free_allowances_total_nonneg";
ALTER TABLE "chat_free_allowances" ADD CONSTRAINT "chat_free_allowances_total_nonneg" CHECK ((total_seconds >= 0));
ALTER TABLE "chat_free_allowances" DROP CONSTRAINT IF EXISTS "chat_free_allowances_consumed_nonneg";
ALTER TABLE "chat_free_allowances" ADD CONSTRAINT "chat_free_allowances_consumed_nonneg" CHECK ((consumed_seconds >= 0));
ALTER TABLE "chat_free_allowances" DROP CONSTRAINT IF EXISTS "chat_free_allowances_consumed_within_total";
ALTER TABLE "chat_free_allowances" ADD CONSTRAINT "chat_free_allowances_consumed_within_total" CHECK ((consumed_seconds <= total_seconds));

-- ---- chat session uniqueness (one live session per user / per astrologer) ---------------------------
CREATE UNIQUE INDEX IF NOT EXISTS "chat_sessions_one_active_per_user"
  ON "chat_sessions" ("user_id")
  WHERE "status" IN ('REQUESTED', 'ACTIVE', 'PAUSED');

CREATE UNIQUE INDEX IF NOT EXISTS "chat_sessions_one_active_per_astrologer"
  ON "chat_sessions" ("astrologer_profile_id")
  WHERE "status" IN ('REQUESTED', 'ACTIVE', 'PAUSED');


-- ---- subscription plans and promotional offers -----------------------------------------------------
ALTER TABLE "subscription_plans" DROP CONSTRAINT IF EXISTS "subscription_plans_duration_range";
ALTER TABLE "subscription_plans" ADD CONSTRAINT "subscription_plans_duration_range" CHECK (((duration_days >= 1) AND (duration_days <= 3650)));

ALTER TABLE "promotional_offer_versions" DROP CONSTRAINT IF EXISTS "offer_versions_price_range";
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_price_range" CHECK (((price_paise IS NULL) OR ((price_paise >= 100) AND (price_paise <= 10000000))));
ALTER TABLE "promotional_offer_versions" DROP CONSTRAINT IF EXISTS "offer_versions_compare_at_above_price";
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_compare_at_above_price" CHECK (((compare_at_paise IS NULL) OR (price_paise IS NULL) OR (compare_at_paise > price_paise)));
ALTER TABLE "promotional_offer_versions" DROP CONSTRAINT IF EXISTS "offer_versions_purchase_limit_range";
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_purchase_limit_range" CHECK (((purchase_limit >= 1) AND (purchase_limit <= 100)));
ALTER TABLE "promotional_offer_versions" DROP CONSTRAINT IF EXISTS "offer_versions_window_order";
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_window_order" CHECK (((starts_at IS NULL) OR (ends_at IS NULL) OR (ends_at > starts_at)));
-- Only a draft may be incomplete: anything that can be sold has a price, a frozen plan and a start time.
ALTER TABLE "promotional_offer_versions" DROP CONSTRAINT IF EXISTS "offer_versions_published_complete";
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_published_complete" CHECK (((state = 'DRAFT'::"OfferVersionState") OR ((price_paise IS NOT NULL) AND (plan_id IS NOT NULL) AND (plan_name IS NOT NULL) AND (plan_duration_days IS NOT NULL) AND (effective_from IS NOT NULL) AND (published_at IS NOT NULL))));

ALTER TABLE "promotional_offer_gifts" DROP CONSTRAINT IF EXISTS "offer_gifts_quantity_range";
ALTER TABLE "promotional_offer_gifts" ADD CONSTRAINT "offer_gifts_quantity_range" CHECK (((quantity >= 1) AND (quantity <= 50)));

CREATE UNIQUE INDEX IF NOT EXISTS "promotional_offer_versions_one_draft"
  ON "promotional_offer_versions" ("offer_id")
  WHERE "state" = 'DRAFT';

-- ---- purchases of promotional offers ---------------------------------------------------------------
-- The purpose and the link always agree, so no payment can be treated as both a wallet top-up and an offer purchase.
ALTER TABLE "payment_orders" DROP CONSTRAINT IF EXISTS "payment_orders_subscription_link";
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_subscription_link" CHECK (((purpose = 'SUBSCRIPTION_OFFER'::"PaymentPurpose") = (subscription_order_id IS NOT NULL)));
ALTER TABLE "subscription_orders" DROP CONSTRAINT IF EXISTS "subscription_orders_amount_range";
ALTER TABLE "subscription_orders" ADD CONSTRAINT "subscription_orders_amount_range" CHECK (((amount_paise >= 100) AND (amount_paise <= 10000000)));

-- One order per customer and offer can be waiting for payment. A superseded one no longer counts.
CREATE UNIQUE INDEX IF NOT EXISTS "subscription_orders_one_waiting"
  ON "subscription_orders" ("user_id", "offer_id")
  WHERE "payment_state" = 'AWAITING' AND "superseded_at" IS NULL;
-- One payment row per order may own a provider order; extra payments are recorded as duplicates of it.
CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_one_per_subscription_order"
  ON "payment_orders" ("subscription_order_id")
  WHERE "duplicate_of_id" IS NULL AND "subscription_order_id" IS NOT NULL;

-- ---- due work for the subscription worker: small indexes that only hold rows still to be handled ----
CREATE INDEX IF NOT EXISTS "payment_webhook_events_due" ON "payment_webhook_events" ("next_attempt_at") WHERE "next_attempt_at" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "subscription_orders_check_due" ON "subscription_orders" ("next_check_at") WHERE "next_check_at" IS NOT NULL;
-- Nothing can be allocated or activated without a payment.
ALTER TABLE "subscription_orders" DROP CONSTRAINT IF EXISTS "subscription_orders_paid_before_active";
ALTER TABLE "subscription_orders" ADD CONSTRAINT "subscription_orders_paid_before_active" CHECK (((payment_state = 'PAID'::"SubscriptionPaymentState") = (activation_state <> 'NONE'::"SubscriptionActivationState")) AND ((allocated_at IS NULL) OR (payment_state = 'PAID'::"SubscriptionPaymentState")));

-- ---- subscriptions, gift packages and emails: rules Prisma cannot express ----
ALTER TABLE "user_subscriptions" DROP CONSTRAINT IF EXISTS "user_subscriptions_period";
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_period" CHECK ((ends_at > starts_at));
ALTER TABLE "gift_order_items" DROP CONSTRAINT IF EXISTS "gift_order_items_quantity";
ALTER TABLE "gift_order_items" ADD CONSTRAINT "gift_order_items_quantity" CHECK ((quantity > 0));
CREATE INDEX IF NOT EXISTS "email_outbox_due" ON "email_outbox" ("next_attempt_at") WHERE "next_attempt_at" IS NOT NULL;

-- ---- a birth time is given, or explicitly unknown ----
ALTER TABLE "gift_family_members" DROP CONSTRAINT IF EXISTS "gift_family_members_time";
ALTER TABLE "gift_family_members" ADD CONSTRAINT "gift_family_members_time" CHECK (((birth_time IS NULL) = birth_time_unknown));

-- ---- never more prepared than were bought ----
ALTER TABLE "gift_order_items" DROP CONSTRAINT IF EXISTS "gift_order_items_prepared";
ALTER TABLE "gift_order_items" ADD CONSTRAINT "gift_order_items_prepared" CHECK ((prepared_count >= 0 AND prepared_count <= quantity));
