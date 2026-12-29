-- Payment confirmation for offer purchases: order states, and processing state for webhook events. Additive.
-- Existing webhook events become DONE, which is what they are.
-- CreateEnum
CREATE TYPE "PaymentWebhookState" AS ENUM ('DONE', 'PENDING', 'UNMATCHED', 'FAILED');

-- CreateEnum
CREATE TYPE "SubscriptionActivationState" AS ENUM ('NONE', 'PENDING', 'ACTIVE', 'DUPLICATE_REVIEW', 'CANCELLED');

-- AlterTable
ALTER TABLE "payment_webhook_events" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "last_error" TEXT,
ADD COLUMN     "next_attempt_at" TIMESTAMP(3),
ADD COLUMN     "processed_at" TIMESTAMP(3),
ADD COLUMN     "state" "PaymentWebhookState" NOT NULL DEFAULT 'DONE';

-- AlterTable
ALTER TABLE "subscription_orders" ADD COLUMN     "activation_state" "SubscriptionActivationState" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "allocated_at" TIMESTAMP(3),
ADD COLUMN     "attempt_failed_at" TIMESTAMP(3),
ADD COLUMN     "check_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "last_checked_at" TIMESTAMP(3),
ADD COLUMN     "next_check_at" TIMESTAMP(3),
ADD COLUMN     "paid_at" TIMESTAMP(3),
ADD COLUMN     "review_detail" TEXT,
ADD COLUMN     "review_reason" TEXT,
ADD COLUMN     "verifying_since" TIMESTAMP(3);


-- ---- due work for the subscription worker: small indexes that only hold rows still to be handled ----
CREATE INDEX IF NOT EXISTS "payment_webhook_events_due" ON "payment_webhook_events" ("next_attempt_at") WHERE "next_attempt_at" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "subscription_orders_check_due" ON "subscription_orders" ("next_check_at") WHERE "next_check_at" IS NOT NULL;
-- Nothing can be allocated or activated without a payment.
ALTER TABLE "subscription_orders" DROP CONSTRAINT IF EXISTS "subscription_orders_paid_before_active";
ALTER TABLE "subscription_orders" ADD CONSTRAINT "subscription_orders_paid_before_active" CHECK (((payment_state = 'PAID'::"SubscriptionPaymentState") = (activation_state <> 'NONE'::"SubscriptionActivationState")) AND ((allocated_at IS NULL) OR (payment_state = 'PAID'::"SubscriptionPaymentState")));
