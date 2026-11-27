# Product Vision

| Field        | Value                                                                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Draft                                                                                                                                                                |
| Owner        | Engineering                                                                                                                                                          |
| Last updated | 2026-11-20                                                                                                                                                           |
| Related      | [Charter](../00-project/charter.md), [Feature blueprint](feature-blueprint.md), [Personas](personas.md), [Functional requirements](../02-requirements/functional.md) |

## Vision statement

OrbitCRM is a workspace-scoped, role-driven CRM for small sales teams. It brings lead capture, deal tracking, and task execution into one tenant-safe workspace so that every member sees the data their role permits and the team works from a shared pipeline.

This document states direction. Implemented behavior is indexed in the [feature blueprint](feature-blueprint.md) and recorded in [`status.md`](../11-project-tracking/status.md).

## Current position

The repository implements the monorepo foundation, the database schema, password and Google sign-in with database-backed sessions, workspace and invitation management, and the CRM modules with their contracts. The worker, vendor integrations, and several delivery mechanisms remain incomplete. The [feature blueprint](feature-blueprint.md) records what is present and what is missing for each feature.

## Goals

The statements below are target-state goals, not descriptions of shipped behavior. Each goal is paired with an honest note about the current implementation.

### Tenant-safe collaboration

Goal: every team works inside its own workspace, and no member can read or mutate another tenant's records.

Today: shared-schema tenancy uses a shared Prisma workspace-scoping helper and application checks, applied only to reviewed operations. PostgreSQL row-level security is not used; see [ADR 0002](../10-decisions/0002-tenant-isolation.md).

### Pipeline and deal visibility

Goal: a manager can see deals by stage, understand stage totals, and follow pipeline activity across the team.

Today: deal CRUD and by-stage totals exist. Deal stage transitions are not implemented.

### Task execution

Goal: a representative can capture follow-up work, assign it, and mark it complete, and a manager can see what is outstanding.

Today: task CRUD records a `completedAt` timestamp when a task is set to `DONE`. A task detail view and delete UI are not implemented.

### Extensibility

Goal: a workspace can adapt the CRM to its own process through custom fields and webhook-based integrations.

Today: custom field definitions and values, integration configuration, and webhook delivery records are modeled in the [data model](../04-data-and-api/model.md). Vendor-specific integrations are not implemented.

## Relationship to delivery

The [charter](../00-project/charter.md) fixes purpose, users, and qualitative success criteria. The [feature blueprint](feature-blueprint.md) anchors feature-driven development, and the [roadmap](../11-project-tracking/roadmap.md) orders the work. Goals here become requirements in [`docs/02-requirements/`](../02-requirements/README.md) and are verified against the quality expectations in [`docs/07-testing-and-quality/`](../07-testing-and-quality/README.md). No delivery dates are committed.
