-- Search vectors for knowledge entries. Additive. A plain float array is used (not pgvector) so that every
-- environment, including the test databases, can apply it; similarity is computed by the server.
ALTER TABLE "kb_entries" ADD COLUMN "embedding" DOUBLE PRECISION[] NOT NULL DEFAULT ARRAY[]::DOUBLE PRECISION[];
ALTER TABLE "kb_entries" ADD COLUMN "embedding_model" TEXT;
