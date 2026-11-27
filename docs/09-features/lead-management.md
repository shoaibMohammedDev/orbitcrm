# Lead Management

| Field        | Value                                                                                                                                                                                                                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                                                                                                                                      |
| Owner        | Engineering                                                                                                                                                                                                                                                                                                                                   |
| Last updated | 2026-11-20                                                                                                                                                                                                                                                                                                                                    |
| Feature ID   | F-03                                                                                                                                                                                                                                                                                                                                          |
| Related      | [Feature blueprint](../01-product/feature-blueprint.md), [Feature specifications](README.md), [Functional requirements](../02-requirements/functional.md), [Authorization model](../05-security/authorization-model.md), [Data model](../04-data-and-api/model.md), [FDD standard](../06-engineering-standards/feature-driven-development.md) |

## Overview and goals

F-03 provides workspace-scoped lead records and CSV import of lead, company, and contact rows.
The backend exposes lead list, read, create, and update operations plus import listing and a
combined preview/commit endpoint; the frontend exposes them on the leads and imports pages. Shared
delivery conventions are owned by the [feature blueprint](../01-product/feature-blueprint.md) and
the [FDD standard](../06-engineering-standards/feature-driven-development.md).

A central boundary of this feature is that **lead conversion is not implemented**. The status
enumeration accepts `CONVERTED` as a plain value, but no conversion endpoint, transition guard, or
generated deal or contact exists. Updating a lead to `CONVERTED` stores that value and nothing more.

## Scope

In scope:

- Listing and retrieving leads in the active workspace.
- Creating and updating lead fields, including status.
- Parsing, previewing, and committing CSV imports for `lead`, `company`, and `contact` entity types.
- Workspace scoping, permission enforcement, and validation for the operations above.

Out of scope:

- Lead conversion workflow, status transition rules, and creation of a deal or contact from a lead.
- A lead delete endpoint.
- Server-side pagination, filtering, sorting, or search for leads.
- CSV quoting, escaping, or embedded-comma support.
- Asynchronous import workers; imports run synchronously in the API process.

## User stories and workflows

- As a viewer or member, I can list leads and open a single lead from the current workspace.
- As a member with write access, I can create a lead with a name and email address.
- As a member with write access, I can change a lead's status to any accepted status value. This
  includes `CONVERTED`; the API applies no transition rule and no conversion side effect.
- As an import manager, I can preview parsed CSV rows before choosing to commit them.

CSV import preview and commit workflow:

```mermaid
flowchart TD
    A[User opens Imports page] --> B[Entity type defaults to lead; paste CSV]
    B --> C{Commit checkbox}
    C -->|Unchecked: preview| D[POST /imports with commit false]
    C -->|Checked: commit| E[POST /imports with commit true]
    D --> F[Controller checks csv, fileName, entityType]
    E --> F
    F --> G[parseCsv splits on commas and newlines only]
    G --> H[Create ImportJob: PENDING if preview, PROCESSING if commit]
    H --> I{commit?}
    I -->|No| J[Return job and first five parsed rows; no records inserted]
    J --> K[User reviews preview and may resubmit with commit]
    I -->|Yes| L[For each row: require name; lead rows also require email]
    L -->|Success| M[Insert row; processedRows increments]
    L -->|Failure| N[Append row index + 2 and message to errorReport]
    M --> O{More rows?}
    N --> O
    O -->|Yes| L
    O -->|No| P[Set status COMPLETED even when rows failed]
```

## Business rules

- Lead statuses are the accepted values `NEW`, `CONTACTED`, `QUALIFIED`, `UNQUALIFIED`, and
  `CONVERTED`. No other value passes validation.
- **There is no transition guard.** `PATCH /leads/:id` accepts a status update to any of the five
  accepted values from any current status. `CONVERTED` is only a status value, not a workflow step.
- **There is no conversion endpoint and no conversion workflow.** Setting `CONVERTED` produces no
  deal, contact, or related record.
- List results are ordered newest first by `createdAt`; there is no pagination or server-side
  filter.
- Reads and updates resolve the lead through a workspace-scoped filter. A lead outside the active
  workspace is indistinguishable from a missing lead (404).
- Create sets `workspaceId`, `ownerId`, and `createdById` from the active workspace and the acting
  user; the caller cannot override them.
- Validation rules from `@orbitcrm/validation`: name is required and at most 200 characters, email
  is required and at most 320 characters, phone is at most 50 characters, and source is at most 120
  characters. Update accepts an optional status constrained to `LEAD_STATUSES`.
- Import entityType must be one of `lead`, `company`, or `contact`; otherwise the request fails with 404. The request body must contain `csv`, `fileName`, and `entityType`.
- The CSV parser splits only on commas and newlines. Quoted fields, embedded commas, and escaping
  are unsupported and are misparsed rather than rejected. The first line is the header; row numbers
  in `errorReport` are `index + 2`.
- Every import row requires a trimmed `name`. Lead and contact rows additionally require a trimmed
  `email`.
- Per-row failures are collected in `errorReport`, but the job still ends `COMPLETED`. Callers must
  inspect the report to find skipped rows.

### Rules not implemented

- **Lead conversion.** No rule converts a lead into a deal or contact, no transition graph exists,
  and no endpoint triggers conversion. `CONVERTED` is an accepted status value only; `PATCH` accepts
  it like any other status and applies no further behavior.
- **Transition guards.** There is no rule restricting which status may follow which status.
- **Delete.** No lead delete endpoint exists.
- **Robust CSV parsing.** Quoting, escaping, and embedded commas are not handled.

## Entities and data

The Prisma schema is authoritative; see the
[data model](../04-data-and-api/model.md) for the entity catalog and relationships.

- **Lead** — carries a direct `workspaceId`, `createdById`, an optional `ownerId`, the validated
  contact fields, and a `status`. It has indexes on `(workspaceId, createdAt)` and
  `(workspaceId, status)`. There is no delete endpoint; `CONVERTED` is a status value only.
- **ImportJob** — carries a direct `workspaceId` and `createdById`, plus `entityType`, `fileName`,
  `status`, `totalRows`, `processedRows`, and `errorReport`, which holds per-row failures.

Both entities cascade from the workspace and their creator. No PostgreSQL row-level security is
used; isolation is enforced in application code.

## Authorization slice

The authoritative permission matrix and role definitions are in the
[authorization model](../05-security/authorization-model.md). Access is workspace-scoped and
fail-closed; there is no record-level ownership policy on leads.

- Lead permissions: `leads:read` for list and get, `leads:create` for create, and `leads:update` for
  update. `VIEWER` holds only `leads:read` among these; `SALES_REP`, `SALES_MANAGER`, `ADMIN`, and
  `OWNER` hold all three.
- Import permissions: `imports:read` for listing jobs and `imports:manage` for preview and commit.
  `VIEWER` and `SALES_REP` hold neither; `SALES_MANAGER`, `ADMIN`, and `OWNER` hold both.
- No permission covers conversion, because no conversion action exists.

## API endpoints

Contract types are owned by `packages/contracts`; conventions are in
[api.md](../04-data-and-api/api.md).

| Method | Path       | Permission       | Purpose                                                  |
| ------ | ---------- | ---------------- | -------------------------------------------------------- |
| GET    | /leads     | `leads:read`     | List workspace leads, newest first.                      |
| GET    | /leads/:id | `leads:read`     | Retrieve one workspace lead by identifier.               |
| POST   | /leads     | `leads:create`   | Create a lead in the active workspace.                   |
| PATCH  | /leads/:id | `leads:update`   | Update lead fields, including any accepted status value. |
| GET    | /imports   | `imports:read`   | List import jobs for the workspace, newest first.        |
| POST   | /imports   | `imports:manage` | Preview CSV rows or commit them based on `commit`.       |

There is no `DELETE /leads/:id` endpoint and no conversion endpoint.

## Frontend

Layout conventions are owned by
[module boundaries](../06-engineering-standards/module-boundaries.md).

- Leads route: `apps/web/src/app/(app)/leads/page.tsx` renders `LeadsPage` from
  `apps/web/src/features/leads/components/leads-page.tsx`. It passes the coarse `canManage` proxy
  (`role !== "VIEWER"`) and an optional `q` search param.
- `LeadsPage` calls `GET /leads` on mount and `POST /leads` to add a lead, both with live fetch. It
  submits `PATCH /leads/:id` from a status `<select>` over all `LEAD_STATUSES`. The `q` parameter is
  filtered client-side by case-insensitive substring on name, email, and source; no server filter
  is called.
- Imports route: `apps/web/src/app/(app)/imports/page.tsx` renders `ImportsPage` from
  `apps/web/src/features/imports/components/imports-page.tsx`, passing the same `canManage` proxy.
- `ImportsPage` calls `GET /imports` and `POST /imports`. The entity type selector defaults to
  `lead`, and a commit checkbox toggles between preview and commit. The file name is sent as the
  fixed value `paste.csv`.

## Data flow

The shared request flow is described in [data flow](../03-architecture/data-flow.md).

Reads pass through the session guard and permission guard, then the service applies `scopedWhere`
and maps Prisma rows to contract DTOs. Writes validate the body with Zod in the controller, then
the service applies `scopedWhere` or `scopedCreate` before the Prisma write. Lead and import reads
and writes follow this path. Imports run synchronously in the API process; no worker or queue is
involved. Audit emission is not implemented for leads or imports.

## Observability and audit

Lead mutations do not call `AuditService.emit`, so they produce no `AuditEvent` row; this is a
documented FR-X-04 gap in the [functional requirements](../02-requirements/functional.md). Import
jobs record their own outcome: `status`, `totalRows`, `processedRows`, and `errorReport` are persisted
on each `ImportJob` and surfaced in the imports table, with per-row failures carrying an `index + 2`
line number and message. No additional metrics or structured logging are defined for this feature.

## Acceptance criteria

Each criterion links to the [functional requirements](../02-requirements/functional.md);
verification expectations live in [acceptance criteria](../02-requirements/acceptance-criteria.md).

| ID        | Criterion                                                                                                                                                    | Source             | Evidence                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ | -------------------------------------------------------------------------------- |
| AC-F03-01 | A caller with `leads:read` lists leads in the active workspace, newest first; other workspaces are excluded.                                                 | FR-F03-01          | `LeadsService.list`; `crm.contract.spec.ts` declares `leads:read`.               |
| AC-F03-02 | A caller with `leads:read` retrieves a lead by id; a missing or out-of-workspace id returns 404.                                                             | FR-F03-02          | `LeadsService.get` with `scopedWhere`.                                           |
| AC-F03-03 | A caller with `leads:create` creates a lead; `workspaceId`, `ownerId`, and `createdById` are set from context. Invalid name or email is rejected.            | FR-F03-03          | `LeadsService.create`; `crm.contract.spec.ts` validates lead input.              |
| AC-F03-04 | A caller with `leads:update` updates allowed fields; `status` accepts only the five `LEAD_STATUSES` values and applies no transition or conversion behavior. | FR-F03-04          | `LeadsService.update`; `crm.contract.spec.ts` rejects `UNKNOWN` status.          |
| AC-F03-05 | A caller with `imports:manage` previews a CSV import; the job is `PENDING` and no rows are inserted.                                                         | FR-F03-05          | `ImportsService.preview` with `commit` false.                                    |
| AC-F03-06 | A caller with `imports:manage` commits an import; valid rows are created, failures are reported with `index + 2` line numbers, and the job ends `COMPLETED`. | FR-F03-06          | `ImportsService.preview` with `commit` true.                                     |
| AC-F03-07 | Accepted statuses are exactly `NEW`, `CONTACTED`, `QUALIFIED`, `UNQUALIFIED`, and `CONVERTED`, and `VIEWER` remains read-only.                               | FR-F03-04, FR-X-02 | `LEAD_STATUSES`; `crm.contract.spec.ts` grants read-only CRM access to `VIEWER`. |

The only automated coverage is contract-level, in `apps/api/src/common/authorization/crm.contract.spec.ts`:
it declares CRM permissions, validates lead input, and verifies `VIEWER` read-only access. There are
no leads service, controller, import, or end-to-end tests.

## Current limitations

- Lead conversion is not implemented. `CONVERTED` is only an accepted status value; `PATCH` accepts
  it from any status with no transition guard and no conversion endpoint or side effect.
- No lead delete endpoint exists.
- CSV parsing splits only on commas and newlines; quoted fields, embedded commas, and escaping are
  not supported.
- Partial import failures still leave the job `COMPLETED`; consumers must read `errorReport`.
- There is no server-side pagination, filtering, sorting, or search for leads; the UI filter is
  client-side only.
- No lead or import tests exist beyond the shared CRM contract spec, and there are no e2e tests.
- Lead and import mutations emit no audit events (FR-X-04 gap).
- `canManage` in the UI is a coarse role proxy, not a permission check; the API remains authoritative.

Accepted gaps are tracked in [known issues](../11-project-tracking/known-issues.md).

## Source map and related documents

Authoritative artifacts, following the
[source-of-truth map](../00-project/source-of-truth.md):

- Contracts: `packages/contracts/src/crm.ts` (`LEAD_STATUSES`, lead DTOs and inputs).
- Validation: `packages/validation/src/crm.ts` (`createLeadSchema`, `updateLeadSchema`).
- Backend: `apps/api/src/modules/leads` and `apps/api/src/modules/imports`.
- Frontend: `apps/web/src/features/leads` and `apps/web/src/features/imports`.
- Permission matrix: [authorization model](../05-security/authorization-model.md).
- Schema: [data model](../04-data-and-api/model.md) and
  `packages/database/prisma/schema.prisma`.
- Tests: `apps/api/src/common/authorization/crm.contract.spec.ts`.
- Related: [functional requirements](../02-requirements/functional.md),
  [acceptance criteria](../02-requirements/acceptance-criteria.md),
  [FDD standard](../06-engineering-standards/feature-driven-development.md),
  [status](../11-project-tracking/status.md), [known issues](../11-project-tracking/known-issues.md).
