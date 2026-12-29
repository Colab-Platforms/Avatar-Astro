-- CreateEnum
CREATE TYPE "GiftFormStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'NEEDS_CLARIFICATION', 'VERIFIED');

-- CreateEnum
CREATE TYPE "GiftFulfilmentStatus" AS ENUM ('AWAITING_DETAILS', 'PREPARING', 'READY', 'SHIPPED', 'DELIVERED', 'EXCEPTION', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EmailOutboxState" AS ENUM ('PENDING', 'SENT', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "user_subscriptions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "plan_name" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "user_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gift_orders" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "form_status" "GiftFormStatus" NOT NULL DEFAULT 'DRAFT',
    "fulfilment_status" "GiftFulfilmentStatus" NOT NULL DEFAULT 'AWAITING_DETAILS',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "gift_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gift_order_items" (
    "id" TEXT NOT NULL,
    "gift_order_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL,
    "image_url" TEXT,
    "requirement" "OfferGiftRequirement" NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "gift_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_outbox" (
    "id" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "order_id" TEXT,
    "state" "EmailOutboxState" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3),
    "provider_id" TEXT,
    "last_error" TEXT,
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "email_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_subscriptions_order_id_key" ON "user_subscriptions"("order_id");

-- CreateIndex
CREATE INDEX "user_subscriptions_user_id_ends_at_idx" ON "user_subscriptions"("user_id", "ends_at");

-- CreateIndex
CREATE INDEX "user_subscriptions_plan_id_idx" ON "user_subscriptions"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "gift_orders_order_id_key" ON "gift_orders"("order_id");

-- CreateIndex
CREATE INDEX "gift_orders_fulfilment_status_created_at_idx" ON "gift_orders"("fulfilment_status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "gift_order_items_gift_order_id_code_key" ON "gift_order_items"("gift_order_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "email_outbox_dedupe_key_key" ON "email_outbox"("dedupe_key");

-- CreateIndex
CREATE INDEX "email_outbox_order_id_idx" ON "email_outbox"("order_id");

-- AddForeignKey
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "subscription_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "subscription_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gift_order_items" ADD CONSTRAINT "gift_order_items_gift_order_id_fkey" FOREIGN KEY ("gift_order_id") REFERENCES "gift_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "subscription_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---- subscriptions, gift packages and emails: rules Prisma cannot express ----
ALTER TABLE "user_subscriptions" DROP CONSTRAINT IF EXISTS "user_subscriptions_period";
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_period" CHECK ((ends_at > starts_at));
ALTER TABLE "gift_order_items" DROP CONSTRAINT IF EXISTS "gift_order_items_quantity";
ALTER TABLE "gift_order_items" ADD CONSTRAINT "gift_order_items_quantity" CHECK ((quantity > 0));
CREATE INDEX IF NOT EXISTS "email_outbox_due" ON "email_outbox" ("next_attempt_at") WHERE "next_attempt_at" IS NOT NULL;
