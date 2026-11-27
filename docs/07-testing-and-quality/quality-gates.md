# Quality gates

| Field        | Value                                                                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                         |
| Owner        | Engineering                                                                                                                                                      |
| Last updated | 2026-11-20                                                                                                                                                       |
| Related      | [Test strategy](strategy.md), [Coverage](coverage.md), [CI workflow](../../.github/workflows/ci.yml), [Change workflow](../06-engineering-standards/workflow.md) |

## Pipeline

The only automated pipeline is the `CI` workflow in
[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). It defines two jobs, both running on
`ubuntu-latest`: `quality`, named "Format, lint, typecheck, test, build", and `migrations`, named
"Validate migrations on a clean database". Deployment and environment promotion are described in
[CI/CD](../08-operations/ci-cd.md) and are not part of either job.

### Triggers and concurrency

- `push` to `main`.
- `pull_request` for all pull requests, with no path filters or branch restrictions.
- Concurrency group `ci-${{ github.ref }}` with `cancel-in-progress: true`, so a newer run for the
  same ref cancels an earlier one.

### `quality` job steps

| Order | Step                             | Effect                                                                                       |
| ----- | -------------------------------- | -------------------------------------------------------------------------------------------- |
| 1     | `actions/checkout@v4`            | Checks out the repository at the triggering ref                                              |
| 2     | `pnpm/action-setup@v4`           | Installs the pnpm version pinned by `packageManager` in [`package.json`](../../package.json) |
| 3     | `actions/setup-node@v4`          | Installs Node 26 and enables the pnpm dependency cache                                       |
| 4     | `pnpm install --frozen-lockfile` | Installs dependencies and fails if the lockfile is out of date                               |
| 5     | `pnpm format:check`              | Checks formatting with Prettier across the repository                                        |
| 6     | `pnpm lint`                      | Runs ESLint across the monorepo                                                              |
| 7     | `pnpm typecheck`                 | Runs TypeScript checking across the monorepo                                                 |
| 8     | `pnpm test`                      | Runs the test tasks across the monorepo                                                      |
| 9     | `pnpm build`                     | Builds every workspace                                                                       |
| 10    | `pnpm audit --audit-level=high`  | Reports high-severity dependency advisories; non-blocking (`continue-on-error: true`)        |

### `migrations` job steps

This job runs against an empty PostgreSQL 17 database supplied as a service container, so every
migration must apply cleanly from scratch.

| Order | Step                                                          | Effect                                                                                                          |
| ----- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1     | `actions/checkout@v4`                                         | Checks out the repository at the triggering ref                                                                 |
| 2     | `pnpm/action-setup@v4`                                        | Installs the pnpm version pinned by `packageManager` in [`package.json`](../../package.json)                    |
| 3     | `actions/setup-node@v4`                                       | Installs Node 26 and enables the pnpm dependency cache                                                          |
| 4     | `pnpm install --frozen-lockfile`                              | Installs dependencies and fails if the lockfile is out of date                                                  |
| 5     | `pnpm --filter @orbitcrm/database exec prisma validate`       | Validates the Prisma schema and migration configuration                                                         |
| 6     | `pnpm --filter @orbitcrm/database exec prisma migrate deploy` | Applies every migration to the empty database, with `DATABASE_URL` pointing at the PostgreSQL service container |

## What each gate enforces

The format, lint, typecheck, test, build, schema-validation, and migration-apply steps are all
required: a failure in any of them stops its job and marks the run as failed. The audit step is
reporting-only: `continue-on-error: true` means it records high-severity advisories without failing
the run.

- **Install integrity.** `pnpm install --frozen-lockfile` rejects a lockfile that does not match
  the manifests, preventing undeclared or drifting dependency versions from entering a build.
- **Format check.** The root `pnpm format:check` runs `prettier --check .`, so unformatted files
  fail the `quality` job.
- **Lint.** The root `pnpm lint` runs `turbo run lint`; the API workspace runs
  `eslint src --max-warnings 0`, so any warning fails the gate, not just errors. Turbo runs lint
  after upstream builds through `dependsOn: ["^build"]` in [`turbo.json`](../../turbo.json).
- **Typecheck.** The root `pnpm typecheck` runs `turbo run typecheck`; the API workspace runs
  `tsc --noEmit -p tsconfig.json`, enforcing strict TypeScript checking without emitting files.
  Turbo orders typecheck after upstream builds.
- **Tests.** The root `pnpm test` runs `turbo run test`; the API workspace runs
  `jest --passWithNoTests`. Jest executes the specs described in the [test strategy](strategy.md).
  The `--passWithNoTests` flag means a workspace with no specs does not fail the gate. Turbo
  orders tests after upstream builds and declares `coverage/**` as an output, but no coverage is
  collected in CI; see [coverage](coverage.md).
- **Build.** The root `pnpm build` runs `turbo run build`. Turbo runs each workspace's `build`
  script after its dependencies: `nest build` for the API and worker, `next build` for the web
  app, and `tsc -b` for the shared packages, with Prisma generation in the database package. No
  Vite build is configured today. Turbo caches `dist/**`, `.next/**`, and not `.next/cache/**`.
  A compile or bundling failure fails the gate.
- **Dependency audit (reporting-only).** `pnpm audit --audit-level=high` runs after the gates in
  the `quality` job with `continue-on-error: true`. A transitive high-severity advisory remains,
  so the step reports the finding but does not fail the run; it is not a merge gate.
- **Migration validation.** In the `migrations` job, `prisma validate` checks the schema and
  `prisma migrate deploy` applies every committed migration to an empty PostgreSQL database. This
  catches schema drift and migrations that fail on a clean database; the applied order is recorded
  in [migrations](../04-data-and-api/migrations.md).

The `quality` job runs no service containers; its tests do not require PostgreSQL or Redis, as
described in the [test strategy](strategy.md). The separate `migrations` job does define a
PostgreSQL 17 service container with a health check, and sets `DATABASE_URL` so migrations are
applied to an empty database.

## Gates not present today

The following checks do not run in CI. Their absence is a description of the current pipeline, not
a proposal or an approved change to tooling:

- **End-to-end tests.** There is no e2e suite, runner, or CI step. The former `test:e2e` script was
  removed from the root manifest and Turbo configuration because it was never wired to a suite;
  see the [test strategy](strategy.md).
- **Coverage thresholds.** No `coverageThreshold` is configured and no report is produced in CI;
  any numbers in [coverage](coverage.md) are labeled draft and are not enforced.
- **Artifacts and deploy.** No job uploads build artifacts and no job has a publish or deploy step;
  see [CI/CD](../08-operations/ci-cd.md).

## Definition of done

A change is ready for review and merge when every applicable item holds:

- [ ] The code review requirements and the code definition of done in
      [coding standards](../06-engineering-standards/coding-standards.md) are satisfied.
- [ ] Behavior is verified by tests, not by comments, following the
      [test strategy](strategy.md) and ORB-ENG-STD-002.
- [ ] Format check, lint, typecheck, test, build, and migration validation pass locally and in CI,
      as defined above and in the [change workflow](../06-engineering-standards/workflow.md).
- [ ] Documentation and source-code comments change in the same change as the behavior they
      describe, according to the
      [documentation standards](../06-engineering-standards/documentation-standards.md).
- [ ] Acceptance criteria affected by the change are identified in
      [acceptance criteria](../02-requirements/acceptance-criteria.md) and the owning feature
      specification, and their verification limits are stated honestly.
- [ ] Any step listed under "Gates not present today" that the change depends on is performed
      manually and its result is recorded in the pull request.
