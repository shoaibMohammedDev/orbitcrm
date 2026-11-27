# Workspace Management

| Field        | Value                                                                                                                                                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                                                                          |
| Owner        | Engineering                                                                                                                                                                                                                                                                       |
| Last updated | 2026-11-20                                                                                                                                                                                                                                                                        |
| Feature ID   | F-02                                                                                                                                                                                                                                                                              |
| Related      | [Feature blueprint](../01-product/feature-blueprint.md), [Feature specifications](../09-features/README.md), [Functional requirements](../02-requirements/functional.md), [Authorization model](../05-security/authorization-model.md), [Data model](../04-data-and-api/model.md) |

## Overview and goals

Workspace Management provides the tenant lifecycle for OrbitCRM. A workspace is the tenant root and the unit of data isolation; a user reaches data only through a membership in an active workspace. This feature lets a user create, read, update and delete workspaces, administer memberships, and invite others by token. It keeps two integrity guarantees: a workspace always retains at least one Owner, and a user always retains at least one workspace.

The feature is implemented in `apps/api/src/modules/workspaces` and `apps/api/src/modules/invitations`. This specification owns the field-level and edge-case rules for the requirements in [F-02 of the functional requirements](../02-requirements/functional.md). Its inventory entry and delivery state live in the [feature blueprint](../01-product/feature-blueprint.md) and the [FDD index](../06-engineering-standards/feature-driven-development.md).

## Scope

In scope: workspace creation with an OWNER membership, listing, reading and updating the current workspace, workspace deletion, member listing, role changes and removal, invitation creation, listing and cancellation, invitation preview and acceptance, and the resulting workspace activation in the session.

Out of scope: authentication and session establishment, which belong to [F-01](../02-requirements/functional.md); the full permission matrix, owned by the [authorization model](../05-security/authorization-model.md); tenant-scoping mechanics, owned by [multi-tenancy](../03-architecture/multi-tenancy.md); and the persistent schema, owned by the [data model](../04-data-and-api/model.md). Invitation email delivery, rejection, and database-enforced pending-invite uniqueness are not implemented; see [Current limitations](#current-limitations).

## User stories and workflows

- As a signed-in user, I can create a workspace and become its Owner.
- As a member, I can see which workspaces I belong to and read or update the current one.
- As an Owner or admin, I can change roles, remove members, and manage invitations.
- As an invitee, I can preview an invitation, accept it if it is addressed to my email, and have the joined workspace activated for my session.

**Create workflow.** `POST /workspaces` generates a slug from the normalized, truncated name plus a random suffix, then creates the `Workspace` and the creator's OWNER membership in a single database transaction. A failure leaves no partially initialized workspace.

**Manage workflow.** All `/workspaces/current/*` operations resolve the active workspace from the session. Member role changes and removals apply `checkRoleChange`, then the last-Owner guard. Invitation creation normalizes the email, rejects an existing member or pending invite, stores only a SHA-256 token hash, and returns the raw token once.

**Invitation preview, acceptance and activation workflow.** Acceptance proceeds from a signed-in preview to an active workspace in two client-driven steps: the API accepts the invitation and returns the workspace, then the client selects that workspace on the session before entering the dashboard.

```mermaid
sequenceDiagram
    actor U as Invitee
    participant W as Invite page
    participant A as Invitations API
    participant D as Database
    participant S as Session API

    U->>W: Open /invite/{token}
    W->>A: GET /invitations/{token}
    A->>A: Hash token, check PENDING and 7-day expiry
    A->>D: Find invitation by tokenHash
    D-->>A: Invitation + workspace
    A-->>W: Preview (email, role, workspace, expiry)
    W-->>U: Show invitation details
    U->>W: Click Accept
    W->>A: POST /invitations/{token}/accept
    A->>A: Re-check status, expiry, case-insensitive email match
    A->>D: Transaction: upsert membership + set ACCEPTED
    D-->>A: Committed
    A-->>W: workspaceId, workspaceName
    W->>S: POST /auth/workspace { workspaceId }
    S-->>W: Session now has active workspace
    W-->>U: Redirect to /dashboard
```

If acceptance returns 401, the client redirects to sign-in with the invite link as the return target. If workspace selection fails, the client sends the user to `/select-workspace`. A replayed accept finds a non-PENDING invitation and returns 404; the membership upsert makes the write idempotent.

## Business rules

- **BR-01 (slug generation).** A slug is derived from `name` with NFKD normalization, lowercasing, non-alphanumeric runs collapsed to `-`, trimming, and truncation to 40 characters, defaulting to `workspace`, plus 4 random bytes as hex; the result is truncated to 120 characters.
- **BR-02 (atomic creation).** Workspace and creator OWNER membership are written in one transaction.
- **BR-03 (last Owner).** Demoting or removing the sole OWNER of a workspace is rejected.
- **BR-04 (last workspace).** Deleting the current workspace is rejected when the user has no other membership.
- **BR-05 (role-change precedence).** `checkRoleChange(actor, target, next, isSelf)` returns the first denial in order: `OWNER_ONLY`, `ABOVE_OWN_ROLE`, `SELF_MODIFICATION`, `PEER_OR_HIGHER`. Owners are exempt from the self-modification and peer-or-higher denials; the owner-only and above-own-role denials do not apply to an Owner granting a role at or below their own.
- **BR-06 (role ceiling on invitations).** An inviter calls `checkRoleChange(actor, actor, role)` and cannot grant a role above their own; only an Owner can invite an Owner.
- **BR-07 (invitation TTL).** Invitations expire 7 days after creation. Expiry is evaluated on both preview and acceptance; a non-PENDING or expired invitation returns 404.
- **BR-08 (token handling).** A 32-byte base64url token is generated; only its SHA-256 hex hash is stored. The raw token is returned once and cannot be recovered.
- **BR-09 (pending-invite uniqueness).** At most one PENDING invitation per normalized email and workspace is allowed, enforced in application code only; see [Current limitations](#current-limitations).
- **BR-10 (email normalization and match).** Emails are trimmed and lowercased on creation and on accept; acceptance compares invitation and session emails case-insensitively.
- **BR-11 (replay-safe acceptance).** Membership upsert and invitation status change share one transaction, so concurrent or replayed accepts cannot duplicate membership.
- **BR-12 (cancellation).** Only a PENDING invitation can be cancelled; cancellation sets status to `CANCELED`.
- **BR-13 (tenant re-check).** Every service method re-checks `ctx.workspace.id` against the workspace identifier it receives, as defense in depth under [ADR 0002](../10-decisions/0002-tenant-isolation.md).

## Entities and data

The authoritative schema is `packages/database/prisma/schema.prisma`; the [data model](../04-data-and-api/model.md) is the human-readable catalog.

| Entity                    | Role in this feature                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Workspace`               | Tenant root; carries `name`, unique `slug`, optional `description` and `logoUrl`, and timestamps.                                                              |
| `WorkspaceMembership`     | Authorization anchor with unique `(workspaceId, userId)` and a `WorkspaceRole`; created atomically with the workspace and upserted on acceptance.              |
| `WorkspaceInvitation`     | One-time join record with normalized `email`, `role`, `expiresAt`, `invitedById`, `tokenHash` and a status of `PENDING`, `ACCEPTED`, `REJECTED` or `CANCELED`. |
| `Session.activeWorkspace` | Selects the current workspace for the request; set explicitly after acceptance and used by `requireWorkspaceContext`.                                          |

## Authorization slice

The full role matrix is owned by the [authorization model](../05-security/authorization-model.md) and the `ROLE_PERMISSIONS` constant in `packages/contracts`. This feature uses only these permission names:

`workspace:read`, `workspace:update`, `workspace:delete`, `members:read`, `members:manage`, `invitations:create`, `invitations:manage`.

Preview and acceptance require a session but no permission. `workspace:delete` is held only by OWNER. Rank is used only by `checkRoleChange`; access comes from the explicit allow-list.

## API endpoints

All paths are served under the `/api/v1` global prefix. Contracts and DTOs are owned by `packages/contracts`; conventions are in [api.md](../04-data-and-api/api.md).

| Method | Path                                  | Permission           | Purpose                                           |
| ------ | ------------------------------------- | -------------------- | ------------------------------------------------- |
| POST   | `/workspaces`                         | `workspace:read`     | Create a workspace and its OWNER membership.      |
| GET    | `/workspaces`                         | `workspace:read`     | List workspaces the user belongs to.              |
| GET    | `/workspaces/current`                 | `workspace:read`     | Read the active workspace.                        |
| PATCH  | `/workspaces/current`                 | `workspace:update`   | Update name, description or logo URL.             |
| GET    | `/workspaces/current/members`         | `members:read`       | List members of the active workspace.             |
| PATCH  | `/workspaces/current/members/:userId` | `members:manage`     | Change a member's role.                           |
| DELETE | `/workspaces/current/members/:userId` | `members:manage`     | Remove a member.                                  |
| DELETE | `/workspaces/current`                 | `workspace:delete`   | Delete the active workspace.                      |
| POST   | `/workspaces/current/invitations`     | `invitations:create` | Create an invitation; returns the raw token once. |
| GET    | `/workspaces/current/invitations`     | `invitations:manage` | List invitations for the active workspace.        |
| DELETE | `/workspaces/current/invitations/:id` | `invitations:manage` | Cancel a pending invitation.                      |
| GET    | `/invitations/:token`                 | Session only         | Preview a pending, unexpired invitation.          |
| POST   | `/invitations/:token/accept`          | Session only         | Accept an invitation and join its workspace.      |

## Frontend

Routes are thin App Router wrappers; feature components live in `apps/web/src/features/workspace` and `apps/web/src/features/auth`.

| Route                      | Key component           | Behavior                                                                                                                         |
| -------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `(app)/settings/workspace` | `WorkspaceSettingsPage` | Edit name, description and logo; delete in the danger zone.                                                                      |
| `(app)/settings/members`   | `MembersSettingsPage`   | Member table with a role `<select>`, remove action, invite form, invite-link display, pending-invitation list and cancel action. |
| `(auth)/invite/[token]`    | `InvitePage`            | Preview, accept, activate the workspace on the session, then redirect.                                                           |
| `select-workspace`         | `WorkspacePicker`       | Choose an active workspace from the user's memberships.                                                                          |

`MembersSettingsPage` renders role selects only for non-OWNER members and draws its `ASSIGNABLE_ROLES` list from `ADMIN`, `SALES_MANAGER`, `SALES_REP` and `VIEWER`. Both settings pages gate controls on `OWNER` or `ADMIN` (`canManage`, `canUpdate`). The API also grants `members:manage` and `workspace:update` to `SALES_MANAGER`, so a Sales Manager can call these endpoints but does not see the controls. This is a known UI divergence, not desired behavior; the API remains the enforcement authority.

## Data flow

Controllers validate bodies with `@orbitcrm/validation` schemas and services resolve the active workspace through `requireWorkspaceContext`. Reads use workspace-scoped filters and map rows to contract DTOs; writes such as invitation listing use `scopedWhere`. Isolation is enforced in application code, not by PostgreSQL Row-Level Security; see [multi-tenancy](../03-architecture/multi-tenancy.md) and [ADR 0002](../10-decisions/0002-tenant-isolation.md). The guard, scope, relation-check and persistence path is traced in [data flow](../03-architecture/data-flow.md).

## Observability and audit

Workspace and invitation services do not currently emit `AuditEvent` rows, so these mutations have no feature-level audit trail; this is a recorded cross-feature gap in [functional requirements](../02-requirements/functional.md) and [data flow](../03-architecture/data-flow.md). Operationally, failures surface as typed HTTP errors: 400 for validation, last-Owner, last-workspace and duplicate-invite violations; 403 for permission, role-change and email-mismatch denials; 404 for missing, expired or non-PENDING invitations and out-of-workspace references. The invite page reports these as inline error states. There is no worker or queue involvement.

## Acceptance criteria

Coverage is indirect: no direct service or controller test file exists for this feature. The named specs exercise the shared helpers and contracts these endpoints use.

| ID        | Criterion                                                                                                | Source    | Coverage                                                        |
| --------- | -------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------- |
| AC-F02-01 | Creating a workspace returns it with the creator's role OWNER and a unique slug.                         | FR-F02-01 | Code review; no direct test.                                    |
| AC-F02-02 | Listing workspaces returns only memberships of the signed-in user.                                       | FR-F02-02 | Code review; no direct test.                                    |
| AC-F02-03 | The current workspace can be read and updated by an authorized member.                                   | FR-F02-03 | `permissions.guard.spec.ts` (update permission).                |
| AC-F02-04 | The current workspace cannot be deleted when it is the user's only workspace, and delete requires OWNER. | FR-F02-04 | `permissions.guard.spec.ts` (fail-closed guard).                |
| AC-F02-05 | Members of the current workspace are listed with role and join date.                                     | FR-F02-05 | Code review; no direct test.                                    |
| AC-F02-06 | Role changes respect role-change precedence and the last-Owner guard.                                    | FR-F02-06 | `role-ceiling.spec.ts`, `roles.contract.spec.ts`.               |
| AC-F02-07 | Member removal respects role-change precedence and the last-Owner guard.                                 | FR-F02-07 | `role-ceiling.spec.ts`.                                         |
| AC-F02-08 | An invitation is created at a role no higher than the inviter's and returns its raw token once.          | FR-F02-08 | `role-ceiling.spec.ts`, `roles.contract.spec.ts`.               |
| AC-F02-09 | Pending invitations can be listed and only pending ones cancelled.                                       | FR-F02-09 | `permissions.guard.spec.ts`.                                    |
| AC-F02-10 | A signed-in user can preview a pending, unexpired invitation by token.                                   | FR-F02-10 | Code review; no direct test.                                    |
| AC-F02-11 | A matching-email user accepts, gains membership, and the workspace becomes active.                       | FR-F02-11 | Code review; no direct test.                                    |
| AC-F02-12 | Caller-supplied workspace scope cannot override the session scope.                                       | FR-X-01   | `workspace-scope.spec.ts`, `workspace-relation-checks.spec.ts`. |

Verification expectations for these criteria live in [testing and quality](../07-testing-and-quality/README.md).

## Current limitations

- No invitation emails are sent; the invite link is created, copied and shared manually in `MembersSettingsPage`.
- There is no endpoint to reject an invitation. `REJECTED` exists as a status value, but no flow writes it.
- Pending-invite uniqueness per email and workspace is enforced only in application code; the schema has no matching unique constraint.
- There are no direct service or controller tests; coverage of this feature is indirect through the shared authorization and scoping specs.
- Workspace creation requires only `workspace:read`, so any role, including VIEWER, can create a workspace and become its Owner.
- The members and workspace settings UI gates on `OWNER` or `ADMIN` while the API also grants the relevant permissions to `SALES_MANAGER`.

Known issues are tracked in [known-issues.md](../11-project-tracking/known-issues.md).

## Source map and related documents

Authoritative artifacts, per the [source-of-truth map](../00-project/source-of-truth.md):

- Contracts and permission constants: `packages/contracts/src/workspace.ts`.
- Request validation: `packages/contracts` and `@orbitcrm/validation` (`createWorkspaceSchema`, `updateWorkspaceSchema`, `updateMemberRoleSchema`, `inviteMemberSchema`).
- Schema and migrations: `packages/database/prisma/schema.prisma` and `packages/database/prisma/migrations`.
- Backend: `apps/api/src/modules/workspaces` and `apps/api/src/modules/invitations`.
- Frontend: `apps/web/src/features/workspace`, `apps/web/src/features/auth/components/invite-page.tsx` and `workspace-picker.tsx`.

Related documents: [functional requirements](../02-requirements/functional.md), [FDD standard](../06-engineering-standards/feature-driven-development.md), [authorization model](../05-security/authorization-model.md), [data model](../04-data-and-api/model.md), [multi-tenancy](../03-architecture/multi-tenancy.md), [data flow](../03-architecture/data-flow.md), [ADR 0001 — role model](../10-decisions/0001-role-model.md), [ADR 0002 — tenant isolation](../10-decisions/0002-tenant-isolation.md).
