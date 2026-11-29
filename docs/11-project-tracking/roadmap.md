# Roadmap

Order of work, grouped by FDD feature and shared foundation. Update when a track completes or is
deliberately reordered. Feature scope is in the
[feature blueprint](../01-product/feature-blueprint.md); delivery state is in
[status.md](status.md).

## Features

1. **F-01 Authentication** — add audit events and end-to-end coverage to the completed
   registration, reset, verification, and Google sign-in flows.
2. **F-02 Workspace Management** — add a database uniqueness constraint for pending invitations
   and keep role-editing UI aligned with server permissions.
3. **F-03 Lead Management** — define and implement lead conversion rules.
4. **F-04 Deal Management** — define and implement deal stage transitions.
5. **F-05 Task Management** — complete the task detail and delete UI.

## Shared foundations

- **Tenancy and authorization** — record-level ownership policies; row-level security remains
  rejected by [ADR 0002](../10-decisions/0002-tenant-isolation.md).
- **Data** — contract source of truth, migration conventions, and data-integrity fixes such as CSV
  parsing and stage reordering.
- **Worker, queues, and events** — processors, retry, idempotency, schedules, and graceful
  shutdown on the current scaffold.
- **Operations** — production topology and deployment, structured logging, monitoring, backup and
  recovery.
- **Testing** — an e2e runner, coverage thresholds, and quality gates.

No dates are committed. See [status.md](status.md) for what already exists.
