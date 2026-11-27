# Test strategy

| Field        | Value                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                          |
| Owner        | Engineering                                                                                                                                                                                       |
| Last updated | 2026-11-20                                                                                                                                                                                        |
| Related      | [Coverage](coverage.md), [Quality gates](quality-gates.md), [Acceptance criteria](../02-requirements/acceptance-criteria.md), [Coding standards](../06-engineering-standards/coding-standards.md) |

## Scope and current state

Automated tests run in `apps/api` only, using Jest 30 with the `ts-jest` transform. The suite
contains 15 `*.spec.ts` files and 105 tests. No other workspace has a test script: there are no
frontend, worker, or shared-package tests, and no end-to-end runner exists in the monorepo. There
is no `test:e2e` script or Turbo task; the former placeholder was removed because it was never
wired to a suite.

The Jest configuration lives in [`apps/api/package.json`](../../apps/api/package.json). It sets
`rootDir` to `src`, matches `.*\.spec\.ts$`, uses the Node test environment, and loads
[`apps/api/src/test/setup.ts`](../../apps/api/src/test/setup.ts) through `setupFilesAfterEnv`.

## Test levels

Two levels are implemented, both in the API process:

- **Unit tests** instantiate a service or helper directly and replace its collaborators with Jest
  mocks. They assert returned values, thrown errors, and interactions with mocked dependencies.
  Most of the auth suite is at this level.
- **Contract tests** exercise pure exported contracts and rules, such as the CRM permission map,
  the role matrix, role-change precedence, and cookie serialization. They call the real function
  with representative inputs and compare the result; they do not start a server.

No integration or end-to-end level is implemented. Controller spec files call controller methods
with mocked request and response objects; they do not issue HTTP requests over a network.

## Test environment

[`setup.ts`](../../apps/api/src/test/setup.ts) mocks Nest decorators and infrastructure-facing
exports before each spec file runs. `@nestjs/common` decorators become identity functions and
exception classes become plain `Error` subclasses; `ConfigService`, `Reflector`, and `APP_GUARD`
from `@nestjs/config` and `@nestjs/core` are stubbed. Services therefore run without a Nest
application context, without dependency injection, and without a database or Redis connection.
There is no test database, no Docker service, and no Redis instance in the test path. Any
persistence dependency is supplied as a Jest mock inside the spec file.

## Layout by area

| Area                        | Files | Tests | Spec files                                                                                                                                                                                                                                                                                                |
| --------------------------- | ----- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication              | 7     | 63    | `modules/auth/auth.service.spec.ts`, `modules/auth/auth.controller.spec.ts`, `modules/auth/account.service.spec.ts`, `modules/auth/session.service.spec.ts`, `modules/auth/oauth-transaction.service.spec.ts`, `modules/auth/password.service.spec.ts`, `modules/auth/google/google-oauth.client.spec.ts` |
| Authorization and contracts | 4     | 22    | `common/authorization/crm.contract.spec.ts`, `common/authorization/roles.contract.spec.ts`, `common/authorization/role-ceiling.spec.ts`, `common/authorization/guards/permissions.guard.spec.ts`                                                                                                          |
| Tenancy and data scoping    | 2     | 7     | `infrastructure/database/workspace-scope.spec.ts`, `common/tenancy/workspace-relation-checks.spec.ts`                                                                                                                                                                                                     |
| HTTP cookies                | 1     | 4     | `common/http/cookies.spec.ts`                                                                                                                                                                                                                                                                             |
| Account controller          | 1     | 6     | `modules/account/account.controller.spec.ts`                                                                                                                                                                                                                                                              |

Paths are relative to `apps/api/src`. The auth group covers password registration and login,
scrypt hashing, session creation and selection, OAuth transaction validation, Google identity
handling, and account profile and preference operations. The authorization group covers the
permission matrix, role ceiling, and fail-closed guard behavior. The tenancy group covers the
workspace scope helper and cross-entity relation checks. The cookie and controller groups cover
cookie attributes and account route responses.

## Naming conventions

Spec files use the `*.spec.ts` suffix and a `describe`/`it` structure, following
[ORB-ENG-STD-002](../06-engineering-standards/coding-standards.md). Test names are descriptive
statements of observable behavior, written in professional English and present tense, for example
"rejects a mismatched state before exchanging the authorization code". They name the condition and
the outcome rather than the implementation call. Comments are added only when the scenario, a
security assumption, or the test setup is not obvious; a comment never restates the assertion.
Per that standard, tests verify behavior independently of comments and are never replaced by
comments.

## Acceptance criteria and traceability

Acceptance criteria are owned outside this category. Global cross-feature criteria live in
[`../02-requirements/acceptance-criteria.md`](../02-requirements/acceptance-criteria.md); per-feature
criteria live in the owning specification under [`../09-features/`](../09-features/README.md).
Each criterion carries a stable `AC-` identifier and a trace line to a functional requirement. The
feature specifications name the existing test file that demonstrates each implemented criterion,
which is the link between an `AC-` ID and a spec file.

| Criterion range                                                   | Owning specification                                             | Demonstrated by                                                                                                                               |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `AC-F01-01` to `AC-F01-12`                                        | [Authentication](../09-features/authentication.md)               | Auth service, controller, session, password, OAuth transaction, Google client, account service, account controller, and cookie specs          |
| `AC-F02-03`, `AC-F02-04`, `AC-F02-06` to `AC-F02-09`, `AC-F02-12` | [Workspace management](../09-features/workspace-management.md)   | `permissions.guard.spec.ts`, `role-ceiling.spec.ts`, `roles.contract.spec.ts`, `workspace-scope.spec.ts`, `workspace-relation-checks.spec.ts` |
| `AC-F03-01` to `AC-F03-07`                                        | [Lead management](../09-features/lead-management.md)             | `crm.contract.spec.ts` establishes permissions and validation only; no service-level lead tests                                               |
| `AC-F04-01` to `AC-F04-07`                                        | [Deal management](../09-features/deal-management.md)             | No direct tests; by-stage reporting is documented as untested                                                                                 |
| `AC-F05-01` to `AC-F05-04`                                        | [Task management](../09-features/task-management.md)             | `workspace-scope.spec.ts` and `workspace-relation-checks.spec.ts` cover the generic helpers only                                              |
| `AC-G-01` to `AC-G-04`                                            | [Acceptance criteria](../02-requirements/acceptance-criteria.md) | Tenancy and guard specs cover isolation and fail-closed checks; audit-event coverage is partial                                               |

## Coverage limits

The suite does not directly test the workspace, invitation, lead, deal, pipeline, task, or import
services, nor their controllers. Task status updates have no `completedAt` assertion, and deal
reporting has no `by-stage` test. No criterion that depends on an end-to-end flow is fully verified
by the suite; such criteria remain target criteria until an end-to-end runner and the missing
service tests exist. Test execution is described in [quality gates](quality-gates.md), and the
absence of coverage enforcement is recorded in [coverage](coverage.md).
