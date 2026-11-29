# Feature-driven development

| Field        | Value                                                                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                                 |
| Owner        | Engineering                                                                                                                                                                                                                              |
| Last updated | 2026-11-20                                                                                                                                                                                                                               |
| Related      | [Feature blueprint](../01-product/feature-blueprint.md), [Feature specifications](../09-features/README.md), [Requirements](../02-requirements/README.md), [ADR 0003](../10-decisions/0003-feature-driven-delivery-and-documentation.md) |

## Purpose

Feature-driven development (FDD) is the organizing method for delivery, adopted in [ADR 0003](../10-decisions/0003-feature-driven-delivery-and-documentation.md). A feature is a named slice of product behavior with an ID, a specification, an owner, and a lifecycle state. Shared foundations are not features; they are owned by the documentation named in the [feature blueprint](../01-product/feature-blueprint.md).

## Feature inventory

The [feature blueprint](../01-product/feature-blueprint.md) is the authoritative inventory of feature IDs, purposes, and current status. The table below is a short index; it is not the delivery record. Detailed delivery state lives in [`status.md`](../11-project-tracking/status.md) and limitations in [`known-issues.md`](../11-project-tracking/known-issues.md).

| ID   | Feature              | Current status                                                                                                                                                        | Specification                                                       |
| ---- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| F-01 | Authentication       | Implemented: password and Google sign-in, reset/verification links, account linking, TOTP MFA, session hardening, account export/deletion, and security audit events. | [`authentication.md`](../09-features/authentication.md)             |
| F-02 | Workspace Management | Implemented: members and invitations; no database constraint on pending invitations.                                                                                  | [`workspace-management.md`](../09-features/workspace-management.md) |
| F-03 | Lead Management      | CRUD and import implemented; conversion rules not implemented.                                                                                                        | [`lead-management.md`](../09-features/lead-management.md)           |
| F-04 | Deal Management      | CRUD and by-stage totals implemented; no stage transitions.                                                                                                           | [`deal-management.md`](../09-features/deal-management.md)           |
| F-05 | Task Management      | CRUD with `completedAt` implemented; no task detail or delete UI.                                                                                                     | [`task-management.md`](../09-features/task-management.md)           |

## Lifecycle

A feature moves through five states. Exit criteria are cumulative; a feature does not skip a state.

| State       | Meaning                                                                                       | Exit criteria                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Blueprinted | The feature is in the [inventory](../01-product/feature-blueprint.md) with an ID and purpose. | ID and purpose agreed; scope boundary recorded.                                                                                               |
| Specified   | The [feature specification](#feature-specification-template) exists and is reviewed.          | All template sections present; stories, rules, authorization slice, endpoints, and acceptance criteria defined; `FR` and `AC` links resolved. |
| Implemented | Code and contracts for the feature are merged.                                                | Backend module, frontend feature, and required contracts exist; code review passes.                                                           |
| Verified    | Acceptance criteria are demonstrated.                                                         | Tests pass; quality gates in [`../07-testing-and-quality/`](../07-testing-and-quality/README.md) are met.                                     |
| Shipped     | The feature is recorded as delivered.                                                         | Documentation, blueprint status, and [`status.md`](../11-project-tracking/status.md) updated; known limitations recorded.                     |

```mermaid
flowchart LR
    Blueprinted --> Specified --> Implemented --> Verified --> Shipped
```

## Feature specification template

Every specification under [`../09-features/`](../09-features/README.md) uses the following sections in this order. Template ownership is here; per-feature behavior is owned by the individual specification.

### Overview and scope

State the purpose, the problem addressed, and what is in and out of scope. Link to the blueprint instead of restating the inventory.

### Stories and workflows

Describe the user stories and the main workflows, including their happy path and relevant alternate paths.

### Business rules

List the rules that govern behavior, with their identifiers where applicable. Do not duplicate the authoritative permission matrix; link to [`../05-security/`](../05-security/README.md) for access rules.

### Entities

Name the data entities involved and link to the [data model](../04-data-and-api/README.md); the Prisma schema is authoritative.

### Authorization slice

State which roles and permissions apply to the feature's operations, and reference the shared authorization documentation rather than copying the matrix.

### Endpoints

List REST endpoints with method, path, and purpose. `packages/contracts` is the authoritative contract source; link to [`api.md`](../04-data-and-api/api.md) for conventions.

### Frontend

List the routes and feature-folder components that expose the behavior; see [module boundaries](module-boundaries.md#frontend-layout).

### Data flow

Describe the request and persistence flow, including any worker or queue involvement, at a level complementary to [`../03-architecture/overview.md`](../03-architecture/overview.md).

### Audit

State which actions are audited and where the audit record lives.

### Acceptance criteria

List verifiable criteria, each with a stable `AC-` identifier, and link each to its source requirement.

### Limitations

Record current, accepted limitations and link to [`known-issues.md`](../11-project-tracking/known-issues.md). Never present a planned behavior as implemented.

### Source map

Point to the authoritative artifacts for contracts, validation, schema, and permission matrix, following the [source-of-truth map](../00-project/source-of-truth.md).

## Linking requirements and acceptance criteria

[`../02-requirements/`](../02-requirements/README.md) owns functional requirements (`FR-` identifiers) and verifiable acceptance criteria. A specification references the `FR-` identifiers it satisfies and restates each criterion as an `AC-` identifier with a link back to its source. Requirements stay implementation-independent; the specification supplies the implementation-facing detail. Verification expectations live in [`../07-testing-and-quality/`](../07-testing-and-quality/README.md).

## Mapping features to code

| Concern                  | Location                                                                |
| ------------------------ | ----------------------------------------------------------------------- |
| Backend feature          | `apps/api/src/modules/<feature>` with a controller, service, and module |
| Frontend feature         | `apps/web/src/features/<feature>`                                       |
| Routes                   | thin App Router wrappers in `apps/web/src/app`                          |
| Contracts and validation | `packages/contracts` and `packages/validation`                          |
| Persistence              | `@orbitcrm/database` (Prisma schema and generated client)               |
| Async work               | `apps/worker` jobs and queues, where the feature requires them          |

The folder names use the feature's code name, which may differ from its display name; for example F-03 is implemented under `apps/api/src/modules/leads`. Dependency directions, shared infrastructure, and forbidden couplings are defined in [module boundaries](module-boundaries.md) and the [architecture overview](../03-architecture/overview.md).

## Ownership

Each specification has one owner in Engineering, recorded in the document metadata. The owner keeps the specification in step with the implementation: a behavior change updates the specification, its acceptance criteria, and any affected documentation in the same change. Cross-feature rules belong in [`../02-requirements/`](../02-requirements/README.md) or an ADR, not in a single feature specification.

## Definition of done

A feature is done when:

- [ ] Its specification covers every section of the [template](#feature-specification-template).
- [ ] Each `FR-` reference resolves to a requirement and each `AC-` criterion is traceable and verified.
- [ ] Backend, frontend, contracts, and data changes follow [module boundaries](module-boundaries.md).
- [ ] Authorization, tenancy, and audit behavior follow the linked security and data documentation.
- [ ] Comments and documentation changed with behavior, per [coding standards §10](coding-standards.md#10-definition-of-done).
- [ ] Tests and quality gates pass; see [`../07-testing-and-quality/`](../07-testing-and-quality/README.md).
- [ ] The blueprint status, `status.md`, and `known-issues.md` are updated to reflect the delivered state.
