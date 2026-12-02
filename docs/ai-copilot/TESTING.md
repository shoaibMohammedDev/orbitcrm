# Testing

## Node / NestJS

```bash
pnpm --filter @orbitcrm/api typecheck
pnpm --filter @orbitcrm/api lint
pnpm --filter @orbitcrm/api test
```

AI-specific tests:

- `apps/api/src/ai/ai.controller.spec.ts`
  - Session workspace is used, client-supplied `workspaceId` is ignored.
  - Blank/oversized input is rejected.
  - Ingest and sync use the authenticated workspace.
- `apps/api/src/ai/ai.service.spec.ts`
  - Query/ingest contracts and safe failure behavior.
  - Server-derived workspace ID is sent to the Python service.
  - CRM sync filters every entity by workspace and deletes only that workspace's prior
    snapshot.
  - Missing provider configuration does not call the network.

The shared test setup mocks `@nestjs/common`; `UseGuards` is now a class-preserving
decorator mock so controllers with class-level guards can be instantiated directly.

## Python

```bash
cd apps/ai-copilot
PYTHONPATH=.:$PYTHONPATH python3 -m unittest discover -s tests -t . -v
```

Coverage:

- Chunking: empty input, paragraphs, overlap, invalid arguments.
- Prompt construction: grounding/abstention instructions, per-request delimiters,
  injected closing-tag escaping, context deduplication.
- Settings: defaults, token length, top-k bounds, overlap bounds.
- Request validation: query/ingest bounds and aliases.
- Provider failures: transport/timeout errors are wrapped as `ProviderError`.
- Workspace isolation:
  - Unit test asserts the retrieval SQL filters on the requested workspace.
  - Integration test (skipped by default) creates two workspaces in PostgreSQL/pgvector
    and proves one cannot retrieve the other's chunks.

Integration test:

```bash
export AI_COPILOT_INTEGRATION_DATABASE_URL="$DATABASE_URL"
cd apps/ai-copilot
PYTHONPATH=.:$PYTHONPATH python3 -m unittest tests.test_workspace_isolation -v
```

It creates two temporary workspaces, inserts isolated vectors, verifies retrieval, and
deletes the workspaces. Run it against a disposable/test database only.

## CI

`.github/workflows/ci.yml` runs:

- Format, lint, typecheck, test, build (Node).
- AI copilot unit tests (Python 3.12).
- Prisma migration validation on a clean PostgreSQL service.

The pgvector integration test is not in CI because the default Postgres service does not
install pgvector; run it manually or add a pgvector-enabled service to CI.
