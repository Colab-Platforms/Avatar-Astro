-- AlterTable
ALTER TABLE "gift_orders" ADD COLUMN     "billing" JSONB,
ADD COLUMN     "clarification" TEXT,
ADD COLUMN     "family_consent_at" TIMESTAMP(3),
ADD COLUMN     "requested_kundalis" INTEGER,
ADD COLUMN     "shipping" JSONB,
ADD COLUMN     "submitted_at" TIMESTAMP(3),
ADD COLUMN     "subscriber" JSONB;

-- CreateTable
CREATE TABLE "gift_family_members" (
    "id" TEXT NOT NULL,
    "gift_order_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "date_of_birth" TEXT NOT NULL,
    "birth_time" TEXT,
    "birth_time_unknown" BOOLEAN NOT NULL DEFAULT false,
    "birth_place" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "gift_family_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gift_family_members_gift_order_id_created_at_idx" ON "gift_family_members"("gift_order_id", "created_at");

-- AddForeignKey
ALTER TABLE "gift_family_members" ADD CONSTRAINT "gift_family_members_gift_order_id_fkey" FOREIGN KEY ("gift_order_id") REFERENCES "gift_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---- a birth time is given, or explicitly unknown ----
ALTER TABLE "gift_family_members" DROP CONSTRAINT IF EXISTS "gift_family_members_time";
ALTER TABLE "gift_family_members" ADD CONSTRAINT "gift_family_members_time" CHECK (((birth_time IS NULL) = birth_time_unknown));
