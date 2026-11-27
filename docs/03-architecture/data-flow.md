# Data flow

| Field        | Value                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                               |
| Owner        | Engineering                                                                                                                                                            |
| Last updated | 2026-11-20                                                                                                                                                             |
| Related      | [Entity catalog](../04-data-and-api/model.md), [Migrations](../04-data-and-api/migrations.md), [Architecture overview](overview.md), [Multi-tenancy](multi-tenancy.md) |

## Purpose

This document traces how data enters, moves through, and leaves OrbitCRM. The entities and their relationships are catalogued in the [entity catalog](../04-data-and-api/model.md); schema changes and their workflow are owned by [migrations](../04-data-and-api/migrations.md). Tenant scope is attached as described in [multi-tenancy](multi-tenancy.md).

## Write path

```mermaid
flowchart TD
    C[Controller] --> Z[Zod safeParse]
    Z --> S[Service]
    S --> W[scopedWhere or scopedCreate]
    W --> R[assertAll relation checks]
    R --> P[Prisma write]
    P --> D[(PostgreSQL)]
    P --> A[AuditService.emit where implemented]
    A --> D
```

Controllers validate request bodies with Zod schemas from `@orbitcrm/validation` and raise `BadRequestException` when parsing fails. Services inject the active workspace with `scopedWhere` or `scopedCreate`. Services that set reviewed relation references (deals, tasks, activities, and custom fields) call `WorkspaceRelationChecks.assertAll` first, so an out-of-workspace reference becomes a 404 before any write.

Audit emission is feature-specific. The task, team, activity, custom-field, and duplicate services call `AuditService.emit`; other services, including leads, do not. Where used, `emit` writes an `AuditEvent` row with the workspace identifier and a one-level redaction of sensitive metadata keys. The diagram shows audit as a conditional step, not a universal one.

## Read path

```mermaid
flowchart TD
    C[Controller] --> S[Service]
    S --> W[scopedWhere]
    W --> P[(PostgreSQL)]
    P --> M[DTO mapping]
    M --> C
```

Services build a workspace-scoped filter and map Prisma rows to contract DTOs before returning them. There is no global serialization layer; each service owns its mapping.

Two read paths add behavior beyond plain filtering:

- `ReportsService` counts and aggregates under `scopedWhere`. The deals report groups open value by currency because amounts in different currencies are not comparable; the conversion from Prisma `Decimal` to JavaScript `Number` trades exactness for a simpler representation.
- `SearchService` gates each entity on its read permission via `hasWorkspacePermission`, applies a workspace-scoped case-insensitive `contains` filter, and caps results at five per entity.

## Ingress paths

### Account provisioning

Google sign-in and password registration provision an account in one Prisma transaction. `AccountService.resolveGoogleLogin` creates the user, its Google identity, a personal workspace, and the `OWNER` membership together; a failure in any insert persists nothing. `registerWithPassword` creates the user, personal workspace, and `OWNER` membership atomically, with no identity row. On later logins, `ensurePersonalWorkspace` uses idempotent workspace and membership upserts so repeated sign-ins do not duplicate the personal workspace. The session is created only after provisioning succeeds.

### CSV import

`ImportsService.preview` parses the CSV and creates an `ImportJob` with an explicit `workspaceId`. Without `commit`, it returns the job and the first five parsed rows without inserting any entity rows.

With `commit`, the service loops over rows in the API process and inserts each lead, company, or contact with an explicit `workspaceId` and the acting user as creator. Per-row failures are collected in `errorReport` with 1-based line numbers; a partially imported file still ends in `COMPLETED`, so callers must inspect the report. The parser splits only on commas and newlines: quoted fields, embedded commas, and escaping are not supported.

The import is synchronous. It does not enqueue a job and no worker processes it.

## Outbound and asynchronous work

### Email

`EmailService` treats SMTP as optional. `send` logs a warning and skips delivery when `SMTP_HOST` is absent; `sendRequired` throws instead. `NotificationsService.create` persists the notification first and then fires `send` in a fire-and-forget call whose failures are swallowed, so an email outage cannot roll back the write. Contact-form handling uses `sendRequired`. Email delivery is best-effort and runs inline; it is not queued.

### Webhooks

`IntegrationsService.test` performs an immediate HTTP POST to the configured webhook URL with a five-second timeout and records a `WebhookDelivery` with `DELIVERED` or `FAILED` status, response code, and error text. URL validation requires HTTPS outside development and rejects private addresses before DNS resolution; a public name resolving to a private address is not detected.

There is no event bus and no automatic delivery on domain events. A webhook is sent only from this explicit test action.

### Queue and event scaffolds

The asynchronous boundaries are declared but not implemented:

- The API queue registry is an empty list; its `concurrency` field has no runtime effect.
- The worker queue registry declares import, webhook-delivery, and audit-retention names without handlers or connection settings.
- The worker boots a bare Nest application context and parses the BullMQ connection for its startup log only. It opens no queue connection, registers no processor, and has no graceful-shutdown handling.
- `DomainEvent` is a type-only shape; the API has no publisher or consumer.

No worker consumes a queue. CSV imports and webhook delivery happen synchronously in the API process.

## References

- Entity definitions: [entity catalog](../04-data-and-api/model.md).
- Schema evolution: [migrations](../04-data-and-api/migrations.md).
- How workspace scope reaches each query: [multi-tenancy](multi-tenancy.md).
