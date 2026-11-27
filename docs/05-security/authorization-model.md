# Authorization model

| Field        | Value                                                                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                                 |
| Owner        | Engineering                                                                                                                                                                                                                              |
| Last updated | 2026-11-20                                                                                                                                                                                                                               |
| Related      | [ADR 0001 — role model](../10-decisions/0001-role-model.md), [ADR 0002 — tenant isolation](../10-decisions/0002-tenant-isolation.md), [Authorization architecture](../03-architecture/authorization.md), [Threat model](threat-model.md) |

> **Authoritative source:** `packages/contracts/src/workspace.ts` (`WORKSPACE_PERMISSIONS` and
> `ROLE_PERMISSIONS`). Update this table in the same change as the source.

This document is the human-readable counterpart of the permission constants. It is the only place
the role matrix is rendered. ADR 0001 owns the binding role-model decision and ADR 0002 owns the
tenant-isolation decision; this page describes how they are implemented today.

## Canonical roles and ranks

| Role            | Rank | Notes                                                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| `OWNER`         | 4    | Full matrix. The only role with `workspace:delete`; may manage other owners subject to last-owner protection.        |
| `ADMIN`         | 3    | Every permission except `workspace:delete`.                                                                          |
| `SALES_MANAGER` | 2    | Identical permission matrix to `ADMIN`; rank affects role-change authority only.                                     |
| `SALES_REP`     | 1    | Reads core CRM and operations data, creates and updates selected records, and holds three platform read permissions. |
| `VIEWER`        | 0    | Read-only. Holds no write permissions and does not hold `members:read`.                                              |

Rank is used only for relative comparisons in `checkRoleChange`; access is decided by the explicit
allow-list in `ROLE_PERMISSIONS`, never by rank. The legacy PostgreSQL value `MEMBER` is mapped to
`VIEWER` at runtime in `apps/api/src/common/authorization/roles.ts` and is rejected by application
role schemas; it is not an assignable application role.

## Permission groups

The 42 permissions are defined in seven groups. Group constants are spread into each role's
allow-list in the source.

| Group            | Count | Purpose                                                                          |
| ---------------- | ----- | -------------------------------------------------------------------------------- |
| base             | 7     | Workspace details, members and invitations.                                      |
| `CRM_READ`       | 5     | Read leads, companies, contacts, deals and pipelines.                            |
| `CRM_WRITE`      | 9     | Create and update CRM records; manage pipelines.                                 |
| `OPS_READ`       | 3     | Read activities, tasks and notifications.                                        |
| `OPS_WRITE`      | 5     | Create and update activities and tasks; manage notifications.                    |
| `PLATFORM_READ`  | 7     | Read audit, reports, duplicates, teams, custom fields, integrations and imports. |
| `PLATFORM_WRITE` | 6     | Manage teams, roles, custom fields, duplicates, integrations and imports.        |

## Permission matrix

✓ means the role holds the permission; — means it does not. Totals are `OWNER` 42, `ADMIN` 41,
`SALES_MANAGER` 41, `SALES_REP` 27 and `VIEWER` 12. `ADMIN` and `SALES_MANAGER` currently have the
same permissions; the two roles differ only in rank and therefore in role-change authority.

| Permission             | Group          | OWNER | ADMIN | SALES_MANAGER | SALES_REP | VIEWER |
| ---------------------- | -------------- | ----- | ----- | ------------- | --------- | ------ |
| `workspace:read`       | base           | ✓     | ✓     | ✓             | ✓         | ✓      |
| `workspace:update`     | base           | ✓     | ✓     | ✓             | —         | —      |
| `workspace:delete`     | base           | ✓     | —     | —             | —         | —      |
| `members:read`         | base           | ✓     | ✓     | ✓             | ✓         | —      |
| `members:manage`       | base           | ✓     | ✓     | ✓             | —         | —      |
| `invitations:create`   | base           | ✓     | ✓     | ✓             | ✓         | —      |
| `invitations:manage`   | base           | ✓     | ✓     | ✓             | —         | —      |
| `leads:read`           | CRM_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `companies:read`       | CRM_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `contacts:read`        | CRM_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `deals:read`           | CRM_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `pipelines:read`       | CRM_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `leads:create`         | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `leads:update`         | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `companies:create`     | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `companies:update`     | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `contacts:create`      | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `contacts:update`      | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `deals:create`         | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `deals:update`         | CRM_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `pipelines:manage`     | CRM_WRITE      | ✓     | ✓     | ✓             | —         | —      |
| `activities:read`      | OPS_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `tasks:read`           | OPS_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `notifications:read`   | OPS_READ       | ✓     | ✓     | ✓             | ✓         | ✓      |
| `activities:create`    | OPS_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `activities:update`    | OPS_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `tasks:create`         | OPS_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `tasks:update`         | OPS_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `notifications:manage` | OPS_WRITE      | ✓     | ✓     | ✓             | ✓         | —      |
| `audit:read`           | PLATFORM_READ  | ✓     | ✓     | ✓             | —         | —      |
| `reports:read`         | PLATFORM_READ  | ✓     | ✓     | ✓             | ✓         | ✓      |
| `duplicates:read`      | PLATFORM_READ  | ✓     | ✓     | ✓             | —         | —      |
| `teams:read`           | PLATFORM_READ  | ✓     | ✓     | ✓             | ✓         | ✓      |
| `custom_fields:read`   | PLATFORM_READ  | ✓     | ✓     | ✓             | ✓         | ✓      |
| `integrations:read`    | PLATFORM_READ  | ✓     | ✓     | ✓             | —         | —      |
| `imports:read`         | PLATFORM_READ  | ✓     | ✓     | ✓             | —         | —      |
| `teams:manage`         | PLATFORM_WRITE | ✓     | ✓     | ✓             | —         | —      |
| `roles:manage`         | PLATFORM_WRITE | ✓     | ✓     | ✓             | —         | —      |
| `custom_fields:manage` | PLATFORM_WRITE | ✓     | ✓     | ✓             | —         | —      |
| `duplicates:manage`    | PLATFORM_WRITE | ✓     | ✓     | ✓             | —         | —      |
| `integrations:manage`  | PLATFORM_WRITE | ✓     | ✓     | ✓             | —         | —      |
| `imports:manage`       | PLATFORM_WRITE | ✓     | ✓     | ✓             | —         | —      |

## Who, action, resource and scope

Every permission is workspace-scoped: the actor's role is read from the active workspace on the
session, and mutations are scoped to that workspace. There is no record-level ownership and no
row-level policy, so holding a write permission grants that action on any record within the
workspace.

| Permission family    | Action                                                        | Resource                                                                       | Scope     |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------- |
| base `workspace:*`   | Read, update, delete the workspace; delete is OWNER-only.     | Workspace                                                                      | Workspace |
| base `members:*`     | Read and manage memberships.                                  | Workspace members                                                              | Workspace |
| base `invitations:*` | Create and manage invitations.                                | Workspace invitations                                                          | Workspace |
| `CRM_READ`           | Read records.                                                 | Leads, companies, contacts, deals, pipelines                                   | Workspace |
| `CRM_WRITE`          | Create and update records; manage pipelines.                  | Leads, companies, contacts, deals, pipelines                                   | Workspace |
| `OPS_READ`           | Read records.                                                 | Activities, tasks, notifications                                               | Workspace |
| `OPS_WRITE`          | Create and update activities and tasks; manage notifications. | Activities, tasks, notifications                                               | Workspace |
| `PLATFORM_READ`      | Read platform data.                                           | Audit events, reports, duplicates, teams, custom fields, integrations, imports | Workspace |
| `PLATFORM_WRITE`     | Manage platform configuration.                                | Teams, roles, custom fields, duplicates, integrations, imports                 | Workspace |

## Role-change rules

`checkRoleChange(actor, target, next, isSelf)` returns the first applicable denial in priority
order, so the most specific reason wins.

| Priority | Denial              | Condition                                                                                 | Owner exemption                                         |
| -------- | ------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1        | `OWNER_ONLY`        | `next` is `OWNER` and `actor` is not `OWNER`.                                             | None; an owner may grant `OWNER`.                       |
| 2        | `ABOVE_OWN_ROLE`    | Rank of `next` exceeds rank of `actor`.                                                   | Not reachable for an owner, who holds the highest rank. |
| 3        | `SELF_MODIFICATION` | `isSelf` is true and `actor` is not `OWNER`.                                              | Owners may modify their own membership.                 |
| 4        | `PEER_OR_HIGHER`    | Rank of `target` is greater than or equal to rank of `actor`, and `actor` is not `OWNER`. | Owners may manage peers and other owners.               |

Two further protections apply outside that function. A workspace must retain at least one owner, so
demoting or removing the last owner is rejected. A user cannot delete their only workspace, which
would leave them without a workspace membership. The binding decision and its rationale are in
[ADR 0001](../10-decisions/0001-role-model.md).

## Enforcement points

- **Global session guard.** `SessionAuthGuard` is registered as a global `APP_GUARD` in
  `apps/api/src/app.module.ts`, after `ThrottlerGuard` and before `PermissionsGuard`. It validates
  the session cookie through `SessionService` and attaches the session to the request; only
  handlers marked `@Public` bypass it.
- **Global permission guard.** `PermissionsGuard` is also a global `APP_GUARD` in `AppModule`.
  It is fail-closed: a handler with no declared permission and no `@SkipPermissions()` marker is
  rejected, and every declared permission must hold. The role comes from
  `requireWorkspaceContext`, so permission and workspace context cannot diverge. Handlers that
  are intentionally not permission-gated (public routes, account self-service, invitation
  preview/accept, and search) must opt out explicitly with `@SkipPermissions()`.
- **Search filtering.** `hasWorkspacePermission` gates which record types `search.service.ts`
  includes in results, matching the `CRM_READ` permissions.
- **Tenant scoping.** `scopedWhere` and `scopedCreate` inject the workspace identifier into
  reviewed operations, and relation checks validate referenced records. There is no PostgreSQL
  Row-Level Security; see [ADR 0002](../10-decisions/0002-tenant-isolation.md).

## Known divergences

These are presentation or definition gaps. The API, not the UI, is the enforcement authority.

- **Coarse UI `canManage`.** Feature pages compute `canManage` as `role !== "VIEWER"`. It hides
  management controls but is not a permission check: non-viewers see controls for actions their
  role may not be able to perform, and the server still rejects disallowed calls.
- **Members and workspace settings false negatives.** The members and workspace settings pages
  gate controls on `OWNER` or `ADMIN`. A `SALES_MANAGER` holds `members:manage` and
  `workspace:update` in the API but does not see those controls in the UI.
- **Ungated roles page.** The roles route renders the permissions matrix without a session or
  role check. It exposes no mutation, but it is not restricted to a particular role.
- **Declared but unused `roles:manage`.** The permission appears in `PLATFORM_WRITE` and in the
  matrix, but no endpoint currently requires it. Role changes are governed by the hierarchy rules
  above instead.

## Related documents

- [ADR 0001 — role model](../10-decisions/0001-role-model.md)
- [ADR 0002 — tenant isolation](../10-decisions/0002-tenant-isolation.md)
- [Authorization architecture](../03-architecture/authorization.md)
- [Secrets handling](secrets.md)
