# Migrations

| Field        | Value                                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                    |
| Owner        | Engineering                                                                                                                                                 |
| Last updated | 2026-11-20                                                                                                                                                  |
| Related      | [Data model](model.md), [Conventions](conventions.md), [ADR 0001](../10-decisions/0001-role-model.md), [ADR 0002](../10-decisions/0002-tenant-isolation.md) |

## Scope

Schema history is managed with Prisma Migrate. Six migrations exist under
[`packages/database/prisma/migrations`](../../packages/database/prisma/migrations); each contains
generated PostgreSQL SQL and is applied in timestamp order. Migration files are historical
records: do not edit an applied migration, and do not rename one to change ordering.

## Migration inventory

| Migration                                          | What it created or changed                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261119000000_init_auth_tenancy`                 | Created the `public` schema, `AuthProvider` and the initial `WorkspaceRole` enum (`OWNER`, `ADMIN`, `MEMBER`), plus `users`, `oauth_identities`, `sessions`, `workspaces`, and `workspace_memberships`. Added the email, slug, token-hash, provider-account, and `(workspaceId, userId)` unique indexes, supporting indexes, and the first foreign keys. Membership roles defaulted to `MEMBER`; the session-active-workspace foreign key used `SET NULL`.       |
| `20261119205025_ops_foundation`                    | Created the nine operations enums and the twelve operations and platform tables: `activities`, `tasks`, `notifications`, `audit_events`, `teams`, `team_memberships`, `user_preferences`, `custom_field_definitions`, `custom_field_values`, `integrations`, `webhook_deliveries`, and `import_jobs`. Added all workspace-leading indexes, uniqueness rules, and foreign keys. No foreign keys were added for the activity company, contact, or deal ID columns. |
| `20261120000000_workspace_memberships_invitations` | Extended `WorkspaceRole` with `SALES_MANAGER`, `SALES_REP`, and `VIEWER`; created `InvitationStatus`; added `logoUrl` and `description` to `workspaces`.                                                                                                                                                                                                                                                                                                         |
| `20261120000001_workspace_invitations_defaults`    | Changed the `workspace_memberships` role default to `SALES_REP`; created `workspace_invitations` with a unique token hash, workspace and email indexes, and cascade foreign keys.                                                                                                                                                                                                                                                                                |
| `20261120000002_crm_core`                          | Created the `LeadStatus` and `DealStatus` enums and the tables `leads`, `companies`, `contacts`, `pipelines`, `pipeline_stages`, and `deals`. Added workspace-leading list indexes, the `(workspaceId, name)` uniqueness on pipelines, the `(pipelineId, position)` uniqueness on stages, and cascade or set-null foreign keys.                                                                                                                                  |
| `20261120000003_legacy_member_roles`               | Rewrote remaining `MEMBER` roles to `VIEWER` on `workspace_memberships` (bumping `updatedAt`) and on `workspace_invitations` (role only). No schema objects changed.                                                                                                                                                                                                                                                                                             |

## Legacy role backfill

The role model decision in [ADR 0001](../10-decisions/0001-role-model.md) keeps `MEMBER` in the
PostgreSQL enum for compatibility but excludes it from the application. The backfill migration
converts existing membership and invitation rows to `VIEWER` in one update pass.

Ordering matters. `20261120000003_legacy_member_roles` assigns `VIEWER` and therefore must run
after `20261120000000_workspace_memberships_invitations`, which adds that enum value, and after
`20261120000001_workspace_invitations_defaults`, which creates the `workspace_invitations` table
that the backfill updates.

The enum extension is deliberately separated from the statements that consume the new values.
PostgreSQL does not allow a transaction to use an enum value that was added in that same
transaction, so `ALTER TYPE ... ADD VALUE IF NOT EXISTS` lives in
`20261120000000_workspace_memberships_invitations`, while the `SALES_REP` membership default and
the `workspace_invitations` table (whose `role` column defaults to `SALES_REP`) live in the later
`20261120000001_workspace_invitations_defaults`. Combining them made a fresh `prisma migrate deploy`
fail. `ADD VALUE IF NOT EXISTS` also keeps reapplying the enum migration safe from duplicate-value
errors. There is no rollback migration: the `MEMBER` enum value is retained deliberately, and
`roles.ts` also maps any remaining `MEMBER` value to `VIEWER` at runtime as a defensive measure.

## Commands

Run these from the repository root:

| Command            | Underlying script       | Use                                                               |
| ------------------ | ----------------------- | ----------------------------------------------------------------- |
| `pnpm db:migrate`  | `prisma migrate dev`    | Create and apply a development migration after editing the schema |
| `pnpm db:deploy`   | `prisma migrate deploy` | Apply pending migrations in deployed environments                 |
| `pnpm db:generate` | `prisma generate`       | Regenerate the Prisma client after a schema change                |

Review generated SQL before committing a new migration. Confirm that tenant-scoped tables carry a
workspace-leading index and that cascade versus set-null choices match the retention rules in the
[data model](model.md#constraints-and-integrity).
