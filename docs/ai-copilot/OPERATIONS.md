# Operations

## Local startup

```bash
# Python copilot
cd apps/ai-copilot
python3 -m pip install -r requirements.txt
python3 -m uvicorn main:app --host 127.0.0.1 --port 8000

# API and web (repo root)
pnpm --filter @orbitcrm/api exec nest start
pnpm --filter @orbitcrm/web dev
```

Open <http://localhost:3000/copilot>.

## Health

| Endpoint                        | Purpose                                                                     |
| ------------------------------- | --------------------------------------------------------------------------- |
| `GET :8000/health`              | Liveness; does not touch the database.                                      |
| `GET :8000/health/ready`        | Readiness; executes `SELECT 1`. Returns `503` if PostgreSQL is unavailable. |
| `GET :3001/api/v1/health`       | Nest liveness.                                                              |
| `GET :3001/api/v1/health/ready` | Nest readiness: database + Redis.                                           |

The Render health check uses `/health` for the AI service. Use `/health/ready` for
deployment smoke tests and alerting that should catch database outages.

## Logs

Python logs:

- Startup: provider classes, embedding dimension, top-k.
- Query: `RAG query completed (workspace=…, retrieved=…, embed_ms=…, retrieve_ms=…, generate_ms=…, total_ms=…)`.
- Ingest: `Knowledge ingested (workspace=…, chunks=…, embed_ms=…, store_ms=…)`.
- Failures: error type and message, never question text or CRM content.

Nest logs include structured request IDs and redact cookies.

## Token and secret management

- `AI_INTERNAL_TOKEN` must be ≥32 characters. `Settings.from_env` refuses weak values.
- Store the token in Render env vars / the shared env group, never in the repository.
- Rotate the token if leaked; update both the Nest API and Python service together.
- Keep the Python service private (no public ingress).

## Re-indexing

Current limitation: embeddings are not versioned. Changing embedding model/dimension
requires a full re-index.

1. Stop ingestion.
2. Apply the dimension migration if needed.
3. Deploy the new provider configuration.
4. Delete or update `ai_knowledge_base` rows for the affected workspace(s).
5. Re-run CRM sync and re-ingest manual knowledge.
6. Run the evaluation cases.

## Incident checklist

### AI answers are irrelevant

- Check `AI_EMBEDDING_DIMENSION` matches the column and model.
- Confirm chunks exist for the workspace.
- Confirm the provider/model has not been deprecated.
- Re-sync and re-ingest, then rerun evaluation.

### AI returns 503 / provider errors

- Check Python logs for provider HTTP codes.
- Verify API keys and quota.
- Verify `AI_COPILOT_URL` and `AI_INTERNAL_TOKEN` match.
- Check `/health/ready` for database availability.

### Suspected cross-workspace leakage

1. Treat as a security incident.
2. Capture request IDs, workspace IDs, and timestamps (not CRM content).
3. Verify the Nest `CurrentWorkspace` path and Python SQL filter.
4. Rotate `AI_INTERNAL_TOKEN`.
5. Run the isolation integration test.
6. Consider RLS on `ai_knowledge_base` (P2 backlog).

## Limits

- Query 30/min per session/IP; ingest and sync 5/min.
- Manual ingest text ≤ 50,000 at Nest; ≤ 200,000 at Python.
- CRM sync: 50 records per entity, full re-embed on every sync.
- No background job queue for ingestion; large ingests are synchronous.
