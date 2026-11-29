# Feature Blueprint

| Field        | Value                                                                                                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                        |
| Owner        | Engineering                                                                                                                                                                                                     |
| Last updated | 2026-11-20                                                                                                                                                                                                      |
| Related      | [Vision](vision.md), [Feature-driven development](../06-engineering-standards/feature-driven-development.md), [Roadmap](../11-project-tracking/roadmap.md), [Source of truth](../00-project/source-of-truth.md) |

## Purpose

This blueprint is the anchor for feature-driven development in OrbitCRM. It indexes each feature, its purpose, its present status, and the specification that owns its behavior.

The status column is a short index, not the authoritative delivery record. Detailed behavior lives in the linked specifications; current delivery state lives in [`status.md`](../11-project-tracking/status.md), and accepted limitations in [`known-issues.md`](../11-project-tracking/known-issues.md).

## Features

| Feature ID | Name                 | Purpose                                                                   | Current status                                                                                                                                 | Specification                                                  |
| ---------- | -------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| F-01       | Authentication       | Sign users in and maintain an authenticated session and active workspace. | Implemented: password and Google sign-in, reset/verification links, account linking, TOTP MFA, session hardening, and account export/deletion. | [authentication](../09-features/authentication.md)             |
| F-02       | Workspace Management | Create and administer workspaces, memberships, and invitations.           | Implemented: members and invitations. No database constraint on pending invitations.                                                           | [workspace-management](../09-features/workspace-management.md) |
| F-03       | Lead Management      | Capture, organize, and import sales leads.                                | CRUD and import implemented. Lead conversion rules are not implemented.                                                                        | [lead-management](../09-features/lead-management.md)           |
| F-04       | Deal Management      | Track deals through a pipeline and report totals by stage.                | CRUD and by-stage totals implemented. No deal stage transitions.                                                                               | [deal-management](../09-features/deal-management.md)           |
| F-05       | Task Management      | Assign and complete follow-up tasks.                                      | CRUD with `completedAt` implemented. No task detail or delete UI.                                                                              | [task-management](../09-features/task-management.md)           |

## Shared foundations

Foundations are not features. They are owned by the named documentation, which is authoritative for each area.

| ID    | Foundation                  | Documentation                                                                      |
| ----- | --------------------------- | ---------------------------------------------------------------------------------- |
| SH-01 | Engineering foundations     | [`docs/06-engineering-standards/`](../06-engineering-standards/README.md)          |
| SH-02 | Data-driven engineering     | [`docs/04-data-and-api/model.md`](../04-data-and-api/model.md)                     |
| SH-03 | Role/resource authorization | [`docs/05-security/authorization-model.md`](../05-security/authorization-model.md) |

## Process

Features are delivered through the [feature-driven development process](../06-engineering-standards/feature-driven-development.md). The order of work is maintained in the [roadmap](../11-project-tracking/roadmap.md); this blueprint does not assign dates or priorities.
