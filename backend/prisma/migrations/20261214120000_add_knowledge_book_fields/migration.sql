-- Imported books: the source translation word for word, and the situations a passage helps with.
ALTER TABLE "kb_entries" ADD COLUMN "translation" TEXT;
ALTER TABLE "kb_entries" ADD COLUMN "situations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];