# CI/CD

| Field        | Value                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status       | Accepted                                                                                                                                                                                         |
| Owner        | Engineering                                                                                                                                                                                      |
| Last updated | 2026-11-20                                                                                                                                                                                       |
| Related      | [Quality gates](../07-testing-and-quality/quality-gates.md), [Environments](environments.md), [CI workflow](../../.github/workflows/ci.yml), [Workflow](../06-engineering-standards/workflow.md) |

This document describes the continuous integration (CI) pipeline as it is implemented in
[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). There is no continuous delivery or
deployment pipeline. The distinction between current CI and target-state release automation is
made explicit below.

## Triggers and concurrency

The workflow named `CI` runs on two events:

- `push` to the `main` branch;
- `pull_request` from any branch.

A concurrency group of `ci-${{ github.ref }}` with `cancel-in-progress: true` cancels a superseded
run for the same ref.

## Jobs and step sequence

The workflow defines two jobs, both running on `ubuntu-latest`.

### `quality` job

Named "Format, lint, typecheck, test, build". Its steps execute in this order:

| Step | Action or command                                                 | Purpose                                                 |
| ---- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| 1    | `actions/checkout@v4`                                             | Check out the repository.                               |
| 2    | `pnpm/action-setup@v4`                                            | Install pnpm, resolved from the `packageManager` field. |
| 3    | `actions/setup-node@v4` with `node-version: 26` and `cache: pnpm` | Install Node and restore the pnpm store cache.          |
| 4    | `pnpm install --frozen-lockfile`                                  | Install dependencies without modifying the lockfile.    |
| 5    | `pnpm format:check`                                               | Check formatting with Prettier.                         |
| 6    | `pnpm lint`                                                       | Run linting through Turbo.                              |
| 7    | `pnpm typecheck`                                                  | Run TypeScript type checking through Turbo.             |
| 8    | `pnpm test`                                                       | Run the test suites through Turbo.                      |
| 9    | `pnpm build`                                                      | Build all packages through Turbo.                       |
| 10   | `pnpm audit --audit-level=high`                                   | Report high-severity advisories; non-blocking.          |

The root scripts delegate to Turbo, which runs the corresponding task across the monorepo. A
failure in steps 1–9 fails the job. Step 10 is a reporting step: it runs with
`continue-on-error: true` because a transitive high-severity advisory remains, so it does not fail
the run and is not a merge gate.

### `migrations` job

Named "Validate migrations on a clean database". It runs against a PostgreSQL 17 service container
with a health check, with `DATABASE_URL` set to the service, so every migration must apply cleanly
from an empty database. Its steps execute in this order:

| Step | Action or command                                                 | Purpose                                                 |
| ---- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| 1    | `actions/checkout@v4`                                             | Check out the repository.                               |
| 2    | `pnpm/action-setup@v4`                                            | Install pnpm, resolved from the `packageManager` field. |
| 3    | `actions/setup-node@v4` with `node-version: 26` and `cache: pnpm` | Install Node and restore the pnpm store cache.          |
| 4    | `pnpm install --frozen-lockfile`                                  | Install dependencies without modifying the lockfile.    |
| 5    | `pnpm --filter @orbitcrm/database exec prisma validate`           | Validate the Prisma schema and migration configuration. |
| 6    | `pnpm --filter @orbitcrm/database exec prisma migrate deploy`     | Apply every migration to the empty database.            |

A schema or migration failure in this job fails the workflow. The applied migration order is
recorded in [Migrations](../04-data-and-api/migrations.md).

## Toolchain constraints

The root `package.json` requires Node `>=22.0.0` and pnpm `>=12.0.0`, and pins
`packageManager: pnpm@12.21.0`. Development and CI use Node 26 from `.nvmrc`. Dependency
installation uses `--frozen-lockfile`, so CI fails rather than silently updating the lockfile. The
`cache: pnpm` setting on `actions/setup-node@v4` restores the pnpm store between runs. Critical
dependency advisories block the quality job; high and moderate advisories are reported without
failing the build until their transitive fixes land.

## Quality gates

The commands `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` in
the `quality` job, plus `prisma validate`, `prisma migrate deploy`, and `prisma migrate status` in
the `migrations` job, are the enforced gates. A failure in any of them fails its job and the run.
Critical dependency advisories block the quality job; high-severity findings are reported only. No
coverage-threshold gate is present. The expectations behind these commands are owned by
[Quality gates](../07-testing-and-quality/quality-gates.md).

## What CI does not do

The following remain absent from the current pipeline:

- automatic promotion between environments or preview deployments;
- artifact, image, or release publishing;
- a Redis service in CI (the `migrations` job does use a PostgreSQL service container);
- scheduled or cron-triggered jobs.

`.github/workflows/deploy.yml` runs after a successful CI run on `main`, or on manual dispatch. It
applies migrations with a secret `DATABASE_URL`, triggers host deploy hooks, polls the API health
endpoint, and calls rollback hooks on failure. Production URLs and hooks are supplied as GitHub
environment secrets; no production topology is committed. See [Environments](environments.md).

## Draft: target-state release pipeline

The deploy workflow implements the migration, health-check, and rollback-hook items below. The
remaining items are proposals and must not be read as existing practice.

A release pipeline would need, at minimum:

- a defined production environment and promotion path, replacing the current absence of both;
- a deployment-time migration step that applies the committed Prisma migrations before the new
  application version serves traffic, distinct from today's clean-database validation job;
- health checks that verify the deployed version, using the existing liveness and readiness
  endpoints described in [Monitoring](monitoring.md);
- an explicit rollback path, including how a failed migration or a failed health check reverts the
  release;
- a decision on artifact building and publishing, which the current workflow does not perform.

The open questions about production topology and deployment are recorded in
[Pending decisions](../11-project-tracking/pending-decisions.md).
