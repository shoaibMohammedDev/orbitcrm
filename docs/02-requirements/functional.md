# Functional requirements

| Field        | Value                                                                                                                                                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                                      |
| Owner        | Engineering                                                                                                                                                                                                                   |
| Last updated | 2026-11-20                                                                                                                                                                                                                    |
| Related      | [Feature blueprint](../01-product/feature-blueprint.md), [Acceptance criteria](acceptance-criteria.md), [Authentication spec](../09-features/authentication.md), [Authorization model](../05-security/authorization-model.md) |

## Scope and conventions

This category states cross-feature functional requirements and the current behavior of each FDD
feature area. Requirements are implementation-independent: field-level rules, edge cases and
per-feature acceptance criteria belong in the owning specification under
[`../09-features/`](../09-features/README.md). Present tense describes implemented behavior; a
"Current gap" note identifies behavior that is planned or absent.

IDs are stable: `FR-F<NN>-<NN>` for a feature requirement and `FR-X-<NN>` for a cross-feature
requirement. Each row links to the specification that owns the detailed rules.

## F-01 — Authentication and account

Implemented behavior covers password and Google sign-in, session cookies, active-workspace
selection, account profile and preferences, password change, and session listing and revocation.
Owning specification: [authentication](../09-features/authentication.md).

| ID        | Requirement                                                                                                                                                             | Owning spec                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| FR-F01-01 | A user can register with a name, email address and password and then sign in with those credentials.                                                                    | [Authentication](../09-features/authentication.md) |
| FR-F01-02 | A user can sign in with Google, and an authenticated user can link a Google identity to an existing account.                                                            | [Authentication](../09-features/authentication.md) |
| FR-F01-03 | A successful sign-in establishes a session carried by an HttpOnly cookie; the session expires and can be ended by sign-out.                                             | [Authentication](../09-features/authentication.md) |
| FR-F01-04 | A session has an active workspace: a user with one membership starts with it active, and a user with several memberships selects one explicitly from their memberships. | [Authentication](../09-features/authentication.md) |
| FR-F01-05 | A signed-in user can read and update their own profile name.                                                                                                            | [Authentication](../09-features/authentication.md) |
| FR-F01-06 | A signed-in user can read and update their own preferences for email notifications, locale and time zone.                                                               | [Authentication](../09-features/authentication.md) |
| FR-F01-07 | A signed-in user can change their password after supplying the current password.                                                                                        | [Authentication](../09-features/authentication.md) |
| FR-F01-08 | A signed-in user can list their active sessions and revoke an individual session.                                                                                       | [Authentication](../09-features/authentication.md) |

**Current gap:** Email verification for password-based accounts and password-reset request and
delivery are not implemented. Google sign-in accepts only identities that Google reports as
verified; this is not an application-level email-verification flow.

## F-02 — Workspace and membership management

Implemented behavior covers workspace lifecycle, membership administration and the invitation
lifecycle. Owning specification: [workspace management](../09-features/workspace-management.md).

| ID        | Requirement                                                                                                                               | Owning spec                                                    |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| FR-F02-01 | A user can create a workspace and becomes its Owner.                                                                                      | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-02 | A user can list the workspaces to which they belong.                                                                                      | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-03 | A user can read and update the current workspace.                                                                                         | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-04 | A user can delete the current workspace, but not when it is their only workspace.                                                         | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-05 | A user can list the members of the current workspace.                                                                                     | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-06 | An authorized member can change another member's role, subject to the role hierarchy and the last-owner protection.                       | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-07 | An authorized member can remove another member, subject to the role hierarchy and the last-owner protection.                              | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-08 | An authorized member can create an invitation for an email address at a role no higher than their own; the invite token is returned once. | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-09 | An authorized member can list invitations and cancel a pending invitation.                                                                | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-10 | A signed-in user can preview a pending, unexpired invitation by token.                                                                    | [Workspace management](../09-features/workspace-management.md) |
| FR-F02-11 | A signed-in user whose email matches the invitation can accept it and gains the invited membership.                                       | [Workspace management](../09-features/workspace-management.md) |

**Current protections:** A workspace retains at least one Owner, a user retains at least one
workspace, and pending-invite uniqueness per email and workspace is enforced in application code.
There is no database constraint for pending-invite uniqueness; the detailed rules are in the
[workspace management specification](../09-features/workspace-management.md).

## F-03 — Lead management

Implemented behavior covers lead retrieval and mutation plus CSV import preview and commit.
Owning specification: [lead management](../09-features/lead-management.md).

| ID        | Requirement                                                                                   | Owning spec                                          |
| --------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| FR-F03-01 | A user can list leads in the current workspace.                                               | [Lead management](../09-features/lead-management.md) |
| FR-F03-02 | A user can retrieve a single lead by identifier from the current workspace.                   | [Lead management](../09-features/lead-management.md) |
| FR-F03-03 | A user can create a lead in the current workspace.                                            | [Lead management](../09-features/lead-management.md) |
| FR-F03-04 | A user can update lead fields, including status.                                              | [Lead management](../09-features/lead-management.md) |
| FR-F03-05 | A user can preview a CSV import and see the parsed rows before committing.                    | [Lead management](../09-features/lead-management.md) |
| FR-F03-06 | A user can commit a CSV import; processed rows are created and per-row failures are reported. | [Lead management](../09-features/lead-management.md) |

**Current gap:** Lead conversion is not implemented. `CONVERTED` is only a value of the lead
status enumeration and is accepted as a status update; no conversion workflow or resulting deal
or contact is produced. CSV parsing supports simple comma-separated input, and the import rules are
specified in the [lead management specification](../09-features/lead-management.md).

## F-04 — Deal management

Implemented behavior covers deal retrieval and mutation, open-deal totals, and pipeline and stage
configuration. Owning specification: [deal management](../09-features/deal-management.md).

| ID        | Requirement                                                                                                                                                          | Owning spec                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| FR-F04-01 | A user can list deals in the current workspace.                                                                                                                      | [Deal management](../09-features/deal-management.md) |
| FR-F04-02 | A user can retrieve a single deal by identifier from the current workspace.                                                                                          | [Deal management](../09-features/deal-management.md) |
| FR-F04-03 | A user can create a deal; referenced company and stage must belong to the workspace, and the first configured stage is used when none is supplied.                   | [Deal management](../09-features/deal-management.md) |
| FR-F04-04 | A user can update deal fields, including amount, currency, stage and status.                                                                                         | [Deal management](../09-features/deal-management.md) |
| FR-F04-05 | A user can read open-deal totals bucketed by stage and currency using exact arithmetic and without currency conversion.                                              | [Deal management](../09-features/deal-management.md) |
| FR-F04-06 | A user can list pipelines, create a pipeline and reorder the existing stages of a pipeline; a default pipeline with standard stages is available for each workspace. | [Deal management](../09-features/deal-management.md) |

**Current gap:** Stage and status transition rules are not implemented. Any stage or status value
accepted by validation can be written on update; no transition guard exists. The detailed totals
and configuration rules are in the [deal management specification](../09-features/deal-management.md).

## F-05 — Task management

Implemented behavior covers task retrieval, creation and updates. Owning specification:
[task management](../09-features/task-management.md).

| ID        | Requirement                                                                                                                                                       | Owning spec                                          |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| FR-F05-01 | A user can list tasks in the current workspace.                                                                                                                   | [Task management](../09-features/task-management.md) |
| FR-F05-02 | A user can create a task in the current workspace; an assignee must be a member of that workspace.                                                                | [Task management](../09-features/task-management.md) |
| FR-F05-03 | A user can update a task; an assignee must be a member of the workspace, `completedAt` is set when status becomes `DONE`, and it is cleared for any other status. | [Task management](../09-features/task-management.md) |

## Cross-feature

These requirements apply to every operation across the features above. Implementation-level
controls are described in the [authorization model](../05-security/authorization-model.md) and the
[tenant isolation decision](../10-decisions/0002-tenant-isolation.md).

| ID      | Requirement                                                                                                                | Owning reference                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| FR-X-01 | Every read and mutation is scoped to the active workspace, and a caller cannot supply a workspace scope that overrides it. | [Tenant isolation](../10-decisions/0002-tenant-isolation.md) |
| FR-X-02 | Permission checks are fail-closed: an action without a declared permission, or with an unmet permission, is denied.        | [Authorization model](../05-security/authorization-model.md) |
| FR-X-03 | Input is validated before it is applied, and malformed input is rejected rather than partially written.                    | [Acceptance criteria](acceptance-criteria.md)                |
| FR-X-04 | Mutations emit an audit event carrying actor, workspace, action and resource.                                              | [Acceptance criteria](acceptance-criteria.md)                |
| FR-X-05 | Search returns only entities in the active workspace that the caller may read.                                             | [Acceptance criteria](acceptance-criteria.md)                |
| FR-X-06 | Reports operate only on data in the active workspace and are available only to callers with report-read permission.        | [Acceptance criteria](acceptance-criteria.md)                |

FR-X-04 is a cross-feature convention rather than a completed state: audit emission currently
exists for task, team, activity, custom-field and duplicate mutations, but not yet for
authentication, workspace, lead or deal mutations. Verification expectations for all cross-feature
requirements are in [acceptance criteria](acceptance-criteria.md).
