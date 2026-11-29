# Environments

| Field        | Value                                                                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                              |
| Owner        | Engineering                                                                                                                                                                                           |
| Last updated | 2026-11-20                                                                                                                                                                                            |
| Related      | [Infrastructure](../../infrastructure/README.md), [Secrets and environment handling](../05-security/secrets.md), [CI/CD](ci-cd.md), [Getting started](../06-engineering-standards/getting-started.md) |

This document describes the environments that exist today. Two environments are defined: a local
development environment and a continuous integration (CI) environment. Production is not defined.
Service definitions live in the root [`docker-compose.yml`](../../docker-compose.yml) and are
owned by [Infrastructure](../../infrastructure/README.md); this document does not repeat them.

## Local environment

The local environment is a single Docker Compose project at the repository root. It defines two
services with health checks and named volumes:

| Service    | Image                | Published endpoint | Named volume    |
| ---------- | -------------------- | ------------------ | --------------- |
| PostgreSQL | `postgres:17-alpine` | `127.0.0.1:5432`   | `postgres_data` |
| Redis      | `redis:7.4-alpine`   | `127.0.0.1:6379`   | `redis_data`    |

Both ports are bound to the loopback interface only. Configuration is read from the root `.env`
file, whose template is [`.env.example`](../../.env.example).

Applications run directly on the host or in WSL2, not inside Compose containers. They connect to
the published endpoints `localhost:5432` and `localhost:6379`. Application code must never use the
Compose service names `postgres` and `redis` as hostnames. Startup, verification, and Prisma
commands for this environment are owned by [Infrastructure](../../infrastructure/README.md).

## CI environment

CI runs on GitHub Actions with `ubuntu-latest` runners. It provisions Node 26 and pnpm 12 with a
pnpm cache, installs dependencies with `pnpm install --frozen-lockfile`, and runs the quality
commands. It defines no database or Redis service container. See [CI/CD](ci-cd.md) for the exact
job definition and step order.

## Production

Production is not defined in this repository. No production host, topology, deployment recipe,
environment configuration, or promote-to-production path exists. CI performs no deployment. The
question of production topology and deployment is open; see
[Pending decisions](../11-project-tracking/pending-decisions.md). Nothing in this document should
be read as describing a production system that is already in place.

## Configuration requirements by application

Configuration enters each application differently. The authoritative rules are in the application
source; the summary below is explanatory only. Secret handling is owned by
[Secrets and environment handling](../05-security/secrets.md).

| Application | Source of truth                                                        | Validation                                                               | Missing or invalid configuration                                                                                                                                                         |
| ----------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API         | [`apps/api/src/config/env.ts`](../../apps/api/src/config/env.ts)       | Strict Zod schema through `validateEnv`, loaded by `ConfigModule`.       | Startup fails and reports the offending field names.                                                                                                                                     |
| Worker      | [`apps/worker/src/config/env.ts`](../../apps/worker/src/config/env.ts) | Manual parsing only; no schema.                                          | Startup continues with defaults. `REDIS_URL` is trimmed and falls back to `redis://localhost:6379` when empty; `NODE_ENV` defaults to `development`. Invalid values do not fail startup. |
| Web         | No runtime validation module.                                          | Browser-visible `NEXT_PUBLIC_*` variables are read with fallback values. | The application starts with fallback URLs.                                                                                                                                               |

The API requires `DATABASE_URL` and `WEB_ORIGIN` in every environment. When `NODE_ENV` is
`production`, it additionally requires:

- the complete Google OAuth configuration: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and
  `GOOGLE_CALLBACK_URL` together; a partial set is rejected in any environment;
- `INTEGRATION_ENCRYPTION_KEY` of at least 32 characters;
- `REDIS_URL`;
- `SMTP_HOST` and `SMTP_FROM`, so password-reset and verification links can be delivered.

These production requirements are enforced only by the API. The worker and web applications do not
inherit them, so a misconfigured worker Redis URL degrades silently to the localhost default and
the web application uses fallback URLs.
