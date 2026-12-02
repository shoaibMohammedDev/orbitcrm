# AI Copilot Architecture

## Overview

The AI Sales Copilot is a retrieval-augmented generation (RAG) feature split across
three runtime components:

```text
Browser (Next.js)
  └─ /copilot page
       └─ same-origin /api/v1/ai/* proxy
            └─ NestJS API (authentication, RBAC, workspace scoping)
                 └─ Python FastAPI copilot (RAG pipeline)
                      ├─ Gemini embeddings + chat
                      └─ PostgreSQL + pgvector
```

The NestJS API is the only internet-facing boundary. The Python service is an internal
service authenticated with a shared `X-AI-Internal-Token`.

## Components

| Component      | Path                                                        | Responsibility                                                                                     |
| -------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Copilot UI     | `apps/web/src/features/copilot/components/copilot-page.tsx` | Ask questions, add manual knowledge, sync CRM records, display answers and sources.                |
| Web route      | `apps/web/src/app/(app)/copilot/page.tsx`                   | Authenticated app route at `/copilot`.                                                             |
| AI controller  | `apps/api/src/ai/ai.controller.ts`                          | Validates input, enforces RBAC, derives workspace from the session, applies per-route rate limits. |
| AI service     | `apps/api/src/ai/ai.service.ts`                             | Calls the Python service; builds CRM snapshots from Prisma.                                        |
| AI module      | `apps/api/src/ai/ai.module.ts`                              | Wires the controller/service.                                                                      |
| Python API     | `apps/ai-copilot/main.py`                                   | FastAPI endpoints, settings validation, retrieval, prompt assembly.                                |
| Providers      | `apps/ai-copilot/providers/`                                | `base.py` protocols/prompt, `gemini.py`, `openai_compatible.py`, `factory.py`.                     |
| Chunker        | `apps/ai-copilot/utils/chunker.py`                          | Paragraph-aware chunking with overlap.                                                             |
| Database model | `packages/database/prisma/schema.prisma`                    | `AiKnowledgeBase` / `ai_knowledge_base`.                                                           |

## Runtime configuration

- `AI_PROVIDER`: `gemini` (default when `GEMINI_API_KEY` exists) or `openai`.
- Gemini: `gemini-embedding-001` at 768 dimensions and `gemini-3.5-flash-lite` by default.
- OpenAI-compatible: configurable provider, model, dimension, and optional fallback.
- `AI_TOP_K` controls retrieval depth (default 3, range 1–10).
- `AI_INTERNAL_TOKEN` must be at least 32 characters.

See [PROVIDER_CONFIGURATION.md](PROVIDER_CONFIGURATION.md).

## Trust boundaries

1. **Browser → NestJS:** cookie session, CSRF origin check, RBAC, rate limiting.
2. **NestJS → Python:** shared secret; the Python service trusts the caller's workspace id.
3. **Python → PostgreSQL:** database credentials; application-level workspace filters.

The Python service must never be exposed publicly. In `docker-compose.yml` it binds to
`127.0.0.1`; in Render it is deployed as a separate private service.

## Storage

`ai_knowledge_base` stores:

- `workspaceId` — tenant scope.
- `content` — chunk text.
- `source` — human-readable source label (e.g. `Refund policy`, `CRM snapshot <timestamp>`).
- `embedding` — `vector(768)`.
- timestamps.

The HNSW index uses `vector_cosine_ops`. The workspace index supports filtering before
ranking.

## Known architectural limits

- No RLS on `ai_knowledge_base`; isolation is enforced by the SQL `WHERE "workspaceId"` filter.
- No per-chunk embedding model version; changing models requires a full re-index.
- No content hashing/deduplication.
- CRM sync is a snapshot, not live tool-calling.
- Ingestion is synchronous in the request path.
- Hybrid search and reranking are not implemented.

See `AI_COPILOT_AUDIT.md` for the full risk list and backlog.
