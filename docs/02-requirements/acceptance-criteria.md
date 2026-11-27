# Acceptance criteria

| Field        | Value                                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                               |
| Owner        | Engineering                                                                                                                                                                                                            |
| Last updated | 2026-11-20                                                                                                                                                                                                             |
| Related      | [Test strategy](../07-testing-and-quality/strategy.md), [Quality gates](../07-testing-and-quality/quality-gates.md), [Functional requirements](functional.md), [Feature blueprint](../01-product/feature-blueprint.md) |

## Conventions

Acceptance criteria describe observable behavior, not implementation. A criterion must be
testable, state a single outcome, and trace to a functional requirement ID and to the section of
the owning feature specification that defines the rule.

- Use Given/When/Then form: Given establishes the preconditions, When is the action, Then is the
  observable result.
- State outcomes that a caller or an observer can verify, such as a returned record, a rejection,
  or a stored audit event. Avoid implementation detail such as internal service calls.
- Cover the happy path and the named negative cases defined by the owning specification; do not
  restate the full rule set in this category.
- Reference the stable requirement ID, for example `FR-F05-03`, and name the specification section
  that owns the rule.
- Use present tense for current behavior. Mark a criterion as a target when the behavior is
  planned but not implemented.
- Keep cross-feature criteria here; keep per-feature criteria in the feature specifications.

## Criterion format

A criterion uses the following shape, with the traceability line immediately after the outcome:

```text
### AC-<scope>-<NN> — <short name>

- Given <preconditions>
- When <action>
- Then <observable outcome>

Trace: <FR ID> — <owning specification>, <section name>
```

Example for an implemented rule:

- **Given** a task in the active workspace has status `OPEN`.
- **When** a user updates that task to status `DONE`.
- **Then** the returned task has status `DONE` and a non-null `completedAt` timestamp.

Trace: `FR-F05-03` — [task management](../09-features/task-management.md), task updates.

## Global cross-feature acceptance criteria

These criteria apply to every feature area. They set the shared bar that per-feature criteria
inherit; they do not replace the detailed cases in the feature specifications.

### AC-G-01 — Tenant isolation

- **Given** two workspaces, each containing a record, and a session whose active workspace is the
  first one.
- **When** the caller requests the record belonging to the second workspace by its identifier,
  including through a caller-supplied workspace filter.
- **Then** no data from the second workspace is returned, a not-found or forbidden outcome is
  produced, and no write to the second workspace occurs.

Trace: `FR-X-01` — [tenant isolation](../10-decisions/0002-tenant-isolation.md), decision.

### AC-G-02 — Fail-closed permission checks

- **Given** a session whose role lacks the permission required by an action, or a handler with no
  declared permission.
- **When** the caller invokes that action.
- **Then** the request is denied with a forbidden outcome, and the protected operation is not
  performed.

Trace: `FR-X-02` — [authorization model](../05-security/authorization-model.md), permission
enforcement.

### AC-G-03 — Validation rejection

- **Given** a request whose payload fails the declared validation rules.
- **When** the caller submits that request.
- **Then** the request is rejected with a client error, and no partial record or side effect is
  persisted.

Trace: `FR-X-03` — [functional requirements](functional.md), cross-feature requirements.

### AC-G-04 — Audit event on mutations

- **Given** an authorized caller and a mutation within a workspace.
- **When** the mutation completes.
- **Then** an audit event is observable with the actor, workspace, action and resource of the
  mutation.

Trace: `FR-X-04` — [functional requirements](functional.md), cross-feature requirements. This is
a cross-feature convention and is only partially met: audit events are currently emitted for task,
team, activity, custom-field and duplicate mutations, not for authentication, workspace, lead or
deal mutations. Extending emission to the remaining mutations is target behavior.

## Where per-feature acceptance criteria live

Per-feature criteria, including field-level rules, edge cases and negative cases, live in the
owning specification. This document contains no duplicates of them.

| Feature                                  | Owning specification                                           | Requirement IDs         |
| ---------------------------------------- | -------------------------------------------------------------- | ----------------------- |
| F-01 Authentication and account          | [Authentication](../09-features/authentication.md)             | `FR-F01-01`–`FR-F01-08` |
| F-02 Workspace and membership management | [Workspace management](../09-features/workspace-management.md) | `FR-F02-01`–`FR-F02-11` |
| F-03 Lead management                     | [Lead management](../09-features/lead-management.md)           | `FR-F03-01`–`FR-F03-06` |
| F-04 Deal management                     | [Deal management](../09-features/deal-management.md)           | `FR-F04-01`–`FR-F04-06` |
| F-05 Task management                     | [Task management](../09-features/task-management.md)           | `FR-F05-01`–`FR-F05-03` |

## Verification limits

Current verification is limited to unit and contract tests in `apps/api`, executed with Jest.
There is no end-to-end runner in any workspace, and no coverage threshold gates a build. Cross-
workspace isolation tests are planned rather than complete, so tenant isolation is claimed only
where the scoping helper, the retained application checks and their tests cover an operation.

See the [test strategy](../07-testing-and-quality/strategy.md) for the intended test levels and
the [quality gates](../07-testing-and-quality/quality-gates.md) for the checks actually enforced.
Per-feature criteria that depend on an end-to-end flow or a coverage gate are target criteria until
those limits are closed.
