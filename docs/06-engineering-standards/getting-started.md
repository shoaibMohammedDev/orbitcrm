# Getting started

| Field        | Value                                                                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                           |
| Owner        | Engineering                                                                                                                                        |
| Last updated | 2026-11-20                                                                                                                                         |
| Related      | [Root README](../../README.md), [Infrastructure](../../infrastructure/README.md), [Workflow](workflow.md), [Coding standards](coding-standards.md) |

## Prerequisites

- **Node.js 22 or newer.** Development and CI use the version pinned in `.nvmrc` (26). The root `.npmrc` sets `engine-strict=true`, so pnpm refuses to install below the declared minimum.
- **pnpm 12.21.0.** This exact version is pinned by `packageManager` in `package.json`; `engines` requires pnpm 12 or newer. Enable it with Corepack if pnpm is not already on the path.
- **Docker Engine with the Compose plugin.** The engine must be running before local services are started. On WSL2, either Docker Desktop integration or a Docker daemon inside the distro works; see the [infrastructure guide](../../infrastructure/README.md) for the Compose layout.
- **Git and a POSIX-compatible shell** for the commands below.

## Setup sequence

Run these from the repository root. The authoritative, complete command list is in the [root README](../../README.md); this section gives the order only.

1. `pnpm install` — install workspace dependencies.
2. `cp .env.example .env` — create the local environment file, but only if `.env` does not already exist. Copy missing names from `.env.example` rather than replacing existing credentials.
3. `pnpm infra:up` — start PostgreSQL and Redis in Docker.
4. `pnpm db:generate` — generate the Prisma client from the schema.
5. `pnpm db:migrate` — apply pending development migrations.
6. `pnpm dev` — start the API, web, and worker dev servers.

## WSL host-published-port connection model

Applications run directly in WSL2, not inside Docker containers. Connect only to the host-published endpoints: PostgreSQL at `localhost:5432` and Redis at `localhost:6379`. Do not use the Compose service names (`postgres`, `redis`) from application code, because those names resolve only inside the Compose network. Connection details, health-check verification commands, and the Prisma lifecycle are owned by [`infrastructure/README.md`](../../infrastructure/README.md).

## Verification

After setup, confirm the toolchain with the same commands the `quality` job runs:

- `pnpm format:check`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

All five must pass before a change is proposed for review; the [workflow](workflow.md) defines review expectations. The meaning of each script is listed in the [root README](../../README.md). CI also validates the Prisma schema and applies every migration to an empty database in a separate `migrations` job; see [CI/CD](../08-operations/ci-cd.md).

## Common setup problems

- **Engine mismatch during install.** `engine-strict=true` makes pnpm fail when Node or pnpm versions differ from the declared engines. Run `nvm use` and use the pinned pnpm version.
- **`Invalid environment configuration` at API startup.** The root `.env` is missing application variables. Copy the missing names from `.env.example` and keep the existing Docker credentials.
- **Prisma authentication failure.** Rebuild `DATABASE_URL` from the actual `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` values, URL-encoding special characters in the password.
- **Redis `NOAUTH` or `WRONGPASS`.** `REDIS_URL` must carry the same password as `REDIS_PASSWORD`, URL-encoded, in the form `redis://:<password>@localhost:6379`.
- **`ECONNREFUSED` on port 5432 or 6379.** Confirm the OrbitCRM containers are running and that no other local service holds those published ports.
- **`.env` edits have no effect.** Restart the dev process; Nest configuration is cached and Prisma CLI reads `.env` at startup.
- **Prisma client types are missing after a schema change.** Run `pnpm db:generate` again.

Additional diagnostics and the rule against destructive volume removal are in [`infrastructure/README.md`](../../infrastructure/README.md).
