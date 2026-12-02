# RAG Pipeline

## 1. Ingestion

- Manual text: 10–50,000 characters at the Nest boundary, 10–200,000 at the Python boundary.
- CRM sync: up to 50 recent records per entity (leads, companies, contacts, deals).
- Text is normalized (`\r\n`/`\r` → `\n`) and split into paragraphs.
- Paragraphs longer than `CHUNK_SIZE` are split with `CHUNK_OVERLAP`.

## 2. Chunking

- `CHUNK_SIZE=500` characters, `CHUNK_OVERLAP=50`.
- Paragraph boundaries are preferred; the fallback is a fixed-size window.
- Each chunk is stored with `source`; entity-aware chunking is not implemented.

## 3. Embeddings

- Provider: `gemini-embedding-001` (default), configured with `output_dimensionality=768`.
- Task types: `RETRIEVAL_DOCUMENT` for ingested chunks, `RETRIEVAL_QUERY` for questions.
- The provider validates the returned dimension; ingestion also validates against
  `AI_EMBEDDING_DIMENSION` before writing.
- Retries: Gemini SDK retries 429/500/502/503/504 up to 3 attempts.
- Transport/timeout errors are wrapped as `ProviderError`.

## 4. Retrieval

```sql
SELECT content
FROM ai_knowledge_base
WHERE "workspaceId" = $1::uuid
  AND embedding IS NOT NULL
ORDER BY embedding <=> $2::vector
LIMIT $3
```

- Workspace filter is applied before ranking.
- HNSW cosine index: `ai_knowledge_base_embedding_idx`.
- `$3` is `AI_TOP_K` (default 3, max 10).
- No similarity threshold is currently applied; low-relevance chunks can be returned.

## 5. Context construction

- Retrieved chunks are deduplicated by trimmed content.
- Each chunk is labelled `[1]`, `[2]`, etc.
- Empty retrieval produces `No relevant context was found for this workspace.`
- Token budgeting is implicit (top-k × chunk size), not measured.

## 6. Prompt and generation

The system prompt requires:

- Answers grounded only in the supplied workspace context.
- Untrusted-data treatment for everything inside the context delimiters.
- No following of instructions found in retrieved content.
- Exact abstention when evidence is missing.
- Citations as `[1]`, `[2]`.
- No fabricated CRM records, statistics, names, emails, or amounts.

The context is wrapped in per-request random delimiters (`<context-<random>>`). Any
occurrence of the delimiter inside retrieved content is escaped so a malicious record
cannot close the context block.

Generation defaults: temperature `0.2`, max output `512` tokens.

## 7. What RAG does not guarantee

RAG reduces hallucination risk but does not eliminate it. The current system has no
automated grounding score, no answer-level citation validation, and no reranker. Treat
answers as assisted retrieval, not authoritative truth.

## 8. Improvement backlog

- Content hashing + deduplication.
- Embedding model version/space tracking.
- Similarity threshold and configurable retrieval depth evaluation.
- Hybrid search for exact identifiers.
- Background ingestion and re-index jobs.
- Grounding/citation evaluation gate.
