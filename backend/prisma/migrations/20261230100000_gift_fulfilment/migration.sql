-- AlterTable
ALTER TABLE "gift_order_items" ADD COLUMN     "prepared_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "gift_orders" ADD COLUMN     "courier" TEXT,
ADD COLUMN     "delivered_at" TIMESTAMP(3),
ADD COLUMN     "shipped_at" TIMESTAMP(3),
ADD COLUMN     "tracking_number" TEXT,
ADD COLUMN     "tracking_url" TEXT;

-- AlterTable
ALTER TABLE "subscription_orders" ADD COLUMN     "review_closed" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "subscription_order_notes" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "author_email" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_order_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subscription_order_notes_order_id_created_at_idx" ON "subscription_order_notes"("order_id", "created_at");

-- AddForeignKey
ALTER TABLE "subscription_order_notes" ADD CONSTRAINT "subscription_order_notes_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "subscription_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---- never more prepared than were bought ----
ALTER TABLE "gift_order_items" DROP CONSTRAINT IF EXISTS "gift_order_items_prepared";
ALTER TABLE "gift_order_items" ADD CONSTRAINT "gift_order_items_prepared" CHECK ((prepared_count >= 0 AND prepared_count <= quantity));
