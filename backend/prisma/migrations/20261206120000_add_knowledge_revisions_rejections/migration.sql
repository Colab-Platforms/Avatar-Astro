CREATE TABLE "kb_revisions" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kb_revisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kb_revisions_entry_id_created_at_idx" ON "kb_revisions"("entry_id", "created_at");

ALTER TABLE "kb_revisions" ADD CONSTRAINT "kb_revisions_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "kb_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "kb_rejections" (
    "id" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kb_rejections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kb_rejections_created_at_idx" ON "kb_rejections"("created_at");
