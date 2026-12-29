-- Schema objects that existed only through `prisma db push`. Additive only, and a no-op where already present.

DO $$ BEGIN
  CREATE TYPE "DevotionLibraryStatus" AS ENUM ('DRAFT', 'PUBLISHED');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentRefundKind" AS ENUM ('REFUND', 'DISPUTE');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentRefundHandling" AS ENUM ('ACTION_REQUIRED', 'WALLET_ADJUSTED', 'RESOLVED_NO_ACTION');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;

ALTER TYPE "ChatEndReason" ADD VALUE IF NOT EXISTS 'CANCELLED';

ALTER TYPE "PaymentOrderStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

ALTER TABLE "chat_messages" ADD COLUMN IF NOT EXISTS "client_message_id" TEXT;

CREATE TABLE IF NOT EXISTS "spiritual_books" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "author" TEXT,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cover_image_url" TEXT,
    "cover_image_public_id" TEXT,
    "file_url" TEXT,
    "file_public_id" TEXT,
    "file_bytes" INTEGER,
    "status" "DevotionLibraryStatus" NOT NULL DEFAULT 'DRAFT',
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "download_count" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "spiritual_books_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "mantras_chants" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "deity" TEXT,
    "category" TEXT NOT NULL,
    "lyrics_text" TEXT,
    "meaning" TEXT,
    "audio_url" TEXT,
    "audio_public_id" TEXT,
    "duration_seconds" INTEGER,
    "cover_image_url" TEXT,
    "cover_image_public_id" TEXT,
    "status" "DevotionLibraryStatus" NOT NULL DEFAULT 'DRAFT',
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "play_count" INTEGER NOT NULL DEFAULT 0,
    "download_count" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "mantras_chants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payment_refunds" (
    "id" TEXT NOT NULL,
    "payment_order_id" TEXT NOT NULL,
    "kind" "PaymentRefundKind" NOT NULL,
    "provider_refund_id" TEXT,
    "provider_dispute_id" TEXT,
    "amount_paise" INTEGER NOT NULL,
    "provider_status" TEXT NOT NULL,
    "handling" "PaymentRefundHandling" NOT NULL DEFAULT 'ACTION_REQUIRED',
    "handled_by" TEXT,
    "handled_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "payment_refunds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payment_webhook_events" (
    "id" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'RAZORPAY',
    "event_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "spiritual_books_slug_key" ON "spiritual_books"("slug");

CREATE INDEX IF NOT EXISTS "spiritual_books_status_display_order_idx" ON "spiritual_books"("status", "display_order");

CREATE INDEX IF NOT EXISTS "spiritual_books_category_idx" ON "spiritual_books"("category");

CREATE UNIQUE INDEX IF NOT EXISTS "mantras_chants_slug_key" ON "mantras_chants"("slug");

CREATE INDEX IF NOT EXISTS "mantras_chants_status_display_order_idx" ON "mantras_chants"("status", "display_order");

CREATE INDEX IF NOT EXISTS "mantras_chants_category_idx" ON "mantras_chants"("category");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_refunds_provider_refund_id_key" ON "payment_refunds"("provider_refund_id");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_refunds_provider_dispute_id_key" ON "payment_refunds"("provider_dispute_id");

CREATE INDEX IF NOT EXISTS "payment_refunds_payment_order_id_idx" ON "payment_refunds"("payment_order_id");

CREATE INDEX IF NOT EXISTS "payment_refunds_handling_idx" ON "payment_refunds"("handling");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_webhook_events_event_id_key" ON "payment_webhook_events"("event_id");

CREATE INDEX IF NOT EXISTS "payment_webhook_events_provider_event_type_idx" ON "payment_webhook_events"("provider", "event_type");

CREATE UNIQUE INDEX IF NOT EXISTS "chat_messages_session_id_sender_id_client_message_id_key" ON "chat_messages"("session_id", "sender_id", "client_message_id");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_provider_order_id_key" ON "payment_orders"("provider_order_id");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_provider_payment_id_key" ON "payment_orders"("provider_payment_id");

CREATE INDEX IF NOT EXISTS "payment_orders_provider_order_id_idx" ON "payment_orders"("provider_order_id");

DO $$ BEGIN
  ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_payment_order_id_fkey" FOREIGN KEY ("payment_order_id") REFERENCES "payment_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;
