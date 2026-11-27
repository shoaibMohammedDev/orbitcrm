# Architecture overview

| Field        | Value                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                 |
| Owner        | Engineering                                                                                                                                                                              |
| Last updated | 2026-11-20                                                                                                                                                                               |
| Related      | [Module boundaries](../06-engineering-standards/module-boundaries.md), [Multi-tenancy](multi-tenancy.md), [Data flow](data-flow.md), [Source of truth](../00-project/source-of-truth.md) |

## Purpose

This document describes the shape of the OrbitCRM system: its applications, shared packages, runtime boundaries, and the path a request takes through the API. Binding design choices live in [ADR 0002](../10-decisions/0002-tenant-isolation.md) and the role model in [ADR 0001](../10-decisions/0001-role-model.md). The authoritative map of source artifacts is the [source of truth](../00-project/source-of-truth.md).

## Repository shape

The repository is a pnpm workspace orchestrated by Turborepo. `pnpm-workspace.yaml` declares `apps/*` and `packages/*`, and `turbo.json` defines the `build`, `dev`, `lint`, `typecheck`, and `test` tasks used by the root scripts.

| Area          | Contents                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| `apps/api`    | NestJS HTTP API. Owns request handling, authorization enforcement, tenancy scoping, and persistence access. |
| `apps/web`    | Next.js App Router application. Thin route wrappers compose feature components; it calls the API over HTTP. |
| `apps/worker` | NestJS application-context scaffold. It currently registers no queue processors and starts no listeners.    |

Six shared packages support the apps: `config`, `contracts`, `validation`, `database`, `ui`, and `utils`. Their individual roles and the allowed dependency directions are owned by [module boundaries](../06-engineering-standards/module-boundaries.md); they are not repeated here. In particular, the web app never imports `database`, and backend code never imports `ui`.

All TypeScript projects extend `tsconfig.base.json`, which enables `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, and `noFallthroughCasesInSwitch`. The same compiler baseline applies to every app and package.

## System context

The diagram shows the deployed containers at a high level. The worker is drawn separately because it is a scaffold: no processor is registered and the process opens no queue connection.

```mermaid
flowchart LR
    Browser[Browser] --> Web[Next.js web]
    Web -->|/api/v1| API[NestJS API]
    API --> Postgres[(PostgreSQL)]
    API --> Redis[(Redis)]
    Worker[Worker scaffold] -.-> Redis
```

PostgreSQL holds the application data; Redis supports rate-limit state and is the configured dependency for the queue scaffold. The [data flow](data-flow.md) document describes what actually crosses these boundaries, including which asynchronous paths are implemented and which are declared only.

## Request lifecycle

`apps/api/src/main.ts` boots the API and configures the outermost behavior:

1. The global prefix is `api/v1`, so controllers are reachable under `/api/v1/...`.
2. CORS allows the configured `WEB_ORIGIN` with credentials, `Content-Type` as the allowed header, and the `DELETE`, `GET`, `PATCH`, `POST`, and `OPTIONS` methods.
3. A middleware sets `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff` on every response.
4. The server listens on `API_PORT` bound to `0.0.0.0`.

Global guards then run before controller code. `AuthErrorFilter` and three `APP_GUARD`s are registered globally in `app.module.ts`, in order: `ThrottlerGuard`, `SessionAuthGuard`, then `PermissionsGuard`. The session guard populates `request.authSession` unless the handler is marked `@Public()`; the permission guard then enforces `@RequirePermissions(...)` and rejects any route without a declaration unless it explicitly opts out with `@SkipPermissions()`. The throttler uses Redis-backed storage with separate `auth` and `contact` limits. The enforcement order and its limits are detailed in [authorization](authorization.md).

At the controller boundary, request bodies are parsed with Zod schemas from `@orbitcrm/validation`, the workspace is taken from `@CurrentWorkspace`, and services perform scoped Prisma operations. Services map persisted rows to contract DTOs before returning them. The [data flow](data-flow.md) document owns the write, read, and ingress sequences; [multi-tenancy](multi-tenancy.md) owns how the workspace scope is attached.

## Deployment posture

The only checked-in infrastructure definition is `docker-compose.yml`, which starts `postgres:17-alpine` and `redis:7.4-alpine` on loopback ports with named volumes for local development. Application processes are started through the pnpm and Turborepo scripts.

The repository contains no Dockerfile, deployment manifests, or CI/CD workflow definitions. Production topology, hosting, scaling, and secret delivery are therefore undefined; this document does not assume a production arrangement that does not exist.

## Boundaries and decisions

- Package layout and forbidden couplings: [module boundaries](../06-engineering-standards/module-boundaries.md).
- Tenant scope and isolation guarantees: [multi-tenancy](multi-tenancy.md) and [ADR 0002](../10-decisions/0002-tenant-isolation.md).
- Permission enforcement: [authorization](authorization.md) and [ADR 0001](../10-decisions/0001-role-model.md).
- Movement of data through the system: [data flow](data-flow.md).
- Authority for each concern: [source of truth](../00-project/source-of-truth.md).
