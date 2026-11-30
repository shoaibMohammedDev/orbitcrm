<div align="center">

# OrbitCRM

A multi-tenant CRM for small sales teams — built to prove I can design and ship a secure, typed SaaS system end to end.

[Live demo](https://orbitcrm-7lfr.vercel.app) ·
[Demo account](#live-demo) ·
[Report a bug](https://github.com/shoaibMohammedDev/orbitcrm/issues)

> **Why I built it:** most CRM portfolios are a UI over a toy API. OrbitCRM has real workspace isolation, revocable sessions, audit trails, background jobs, CI gates, and a seeded dataset you can click through immediately.

<br />

[![CI](https://github.com/shoaibMohammedDev/orbitcrm/actions/workflows/ci.yml/badge.svg)](https://github.com/shoaibMohammedDev/orbitcrm/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Upstash-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12-F69220?style=for-the-badge&logo=pnpm&logoColor=white)
![Turborepo](https://img.shields.io/badge/Turborepo-2-EF4444?style=for-the-badge)

</div>

---

## Why I built it

Small sales teams lose time to manual CRM upkeep and distrust pipeline numbers that are freely editable. I wanted a portfolio project that solves a concrete problem — capture a lead, move it through a real sales process, and produce an auditable pipeline — while demonstrating the engineering decisions behind a multi-tenant SaaS application.

Out of scope by design: AI, billing, enterprise SSO, native mobile apps, and a formal production environment. Those are documented as future work, not claimed as delivered.

## Contents

- [Why I built it](#why-i-built-it)
- [Overview](#overview)
- [Live Demo](#live-demo)
- [Key decisions](#key-decisions)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Monorepo Layout](#monorepo-layout)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [API Overview](#api-overview)
- [Security](#security)
- [Deployment](#deployment)
- [Testing and Quality](#testing-and-quality)
- [Known Limitations](#known-limitations)
- [License](#license)

## Overview

OrbitCRM is a production-style, multi-tenant CRM built as a TypeScript monorepo. It covers the full sales workflow — leads, companies, contacts, pipelines, deals, activities, tasks, and reporting — with workspace isolation, role-based access control, audit logging, and secure session authentication.

The project demonstrates:

- a typed end-to-end monorepo with shared contracts and validation;
- multi-tenant data access enforced in application code;
- session-based authentication with opaque, revocable tokens;
- a hosted deployment across Vercel, Render, Neon, and Upstash;
- documented architecture decisions, security trade-offs, and operational constraints.

> [!NOTE]
> The API runs on Render's free tier. The first request after inactivity may take up to a minute while the service cold-starts.

## Live Demo

| Service    | URL                                                    |
| ---------- | ------------------------------------------------------ |
| Web app    | https://orbitcrm-7lfr.vercel.app                       |
| API health | https://orbitcrm-99b9.onrender.com/api/v1/health/ready |

Sign in with Google, create an account, or use the pre-populated demo account:

| Demo email            | Password    | What you get                                               |
| --------------------- | ----------- | ---------------------------------------------------------- |
| `demo@orbitcrm.local` | `Demo1234!` | A sample workspace with leads, deals, tasks and activities |

Run `pnpm db:seed` locally to recreate the same demo workspace at any time.

## Key decisions

| Decision                       | Why                                                                                        | Trade-off                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Opaque DB-backed sessions      | Instant server-side revocation across devices; no JWT secret rotation problem.             | A session lookup on every request.                  |
| Single-origin cookie rewrite   | `.vercel.app` and `.onrender.com` cannot share a cookie domain.                            | One `WEB_ORIGIN` and callback per deployment.       |
| Shared schema + scoped helpers | Simpler migrations and queries for an SMB-scale tenant model.                              | Isolation is application-level, not PostgreSQL RLS. |
| Explicit CRM lifecycle rules   | Lead conversion and stage transitions are auditable and produce trustworthy pipeline data. | More code than freely editable status fields.       |
| No AI, billing, or SSO         | Keeps the portfolio focused on product correctness and zero external vendor dependency.    | Those remain future work.                           |

## Features

| Area            | Capabilities                                                                               |
| --------------- | ------------------------------------------------------------------------------------------ |
| Multi-tenancy   | Workspace-scoped data access, memberships, invitations, workspace switching                |
| Authentication  | Password login, Google OAuth, TOTP MFA with recovery codes, opaque sessions, revocation    |
| Authorization   | `OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP`, `VIEWER`; permission guards; role ceilings |
| CRM             | Lead → contact/company/deal conversion, enforced deal stages with immutable history        |
| Work management | 360° record pages, timelines and notes, tasks, notifications, teams                        |
| Custom data     | Custom field definitions and values per workspace                                          |
| Data operations | Server-side pagination/filter/sort, bulk actions, CSV import/export, duplicate detection   |
| Reporting       | Dashboard metrics, rule-based insight cards, pipeline overview, activity reports           |
| Governance      | Audit events with recursive redaction, account export/deletion, request IDs                |
| Integrations    | HMAC-signed webhooks with retries, BullMQ worker, SSRF/DNS-rebinding checks                |
| Platform        | Health checks, Prometheus metrics, structured logging, rate limiting, CI + CD              |

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| V[Vercel<br/>Next.js]
  V -->|server-side session fetch| R[Render<br/>NestJS API]
  R -->|Prisma 7 + pg| N[(Neon<br/>PostgreSQL)]
  R -->|ioredis| U[(Upstash<br/>Redis)]
  W[Render Worker<br/>BullMQ jobs] -.->|BullMQ| U
```

The web application is deployed on Vercel, the NestJS API on Render, PostgreSQL on Neon, and Redis on Upstash. Session reads happen on the server so the authenticated shell is rendered before the page reaches the browser.

### Monorepo layout

```text
orbitcrm/
├── apps/
│   ├── api/          NestJS REST API
│   ├── web/          Next.js app
│   └── worker/       BullMQ worker scaffold
├── packages/
│   ├── contracts/    Shared API types and DTOs
│   ├── database/     Prisma schema, migrations, generated client
│   ├── validation/   Shared Zod schemas
│   ├── ui/           Shared React components
│   ├── utils/        Shared utilities
│   └── config/       Shared TypeScript and ESLint config
├── infrastructure/   Local Docker Compose guide
└── .github/          CI workflows
```

## Tech Stack

| Layer            | Technology                                            |
| ---------------- | ----------------------------------------------------- |
| Web              | Next.js 16 (App Router), React 19, Tailwind CSS 4     |
| Client data      | TanStack Query 5 (React Query)                        |
| API              | NestJS 12, TypeScript 5.9                             |
| Database         | PostgreSQL (Neon), Prisma 7 with `@prisma/adapter-pg` |
| Cache and queues | Redis (Upstash), ioredis, BullMQ worker scaffold      |
| Authentication   | Opaque session cookies, Google OAuth                  |
| Validation       | Zod 4                                                 |
| Monorepo         | pnpm 12, Turborepo 2                                  |
| Deployment       | Vercel, Render, Neon, Upstash                         |
| Quality          | ESLint, Prettier, Jest, GitHub Actions                |

## Getting Started

### Prerequisites

- Node.js 22 or newer (CI uses Node 26; `.nvmrc` pins 26)
- pnpm 12.21.0
- Docker, only if you want local PostgreSQL and Redis

### Local development

```bash
pnpm install
cp .env.example .env
# Fill in DATABASE_URL, REDIS_URL, WEB_ORIGIN, and any optional services.
pnpm db:generate
pnpm db:migrate
pnpm dev
```

| Service    | URL                                       |
| ---------- | ----------------------------------------- |
| Web        | http://localhost:3000                     |
| API        | http://localhost:3001/api/v1              |
| API health | http://localhost:3001/api/v1/health/ready |

For local PostgreSQL and Redis:

```bash
pnpm infra:up
pnpm infra:logs
pnpm infra:down
```

## Environment Variables

| Variable                     | Required    | Used by     | Purpose                                                           |
| ---------------------------- | ----------- | ----------- | ----------------------------------------------------------------- |
| `DATABASE_URL`               | Yes         | API, Prisma | PostgreSQL connection string                                      |
| `REDIS_URL`                  | Production  | API, worker | Redis connection string; `rediss://` for Upstash                  |
| `WEB_ORIGIN`                 | Yes         | API         | Allowed browser origin and OAuth redirect base                    |
| `NODE_ENV`                   | Recommended | API, worker | `development`, `test`, or `production`; defaults to `development` |
| `GOOGLE_CLIENT_ID`           | Production  | API         | Google OAuth client ID                                            |
| `GOOGLE_CLIENT_SECRET`       | Production  | API         | Google OAuth client secret                                        |
| `GOOGLE_CALLBACK_URL`        | Production  | API         | Exact OAuth redirect URI                                          |
| `INTEGRATION_ENCRYPTION_KEY` | Production  | API         | 32+ character AES-256-GCM key for integration tokens              |
| `COOKIE_DOMAIN`              | Optional    | API         | Shared parent domain for the session cookie                       |
| `API_PORT`                   | Optional    | API         | Local API port; Render's `PORT` takes precedence                  |
| `PORT`                       | Optional    | API         | Host-provided port override                                       |
| `API_ORIGIN`                 | Yes         | Web         | API origin behind the web app's `/api/v1` rewrite                 |
| `NEXT_PUBLIC_API_URL`        | Yes         | Web         | Public API base URL; `/api/v1` uses the same-origin rewrite       |
| `NEXT_PUBLIC_SITE_URL`       | Yes         | Web         | Public site URL for metadata                                      |
| `SMTP_*`, `CONTACT_EMAIL`    | Optional    | API         | Email delivery and contact inbox                                  |

`JWT_SECRET` is not used. Authentication is session-based.

See [`.env.example`](.env.example) for the full local configuration template.

## Available Scripts

| Command             | Description                               |
| ------------------- | ----------------------------------------- |
| `pnpm dev`          | Start API, web, and worker in development |
| `pnpm build`        | Build all packages and apps               |
| `pnpm lint`         | Run ESLint across the monorepo            |
| `pnpm typecheck`    | Run TypeScript checks                     |
| `pnpm test`         | Run Jest tests                            |
| `pnpm format`       | Format with Prettier                      |
| `pnpm format:check` | Check formatting                          |
| `pnpm db:generate`  | Generate the Prisma client                |
| `pnpm db:migrate`   | Apply development migrations              |
| `pnpm db:deploy`    | Apply production migrations               |
| `pnpm db:studio`    | Open Prisma Studio                        |
| `pnpm infra:up`     | Start local PostgreSQL and Redis          |
| `pnpm infra:down`   | Stop local infrastructure                 |
| `pnpm infra:logs`   | Follow local infrastructure logs          |

## API Overview

Base path: `/api/v1`

| Area         | Examples                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------- |
| Health       | `GET /health`, `GET /health/ready`                                                                  |
| Auth         | `/auth/login`, `/auth/register`, `/auth/google`, `/auth/session`, `/auth/workspace`, `/auth/logout` |
| Workspaces   | `/workspaces`, `/workspaces/current`, invitations                                                   |
| CRM          | `/leads`, `/companies`, `/contacts`, `/pipelines`, `/deals`                                         |
| Work         | `/activities`, `/tasks`, `/notifications`, `/teams`                                                 |
| Data         | `/search`, `/duplicates`, `/imports`, `/custom-fields`, `/reports`, `/audit`                        |
| Account      | `/account/profile`, `/account/password`, `/account/sessions`, `/account/preferences`                |
| Integrations | `/integrations`, `/integrations/:id/test`, `/integrations/:id/deliveries`                           |

Authenticated requests use the `orbitcrm_session` cookie. Browser clients must send `credentials: "include"`.

## Security

- **Sessions:** 32 random bytes encoded as base64url; only the SHA-256 hash is stored in PostgreSQL; 7-day TTL; server-side revocation.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- **OAuth:** Google sign-in with a short-lived AES-256-GCM encrypted state carrying the PKCE transaction.
- **Authorization:** Role-based access control with a role ceiling and permission guards.
- **Tenant isolation:** Workspace scoping enforced in application code. There is no PostgreSQL row-level security.
- **Audit:** Append-only audit events with single-level metadata redaction.
- **Integration tokens:** Encrypted at rest with AES-256-GCM.
- **Webhooks:** SSRF-guarded outbound URLs; HTTPS is required in production.
- **Rate limiting:** Redis-backed counters with an in-process fallback.
- **CORS:** Restricted to `WEB_ORIGIN` with credentials enabled.
- **No JWT:** Authentication uses opaque, revocable session tokens.

## Deployment

| Platform | Role                                                                 |
| -------- | -------------------------------------------------------------------- |
| Vercel   | Next.js web application                                              |
| Render   | NestJS API web service                                               |
| Neon     | PostgreSQL database                                                  |
| Upstash  | Redis for rate limiting, health checks, and the worker queue backend |

### Render

- Build: `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build`
- Start: `pnpm --filter @orbitcrm/api start`
- Pre-deploy: `pnpm --filter @orbitcrm/database exec prisma migrate deploy`
- Health check: `/api/v1/health/ready`

### Vercel

The web app proxies `/api/v1` to the API so session cookies are set on the web host. Set these
project environment variables (including for each Preview deployment):

```text
NEXT_PUBLIC_API_URL=/api/v1
NEXT_PUBLIC_SITE_URL=https://orbitcrm-7lfr.vercel.app
API_ORIGIN=https://orbitcrm-99b9.onrender.com
```

On the API, set `WEB_ORIGIN` to the same web origin and leave `COOKIE_DOMAIN` unset; `.vercel.app`
and `.onrender.com` have no shared parent domain.

### Google OAuth

The callback is handled by the API through the web rewrite. The authorized redirect URI must
exactly match `GOOGLE_CALLBACK_URL`:

```text
https://orbitcrm-7lfr.vercel.app/api/v1/auth/google/callback
```

Set `WEB_ORIGIN` on the API to the same web origin and use a stable `INTEGRATION_ENCRYPTION_KEY`; a per-process key invalidates in-flight OAuth state after a restart. Account recovery and verification emails require `SMTP_HOST` and `SMTP_FROM`.

Configuration is documented inline in [`.env.example`](.env.example); deploy secrets and hooks are supplied by the GitHub environment.

## Testing and Quality

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The API has 33 Jest suites with 199 passing tests and an enforced coverage floor (30% lines, 25% branches/functions). CI runs the same quality gates, applies every Prisma migration to a clean PostgreSQL database, verifies no migrations are pending, and blocks critical dependency advisories. There is no browser e2e runner yet; that is future work.

## Known Limitations

- Tenant isolation is application-level; there is no PostgreSQL row-level security.
- The deploy workflow runs on `main` or manual dispatch; preview environments and automated promotion are not configured.
- The API allows one `WEB_ORIGIN` and one `GOOGLE_CALLBACK_URL`; each preview origin needs its own values.
- The CSV importer handles simple comma/newline data and does not parse quoted fields; exports are RFC-style quoted.
- Password reset and email verification require SMTP configuration; without it those endpoints return `email_not_configured`.
- No AI, billing, passkeys, enterprise SSO, native mobile app, or browser e2e runner is implemented.
- No production topology, SLO, or load test is committed; the live deployment is a portfolio demo.

## License

UNLICENSED. This project is published for portfolio review.
