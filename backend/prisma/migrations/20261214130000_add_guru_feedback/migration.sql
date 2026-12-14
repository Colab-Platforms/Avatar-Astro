CREATE TABLE "guru_feedback" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "reason" TEXT,
    "keys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "question" TEXT,
    "reply" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guru_feedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "guru_feedback_rating_created_at_idx" ON "guru_feedback"("rating", "created_at");
CREATE INDEX "guru_feedback_user_id_idx" ON "guru_feedback"("user_id");
ALTER TABLE "guru_feedback" ADD CONSTRAINT "guru_feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
