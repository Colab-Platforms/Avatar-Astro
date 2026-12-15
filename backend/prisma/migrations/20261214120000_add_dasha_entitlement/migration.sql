-- Vimshottari Dasha one-time unlock. ADDITIVE ONLY: a new enum, two new columns with defaults on payment_orders
-- (every existing row becomes WALLET_RECHARGE, i.e. unchanged behaviour) and one new table.
--
-- Rollback (manual, only if no DASHA_REPORT order exists yet, otherwise keep the data):
--   DROP TABLE "dasha_entitlements";
--   DROP INDEX "payment_orders_user_id_purpose_purpose_ref_status_idx";
--   ALTER TABLE "payment_orders" DROP COLUMN "purpose_ref", DROP COLUMN "purpose";
--   DROP TYPE "PaymentPurpose";

CREATE TYPE "PaymentPurpose" AS ENUM ('WALLET_RECHARGE', 'DASHA_REPORT');

ALTER TABLE "payment_orders"
  ADD COLUMN "purpose" "PaymentPurpose" NOT NULL DEFAULT 'WALLET_RECHARGE',
  ADD COLUMN "purpose_ref" TEXT;

CREATE INDEX "payment_orders_user_id_purpose_purpose_ref_status_idx"
  ON "payment_orders"("user_id", "purpose", "purpose_ref", "status");

CREATE TABLE "dasha_entitlements" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "profile_key" TEXT NOT NULL,
    "payment_order_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dasha_entitlements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "dasha_entitlements_payment_order_id_key" ON "dasha_entitlements"("payment_order_id");
CREATE UNIQUE INDEX "dasha_entitlements_user_id_profile_key_key" ON "dasha_entitlements"("user_id", "profile_key");

ALTER TABLE "dasha_entitlements" ADD CONSTRAINT "dasha_entitlements_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dasha_entitlements" ADD CONSTRAINT "dasha_entitlements_payment_order_id_fkey"
  FOREIGN KEY ("payment_order_id") REFERENCES "payment_orders"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
