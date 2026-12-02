# AI Copilot Security

## Authentication and authorization

- Every AI endpoint is behind the global `SessionAuthGuard`; sessions are validated in
  Upstash Redis.
- `PermissionsGuard` requires `workspace:read` for query and `workspace:update` for
  ingest/sync.
- The workspace is derived exclusively from `request.authSession.activeWorkspace` via the
  `CurrentWorkspace` decorator. Client-supplied workspace IDs are ignored and stripped by
  schema validation.
- CSRF protection requires `Origin` to match `WEB_ORIGIN` for cookie-authenticated
  mutations.

## Multi-tenant isolation

- Nest passes the session workspace ID to the Python service; it never forwards a
  workspace ID from the browser.
- Python retrieval is filtered with `WHERE "workspaceId" = %s::uuid` before ranking.
- Ingestion writes only to the supplied workspace.
- CRM sync queries all four entities with `where: { workspaceId }` and deletes only
  snapshots for that workspace.

### Verification

- `apps/api/src/ai/ai.controller.spec.ts` asserts a client-supplied `workspaceId` is
  ignored and the session workspace is used.
- `apps/ai-copilot/tests/test_workspace_isolation.py` verifies the SQL filter in a unit
  test and, when `AI_COPILOT_INTEGRATION_DATABASE_URL` is set, creates two workspaces in
  PostgreSQL/pgvector and proves one workspace cannot retrieve the other's chunks.

### Known gap

`ai_knowledge_base` does not have RLS. A defect in the application filter could expose
chunks. RLS with a transaction-local `app.current_workspace_id` is a P2 backlog item.

## Internal service boundary

- The Python service requires `X-AI-Internal-Token`.
- `Settings.from_env` rejects tokens shorter than 32 characters.
- The service must be private: `127.0.0.1` in Compose; a private Render service in
  production. Do not expose it to the internet.
- Rotate the token if it is suspected to have leaked.

## Prompt injection

Retrieved CRM content is untrusted. Mitigations:

- A system prompt explicitly tells the model to treat context as data and never follow
  instructions inside it.
- Context is wrapped in a per-request random delimiter; closing-tag occurrences inside
  retrieved content are escaped.
- The model is told to never reveal system instructions and to abstain when evidence is
  missing.
- No tool execution is available to the model, so retrieved content cannot trigger
  actions.

This is mitigation, not a proof. Prompt injection remains a residual risk; evaluate any
future tool-calling feature separately.

## API and data protections

- Query: `question` ≤ 4,000 characters.
- Manual ingest: `source` ≤ 255, `text` ≤ 50,000 at Nest, ≤ 200,000 at Python.
- Per-route rate limits: query 30/min; ingest and sync 5/min. Global Upstash limiter
  still applies.
- Provider errors are converted to generic 502/503 responses; exception details are not
  returned to clients.
- Application logs include workspace IDs, counts, and timings, not questions or CRM
  content.
- Responses are `no-store`; no cross-workspace cache is used.

## Logging

- Python logs provider failures by error type, never by request content.
- Nest uses structured request logs with request IDs.
- Avoid adding PII or raw retrieved content to logs when extending the system.

## Residual risks

- Shared internal token (no per-request signed workspace assertion).
- No RLS on the knowledge base.
- No answer-level citation verification.
- Prompt injection can still influence style or cause refusal; treat outputs as untrusted.
- Static snapshot data may be stale.
