# AI Sales Copilot — Architecture & Security Audit

Date: 2026-12-01
Scope: `apps/ai-copilot`, `apps/api/src/ai`, `apps/web/src/features/copilot`, Prisma schema/migrations, deployment manifests.

> This document captures the pre-hardening state. Fixes applied during this task are listed in the final engineering report; P2/P3 items remain follow-up work.

> This audit describes the implementation as inspected. It does not assume features are missing until verified in code. Findings are classified P0–P3 and are addressed in the final engineering report.

## 1. Current architecture

```text
Browser (Next.js, authenticated session cookie)
  └─ /copilot page (apps/web/src/features/copilot)
       └─ POST /api/v1/ai/query | /ingest | /sync   (same-origin Next proxy)
            └─ NestJS AiController (apps/api/src/ai/ai.controller.ts)
                 ├─ SessionAuthGuard (global)      → session cookie → Docker/Upstash
                 ├─ PermissionsGuard (global)      → workspace:read / workspace:update
                 ├─ CurrentWorkspace decorator     → workspace from session only
                 └─ AiService (apps/api/src/ai/ai.service.ts)
                      ├─ PrismaService             → CRM snapshot for /sync
                      └─ HTTP + X-AI-Internal-Token
                           └─ Python FastAPI (apps/ai-copilot/main.py)
                                ├─ Provider factory (Gemini | OpenAI-compatible)
                                ├─ chunker (500 chars / 50 overlap)
                                ├─ Gemini embeddings (768-dim)
                                ├─ PostgreSQL + pgvector (ai_knowledge_base)
                                └─ Gemini chat (gemini-3.5-flash-lite)
```

### Component responsibilities

| Component                                                   | Responsibility                                                                         |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `apps/web/src/features/copilot/components/copilot-page.tsx` | Browser UI for query, manual knowledge ingestion, and CRM sync.                        |
| `apps/api/src/ai/ai.controller.ts`                          | Authenticated HTTP boundary, request validation, RBAC, workspace scoping.              |
| `apps/api/src/ai/ai.service.ts`                             | Calls the Python service; reads CRM records for snapshots; parses/validates responses. |
| `apps/ai-copilot/main.py`                                   | FastAPI RAG service: query, ingest, retrieval, prompt assembly.                        |
| `apps/ai-copilot/providers/*`                               | Provider abstraction, Gemini and OpenAI-compatible implementations.                    |
| `apps/ai-copilot/utils/chunker.py`                          | Paragraph-aware chunking with overlap.                                                 |
| `packages/database/prisma/schema.prisma`                    | `AiKnowledgeBase` model backed by `ai_knowledge_base`.                                 |
| `ai_knowledge_base` (Postgres)                              | Stores chunk text, source, 768-dim embedding, workspace FK.                            |

## 2. Data flow

### Query

1. Browser posts `{ question }` with the `orbitcrm_session` cookie.
2. Nest `SessionAuthGuard` validates the session (Upstash Redis is authoritative).
3. `PermissionsGuard` requires `workspace:read`; `CurrentWorkspace` derives the workspace from the session.
4. `AiService` posts to the Python service with the server-derived `workspace_id`.
5. Python embeds the question with `RETRIEVAL_QUERY`, retrieves the top 3 chunks by cosine distance filtered by `"workspaceId"`, builds context, and calls the chat model with the system prompt.
6. The response `{ answer, sources }` is returned to the browser. `sources` contains the retrieved chunk text.

### Ingestion (manual)

1. Browser posts `{ source, text }` to `/api/v1/ai/ingest`.
2. Nest requires `workspace:update` and validates `source ≤ 255` and `10 ≤ text ≤ 50,000`.
3. Python chunks the text, embeds documents, validates dimension `768`, and inserts rows for the session workspace.
4. No deduplication: re-ingesting identical text creates new rows.

### Ingestion (CRM sync)

1. Browser posts `/api/v1/ai/sync`.
2. Nest reads up to 50 recent leads, companies, contacts, and deals for the session workspace.
3. A single text snapshot is sent to the Python ingest endpoint with source `CRM snapshot <ISO timestamp>`.
4. After a successful ingest, older `CRM snapshot *` rows for the same workspace are deleted.
5. The snapshot is full re-embedded on every sync (no content hashing/caching).

### Retrieval pipeline

- Chunking: paragraph-first, fallback fixed-window `CHUNK_SIZE=500`, `CHUNK_OVERLAP=50`.
- Embedding: `gemini-embedding-001`, `output_dimensionality=768`; documents use `RETRIEVAL_DOCUMENT`, questions use `RETRIEVAL_QUERY`.
- Index: HNSW (`vector_cosine_ops`) from `20261129215113_add_ai_knowledge_base`.
- Query: `ORDER BY embedding <=> query LIMIT 3`, filtered by `"workspaceId"`.
- Prompt: retrieved chunks joined as `[n] content`, passed as untrusted context; system prompt instructs grounding and abstention.
- Generation: temperature `0.2`, max output `512` tokens.

## 3. Authentication, authorization, and security boundaries

### External boundary (browser → Nest)

- Session cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production; validation is Redis-first.
- Workspace scope is **never** taken from request parameters. `CurrentWorkspace` reads `request.authSession.activeWorkspace`.
- `AI` routes are permission-gated: query `workspace:read`, ingest/sync `workspace:update`.
- Global rate limiter (Upstash) applies 100 requests/minute per session/IP; AI routes do not currently tighten this further.
- CSRF guard requires `Origin === WEB_ORIGIN` for cookie-authenticated mutations.

### Internal boundary (Nest → Python)

- Shared static `X-AI-Internal-Token` header, compared with `hmac.compare_digest`.
- The Python service trusts the caller-supplied `workspace_id`; it does not authenticate users or verify permissions.
- `docker-compose.yml` binds the service to `127.0.0.1`; Render uses a private service URL. Network exposure and token secrecy are therefore security-critical.

### Database boundary

- `ai_knowledge_base` has a workspace FK and a workspace index, but **no RLS**. Isolation depends on the Python `WHERE "workspaceId" = %s` filter.
- `leads` has RLS (`FORCE ROW LEVEL SECURITY`) with `app.current_workspace_id` set by `TenantPrisma`; other CRM tables and the knowledge base do not.
- The Python service connects as the database owner role and would bypass RLS even if enabled, unless `FORCE` and a transaction-local GUC were used.

## 4. Implemented capabilities

- Working end-to-end RAG query with Gemini embeddings and chat.
- Provider abstraction with configuration-driven Gemini/OpenAI-compatible selection.
- Workspace-scoped retrieval and ingestion at the application boundary.
- Manual knowledge ingestion UI and authenticated API.
- CRM snapshot sync for leads, companies, contacts, and deals.
- Session-based authentication, RBAC, CSRF protection, global rate limiting.
- FastAPI Swagger authorization via `X-AI-Internal-Token`.
- Health endpoint (`/health`) and container health checks.
- Prisma migration for the knowledge base and 768-dim vector column.

## 5. Findings and risk classification

| ID   | Severity         | Finding                                                                                                                                     | Evidence                                                | Impact                                                                                                                                              |
| ---- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-01 | P0 (conditional) | The Python service trusts a static shared token and caller-supplied `workspace_id`; it has no per-user authorization.                       | `main.py` `require_internal_token`, `query`, `ingest`   | If the service is network-exposed or the token leaks, any workspace can be queried or modified. Requires network isolation + strong token rotation. |
| F-02 | P1               | Retrieved CRM text is inserted into the prompt without explicit untrusted-data boundaries. A malicious record can attempt prompt injection. | `gemini.py` / `openai_compatible.py` context strings    | Possible instruction hijacking, data disclosure, or fabricated answers.                                                                             |
| F-03 | P1               | Deployment manifests still default to OpenAI + 1536 dimensions while the app is configured for Gemini + 768.                                | `render.yaml`, `docker-compose.yml`                     | Production misconfiguration: wrong provider, dimension mismatch, failed ingestion/retrieval.                                                        |
| F-04 | P1               | AI routes rely only on the global 100/min limiter; costly query/ingest/sync operations have no tighter bucket.                              | `ai.controller.ts`, `upstash-ratelimit.guard.ts`        | Cost/abuse risk and provider rate-limit exhaustion.                                                                                                 |
| F-05 | P1               | Python `IngestRequest.text` has no maximum length.                                                                                          | `main.py` `IngestRequest`                               | Large payloads can exhaust memory/embedding quota. Nest caps manual ingest at 50k, but the internal API is not bounded.                             |
| F-06 | P1               | Gemini/OpenAI providers only wrap SDK-specific errors; timeouts/transport errors can escape as generic 500s.                                | `providers/gemini.py`, `providers/openai_compatible.py` | Inconsistent failure handling and poor observability.                                                                                               |
| F-07 | P1               | No automated tests exist for the AI API, Python RAG logic, prompt construction, or tenant isolation.                                        | no `apps/api/src/ai/*.spec.ts`, no Python tests         | Regressions and security gaps can ship unnoticed.                                                                                                   |
| F-08 | P2               | Embedding model/version is not stored with vectors; changing the model can silently mix embedding spaces.                                   | `ai_knowledge_base` schema                              | Garbage retrieval after a model change; unsafe re-indexing.                                                                                         |
| F-09 | P2               | No content hashing/deduplication; repeated ingestion and full CRM sync re-embed unchanged data.                                             | `main.py` `store_chunks`, `AiService.syncCrm`           | Duplicate context, unnecessary cost/latency.                                                                                                        |
| F-10 | P2               | Retrieval uses a fixed top-3 and no similarity threshold; low-relevance chunks can enter the prompt.                                        | `main.py` `TOP_K`, `retrieve`                           | Noisy context, weaker grounding.                                                                                                                    |
| F-11 | P2               | No RLS on `ai_knowledge_base`; isolation is application-level only.                                                                         | migration / schema                                      | A bug in the workspace filter could leak cross-tenant chunks.                                                                                       |
| F-12 | P2               | Ingestion/embedding runs synchronously in the request path; large ingests block the request and have no job status.                         | `main.py` `ingest`, `AiService.syncCrm`                 | Long latency, timeouts, poor operator feedback.                                                                                                     |
| F-13 | P2               | No retrieval/LLM latency or token-usage metrics; logs are unstructured beyond the app logger.                                               | `main.py`, `ai.service.ts`                              | Hard to detect regressions or control cost.                                                                                                         |
| F-14 | P3               | No hybrid (keyword + semantic) retrieval, reranking, or live CRM tool-calling.                                                              | RAG pipeline                                            | Lower recall for exact identifiers; stale snapshots for CRM changes.                                                                                |
| F-15 | P3               | No evaluation dataset or repeatable quality harness.                                                                                        | repository                                              | Quality claims are not measurable.                                                                                                                  |

## 6. Performance and cost notes

- Each Python operation opens a fresh PostgreSQL connection (`connect_timeout=15`). This was chosen for Neon reliability after stale pooled connections caused `InterfaceError`; the trade-off is per-request connection latency.
- Neon round-trips are ~2.5s in this environment; embedding + generation add several seconds. Query latency is dominated by network/provider latency, not HNSW.
- CRM sync re-embeds the entire snapshot on every run (up to 50 × 4 records).
- The default chat model is `gemini-3.5-flash-lite` for latency/free-tier reliability; stronger models are configurable via `AI_CHAT_MODEL`.
- HNSW exists but `ef_search`/`m` are not tuned; top-3 limits context size but also recall.

## 7. Prioritized backlog

### P0 — mandatory before internet exposure

1. Verify/ensure the Python service is private (no public ingress) and require a strong `AI_INTERNAL_TOKEN` (≥32 chars) in production.
2. Document the internal trust boundary and rotate the token on any suspected leak.

### P1 — correctness, security, reliability

3. Add explicit untrusted-data delimiters and injection-resistant system instructions; test prompt construction.
4. Align deployment manifests with Gemini/768 and remove stale OpenAI/1536 defaults.
5. Add per-route AI rate limits and Python ingest size bounds.
6. Wrap provider transport/timeout errors consistently as `ProviderError`.
7. Add NestJS AI controller/service tests and Python unit/integration tests, including workspace-isolation and prompt-injection cases.

### P2 — quality, cost, maintainability

8. Store embedding model/version per chunk and reject incompatible vectors.
9. Add content hashing/deduplication and avoid re-embedding unchanged chunks.
10. Add a similarity threshold and configurable top-k; evaluate precision/recall.
11. Add RLS to `ai_knowledge_base` with a transaction-local workspace GUC.
12. Move expensive ingestion to a background job with status tracking.
13. Add structured RAG timing/token metrics and provider error counters.

### P3 — advanced

14. Hybrid search/reranking for exact identifiers and long-tail questions.
15. Live CRM retrieval/tool-calling for freshness, with strict authorization.
16. Build a repeatable evaluation dataset and CI quality gate.

## 8. Implemented vs missing (summary)

| Capability                     | Status                           |
| ------------------------------ | -------------------------------- |
| Authenticated query/ingest API | Implemented                      |
| Workspace scope from session   | Implemented                      |
| Provider abstraction           | Implemented                      |
| Gemini embeddings/chat         | Implemented                      |
| CRM snapshot sync              | Implemented                      |
| Prompt injection hardening     | Missing (addressed in this task) |
| Per-route AI rate limits       | Missing (addressed)              |
| Python request bounds          | Missing (addressed)              |
| Automated AI tests             | Missing (addressed)              |
| Embedding model versioning     | Missing                          |
| Deduplication/caching          | Missing                          |
| Similarity threshold/tuning    | Missing                          |
| RLS on knowledge base          | Missing                          |
| Background ingestion           | Missing                          |
| RAG metrics/token accounting   | Missing                          |
| Evaluation dataset             | Missing                          |

## 9. Audit conclusion

The external API boundary correctly derives workspace identity from the authenticated session and validates RBAC before calling the AI service. The primary risks are the shared-secret trust boundary to the Python service, prompt injection through retrieved CRM content, deployment configuration drift, unbounded internal ingestion, and the total absence of automated AI tests.

This is a working prototype, not a production-hardened system. The implementation plan below addresses the P1 gaps with small, incremental changes and adds tests and documentation; P2 items remain explicit follow-up work.
