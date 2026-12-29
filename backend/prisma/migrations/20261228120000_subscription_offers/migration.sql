-- Subscription plans and promotional offers. Additive: creates four tables and two enums, changes nothing that exists.
--
-- COORDINATION: "subscription_plans" is shared with the Subscription Plans module. Agree the shape before applying this to a
-- shared database (docs/mybhagya-subscription/API_CONTRACT.md).
--
-- Rollback (only while no orders refer to these tables):
--   DROP TABLE "promotional_offer_gifts", "promotional_offer_versions", "promotional_offers", "subscription_plans";
--   DROP TYPE "OfferGiftRequirement", "OfferVersionState";

-- CreateEnum
CREATE TYPE "OfferVersionState" AS ENUM ('DRAFT', 'PUBLISHED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "OfferGiftRequirement" AS ENUM ('SHIPPING_ONLY', 'SUBSCRIBER_BIRTH', 'FAMILY_BIRTH');

-- CreateTable
CREATE TABLE "subscription_plans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "duration_days" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotional_offers" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "disabled_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "promotional_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotional_offer_versions" (
    "id" TEXT NOT NULL,
    "offer_id" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "state" "OfferVersionState" NOT NULL DEFAULT 'DRAFT',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "plan_id" TEXT,
    "plan_name" TEXT,
    "plan_duration_days" INTEGER,
    "price_paise" INTEGER,
    "compare_at_paise" INTEGER,
    "purchase_limit" INTEGER NOT NULL DEFAULT 1,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "terms" TEXT NOT NULL DEFAULT '',
    "shipping_policy" TEXT NOT NULL DEFAULT '',
    "effective_from" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "published_by_id" TEXT,
    "change_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "promotional_offer_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotional_offer_gifts" (
    "id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL,
    "image_url" TEXT,
    "requirement" "OfferGiftRequirement" NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "promotional_offer_gifts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans"("code");

-- CreateIndex
CREATE UNIQUE INDEX "promotional_offers_slug_key" ON "promotional_offers"("slug");

-- CreateIndex
CREATE INDEX "promotional_offer_versions_state_effective_from_idx" ON "promotional_offer_versions"("state", "effective_from");

-- CreateIndex
CREATE INDEX "promotional_offer_versions_plan_id_idx" ON "promotional_offer_versions"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "promotional_offer_versions_offer_id_version_number_key" ON "promotional_offer_versions"("offer_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "promotional_offer_gifts_version_id_code_key" ON "promotional_offer_gifts"("version_id", "code");

-- AddForeignKey
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "promotional_offer_versions_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "promotional_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "promotional_offer_versions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotional_offer_gifts" ADD CONSTRAINT "promotional_offer_gifts_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "promotional_offer_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules Prisma cannot express. The same statements are in prisma/sql/custom_db_objects.sql.
-- ---- subscription plans and promotional offers -----------------------------------------------------
ALTER TABLE "subscription_plans" ADD CONSTRAINT "subscription_plans_duration_range" CHECK (((duration_days >= 1) AND (duration_days <= 3650)));

ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_price_range" CHECK (((price_paise IS NULL) OR ((price_paise >= 100) AND (price_paise <= 10000000))));
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_compare_at_above_price" CHECK (((compare_at_paise IS NULL) OR (price_paise IS NULL) OR (compare_at_paise > price_paise)));
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_purchase_limit_range" CHECK (((purchase_limit >= 1) AND (purchase_limit <= 100)));
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_window_order" CHECK (((starts_at IS NULL) OR (ends_at IS NULL) OR (ends_at > starts_at)));
-- Only a draft may be incomplete: anything that can be sold has a price, a frozen plan and a start time.
ALTER TABLE "promotional_offer_versions" ADD CONSTRAINT "offer_versions_published_complete" CHECK (((state = 'DRAFT'::"OfferVersionState") OR ((price_paise IS NOT NULL) AND (plan_id IS NOT NULL) AND (plan_name IS NOT NULL) AND (plan_duration_days IS NOT NULL) AND (effective_from IS NOT NULL) AND (published_at IS NOT NULL))));

ALTER TABLE "promotional_offer_gifts" ADD CONSTRAINT "offer_gifts_quantity_range" CHECK (((quantity >= 1) AND (quantity <= 50)));

CREATE UNIQUE INDEX IF NOT EXISTS "promotional_offer_versions_one_draft"
  ON "promotional_offer_versions" ("offer_id")
  WHERE "state" = 'DRAFT';
