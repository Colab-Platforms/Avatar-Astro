-- CreateTable
CREATE TABLE "iv_profiles" (
    "user_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "sign" TEXT NOT NULL DEFAULT '',
    "nakshatra" TEXT NOT NULL DEFAULT '',
    "dasha" TEXT NOT NULL DEFAULT '',
    "memory" TEXT NOT NULL DEFAULT '',
    "memory_on" BOOLEAN NOT NULL DEFAULT true,
    "memory_up_to" TIMESTAMP(3),
    "setup_at" TIMESTAMP(3),
    "imported_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "iv_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "iv_practice_days" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "done" TEXT[],
    "composite" INTEGER,
    "behavior_pts" INTEGER,
    "actions_completed" INTEGER,
    "saved_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "iv_practice_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iv_daily_readings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "language" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "iv_daily_readings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "iv_practice_days_user_id_day_key" ON "iv_practice_days"("user_id", "day");

-- CreateIndex
CREATE UNIQUE INDEX "iv_daily_readings_user_id_day_language_key" ON "iv_daily_readings"("user_id", "day", "language");

-- AddForeignKey
ALTER TABLE "iv_profiles" ADD CONSTRAINT "iv_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iv_practice_days" ADD CONSTRAINT "iv_practice_days_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iv_daily_readings" ADD CONSTRAINT "iv_daily_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

