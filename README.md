# OrbitCRM

Multi-tenant CRM SaaS for small and medium-sized software and technology companies.

The monorepo provides the tooling, shared packages, database schema, and authentication and
workspace foundations, alongside CRM business modules for leads, deals, tasks, companies and
contacts. Feature modules are wired to live APIs and dashboards and are extended incrementally.

## Stack

| Layer          | Tools                                                            |
| -------------- | ---------------------------------------------------------------- |
| Frontend       | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui |
| Backend        | NestJS, TypeScript, REST                                         |
| Data           | PostgreSQL, Prisma, Redis, BullMQ                                |
| Monorepo       | pnpm workspaces, Turborepo                                       |
| Testing        | Jest, Supertest                                                  |
| Infrastructure | Docker Compose, GitHub Actions                                   |

## Structure

```
apps/
  web/        Next.js frontend
  api/        NestJS modular monolith
  worker/     Background job worker
packages/
  config/     Shared TypeScript and ESLint presets
  contracts/  API and queue contracts
  database/   Prisma schema, migrations, database utilities
  ui/         Shared UI components
  utils/      Shared framework-agnostic utilities
  validation/ Shared validation schemas
docs/         Product, architecture, data, security, and delivery documentation
infrastructure/ Local development infrastructure notes and assets
```

Backend code is organized by feature under `apps/api/src/modules`. Cross-cutting code lives
in `apps/api/src/common`, infrastructure adapters in `apps/api/src/infrastructure`, and
environment parsing in `apps/api/src/config`. Frontend features live under
`apps/web/src/features`; routes stay thin in `apps/web/src/app`. The numbered documentation
categories under `docs/` are indexed in [`docs/README.md`](docs/README.md).

## Prerequisites

- Node.js 26 (see `.nvmrc`)
- pnpm 12 (see `packageManager` in `package.json`)
- Docker Desktop with the engine running

## Getting started

```bash
pnpm install
cp .env.example .env   # only if .env does not exist yet
pnpm infra:up
pnpm dev
```

Local services: PostgreSQL on `127.0.0.1:5432`, Redis on `127.0.0.1:6379`.
Application ports and URLs are defined in `.env.example`.

## Scripts

| Command                             | Purpose                                  |
| ----------------------------------- | ---------------------------------------- |
| `pnpm dev`                          | Run all application dev servers          |
| `pnpm build`                        | Build all packages and applications      |
| `pnpm lint`                         | Lint all workspaces                      |
| `pnpm typecheck`                    | Type-check all workspaces                |
| `pnpm test`                         | Run unit tests                           |
| `pnpm format`                       | Format with Prettier                     |
| `pnpm format:check`                 | Check formatting with Prettier           |
| `pnpm db:*`                         | Prisma generate, migrate, deploy, studio |
| `pnpm infra:up` / `pnpm infra:down` | Start or stop local services             |

## Authentication

Sign in with Google (server-side OAuth 2.0 authorization-code flow with PKCE and nonce
validation) or with an email address and password. Both methods use the same opaque,
database-backed sessions. Configure the Google variables from `.env.example` and see
[`docs/05-security/google-authentication.md`](docs/05-security/google-authentication.md).
Passwords are hashed with scrypt and a per-account random salt.

## Documentation

Start at [docs/README.md](docs/README.md). The [feature blueprint](docs/01-product/feature-blueprint.md)
lists the planned features, and [getting started](docs/06-engineering-standards/getting-started.md)
covers the local workflow. Architecture decisions are recorded as ADRs under
`docs/10-decisions`.

## Status

NestJS feature modules are wired to live APIs, and the Next.js dashboards are wired to them;
the worker and its queues remain scaffolds. There is no end-to-end test runner. Email
verification and password-reset delivery, and lead conversion rules, are not implemented.
