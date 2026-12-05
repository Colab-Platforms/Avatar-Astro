-- Knowledge base (sources and entries). Additive: new types and tables only.
CREATE TYPE "KbEntryType" AS ENUM ('PASSAGE', 'STORY', 'MANTRA', 'ASTRO_RULE', 'REMEDY');
CREATE TYPE "KbStatus" AS ENUM ('DRAFT', 'REVIEWED', 'PUBLISHED');

CREATE TABLE "kb_sources" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "edition" TEXT,
    "licence" TEXT,
    "url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kb_sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "kb_entries" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "type" "KbEntryType" NOT NULL,
    "source_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "citation" TEXT,
    "original_text" TEXT,
    "transliteration" TEXT,
    "meanings" JSONB NOT NULL,
    "note" TEXT,
    "themes" TEXT[],
    "fact_key" TEXT,
    "checksum" TEXT,
    "status" "KbStatus" NOT NULL DEFAULT 'DRAFT',
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kb_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "kb_sources_slug_key" ON "kb_sources"("slug");
CREATE UNIQUE INDEX "kb_entries_key_key" ON "kb_entries"("key");
CREATE INDEX "kb_entries_status_type_idx" ON "kb_entries"("status", "type");
CREATE INDEX "kb_entries_fact_key_idx" ON "kb_entries"("fact_key");

ALTER TABLE "kb_entries" ADD CONSTRAINT "kb_entries_source_id_fkey"
    FOREIGN KEY ("source_id") REFERENCES "kb_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
