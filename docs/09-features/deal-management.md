# Deal Management

| Field        | Value                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                                                                                                                                                                                 |
| Owner        | Engineering                                                                                                                                                                                                                                                                                                                                                                              |
| Last updated | 2026-11-20                                                                                                                                                                                                                                                                                                                                                                               |
| Feature ID   | F-04                                                                                                                                                                                                                                                                                                                                                                                     |
| Related      | [Feature blueprint](../01-product/feature-blueprint.md), [Functional requirements](../02-requirements/functional.md), [Acceptance criteria](../02-requirements/acceptance-criteria.md), [Feature-driven development](../06-engineering-standards/feature-driven-development.md), [Authorization model](../05-security/authorization-model.md), [Data model](../04-data-and-api/model.md) |

## Overview and goals

Deal Management (F-04) is the CRM slice for commercial opportunities: creating and updating deals,
reading them within the active workspace, and reporting open value by pipeline stage. Pipeline and
stage configuration belongs to the same slice because deal creation and reporting depend on it.

The behavior below is implemented today, derived from the deals module
([`deals.service.ts`](../../apps/api/src/modules/deals/deals.service.ts),
[`deals.controller.ts`](../../apps/api/src/modules/deals/deals.controller.ts)) and the pipelines
module ([`pipelines.service.ts`](../../apps/api/src/modules/pipelines/pipelines.service.ts)). The
authoritative requirements are FR-F04-01 to FR-F04-06 in
[functional requirements](../02-requirements/functional.md).

## Scope

Inventory and lifecycle state are owned by the
[feature blueprint](../01-product/feature-blueprint.md); this specification owns F-04's
implementation-level rules.

In scope: list, retrieve, create, and update deals; open-deal totals by stage and currency; lazy
default-pipeline seeding; pipeline listing, creation, and stage reorder; and the exposing web routes.

Out of scope: deal deletion, stage and status transition enforcement, lead conversion (F-03),
currency conversion, and asynchronous work. No `DELETE /deals/:id` endpoint exists on the API.

## User stories and workflows

- As a sales user, I can list and search deals in my workspace and open one by identifier.
- As a sales user, I can create a deal with a title, amount, currency, and optional company and
  stage, falling back to the first configured stage.
- As a sales user, I can update a deal's fields, including its status, from the deals table.
- As a manager, I can configure pipelines, reorder stages, and read open value by stage and
  currency on the dashboard.

Creation happy path: the controller parses the body with `createDealSchema`, relation checks prove
the company and stage resolve in the workspace, a default stage is chosen when none is supplied,
and the deal is persisted and returned as a DTO. Malformed input yields `400`; a missing or
out-of-workspace company or stage yields `404`.

By-stage reporting follows a fixed aggregation path:

```mermaid
flowchart TD
    A["GET /deals/by-stage (deals:read)"] --> B["Load OPEN deals scoped to workspace"]
    B --> C["Load all workspace stages ordered by position"]
    C --> D["Group by stageId:currency using Prisma.Decimal addition"]
    D --> E{"Stage has any deal rows?"}
    E -- Yes --> F["Emit one row per currency in that stage"]
    E -- No --> G["Emit one synthetic row with 0.00 and empty currency"]
    F --> H["Serialize totalAmount with toFixed(2)"]
    G --> H
    H --> I["DealStageTotal[] response"]
```

## Business rules

- **BR-F04-01 — Workspace scoping.** Every list, read, and mutation is scoped to the active
  workspace through `scopedWhere` / `scopedCreate`; callers cannot override the scope.
- **BR-F04-02 — Foreign-key safety.** Before create or update, `WorkspaceRelationChecks.assertAll`
  resolves `companyId` and `stageId` inside the active workspace. Stages carry no `workspaceId`, so
  stage ownership is proven through the parent pipeline. A missing reference and an
  out-of-workspace reference both produce the same `404`, so the response cannot distinguish them.
- **BR-F04-03 — Default stage.** When no `stageId` is supplied, `PipelinesService.defaultStageId`
  returns the first stage by lowest `position`. It calls `ensureDefault`, which lazily seeds a
  `Default Pipeline` with the standard stages when the workspace has none. The first stage is
  determined by position, not creation time.
- **BR-F04-04 — Money.** `amount` is a string matching `^\d{1,16}(\.\d{1,2})?$`, preserved through
  the contract to avoid precision loss. `currency` is trimmed to exactly three characters and
  uppercased by validation. Storage is `Decimal(18,2)` plus `Varchar(3)`; see
  [database conventions](../04-data-and-api/conventions.md).
- **BR-F04-05 — By-stage totals.** Only deals with status `OPEN` are included. Rows are grouped by
  `${stageId}:${currency}`, summed with exact `Prisma.Decimal` arithmetic, and never converted
  between currencies, so each currency in a stage is a separate row. Stages with no deals still
  receive a synthetic zero row. Amounts are serialized with `toFixed(2)`; synthetic rows carry an
  empty currency and `0.00`. A deal with no stage is keyed under `"none"` and is therefore not
  emitted under any real stage.
- **BR-F04-06 — Pipeline creation.** A new pipeline is created with a trimmed name of 1 to 120
  characters; pipeline names are unique per workspace.
- **BR-F04-07 — Stage reorder.** The submitted stage IDs must match the pipeline's existing stage
  IDs exactly; only their order may differ, and missing, extra, or foreign IDs yield `404`. Reorder
  writes one `position` update per stage inside a single `$transaction`. Because
  `UNIQUE(pipelineId, position)` is authoritative, sequential updates can transiently collide when
  stages swap positions; a collision-free strategy is required for a robust reorder.

### Rules not implemented

Stage and status transitions are not enforced. There is no transition guard in
`DealsService.update`: any `stageId` that passes relation checks and any `DealStatus` accepted by
validation can be written to a deal regardless of its current value. `OPEN`, `WON`, and `LOST` are
enumeration values only; they do not drive side effects, and a won or lost deal is still excluded
from by-stage totals solely because it is not `OPEN`. This gap is recorded in
[functional requirements](../02-requirements/functional.md#f-04--deal-management) and
[known issues](../11-project-tracking/known-issues.md).

## Entities and data

The persistent model is authoritative in the [data model](../04-data-and-api/model.md) and the
Prisma schema it links to. F-04 uses four entities:

- `Deal` — a sales opportunity with a decimal `amount`, `Varchar(3)` currency, optional `companyId`,
  `stageId`, and `ownerId`, and a `DealStatus`; scoped by `workspaceId`, indexed on workspace plus
  status and stage, with no delete endpoint.
- `Pipeline` — a named, workspace-scoped pipeline; `isDefault` marks the seeded default, unique on
  `(workspaceId, name)`.
- `PipelineStage` — an ordered stage scoped indirectly through `pipelineId`, unique on
  `(pipelineId, position)`; deleting one sets `Deal.stageId` to null.
- `Company` — an optional workspace-scoped account record that a deal may reference. DTO timestamps
  are ISO strings from `toISOString()`, while amounts remain strings.

## Authorization slice

Permissions are workspace-scoped and defined by the matrix in the
[authorization model](../05-security/authorization-model.md), whose source is
`ROLE_PERMISSIONS`. This feature uses the following subset:

| Permission         | Roles holding it                               | Applies to                               |
| ------------------ | ---------------------------------------------- | ---------------------------------------- |
| `deals:read`       | OWNER, ADMIN, SALES_MANAGER, SALES_REP, VIEWER | `GET` deal endpoints, including by-stage |
| `deals:create`     | OWNER, ADMIN, SALES_MANAGER, SALES_REP         | `POST /deals`                            |
| `deals:update`     | OWNER, ADMIN, SALES_MANAGER, SALES_REP         | `PATCH /deals/:id`                       |
| `pipelines:read`   | OWNER, ADMIN, SALES_MANAGER, SALES_REP, VIEWER | `GET /pipelines`                         |
| `pipelines:manage` | OWNER, ADMIN, SALES_MANAGER                    | `POST /pipelines`, stage reorder         |

`PermissionsGuard` is fail-closed: a handler with no declared permission, or one the caller does
not hold, is denied. There is no record-level ownership; holding a write permission grants the
action on any record in the workspace. The UI's `canManage` check (`role !== "VIEWER"`) is a
presentation convenience, not an authorization control; see the known divergences in the
[authorization model](../05-security/authorization-model.md).

## API endpoints

Contracts are owned by `packages/contracts`; conventions are in
[api conventions](../04-data-and-api/api.md). The deals controller owns:

| Method  | Path              | Permission     | Purpose                                                  |
| ------- | ----------------- | -------------- | -------------------------------------------------------- |
| `GET`   | `/deals`          | `deals:read`   | List all deals in the workspace, newest first            |
| `GET`   | `/deals/by-stage` | `deals:read`   | Open-deal totals grouped by stage and currency           |
| `GET`   | `/deals/:id`      | `deals:read`   | Retrieve a single deal by identifier                     |
| `POST`  | `/deals`          | `deals:create` | Create a deal after money validation and relation checks |
| `PATCH` | `/deals/:id`      | `deals:update` | Update supplied deal fields, including status            |

Pipeline and stage configuration endpoints (`GET /pipelines`, `POST /pipelines`, and
`PATCH /pipelines/:id/stages`) live in the pipelines module, not the deals controller; see
[`pipelines.controller.ts`](../../apps/api/src/modules/pipelines/pipelines.controller.ts) and
[`pipelines.service.ts`](../../apps/api/src/modules/pipelines/pipelines.service.ts) rather than an
exhaustive list here. There is no `DELETE /deals/:id` endpoint on the API.

## Frontend

Routes are thin App Router wrappers; feature components live under `apps/web/src/features` (see
[module boundaries](../06-engineering-standards/module-boundaries.md)):

- The deals route [`(app)/deals/page.tsx`](<../../apps/web/src/app/(app)/deals/page.tsx>) renders
  [`deals-page.tsx`](../../apps/web/src/features/deals/components/deals-page.tsx): parallel fetches
  of `/deals`, `/companies`, and `/pipelines`, a create form, a status `<select>`, and a client-side
  case-insensitive `q` title filter. Amount stays a string; currency is uppercased before submission.
- The pipeline route [`(app)/pipeline/page.tsx`](<../../apps/web/src/app/(app)/pipeline/page.tsx>)
  renders [`pipeline-page.tsx`](../../apps/web/src/features/pipeline/components/pipeline-page.tsx),
  which lists pipelines and their ordered stages and creates pipelines.
- The settings route
  [`(app)/settings/pipeline/page.tsx`](<../../apps/web/src/app/(app)/settings/pipeline/page.tsx>)
  renders [`pipeline-settings-page.tsx`](../../apps/web/src/features/pipeline/components/pipeline-settings-page.tsx)
  for pipeline configuration.
- The dashboard [`(app)/dashboard/page.tsx`](<../../apps/web/src/app/(app)/dashboard/page.tsx>)
  embeds [`pipeline-overview-live.tsx`](../../apps/web/src/features/dashboard/components/pipeline-overview-live.tsx),
  which fetches `/deals/by-stage` once on mount. Despite the "Live" badge, there is no polling or
  subscription; an `active` flag only guards against setting state after unmount.

## Data flow

The controller validates with Zod, the service injects workspace scope, relation checks run before
writes, and Prisma persists to PostgreSQL; each service owns DTO mapping (`toFixed(2)` amounts,
`toISOString()` timestamps). See [data flow](../03-architecture/data-flow.md) for the shared paths,
the conditional audit step, and the absence of a worker or queue.

## Observability and audit

Deal mutations do not call `AuditService.emit`, so they produce no `AuditEvent` row. This is a known
gap for cross-feature requirement FR-X-04: emission exists for task, team, activity, custom-field,
and duplicate mutations but not for deal mutations. There is no feature-specific logging or metric
beyond framework request handling; no correlation ID or classification is attached to deal
operations. Adding audit events is a tracked limitation, not implemented behavior.

## Acceptance criteria

Each criterion restates a requirement from
[functional requirements](../02-requirements/functional.md#f-04--deal-management); verification
expectations live in [acceptance criteria](../02-requirements/acceptance-criteria.md).

- **AC-F04-01 (FR-F04-01).** A user with `deals:read` lists deals scoped to the active workspace,
  newest first. No service-level automated test exists; verify by API.
- **AC-F04-02 (FR-F04-02).** `GET /deals/:id` returns the deal for the active workspace and `404`
  for a missing or out-of-workspace identifier. No service-level automated test exists.
- **AC-F04-03 (FR-F04-03).** Creation validates money, resolves company and stage in the workspace
  (both absent and foreign references yield `404`), and falls back to the first stage by lowest
  position, lazily seeding a default pipeline. No service-level automated test exists.
- **AC-F04-04 (FR-F04-04).** `PATCH /deals/:id` applies supplied amount, currency, stage, status,
  and title fields with no transition guard. Money validation and currency uppercasing are
  demonstrated by the `validates deal money and normalizes currency` case in
  [`crm.contract.spec.ts`](../../apps/api/src/common/authorization/crm.contract.spec.ts); no
  controller or service test exists.
- **AC-F04-05 (FR-F04-05).** By-stage output includes only `OPEN` deals, groups by stage and
  currency with exact decimal sums, emits a `0.00` row for empty stages, and serializes amounts with
  `toFixed(2)`. No `byStage` test exists.
- **AC-F04-06 (FR-F04-06).** Pipelines can be listed and created, and stages reordered only when
  submitted IDs match exactly. Ordering runs in one transaction despite the transient unique-key
  hazard. The `does not grant pipeline management to SALES_REP` case in
  [`crm.contract.spec.ts`](../../apps/api/src/common/authorization/crm.contract.spec.ts) confirms
  the `pipelines:manage` permission split; no reorder test exists.
- **AC-F04-07 (FR-X-02, FR-X-04).** Deal endpoints are permission-gated and fail closed, but deal
  mutations emit no audit event. Permission declarations are covered by the CRM contract spec; the
  audit absence is documented, not verified as implemented.

Testing is limited to
[`crm.contract.spec.ts`](../../apps/api/src/common/authorization/crm.contract.spec.ts): there are
no deals service/controller, `byStage`, pipelines, or end-to-end tests.

## Current limitations

- No stage or status transition guard; any validation-accepted stage or status can be written.
- No `DELETE` endpoint for deals on the API.
- Stage reorder can transiently violate `UNIQUE(pipelineId, position)` during position swaps.
- Deal mutations are not audited (FR-X-04 gap).
- By-stage totals exclude deals with no stage and perform no currency conversion; synthetic rows
  carry an empty currency.
- The dashboard "Live" badge is misleading: data is fetched once on mount with no polling.
- No service, controller, `byStage`, or end-to-end test coverage; list responses are unpaginated.
- Delivery state is tracked in [status](../11-project-tracking/status.md) and limitations in
  [known issues](../11-project-tracking/known-issues.md).

## Source map and related documents

Following the [source-of-truth map](../00-project/source-of-truth.md):

- Contracts and DTOs: [`crm.ts`](../../packages/contracts/src/crm.ts); validation:
  [`crm.ts`](../../packages/validation/src/crm.ts); schema:
  [`schema.prisma`](../../packages/database/prisma/schema.prisma).
- Permissions: [`workspace.ts`](../../packages/contracts/src/workspace.ts) and the
  [authorization model](../05-security/authorization-model.md).
- Backend: [deals](../../apps/api/src/modules/deals/deals.module.ts) and
  [pipelines](../../apps/api/src/modules/pipelines/pipelines.module.ts) modules.
- Frontend: [deals](../../apps/web/src/features/deals/components/deals-page.tsx),
  [pipeline](../../apps/web/src/features/pipeline/components/pipeline-page.tsx), and
  [dashboard](../../apps/web/src/features/dashboard/components/pipeline-overview-live.tsx) components.
- Related: [blueprint](../01-product/feature-blueprint.md),
  [requirements](../02-requirements/functional.md), [model](../04-data-and-api/model.md),
  [data flow](../03-architecture/data-flow.md), [known issues](../11-project-tracking/known-issues.md),
  and [FDD template](../06-engineering-standards/feature-driven-development.md).
