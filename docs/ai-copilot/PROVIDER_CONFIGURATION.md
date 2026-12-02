# Provider Configuration

The AI copilot is provider-independent. Business logic depends only on the
`EmbeddingProvider` and `ChatProvider` protocols in
`apps/ai-copilot/providers/base.py`.

## Selection

| Variable                            | Values                     | Default                                                 |
| ----------------------------------- | -------------------------- | ------------------------------------------------------- |
| `AI_PROVIDER`                       | `gemini`, `openai`         | `gemini` if `GEMINI_API_KEY` is set, otherwise `openai` |
| `GEMINI_API_KEY` / `GOOGLE_API_KEY` | Google AI Studio key       | —                                                       |
| `OPENAI_API_KEY`                    | OpenAI-compatible key      | —                                                       |
| `OPENAI_BASE_URL`                   | OpenAI-compatible base URL | OpenAI default                                          |

## Models and dimensions

| Provider                   | Embedding                                         | Chat                    | Dimension         |
| -------------------------- | ------------------------------------------------- | ----------------------- | ----------------- |
| Gemini (recommended)       | `gemini-embedding-001`                            | `gemini-3.5-flash-lite` | 768               |
| OpenAI                     | `text-embedding-3-small` (with `dimensions: 768`) | configurable            | 768               |
| Ollama (OpenAI-compatible) | configured model                                  | `llama3` (fallback)     | must match schema |

`AI_EMBEDDING_DIMENSION` must match both the selected embedding model output and the
`ai_knowledge_base.embedding` column. Changing dimensions requires a migration and a full
re-index. Never point an existing table at an incompatible embedding space.

## Gemini example

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=...
AI_EMBEDDING_MODEL=gemini-embedding-001
AI_CHAT_MODEL=gemini-3.5-flash-lite
AI_EMBEDDING_DIMENSION=768
AI_TOP_K=3
```

## OpenAI-compatible example

```env
AI_PROVIDER=openai
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_API_KEY=...
AI_EMBEDDING_MODEL=text-embedding-3-small
AI_CHAT_MODEL=gpt-4o-mini
AI_EMBEDDING_DIMENSION=768
```

`OpenAICompatibleProvider` passes `dimensions=AI_EMBEDDING_DIMENSION` for embeddings.
For Ollama, verify that the local server accepts the `dimensions` parameter; if it does
not, leave `AI_EMBEDDING_DIMENSION` unset and use a model that natively matches 768.

## Fallback behavior

`AI_FALLBACK_BASE_URL` / `AI_FALLBACK_MODEL` optionally route chat (and rate-limited
embedding) requests to a local Ollama-compatible server. Fallback is only triggered on
HTTP 429 rate limits. A fallback embedding model must produce the same dimension; the
current implementation does not verify that before writing. Use fallback embeddings only
with a verified-compatible model.

## Timeouts and retries

- Gemini SDK: 30s timeout, 3 attempts for 429/500/502/503/504.
- OpenAI SDK: 30s timeout, 2 retries.
- Nest → Python: 30s query, 60s ingest, 180s CRM sync.
- Python → PostgreSQL: 15s connect timeout.

Transport/timeout errors are wrapped as `ProviderError` so callers receive a safe 502/500.

## Changing providers safely

1. Confirm the new embedding dimension.
2. If the dimension differs, add a migration and re-index all knowledge.
3. Update `AI_PROVIDER`, model variables, and `AI_EMBEDDING_DIMENSION`.
4. Restart the Python service.
5. Re-run CRM sync and manual ingestion.
6. Run the evaluation cases.

Embedding model version is not stored per chunk yet (P2); treat provider changes as a
full re-index operation.
