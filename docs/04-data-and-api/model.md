# Data model

| Field        | Value                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status       | Accepted                                                                                                                                                           |
| Owner        | Engineering                                                                                                                                                        |
| Last updated | 2026-11-20                                                                                                                                                         |
| Related      | [Database](database.md), [Conventions](conventions.md), [Data flow](../03-architecture/data-flow.md), [Authorization model](../05-security/authorization-model.md) |

## Scope and authority

This document is the data-driven engineering reference for OrbitCRM and is the only place that
explains the persistent model. The source schema is authoritative:
[`packages/database/prisma/schema.prisma`](../../packages/database/prisma/schema.prisma), together
with the migration SQL under
[`packages/database/prisma/migrations`](../../packages/database/prisma/migrations). If this
document and the schema disagree, the schema wins. Generated Prisma client code is an output, not
a source of truth.

REST endpoint tables are owned by the five feature specifications under
[`../09-features/`](../09-features/README.md) and are not repeated here. Cross-cutting field
rules are in [conventions](conventions.md) and the migration history is in
[migrations](migrations.md).

## Entity model

The 24 models are grouped below by domain. Relationships show declared Prisma relations only.

### Identity and tenancy

```mermaid
erDiagram
    User ||--o{ OAuthIdentity : "identities"
    User ||--o{ Session : "sessions"
    User ||--o{ AuthToken : "email links"
    User ||--o| MfaFactor : "authenticator"
    User ||--o{ MfaRecoveryCode : "recovery codes"
    User ||--o{ WorkspaceMembership : "memberships"
    User ||--o{ WorkspaceInvitation : "sent invitations"
    Workspace ||--o{ WorkspaceMembership : "memberships"
    Workspace ||--o{ WorkspaceInvitation : "invitations"
    Workspace ||--o{ Session : "active workspace"
```

### CRM

```mermaid
erDiagram
    Workspace ||--o{ Lead : "leads"
    Workspace ||--o{ Company : "companies"
    Workspace ||--o{ Contact : "contacts"
    Workspace ||--o{ Pipeline : "pipelines"
    Workspace ||--o{ Deal : "deals"
    User ||--o| Lead : "owner"
    User ||--o| Deal : "owner"
    Company ||--o{ Contact : "contacts"
    Company ||--o{ Deal : "deals"
    Pipeline ||--o{ PipelineStage : "stages"
    PipelineStage ||--o{ Deal : "deals"
```

### Operations and platform

```mermaid
erDiagram
    Workspace ||--o{ Activity : "activities"
    Workspace ||--o{ Task : "tasks"
    Workspace ||--o{ Notification : "notifications"
    Workspace ||--o{ AuditEvent : "audit events"
    Workspace ||--o{ Team : "teams"
    Workspace ||--o{ CustomFieldDefinition : "definitions"
    Workspace ||--o{ CustomFieldValue : "values"
    Workspace ||--o{ Integration : "integrations"
    Workspace ||--o{ ImportJob : "imports"
    User ||--o| UserPreference : "preferences"
    User ||--o{ Activity : "owner"
    User ||--o{ Task : "assignee"
    User ||--o{ Notification : "recipient"
    User ||--o{ AuditEvent : "actor"
    Team ||--o{ TeamMembership : "members"
    User ||--o{ TeamMembership : "teams"
    CustomFieldDefinition ||--o{ CustomFieldValue : "values"
    Integration ||--o{ WebhookDelivery : "deliveries"
```

## Entity catalog

| Model                   | Purpose                          | Tenant scope                           | Owner or creator                     | Key constraints                                                        | Deletion behavior                                                            | Notes                                                                                  |
| ----------------------- | -------------------------------- | -------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `User`                  | Account identity and profile     | Global, no workspace key               | Self-registration or OAuth           | Unique `email`                                                         | No application delete path; dependent rows cascade or are nulled             | Optional `passwordHash` and `emailVerifiedAt`                                          |
| `OAuthIdentity`         | Linked external login            | Via owning user                        | User                                 | Unique `(provider, providerAccountId)`                                 | Cascade with user                                                            | `AuthProvider` currently has only `GOOGLE`                                             |
| `Session`               | Database-backed login session    | Via user; optional `activeWorkspaceId` | User at sign-in                      | Unique `tokenHash`; index on `expiresAt`                               | Cascade with user; active workspace set null                                 | SHA-256 token hash only; `revokedAt` marks sign-out                                    |
| `AuthToken`             | Single-use link or MFA challenge | Via owning user                        | User request or registration         | Unique `tokenHash`; indexes `(userId, type)` and `expiresAt`           | Cascade with user                                                            | SHA-256 hash only; `usedAt` marks consumption                                          |
| `MfaFactor`             | TOTP authenticator binding       | Via owning user                        | User enrollment                      | Unique `userId`                                                        | Cascade with user                                                            | Secret encrypted with the integration key; `confirmedAt` gates use                     |
| `MfaRecoveryCode`       | Single-use MFA backup code       | Via owning user                        | User enrollment                      | Unique `codeHash`; index on `userId`                                   | Cascade with user                                                            | SHA-256 hash only; `usedAt` marks consumption                                          |
| `Workspace`             | Tenant root                      | Is the tenant                          | Created by a user who becomes Owner  | Unique `slug`                                                          | Application delete cascades tenant rows                                      | `logoUrl` and `description` are optional                                               |
| `WorkspaceMembership`   | User role within a workspace     | Direct `workspaceId`                   | Owner or authorized admin            | Unique `(workspaceId, userId)`                                         | Cascade from workspace or user                                               | Authorization anchor; see [authorization model](../05-security/authorization-model.md) |
| `WorkspaceInvitation`   | One-time join invitation         | Direct `workspaceId`                   | `invitedBy` user                     | Unique `tokenHash`; indexes on workspace and email                     | Cascade from workspace or inviter                                            | Single PENDING invite per email and workspace is app-enforced                          |
| `Lead`                  | Sales lead                       | Direct `workspaceId`                   | `createdById`; optional `ownerId`    | Indexes `(workspaceId, createdAt)` and `(workspaceId, status)`         | Cascade from workspace and creator; owner set null                           | No delete endpoint; `CONVERTED` is a status only                                       |
| `Company`               | Account record                   | Direct `workspaceId`                   | `createdById`                        | Index `(workspaceId, name)`                                            | Cascade from workspace and creator; contacts and deals keep company set null | Optional `domain` and `phone`                                                          |
| `Contact`               | Person record                    | Direct `workspaceId`                   | `createdById`; optional `companyId`  | Indexes `(workspaceId, name)` and `(companyId)`                        | Cascade from workspace and creator; company set null                         | Company link is a declared relation                                                    |
| `Pipeline`              | Deal pipeline                    | Direct `workspaceId`                   | Workspace configuration              | Unique `(workspaceId, name)`                                           | Cascade from workspace, cascading its stages                                 | `isDefault` marks the workspace default                                                |
| `PipelineStage`         | Ordered stage in a pipeline      | Derived through `pipelineId`           | Pipeline configuration               | Unique `(pipelineId, position)`                                        | Cascade with pipeline; deals keep stage set null                             | Reordering must avoid transient position collisions                                    |
| `Deal`                  | Sales opportunity                | Direct `workspaceId`                   | `createdById`; optional `ownerId`    | Indexes `(workspaceId, status)` and `(workspaceId, stageId)`           | Cascade from workspace and creator; company, stage and owner set null        | `Decimal(18,2)` amount, `Varchar(3)` currency, no conversion; no delete endpoint       |
| `Activity`              | Logged interaction               | Direct `workspaceId`                   | Required `ownerId` and `createdById` | Index `(workspaceId, createdAt)`                                       | Cascade from workspace, owner and creator                                    | Company, contact and deal IDs are plain scalar columns with no relation or FK          |
| `Task`                  | Follow-up item                   | Direct `workspaceId`                   | `createdById`; optional `assigneeId` | Indexes `(workspaceId, status)` and `(workspaceId, dueAt)`             | Cascade from workspace and creator; assignee set null                        | `completedAt` tracks completion; no delete endpoint                                    |
| `Notification`          | In-app notice                    | Direct `workspaceId`                   | System, addressed to `userId`        | Indexes `(workspaceId, userId, readAt)` and `(workspaceId, createdAt)` | Cascade from workspace and user                                              | `readAt` is a state marker; append-only apart from it                                  |
| `AuditEvent`            | Audit trail entry                | Direct `workspaceId`                   | `actorId`                            | Indexes on time, resource and classification                           | Cascade from workspace and actor                                             | JSON `metadata` is redacted; append-only                                               |
| `Team`                  | Group of workspace members       | Direct `workspaceId`                   | `createdById`                        | Unique `(workspaceId, name)`                                           | Cascade from workspace and creator                                           | Has `TeamMembership` members                                                           |
| `TeamMembership`        | Membership of a team             | Derived through `teamId`               | Team administrator                   | Unique `(teamId, userId)`                                              | Cascade from team or user                                                    | `isLead` flags a lead; `joinedAt` is set at creation                                   |
| `UserPreference`        | Per-user settings                | Via user, one row per user             | User                                 | Unique `userId`                                                        | Cascade with user                                                            | Timezone, locale and email notification flag                                           |
| `CustomFieldDefinition` | Custom field schema              | Direct `workspaceId`                   | Workspace administrator              | Unique `(workspaceId, entityType, key)`                                | Cascade from workspace, cascading values                                     | `archived` is the only soft-delete flag in the model                                   |
| `CustomFieldValue`      | Custom field data                | Direct `workspaceId`                   | System or user                       | Unique `(definitionId, entityType, entityId)`                          | Cascade from workspace and definition                                        | Polymorphic `entityId` has no foreign key to the target record                         |
| `Integration`           | Outbound webhook configuration   | Direct `workspaceId`                   | `createdById`                        | Index `(workspaceId)`                                                  | Cascade from workspace and creator                                           | `tokenCipher` stores encrypted material, never a raw secret                            |
| `WebhookDelivery`       | Webhook delivery attempt         | Derived through `integrationId`        | System                               | Index `(integrationId, createdAt)`                                     | Cascade with integration                                                     | Status, response code and error describe the attempt                                   |
| `ImportJob`             | CSV import run                   | Direct `workspaceId`                   | `createdById`                        | Index `(workspaceId, createdAt)`                                       | Cascade from workspace and creator                                           | `errorReport` holds per-row failures                                                   |

## Ownership and tenancy

Sixteen models carry a direct `workspaceId`: `WorkspaceMembership`, `WorkspaceInvitation`, `Lead`,
`Company`, `Contact`, `Pipeline`, `Deal`, `Activity`, `Task`, `Notification`, `AuditEvent`, `Team`,
`CustomFieldDefinition`, `CustomFieldValue`, `Integration`, and `ImportJob`. Three more are scoped
indirectly: `PipelineStage` through `pipeline`, `TeamMembership` through `team`, and
`WebhookDelivery` through `integration`. `User`, `OAuthIdentity`, `AuthToken`, `UserPreference`,
and `Session` are user-scoped; `Session.activeWorkspaceId` selects the current workspace but does not make the
session a tenant-owned record.

Tenant isolation is enforced in application code, not by the database. `WorkspaceMembership` is
the authorization anchor: a non-`Public` request resolves the active workspace from the session
and evaluates permissions against the user's membership in it. Every foreign key a write may set
is first checked to resolve inside that workspace, and missing and out-of-workspace references
both produce the same 404 response.

Most business records carry `createdById` to attribute creation to a user. `Lead` and `Deal` also
carry an optional `ownerId`; `Activity` has a required `ownerId`; `Task` has an optional
`assigneeId`. There is no global soft-delete convention: the only archival flag is
`CustomFieldDefinition.archived`. `Session.revokedAt` and `Notification.readAt` are state markers,
not deletion markers.

## Constraints and integrity

- Unique constraints include `User.email`, `Workspace.slug`, `OAuthIdentity` on
  `(provider, providerAccountId)`, `Session.tokenHash`, `WorkspaceInvitation.tokenHash`,
  `WorkspaceMembership` on `(workspaceId, userId)`, `Pipeline` on `(workspaceId, name)`,
  `TeamMembership` on `(teamId, userId)`, `Team` on `(workspaceId, name)`, `UserPreference.userId`,
  `CustomFieldDefinition` on `(workspaceId, entityType, key)`, and `CustomFieldValue` on
  `(definitionId, entityType, entityId)`.
- Tenant-scoped list indexes lead with `workspaceId`, for example on leads, deals, activities,
  tasks, notifications, audit events, and import jobs. `PipelineStage` and `WebhookDelivery` index
  on their parent ID instead.
- `UNIQUE(pipelineId, position)` makes stage order authoritative but creates a reorder hazard:
  a naive update of two positions can collide transiently. Reordering must use a collision-free
  strategy such as temporary offsets or a single compensated update.
- Only one PENDING invitation per email and workspace is allowed. This is enforced in application
  code; the database has no matching constraint.
- `Session.tokenHash`, `WorkspaceInvitation.tokenHash`, and `AuthToken.tokenHash` store SHA-256
  hashes in `Varchar(64)`; raw tokens are never persisted. `Integration.tokenCipher` stores
  encrypted ciphertext.
- Money is `Decimal(18, 2)` with a `Varchar(3)` currency code. The application sums
  amounts with decimal arithmetic and reports totals per currency without converting between
  currencies.
- `WorkspaceRole` retains the legacy `MEMBER` database value. It is never assigned by the
  application and is translated to `VIEWER` when read; see
  [ADR 0001](../10-decisions/0001-role-model.md).
- `ON DELETE CASCADE` applies to workspace-owned rows and to creator and owner references that
  must not outlive the user. `ON DELETE SET NULL` applies to optional references such as
  `Lead.ownerId`, `Deal.companyId`, `Deal.stageId`, `Deal.ownerId`, `Contact.companyId`,
  `Task.assigneeId`, and `Session.activeWorkspaceId`, so historical records are retained when a
  referenced user or entity disappears.

Two integrity gaps are explicit. `Activity.companyId`, `contactId`, and `dealId` are plain UUID
scalar columns: the Prisma model declares no relation and the migration adds no foreign-key
constraint, so the database does not enforce those links. `CustomFieldValue` identifies its target
with a polymorphic `(entityType, entityId)` pair and likewise has no foreign key to the target
entity; only its `workspaceId` and `definitionId` are constrained.

## Data flow

For the path a request takes through guards, the workspace context, services, and the database,
see [data flow](../03-architecture/data-flow.md).
