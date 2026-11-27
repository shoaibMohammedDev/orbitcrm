# OrbitCRM Project Charter

| Field        | Value                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                 |
| Owner        | Engineering                                                                                                                              |
| Last updated | 2026-11-20                                                                                                                               |
| Related      | [Scope](scope.md), [Source of truth](source-of-truth.md), [Product vision](../01-product/vision.md), [Documentation index](../README.md) |

## Purpose

OrbitCRM is a multi-tenant customer relationship management (CRM) SaaS product for small and medium-sized software and technology companies. It gives a team one workspace in which to manage leads, deals, and tasks, with access governed by the member's role.

The monorepo foundation, shared packages, database schema, and the authentication and workspace foundation are implemented. CRM business modules are added incrementally. Current delivery state is recorded in [`status.md`](../11-project-tracking/status.md).

The product runs as a Next.js web app, a NestJS API, and a background worker over a shared PostgreSQL database. Setup and repository-wide commands are in the [root README](../../README.md).

## Target users

The product serves five workspace-scoped user types, named after the canonical application roles:

- **Workspace owners** hold ultimate administrative authority in a workspace, including workspace deletion and last-owner protections.
- **Workspace administrators** manage members, invitations, and workspace settings.
- **Sales managers** oversee the pipeline and team activity with broad CRM and operations access.
- **Sales representatives** work leads and deals day to day and record activities and tasks.
- **Viewers** have read-only access to workspace CRM and reporting data.

Personas, goals, and typical actions are in [`personas.md`](../01-product/personas.md). The legacy `MEMBER` database value is mapped to `VIEWER` at runtime and is never assigned by the application; see [ADR 0001](../10-decisions/0001-role-model.md).

## Product intent

The intended product is a workspace-scoped, role-driven CRM that:

- keeps each tenant's data separate from every other tenant's data;
- gives a team a shared view of leads, deals, and their sales pipeline;
- supports the day-to-day execution and tracking of follow-up tasks; and
- remains extensible through custom fields and webhook-based integrations.

The [product vision](../01-product/vision.md) separates the current implementation from target-state goals. The five in-scope features and their present status are indexed in the [feature blueprint](../01-product/feature-blueprint.md).

## Success criteria

Success is judged qualitatively. A release is considered useful when:

- a team can collaborate inside its own workspace without exposing data to other workspaces;
- a manager can see pipeline and deal information well enough to run a sales review;
- a representative can capture a lead, progress a deal, and record the next task in one place; and
- an administrator can add members and configure the workspace without engineering help.

These criteria are qualitative by design. The project has committed no numeric adoption or performance targets and no delivery dates; see the [roadmap](../11-project-tracking/roadmap.md).

## Governance

Documentation is organized by the owning category in [`docs/README.md`](../README.md). A fact has one authoritative home, and documents link rather than duplicate. The [source of truth map](source-of-truth.md) names that home for each concern.

- **Feature direction:** the [feature blueprint](../01-product/feature-blueprint.md) is the anchor for feature-driven development; per-feature behavior is specified under [`docs/09-features/`](../09-features/README.md).
- **Binding decisions:** architecture decisions are recorded as ADRs in [`docs/10-decisions/`](../10-decisions/README.md), not in product or architecture prose.
- **Repository guide:** the stack, structure, prerequisites, and commands are in the [root README](../../README.md).

### Decision records

Unresolved questions remain in [`pending-decisions.md`](../11-project-tracking/pending-decisions.md) until they are decided and recorded as ADRs.

### Change control

Changes to this charter follow the [documentation standards](../06-engineering-standards/documentation-standards.md). The [source of truth map](source-of-truth.md) defines how documentation and code artifacts are updated together.
