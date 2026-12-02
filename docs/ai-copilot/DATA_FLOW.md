# AI Copilot Data Flow

## Query

```text
Browser POST /api/v1/ai/query { question }
  → Next.js rewrite
  → AiController (session cookie → workspace; workspace:read; 30/min)
  → AiService.query(workspaceId, question)
  → Python POST /api/v1/ai/query
      → embed question (RETRIEVAL_QUERY, 768 dims)
      → SELECT content FROM ai_knowledge_base
        WHERE "workspaceId" = $1
        ORDER BY embedding <=> $2 LIMIT AI_TOP_K
      → dedupe retrieved chunks
      → build delimited untrusted context
      → Gemini chat (temperature 0.2, max 512 tokens)
  → Nest validates the response contract
  → Browser renders answer + sources
```

Log entry:

```text
RAG query completed (workspace=<uuid>, retrieved=<n>, embed_ms=..., retrieve_ms=..., generate_ms=..., total_ms=...)
```

No question text or CRM content is written to logs.

## Manual ingestion

```text
Browser POST /api/v1/ai/ingest { source, text }
  → AiController (workspace:update; 5/min; text ≤ 50,000)
  → AiService.ingest(workspaceId, text, source)
  → Python POST /api/v1/ai/ingest
      → validate text (10…200,000 chars internally)
      → chunk (CHUNK_SIZE=500, CHUNK_OVERLAP=50)
      → embed chunks (RETRIEVAL_DOCUMENT)
      → validate 768 dimensions
      → INSERT rows for workspaceId
  → { chunks_created, chunk_size, chunk_overlap }
```

Re-ingesting the same text creates additional rows. Deduplication is a P2 backlog item.

## CRM snapshot sync

```text
Browser POST /api/v1/ai/sync
  → AiController (workspace:update; 5/min)
  → AiService.syncCrm(workspaceId)
      → Prisma reads up to 50 leads, companies, contacts, deals
        filtered by workspaceId
      → compose one text snapshot
      → Python ingest with source "CRM snapshot <ISO timestamp>"
      → on success, delete older "CRM snapshot *" rows for the same workspace
  → { records, chunks_created }
```

Re-syncing replaces the previous snapshot. It is not live: changes made after a sync are
invisible until the next sync.

## Failure behavior

| Failure                         | Behavior                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| Browser unauthenticated         | `401` from the session guard.                                                         |
| Missing workspace / permissions | `403` from workspace context or permissions guard.                                    |
| Rate limit exceeded             | `429` with `Retry-After`.                                                             |
| Python unavailable              | Nest returns `503 AI copilot is unavailable`.                                         |
| Provider timeout/error          | Python wraps as `ProviderError` and returns `502` or `500`; no internal details leak. |
| Invalid response contract       | Nest returns `503` rather than forwarding untrusted data.                             |
| Database unavailable            | Python query returns `502`; `/health/ready` returns `503`.                            |
