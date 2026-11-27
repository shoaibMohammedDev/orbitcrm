# Known issues

Accepted limitations and defects. Promote any item here to a tracked fix when it is scheduled.

## Tenancy and authorization

- No PostgreSQL row-level security; scoping relies on an opt-in shared Prisma helper. See
  [ADR 0002](../10-decisions/0002-tenant-isolation.md).
- No record-level ownership policies on leads or deals. See
  [ADR 0001](../10-decisions/0001-role-model.md).
- Pending-invitation uniqueness is enforced in application code only, with no database constraint;
  concurrent invites for the same email and workspace can race.
- `canManage` is a coarse UI proxy (`role !== "VIEWER"`) that can diverge from the finer
  server-side permission checks.
- `MEMBER` remains a legacy value in the PostgreSQL enum; application code maps it to `VIEWER`.

## Data integrity

- The CSV parser splits on commas and newlines only; quoted fields and escaping are unsupported.
- Sequential stage-position updates can transiently collide with `UNIQUE(pipelineId, position)`
  during a reorder.

## Security and tokens

- Audit metadata redaction is a single-level substring blocklist; nested objects and arrays are not
  inspected.
- The token cipher carries no key identifier, so rotating the configured key makes all stored
  tokens undecryptable.

## Tooling and operations

- `pino` and `nestjs-pino` are installed but not wired into the API logger.
- The worker has no processors, retry, idempotency, or SIGTERM handling; it is a scaffold.
- There is no e2e runner and no coverage gate.
- `@tanstack/react-query` is installed but has no `QueryClientProvider`.
- `packages/utils` is a placeholder (`export {}`), and `prisma.config.ts` falls back to an empty
  `DATABASE_URL` because CI builds without a `.env` file.
