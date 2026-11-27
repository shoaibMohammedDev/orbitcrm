# Personas

| Field        | Value                                                                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                            |
| Owner        | Engineering                                                                                                                                                                                         |
| Last updated | 2026-11-20                                                                                                                                                                                          |
| Related      | [Vision](vision.md), [Feature blueprint](feature-blueprint.md), [Authorization model](../05-security/authorization-model.md), [Canonical role model (ADR 0001)](../10-decisions/0001-role-model.md) |

## Basis

These personas are derived from the five canonical workspace roles: `OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP`, and `VIEWER`. A user's role is scoped to a workspace, so the same person may hold different roles in different workspaces. The legacy `MEMBER` database value is mapped to `VIEWER` when read and is never assigned by the application; see [ADR 0001](../10-decisions/0001-role-model.md).

Permission summaries below are qualitative. The authoritative matrix is `ROLE_PERMISSIONS` in `packages/contracts/src/workspace.ts`, and its human-readable counterpart is the [authorization model](../05-security/authorization-model.md). This page does not reproduce either.

## Workspace owner (OWNER)

- **Goals:** retain control of the workspace and its membership; delegate administration without losing ultimate authority.
- **Typical actions:** configure the workspace, manage members and invitations, and delete the workspace when it is no longer needed.
- **Needs:** clear administrative boundaries, last-owner protection, and an audit trail of administrative actions.
- **Permission summary:** full access, including the permissions reserved to the owner such as workspace deletion. Owner grants remain subject to last-owner protection.

## Workspace administrator (ADMIN)

- **Goals:** keep the workspace running and its members provisioned without engineering help.
- **Typical actions:** update workspace settings, invite and manage members, and administer CRM configuration and platform data.
- **Needs:** member and invitation management, and access to the data needed to resolve team issues.
- **Permission summary:** broad read and write access across CRM, operations, and platform areas, including member and invitation management. Workspace deletion remains reserved to the owner.

## Sales manager (SALES_MANAGER)

- **Goals:** run the sales pipeline, keep the team focused, and report on progress.
- **Typical actions:** manage the pipeline, review deals and stage totals, work leads and deals, and manage members and invitations within the role hierarchy.
- **Needs:** consolidated pipeline and deal visibility, team activity data, and reports.
- **Permission summary:** broad CRM and operations access, with member and invitation management constrained by the role hierarchy.

## Sales representative (SALES_REP)

- **Goals:** convert new leads into opportunities and keep follow-up work current.
- **Typical actions:** create and update leads, companies, contacts, and deals; record activities and tasks; and read reports and custom field definitions.
- **Needs:** fast entry of customer data, a clear view of assigned work, and only the platform access required for the role.
- **Permission summary:** read access to CRM and operations data, create and update access to core CRM records, and limited read access to platform data. No workspace administration, member management, or platform write permissions.

## Viewer (VIEWER)

- **Goals:** follow progress without changing records.
- **Typical actions:** read workspace CRM records, activities, tasks, notifications, reports, teams, and custom field definitions.
- **Needs:** read-only visibility that cannot alter tenant data.
- **Permission summary:** read-only access across CRM and operations data and selected platform reads. No create, update, or administrative permissions.

## Permission reference

For the current permission grant per role, the role hierarchy, and the evaluation rules, use the [authorization model](../05-security/authorization-model.md). Code-level truth is `ROLE_PERMISSIONS` in `packages/contracts/src/workspace.ts`, as recorded in the [source of truth map](../00-project/source-of-truth.md).
