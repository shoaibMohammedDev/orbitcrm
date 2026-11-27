# Database conventions

| Field        | Value                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Status       | Accepted                                                                                                                 |
| Owner        | Engineering                                                                                                              |
| Last updated | 2026-11-20                                                                                                               |
| Related      | [Data model](model.md), [Migrations](migrations.md), [Coding standards](../06-engineering-standards/coding-standards.md) |

## Scope

These rules govern how the schema is expressed and how values cross the API boundary. The
[Prisma schema](../../packages/database/prisma/schema.prisma) remains authoritative; this page
describes the conventions it follows and that code changes must preserve.

## Naming and physical mapping

Prisma models use PascalCase and map to snake_case tables through `@@map`, for example
`WorkspaceMembership` to `workspace_memberships`. Column names remain camelCase in the generated
SQL. Keep new models and fields consistent with that pattern instead of renaming existing ones.

## Identifiers and timestamps

Every model uses a UUID primary key declared as `String @id @default(uuid()) @db.Uuid`. Foreign
keys use the same UUID type. Records that support updates carry `createdAt @default(now())` and
`updatedAt @updatedAt`; append-only records such as `Notification`, `AuditEvent`, and
`WebhookDelivery` carry only `createdAt`.

## Money, tokens, and enums

Monetary amounts are `Decimal(18, 2)` paired with a `Varchar(3)` currency code. Totals are summed
with decimal arithmetic and reported per currency; the application performs no currency
conversion. Session and invitation tokens are hashed with SHA-256 and stored in unique
`Varchar(64)` token-hash columns; raw tokens are never persisted. Integration secrets are stored
only as encrypted `tokenCipher` ciphertext. Enum values are uppercase; application roles are the
five canonical values, while the legacy `MEMBER` database value is translated to `VIEWER` at read
time and never assigned.

## Archival and deletion

There is no generic `deletedAt` field. `CustomFieldDefinition.archived` is the only archival flag;
all other removal is a hard delete governed by foreign-key cascade or set-null behavior.
`Session.revokedAt` and `Notification.readAt` are state markers, not deletion markers. See the
[data model](model.md#ownership-and-tenancy) for the full ownership rules.

## Audit metadata and redaction

Audit entries record the actor, action, resource, classification, correlation ID, and optional JSON
metadata. `AuditService` replaces the value of any top-level metadata key containing `password`,
`token`, `secret`, `authorization`, `cookie`, or `apikey` with `[REDACTED]`. The check is
single-level, so nested objects and arrays are not inspected and must not carry secrets.

## Validation and DTOs

Validation lives in [`packages/validation`](../../packages/validation/src/index.ts); shared DTO types
live in [`packages/contracts`](../../packages/contracts/src/index.ts). Controllers parse untrusted bodies with the
relevant Zod schema and map a failed parse to `BadRequestException`, so validation rules are
defined once and reused by the API. Timestamp fields in DTOs are ISO date strings produced with
`toISOString()`. A `paginationSchema` exists in the validation package, but no list endpoint
currently applies it: list responses are unpaginated arrays.
