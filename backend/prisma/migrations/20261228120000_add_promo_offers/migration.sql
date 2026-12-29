-- CreateTable
CREATE TABLE "promo_offers" (
    "id" TEXT NOT NULL,
    "subscription_plan_id" TEXT NOT NULL,
    "internal_name" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "subtitle" TEXT,
    "auto_gift_count" BOOLEAN NOT NULL DEFAULT true,
    "cta_text" TEXT NOT NULL DEFAULT 'Subscribe Now',
    "cta_destination" TEXT,
    "background_image_url" TEXT,
    "display_location" TEXT NOT NULL DEFAULT 'HOME_BELOW_HERO',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "published_snapshot" JSONB,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "published_at" TIMESTAMP(3),

    CONSTRAINT "promo_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_offer_gifts" (
    "id" TEXT NOT NULL,
    "offer_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "gift_type" TEXT NOT NULL DEFAULT 'PHYSICAL',
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "fulfilment_instructions" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promo_offer_gifts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "promo_offers_status_is_active_display_location_idx" ON "promo_offers"("status", "is_active", "display_location");

-- CreateIndex
CREATE INDEX "promo_offers_subscription_plan_id_idx" ON "promo_offers"("subscription_plan_id");

-- CreateIndex
CREATE INDEX "promo_offer_gifts_offer_id_display_order_idx" ON "promo_offer_gifts"("offer_id", "display_order");

-- AddForeignKey
ALTER TABLE "promo_offer_gifts" ADD CONSTRAINT "promo_offer_gifts_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "promo_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints
ALTER TABLE "promo_offers" ADD CONSTRAINT "promo_offers_status_check" CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));
ALTER TABLE "promo_offers" ADD CONSTRAINT "promo_offers_window_check" CHECK ("ends_at" IS NULL OR "starts_at" IS NULL OR "ends_at" > "starts_at");
ALTER TABLE "promo_offer_gifts" ADD CONSTRAINT "promo_offer_gifts_type_check" CHECK ("gift_type" IN ('PHYSICAL', 'DIGITAL', 'ENTITLEMENT'));
ALTER TABLE "promo_offer_gifts" ADD CONSTRAINT "promo_offer_gifts_quantity_check" CHECK ("quantity" >= 1 AND "quantity" <= 100);
