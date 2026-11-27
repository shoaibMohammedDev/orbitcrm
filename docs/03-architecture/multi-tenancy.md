# Multi-tenancy

| Field        | Value                                                                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                 |
| Owner        | Engineering                                                                                                                                                                                              |
| Last updated | 2026-11-20                                                                                                                                                                                               |
| Related      | [Tenant isolation ADR](../10-decisions/0002-tenant-isolation.md), [Authorization enforcement](authorization.md), [Authorization model](../05-security/authorization-model.md), [Data flow](data-flow.md) |

## Strategy

OrbitCRM uses shared-schema multi-tenancy. The workspace is the tenant root: tenant-owned rows carry a `workspaceId` foreign key, and each session holds an active-workspace pointer. There is no database-per-tenant or schema-per-tenant layout. The authoritative inventory of tenant-owned entities is the [entity catalog](../04-data-and-api/model.md).

Isolation is enforced in application code. PostgreSQL Row-Level Security is not used, and there is no global query-level guard that adds a tenant filter automatically. [ADR 0002](../10-decisions/0002-tenant-isolation.md) records the decision and its rationale.

## Workspace context

`requireWorkspaceContext` in `apps/api/src/common/tenancy/workspace-context.ts` is the only source of tenant scope. It reads `session.activeWorkspace` and returns the role, user, and workspace for the request; a session without an active workspace produces `ForbiddenException` rather than a default tenant. The `@CurrentWorkspace` parameter decorator calls the same function with `request.authSession`.

Neither route parameters nor request bodies contribute to tenant scope. A caller cannot switch tenants by sending a different `workspaceId` in the URL or payload. Services that accept a workspace identifier re-check it against `ctx.workspace.id` and reject mismatches, as in `workspaces.service.ts`. These service-level checks are defense in depth, not the primary boundary.

## Scoping helpers

`apps/api/src/infrastructure/database/workspace-scope.ts` provides the single attachment point for tenant scope on Prisma operations:

- `scopedWhere(workspaceId, where?)` spreads the caller-supplied filter first and sets `workspaceId` last, so a caller cannot override the scope.
- `scopedCreate(workspaceId, data)` spreads the caller-supplied payload first and sets `workspaceId` last, replacing any caller-provided value.

The helpers are applied deliberately to individually reviewed operations. They are not installed globally or by convention, and a new query that bypasses them is not automatically detected. Permission evaluation is a separate concern owned by the [authorization model](../05-security/authorization-model.md).

## Relation ownership checks

`WorkspaceRelationChecks.assertAll` in `apps/api/src/common/tenancy/workspace-relation-checks.ts` proves that every foreign key a write may set resolves inside the active workspace before the write occurs. It covers company, contact, deal, lead, pipeline stage, and user references. Pipeline stages carry no `workspaceId`, so their ownership is proven through the parent pipeline.

The checks reuse `scopedWhere`. A reference that is missing and a reference that exists in another workspace both raise the same `NotFoundException`, so the response cannot be used to distinguish the two cases. Services that set these references call `assertAll` before writing; the re-checks remain alongside the helper rather than being replaced by it.

## Obligations for new operations

- New tenant-scoped reads and mutations must opt in to `scopedWhere` or `scopedCreate` explicitly and be reviewed before use.
- Writes that set a relation reference must call `assertAll` first.
- Cross-workspace read and mutation tests are required for each operation that uses the helpers.
- The presence of a helper is not evidence of complete isolation. Isolation is claimed only for operations covered by the helpers, the retained application checks, and their tests.

## Request-to-persistence flow

```mermaid
sequenceDiagram
    participant C as Controller
    participant G as Session guard
    participant S as Service
    participant H as Scoping helpers
    participant P as Prisma
    C->>G: request with session
    G->>S: session with active workspace
    S->>S: requireWorkspaceContext and id re-check
    S->>H: scopedWhere or scopedCreate
    S->>H: assertAll relation refs
    H->>P: workspace-scoped query
    P-->>S: rows or 404
```

## References

- Decision and implementation status: [ADR 0002](../10-decisions/0002-tenant-isolation.md).
- Enforcement of who may perform an operation: [authorization](authorization.md) and the [authorization model](../05-security/authorization-model.md).
- Where scoping appears in each data path: [data flow](data-flow.md).
