CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "ai_knowledge_base" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" vector(1536),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_knowledge_base_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_knowledge_base_workspaceId_idx" ON "ai_knowledge_base"("workspaceId");

-- CreateIndex
CREATE INDEX "ai_knowledge_base_embedding_idx" ON "ai_knowledge_base" USING hnsw ("embedding" vector_cosine_ops);

-- AddForeignKey
ALTER TABLE "ai_knowledge_base" ADD CONSTRAINT "ai_knowledge_base_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
