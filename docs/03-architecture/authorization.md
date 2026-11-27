# Authorization

| Field        | Value                                                                                                                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                |
| Owner        | Engineering                                                                                                                                                                                                             |
| Last updated | 2026-11-20                                                                                                                                                                                                              |
| Related      | [Role model ADR](../10-decisions/0001-role-model.md), [Authorization model](../05-security/authorization-model.md), [Multi-tenancy](multi-tenancy.md), [Tenant isolation ADR](../10-decisions/0002-tenant-isolation.md) |

## Purpose

This document describes where authorization is enforced and how the guards are wired. It does not enumerate roles or permissions. See [../05-security/authorization-model.md](../05-security/authorization-model.md) for the permission matrix, with `ROLE_PERMISSIONS` in `packages/contracts/src/workspace.ts` as the authority.

## Guard registration

| Component          | Registration                           | Behavior                                                                                     |
| ------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `ThrottlerGuard`   | Global `APP_GUARD` in `app.module.ts`  | Applies the configured rate limits before controller execution.                              |
| `AuthErrorFilter`  | Global `APP_FILTER` in `app.module.ts` | Converts thrown `AuthError` values into JSON responses with `code` and `message`.            |
| `SessionAuthGuard` | Global `APP_GUARD` in `app.module.ts`  | Validates the session cookie and sets `request.authSession`; `@Public()` handlers bypass it. |
| `PermissionsGuard` | Global `APP_GUARD` in `app.module.ts`  | Checks the permissions declared on the handler or controller; fails closed by default.       |

`SessionAuthGuard` throws `UnauthorizedException` when no valid session is present. `@Public()` sets `IS_PUBLIC_KEY` metadata, which the guard reads through the reflector; those handlers skip session validation entirely.

Global guards run in registration order: `ThrottlerGuard`, `SessionAuthGuard`, then `PermissionsGuard`. This ordering matters because the permission check reads `request.authSession`, which the session guard populates. Handlers and controllers that are intentionally not permission-gated use `@SkipPermissions()` (for example `@Public` routes, account self-service, invitation preview/accept, and search, which filters inside its service). Every other route must declare `@RequirePermissions`; a handler with no declaration and no skip marker is rejected with `ForbiddenException`.

## Permission evaluation

`@RequirePermissions(...)` stores a `WorkspacePermission[]` under `WORKSPACE_PERMISSIONS_KEY`. `PermissionsGuard` reads it with `Reflector.getAllAndOverride` across the handler and its class, then resolves the role through `requireWorkspaceContext`.

- A missing or empty declaration is denied rather than allowed.
- Every declared permission must hold: the guard uses `every`, so one denial rejects the request.
- Evaluation calls `hasWorkspacePermission`, which reads the role's allow-list in `ROLE_PERMISSIONS`.

This is coarse role-based enforcement. There are no record-level ownership policies: fields such as `ownerId` and `createdById` describe who created or owns a row but are not consulted to grant or deny access. Workspace membership and its role are the only authorization subject.

## Checks inside services

`SearchService` calls `hasWorkspacePermission` directly for each entity it searches, gating leads, companies, contacts, and deals on their respective read permissions before querying. Results are also workspace-scoped and limited to five per entity. This in-service check mirrors the guard rather than replacing it; see [data flow](data-flow.md).

## Role administration rules

Role assignment and membership management are governed by `checkRoleChange` in `packages/contracts/src/workspace.ts`, not by the permission matrix. It returns the first denial in priority order: granting `OWNER` is owner-only, a role above the actor's own is rejected, non-owner self-modification is rejected, and managing a peer or higher is rejected. Owners are exempt from the self and peer restrictions.

`WorkspacesService.assertRoleChange` maps those reasons to `ForbiddenException`. The service also enforces last-owner protection: demoting or removing the final `OWNER` of a workspace is rejected with `BadRequestException`. The decision behind the hierarchy is recorded in [ADR 0001](../10-decisions/0001-role-model.md).

## Known UI divergences

The web UI is advisory; server-side checks remain authoritative on every mutation. The current divergences are:

- Route wrappers pass a coarse `canManage` proxy, usually `role !== "VIEWER"`, to hide management controls. It does not mirror `ROLE_PERMISSIONS`.
- Members settings computes `canManage` as `OWNER` or `ADMIN`, and workspace settings computes `canUpdate` the same way. This hides management capabilities from `SALES_MANAGER`, although the server grants that role permissions such as `members:manage`, `invitations:manage`, and `workspace:update`.
- The roles and permissions page renders the contract matrix without a role gate. It is informational and does not enforce anything.
- The `roles:manage` permission is declared and granted to higher roles but is not referenced by any API handler; it currently has no enforcement effect.

## Request-to-service sequence

```mermaid
sequenceDiagram
    participant Client
    participant API as NestJS API
    participant T as ThrottlerGuard
    participant S as SessionAuthGuard
    participant P as PermissionsGuard
    participant C as Controller
    participant V as Service
    Client->>API: request under /api/v1
    API->>T: apply rate limit
    T->>S: validate session
    S->>P: pass authSession
    P->>P: check RequirePermissions metadata
    P->>C: allow when all permissions hold
    C->>V: parsed input and workspace context
```

## References

- Permission matrix: [../05-security/authorization-model.md](../05-security/authorization-model.md).
- Role model decision: [ADR 0001](../10-decisions/0001-role-model.md).
- Workspace scope resolution: [multi-tenancy](multi-tenancy.md) and [ADR 0002](../10-decisions/0002-tenant-isolation.md).
