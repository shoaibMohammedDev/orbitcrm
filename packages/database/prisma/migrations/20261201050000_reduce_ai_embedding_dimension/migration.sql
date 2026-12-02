-- Gemini embeddings are configured for 768 dimensions to match the AI copilot.
-- pgvector cannot cast between vector dimensions, so existing embeddings are cleared.
-- Re-ingest workspace documents with POST /api/v1/ai/ingest after deploying this migration.
DROP INDEX IF EXISTS "ai_knowledge_base_embedding_idx";

ALTER TABLE "ai_knowledge_base"
    ALTER COLUMN "embedding" TYPE vector(768) USING NULL::vector(768);

CREATE INDEX "ai_knowledge_base_embedding_idx"
    ON "ai_knowledge_base" USING hnsw ("embedding" vector_cosine_ops);
