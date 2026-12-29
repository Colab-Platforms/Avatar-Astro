-- Purchases of promotional offers, and their link to payment_orders. Additive: existing rows are not changed.
-- CreateEnum
CREATE TYPE "SubscriptionPaymentState" AS ENUM ('AWAITING', 'PAID');

-- AlterTable
ALTER TABLE "payment_orders" ADD COLUMN     "create_started_at" TIMESTAMP(3),
ADD COLUMN     "duplicate_of_id" TEXT,
ADD COLUMN     "provider_order_ref" TEXT,
ADD COLUMN     "subscription_order_id" TEXT;

-- CreateTable
CREATE TABLE "subscription_orders" (
    "id" TEXT NOT NULL,
    "order_number" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "offer_id" TEXT NOT NULL,
    "offer_version_id" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "contact_name" TEXT NOT NULL,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT NOT NULL,
    "terms_accepted_at" TIMESTAMP(3) NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "payment_state" "SubscriptionPaymentState" NOT NULL DEFAULT 'AWAITING',
    "checkout_expires_at" TIMESTAMP(3) NOT NULL,
    "superseded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "subscription_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_orders_order_number_key" ON "subscription_orders"("order_number");

-- CreateIndex
CREATE INDEX "subscription_orders_user_id_created_at_idx" ON "subscription_orders"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "subscription_orders_offer_id_user_id_payment_state_idx" ON "subscription_orders"("offer_id", "user_id", "payment_state");

-- CreateIndex
CREATE INDEX "subscription_orders_offer_version_id_idx" ON "subscription_orders"("offer_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_orders_user_id_idempotency_key_key" ON "subscription_orders"("user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "payment_orders_subscription_order_id_idx" ON "payment_orders"("subscription_order_id");

-- CreateIndex
CREATE INDEX "payment_orders_duplicate_of_id_idx" ON "payment_orders"("duplicate_of_id");

-- AddForeignKey
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_subscription_order_id_fkey" FOREIGN KEY ("subscription_order_id") REFERENCES "subscription_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_duplicate_of_id_fkey" FOREIGN KEY ("duplicate_of_id") REFERENCES "payment_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_orders" ADD CONSTRAINT "subscription_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_orders" ADD CONSTRAINT "subscription_orders_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "promotional_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_orders" ADD CONSTRAINT "subscription_orders_offer_version_id_fkey" FOREIGN KEY ("offer_version_id") REFERENCES "promotional_offer_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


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
