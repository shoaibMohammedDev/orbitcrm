# 0001 — Canonical role model

## Status

Accepted on 2026-11-19. This record captures the decision; code changes and tests follow in
later remediation cycles.

Implementation status amended 2026-11-20 — see Implementation status below.

## Context

OrbitCRM needs one authoritative set of workspace roles shared by contracts, validation, the
API and the web UI. Today `WorkspaceRole` is defined independently in the Prisma enum (six
values, including the original `MEMBER`), the contracts type (six values), the contracts
`WORKSPACE_ROLES` array (five), the validation array (five), and two web UI arrays.

`MEMBER` cannot be assigned through any API endpoint and has no entry in the permission
matrix, so it is a legacy value that survives only in the database. Permission evaluation is
implemented through `ROLE_PERMISSIONS` and `hasWorkspacePermission`, but there is no defined
hierarchy governing who may assign which role.

## Decision

- The canonical application roles are `OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP` and
  `VIEWER`.
- `MEMBER` is a legacy PostgreSQL enum value only. It is removed from application contracts,
  validation schemas and UI definitions. The database enum and existing rows are not changed,
  and no migration is created for this decision.
- Permission evaluation remains separate from role hierarchy. `ROLE_PERMISSIONS` continues to
  answer whether a role may perform an operation; the hierarchy answers administrative
  authority questions only.
- Role hierarchy governs only administrative role assignment and membership management: who
  may change a member's role, invite at a given role, or remove a member.
- The hierarchy preserves all currently valid lower-role assignments. It does not invalidate
  existing `OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP` or `VIEWER` memberships.
- Owner-to-Owner management is defined and testable: an `OWNER` may manage another `OWNER`,
  subject to the last-OWNER protection.
- Last-OWNER protection remains in force for demotion and removal.
- Privilege escalation and unauthorized self-modification are prohibited. An actor may not
  assign a role at or above their own rank, may not modify their own membership without
  explicit permission, and may not use invitations to grant a role at or above their own rank.
- This ADR records the decision only. Implementation and tests are delivered in Cycle C.

## Consequences

- Positive: one source of truth for roles; no dead role in application code; a clear, testable
  boundary between permission evaluation and administrative authority.
- Negative: raw database access can still produce the legacy `MEMBER` value, which the
  application will reject. This is accepted to avoid a destructive enum migration.
- Follow-up: Cycle B consolidates the definitions; Cycle C implements and tests the hierarchy.

## Alternatives considered

- **Keep all six roles and define permissions for `MEMBER`:** rejected because it preserves a
  legacy role with no real usage and keeps five divergent definitions.
- **Remove `MEMBER` from PostgreSQL with a migration:** rejected because it is a
  destructive-style enum change with no data benefit at this stage.
- **Encode hierarchy inside the permission matrix:** rejected because it conflates two
  concerns and makes the permission table harder to reason about.

## Implementation status (amended 2026-11-20)

This section records how the decision above was implemented. It does not alter the original
decision text.

- The canonical five roles are now defined in
  [`packages/contracts/src/auth.ts`](../../packages/contracts/src/auth.ts).
- [`apps/api/src/common/authorization/roles.ts`](../../apps/api/src/common/authorization/roles.ts)
  translates the legacy database `MEMBER` value to `VIEWER` at runtime.
- Migration `20261120000003_legacy_member_roles` has already converted existing rows. The
  original "no migration is created" line above is superseded by this implementation note.
- `checkRoleChange`, `PermissionsGuard`, and role-ceiling tests are implemented.
- For the current permission matrix, see
  [`../05-security/authorization-model.md`](../05-security/authorization-model.md).
