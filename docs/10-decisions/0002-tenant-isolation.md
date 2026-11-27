# 0002 — Tenant isolation strategy

## Status

Accepted on 2026-11-19. The shared scoping helper was added during the Phase 0 foundation work;
per-feature application and cross-workspace tests remain for later cycles.

Implementation status amended 2026-11-20 — see Implementation status below.

## Context

OrbitCRM uses shared-schema multi-tenancy: `workspaceId` foreign keys on memberships and
invitations, and an active-workspace pointer on each session. Isolation is currently enforced
in application code: `requireWorkspaceContext()` derives the workspace from the session, and
workspace-scoped services re-check that `ctx.workspace.id` matches the identifier being used.

There is no shared query-level guard, so a future CRM module could omit a `workspaceId`
filter. PostgreSQL Row-Level Security would provide stronger guarantees but adds migration and
session-context complexity that is not justified for a solo-developer project at this stage.

## Decision

- A shared Prisma workspace-scoping helper is the standard mechanism for tenant-scoped reads
  and mutations. It injects `workspaceId` only into operations whose behavior is explicitly
  reviewed as safe.
- Existing application-level authorization, ownership and context checks are retained as
  defense in depth. The helper does not replace them.
- PostgreSQL Row-Level Security is not introduced.
- Caller-supplied filters must never override the workspace scope established by the session
  context.
- The helper is applied only to individually reviewed operations, not globally or by
  convention.
- Cross-workspace read and mutation tests are required for every operation that uses the
  helper.
- The existence of the helper is not evidence of complete tenant isolation. Isolation is
  claimed only for operations covered by the helper, the retained application checks and
  their tests.
- This ADR records the decision only. Implementation and tests are delivered in Cycle D.

## Consequences

- Positive: a single, reusable way to scope new CRM queries to a workspace; cross-workspace
  access becomes an explicit failure rather than an omitted filter.
- Negative: the helper must be applied deliberately; a new query that bypasses it is not
  automatically caught. RLS would have closed that gap at the database level.
- Follow-up: apply the helper to each reviewed operation as features are added, add
  cross-workspace tests, and write the short architecture documents that reference this ADR.

## Alternatives considered

- **Per-module repository classes:** rejected because they duplicate the same scoping logic in
  every feature for a solo-developer codebase.
- **PostgreSQL Row-Level Security:** rejected for now due to migration and session-context
  complexity; revisit if tenant isolation requirements become stricter.
- **No shared mechanism:** rejected because it relies on every future query remembering a
  `workspaceId` filter.

## Implementation status (amended 2026-11-20)

This section records how the decision above was implemented. It does not alter the original
decision text.

- The scoped helpers `scopedWhere` and `scopedCreate`, together with `WorkspaceRelationChecks`,
  are implemented and used by the workspace-scoped services in `apps/api/src/modules`.
- Cross-workspace tests exist for the helpers and for the relation checks.
- PostgreSQL Row-Level Security is not used; isolation remains application-level as decided.
- The original "Cycle D" delivery wording above is superseded by the feature-driven delivery
  roadmap in [`../11-project-tracking/roadmap.md`](../11-project-tracking/roadmap.md).
- For the current architecture and permission matrix, see
  [`../03-architecture/multi-tenancy.md`](../03-architecture/multi-tenancy.md) and
  [`../05-security/authorization-model.md`](../05-security/authorization-model.md).
