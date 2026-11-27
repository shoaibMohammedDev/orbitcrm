# Task Management

| Field        | Value                                                                                                                                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                                                                                                               |
| Owner        | Engineering                                                                                                                                                                                                                                                                                                            |
| Last updated | 2026-11-20                                                                                                                                                                                                                                                                                                             |
| Feature ID   | F-05                                                                                                                                                                                                                                                                                                                   |
| Related      | [Feature blueprint](../01-product/feature-blueprint.md), [Functional requirements](../02-requirements/functional.md), [Authorization model](../05-security/authorization-model.md), [Data model](../04-data-and-api/model.md), [Feature-driven development](../06-engineering-standards/feature-driven-development.md) |

## Overview and goals

Task Management is the operations feature for tracking follow-up work in the active workspace. It
lets a user create a task, list the workspace's tasks, and move a task through a simple lifecycle.
The goal is a lightweight, workspace-scoped to-do list integrated with the same authorization,
tenancy, validation, and audit foundations as the CRM features. F-05 is one feature in the
[inventory](../01-product/feature-blueprint.md); its behavior is owned by this specification and
its requirements by [functional.md](../02-requirements/functional.md).

## Scope

In scope: listing tasks in the active workspace; creating a task with a title, priority, optional
description, optional due date, and optional assignee; and updating task fields including status.
Out of scope: a task detail or get-by-id endpoint, deletion, assignee and due-date pickers in the
UI, enforced status-transition rules, comments, subtasks, reminders, and recurrence. Cross-feature
controls (workspace scoping, fail-closed permissions, validation, audit) are defined in
[functional.md](../02-requirements/functional.md) and are not restated here.

## User stories and workflows

- As a member with `tasks:create`, I can add a task by giving it a title and priority.
- As a member with `tasks:read`, I can see all tasks in the active workspace.
- As a member with `tasks:update`, I can change a task's status, priority, title, description, due
  date, or assignee.

Happy path: create a task (defaults to `TODO`, `MEDIUM`), set it to `IN_PROGRESS` while working,
then set it to `DONE`, which stamps `completedAt`. Alternate path: a `DONE` task is reopened to
`TODO` (or to `IN_PROGRESS`); `completedAt` is cleared to `null`, so a reopened task has no
completion time. The API does not enforce transitions: any status accepted by validation can be
written on update. The diagram below is therefore descriptive, not a transition guard.

```mermaid
stateDiagram-v2
    [*] --> TODO
    TODO --> IN_PROGRESS : start work
    IN_PROGRESS --> DONE : complete
    TODO --> DONE : complete directly
    DONE --> TODO : reopen
    DONE --> IN_PROGRESS : reopen to in progress
    IN_PROGRESS --> TODO : reset
```

## Business rules

- Status is one of `TODO`, `IN_PROGRESS`, `DONE`; priority is one of `LOW`, `MEDIUM`, `HIGH`.
- A new task defaults to status `TODO` and priority `MEDIUM` (schema defaults and the service's
  explicit priority default). `description`, `dueAt`, and `assigneeId` default to `null`.
- `title` is trimmed and must be 1–200 characters; `description` is at most 4,000 characters;
  `dueAt` is an ISO datetime string.
- `completedAt` is stamped with the current time when status becomes `DONE` and cleared to `null`
  for any other status. This is applied only when `status` is present in an update; updates that
  omit `status` leave `completedAt` unchanged. Reopening a task removes its completion time.
- An assignee, when supplied, must resolve to a `User` with a membership in the active workspace;
  the check runs through `WorkspaceRelationChecks` with the `user` relation on create and update.
  A missing or out-of-workspace assignee is rejected with `NotFoundException` (404).
- All reads and writes are workspace-scoped: `scopedWhere` injects the trusted workspace id into
  reads and update lookups, and `scopedCreate` injects it into create data. A caller cannot supply
  a workspace id that overrides the active one.

## Entities and data

The [data model](../04-data-and-api/model.md) is the authoritative entity reference; the Prisma
schema is the source of truth. The feature uses one tenant-owned entity, `Task`, with a direct
`workspaceId` and indexes on `(workspaceId, status)` and `(workspaceId, dueAt)`.

- `Task`: `id`, `workspaceId`, `title`, `description?`, `status`, `priority`, `dueAt?`,
  `completedAt?`, `assigneeId?`, `createdById`, and timestamps. It cascades from its workspace
  and creator; the assignee relation is `ON DELETE SET NULL`, so a deleted user leaves historical
  tasks intact.
- `User` (assignee): related to `Task` through the optional `assigneeId`. The assignee must be a
  member of the active workspace at write time. `createdBy` is a separate required relation to the
  creating user.

## Authorization slice

Access is governed by the [authorization model](../05-security/authorization-model.md); the
permission matrix there is authoritative and is not duplicated in this specification. The feature
uses three workspace-scoped permissions from the `OPS_READ` and `OPS_WRITE` groups:

- `tasks:read` — `GET /tasks`; held by all five roles, including `VIEWER`.
- `tasks:create` — `POST /tasks`; held by `OWNER`, `ADMIN`, `SALES_MANAGER`, and `SALES_REP`.
- `tasks:update` — `PATCH /tasks/:id`; held by the same four roles, not by `VIEWER`.

`TasksController` pairs `SessionAuthGuard` with a fail-closed `PermissionsGuard` and
`@RequirePermissions(...)`. The workspace context and permission come from the same session
membership. The web page uses a coarse `canManage = role !== "VIEWER"` flag to hide controls; this
is a display hint only, and the server remains the enforcement authority.

## API endpoints

`packages/contracts` is the authoritative contract source; conventions are in
[api.md](../04-data-and-api/api.md). All routes are mounted under `/tasks`.

| Method | Path         | Permission     | Purpose                                               |
| ------ | ------------ | -------------- | ----------------------------------------------------- |
| GET    | `/tasks`     | `tasks:read`   | List all tasks in the active workspace, newest first. |
| POST   | `/tasks`     | `tasks:create` | Create a task in the active workspace.                |
| PATCH  | `/tasks/:id` | `tasks:update` | Update task fields, including status.                 |

There is no `GET /tasks/:id` detail endpoint and no `DELETE /tasks/:id` endpoint. A task is read
only as part of the list, and deletion is not available through the API.

## Frontend

The route `apps/web/src/app/(app)/tasks/page.tsx` is a thin wrapper that renders `TasksPage` from
`apps/web/src/features/tasks/components/tasks-page.tsx`. The page uses live `fetch` calls with
`credentials: "include"` against `GET /tasks`, `POST /tasks`, and `PATCH /tasks/:id`. The create form
collects only a title and a priority; there is no assignee or due-date input. The task table shows
title, priority, and status; for managers the status cell is a `<select>` built from `TASK_STATUSES`
that issues a `PATCH` with `{ status }`, while viewers see a read-only badge. There is no detail
view.

## Data flow

The request path through guards, workspace context, services, and persistence is described in
[data-flow.md](../03-architecture/data-flow.md). For tasks specifically: the controller validates
the body with `createTaskSchema` or `updateTaskSchema` (returning `400` on failure), then calls
`TasksService` with the active workspace id and the session user id. The service checks any
assignee reference, performs the workspace-scoped Prisma write, emits an audit event, and maps the
record to a `TaskDto`. Error responses for validation, scope, and missing references follow the
shared REST conventions in [api.md](../04-data-and-api/api.md). No worker or queue is involved.

## Observability and audit

`TasksService` emits audit events through `AuditService` on both mutations: `task.created` after a
successful create and `task.updated` after a successful update. Each event carries the actor id,
workspace id, action, resource type `task`, and resource id, and is stored as an `AuditEvent` row
in the active workspace. Reads are not audited. Audit metadata redaction and retention are owned by
the platform, not by this feature.

## Acceptance criteria

Each criterion restates a requirement from [functional.md](../02-requirements/functional.md) and
references the verification that exists today.

| ID        | Criterion                                                                                                                                                                   | Source                                        | Verification                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| AC-F05-01 | A user with `tasks:read` lists only tasks in the active workspace, newest first, and a caller-supplied workspace id cannot widen the result.                                | [FR-F05-01](../02-requirements/functional.md) | `workspace-scope.spec.ts` covers `scopedWhere`; no task-specific list test.                                                 |
| AC-F05-02 | A user with `tasks:create` creates a task with title, optional fields, and defaults (`TODO`, `MEDIUM`); a supplied assignee must be an active-workspace member.             | [FR-F05-02](../02-requirements/functional.md) | `workspace-relation-checks.spec.ts` covers the generic relation-check mechanism; no dedicated assignee or task-create test. |
| AC-F05-03 | A user with `tasks:update` changes task fields; setting status `DONE` stamps `completedAt`, any other status clears it, and an assignee must be an active-workspace member. | [FR-F05-03](../02-requirements/functional.md) | No `tasks.service.spec.ts` or `tasks.controller.spec.ts`; no completedAt or assignee-validation test.                       |
| AC-F05-04 | Create and update emit `task.created` and `task.updated` audit events with actor, workspace, action, resource type, and resource id.                                        | [FR-X-04](../02-requirements/functional.md)   | No task-level assertion; audit emission is implemented in `TasksService`.                                                   |

## Current limitations

- There is no task detail (`GET /tasks/:id`) or delete (`DELETE /tasks/:id`) endpoint.
- The UI exposes only title and priority on create; assignee and due date can be set only through
  the API. There is no task detail view.
- Status transitions are not enforced by the API; any valid status may be written on update.
- There are no dedicated task unit or controller tests, no e2e coverage, and no tests for the
  `completedAt` rule or assignee validation.
- Limitations are tracked in [known-issues.md](../11-project-tracking/known-issues.md) and delivery
  state in [status.md](../11-project-tracking/status.md).

## Source map and related documents

Authoritative artifacts follow the
[source-of-truth map](../00-project/source-of-truth.md).

| Concern          | Source                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Backend feature  | `apps/api/src/modules/tasks` (`tasks.controller.ts`, `tasks.service.ts`, `tasks.module.ts`)                                |
| Frontend feature | `apps/web/src/features/tasks/components/tasks-page.tsx` and `apps/web/src/app/(app)/tasks/page.tsx`                        |
| Contracts        | `packages/contracts/src/platform.ts` (`TaskDto`, `CreateTaskInput`, `UpdateTaskInput`, `TASK_STATUSES`, `TASK_PRIORITIES`) |
| Validation       | `packages/validation/src/platform.ts` (`createTaskSchema`, `updateTaskSchema`)                                             |
| Persistence      | `packages/database/prisma/schema.prisma` (`model Task`)                                                                    |
| Authorization    | [authorization-model.md](../05-security/authorization-model.md) and `packages/contracts/src/workspace.ts`                  |

Related documents: [data model](../04-data-and-api/model.md),
[data flow](../03-architecture/data-flow.md), [REST conventions](../04-data-and-api/api.md),
[functional requirements](../02-requirements/functional.md), and
[feature-driven development](../06-engineering-standards/feature-driven-development.md).
