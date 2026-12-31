<div align="center">

# OrbitCRM

A multi-tenant CRM for small sales teams — built to prove I can design and ship a secure, typed SaaS system end to end.

[Live demo](https://orbitcrm-um.vercel.app) ·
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

Out of scope by design: billing, enterprise SSO, native mobile apps, and a formal production SLA. The AI copilot ships as an internal, private service; it is not a public endpoint. Remaining gaps are documented as future work, not claimed as delivered.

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
> The API, worker, and AI copilot run together on Render's free tier. The first request after inactivity may take up to a minute while the service cold-starts.

## Live Demo

| Service    | URL                                                 |
| ---------- | --------------------------------------------------- |
| Web app    | https://orbitcrm-um.vercel.app                      |
| API health | https://orbitcrm-1.onrender.com/api/v1/health/ready |

Sign in with Google, create an account, or use the pre-populated demo account:

| Demo email            | Password    | What you get                                               |
| --------------------- | ----------- | ---------------------------------------------------------- |
| `demo@orbitcrm.local` | `Demo1234!` | A sample workspace with leads, deals, tasks and activities |

Run `pnpm db:seed` locally to recreate the same demo workspace at any time.

**Loom walkthrough:** _(Loom recording link to be added — cover workspace creation, a
drag-and-drop deal move, and a workspace-isolated AI copilot query.)_

## Key decisions

| Decision                       | Why                                                                                                             | Trade-off                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Redis-backed sessions          | Instant server-side revocation across devices; validity is decided in Redis with Postgres audit reconciliation. | A Redis session lookup on every request.                                                                         |
| Single-origin cookie rewrite   | `.vercel.app` and `.onrender.com` cannot share a cookie domain.                                                 | One `WEB_ORIGIN` and callback per deployment.                                                                    |
| Shared schema + scoped helpers | Simpler migrations and queries for an SMB-scale tenant model.                                                   | Tenant-owned business tables and the audit log use forced PostgreSQL RLS; identity and invitation tables rely on scoped helpers. |
| Explicit CRM lifecycle rules   | Lead conversion and stage transitions are auditable and produce trustworthy pipeline data.                      | More code than freely editable status fields.                                                                    |
| No billing or enterprise SSO   | Keeps the portfolio focused on product correctness.                                                             | Those remain future work. AI uses an internal Gemini service.                                                    |

## Features

| Area            | Capabilities                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-tenancy   | Workspace-scoped data access, memberships, invitations, workspace switching                                                                             |
| Authentication  | Password login, Google OAuth, TOTP MFA with recovery codes, opaque sessions, revocation                                                                 |
| Authorization   | `OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP`, `VIEWER` mapped to `ADMIN`/`MEMBER`/`VIEWER` tiers; permission guards and matching UI capability checks |
| CRM             | Lead → contact/company/deal conversion, enforced deal stages, drag-and-drop Kanban with optimistic stage moves, immutable history                       |
| Work management | 360° record pages, timelines and notes, tasks, notifications, teams                                                                                     |
| Custom data     | Custom field definitions and values per workspace                                                                                                       |
| Data operations | Server-side pagination/filter/sort, bulk actions, CSV import/export, duplicate detection                                                                |
| Reporting       | Dashboard metrics, rule-based insight cards, pipeline overview, activity reports                                                                        |
| Governance      | Audit events with recursive redaction, account export/deletion, request IDs                                                                             |
| Integrations    | HMAC-signed webhooks with retries, BullMQ worker, SSRF/DNS-rebinding checks                                                                             |
| Platform        | Health checks, Prometheus metrics, structured logging, rate limiting, CI + CD                                                                           |

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| V[Vercel<br/>Next.js]
  V -->|server-side session fetch| R[Render<br/>NestJS API + worker + AI copilot]
  R -->|Prisma 7 + pg| N[(Neon<br/>PostgreSQL)]
  R -->|ioredis| U[(Upstash<br/>Redis)]
```

The web application is deployed on Vercel; the NestJS API, BullMQ worker, and AI copilot
run inside a single container on Render; PostgreSQL runs on Neon and Redis on Upstash.
Session reads happen on the server so the authenticated shell is rendered before the
page reaches the browser.

### Monorepo layout

```text
orbitcrm/
├── apps/
│   ├── api/          NestJS REST API
│   ├── web/          Next.js app
│   └── worker/       BullMQ worker (webhook delivery consumer)
├── packages/
│   ├── contracts/    Shared API types and DTOs
│   ├── database/     Prisma schema, migrations, generated client
│   ├── validation/   Shared Zod schemas
│   ├── ui/           Shared React components
│   ├── utils/        Shared utilities
│   └── config/       Shared TypeScript and ESLint config
├── infrastructure/   Local Docker Compose guide and backup scripts
└── .github/          CI workflows
```

## Tech Stack

| Layer            | Technology                                            |
| ---------------- | ----------------------------------------------------- |
| Web              | Next.js 16 (App Router), React 19, Tailwind CSS 4     |
| Client data      | TanStack Query 5 (React Query)                        |
| API              | NestJS 12, TypeScript 5.9                             |
| Database         | PostgreSQL (Neon), Prisma 7 with `@prisma/adapter-pg` |
| Cache and queues | Redis (Upstash), ioredis, BullMQ worker               |
| Authentication   | Opaque session cookies, Google OAuth                  |
| Validation       | Zod 4                                                 |
| Monorepo         | pnpm 12, Turborepo 2                                  |
| Deployment       | Vercel, Render, Neon, Upstash                         |
| Quality          | ESLint, Prettier, Jest, GitHub Actions                |

## Getting Started

### Prerequisites

- Node.js 24 LTS or newer (CI, `.nvmrc`, Docker, and Render pin Node 24)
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

| Variable                                                                              | Required    | Used by      | Purpose                                                                     |
| ------------------------------------------------------------------------------------- | ----------- | ------------ | --------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                        | Yes         | API, Prisma  | PostgreSQL connection string                                                |
| `REDIS_URL`                                                                           | Production  | API, worker  | Redis connection string; `rediss://` for Upstash                            |
| `UPSTASH_REDIS_REST_URL`                                                              | Production  | API          | Upstash REST endpoint for sessions and rate limiting                        |
| `UPSTASH_REDIS_REST_TOKEN`                                                            | Production  | API          | Upstash REST token; startup fails in production when missing                |
| `WEB_ORIGIN`                                                                          | Yes         | API          | Allowed browser origin and OAuth redirect base                              |
| `NODE_ENV`                                                                            | Recommended | API, worker  | `development`, `test`, or `production`; defaults to `development`           |
| `GOOGLE_CLIENT_ID`                                                                    | Production  | API          | Google OAuth client ID                                                      |
| `GOOGLE_CLIENT_SECRET`                                                                | Production  | API          | Google OAuth client secret                                                  |
| `GOOGLE_CALLBACK_URL`                                                                 | Production  | API          | Exact OAuth redirect URI                                                    |
| `INTEGRATION_ENCRYPTION_KEY`                                                          | Production  | API          | 32+ character AES-256-GCM key for integration tokens                        |
| `COOKIE_DOMAIN`                                                                       | Optional    | API          | Shared parent domain for the session cookie                                 |
| `API_PORT`                                                                            | Optional    | API          | Local API port; Render's `PORT` takes precedence                            |
| `PORT`                                                                                | Optional    | API          | Host-provided port override                                                 |
| `API_ORIGIN`                                                                          | Yes         | Web          | API origin behind the web app's `/api/v1` rewrite                           |
| `NEXT_PUBLIC_API_URL`                                                                 | Yes         | Web          | Public API base URL; `/api/v1` uses the same-origin rewrite                 |
| `NEXT_PUBLIC_SITE_URL`                                                                | Yes         | Web          | Public site URL for metadata                                                |
| `EMAIL_PROVIDER`                                                                      | Optional    | API          | `smtp` (default) or `gmail`; selects all application email delivery         |
| `SMTP_HOST`, `SMTP_FROM`                                                              | SMTP mode   | API          | Required in production when `EMAIL_PROVIDER=smtp`                           |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL` | Gmail mode  | API          | Dedicated Gmail OAuth client; required together when `EMAIL_PROVIDER=gmail` |
| `GMAIL_REQUEST_TIMEOUT_MS`                                                            | Optional    | API          | Hard timeout for Gmail API and token-refresh calls in ms (default `15000`)  |
| `CONTACT_EMAIL`                                                                       | Optional    | API          | Contact-form inbox                                                          |
| `METRICS_TOKEN`                                                                       | Optional    | API          | Bearer token for `/api/v1/metrics`; 404 when unset in production            |
| `NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS`                                                   | Optional    | Web          | Shows seeded demo credentials on the login page when `true`                 |
| `AI_COPILOT_URL`                                                                      | AI          | API          | Internal copilot URL; `http://127.0.0.1:8000` in the shared container       |
| `AI_INTERNAL_TOKEN`                                                                   | AI          | API, copilot | Shared secret (32+ characters in production)                                |
| `AI_PROVIDER`                                                                         | Optional    | ai-copilot   | `gemini` (default when `GEMINI_API_KEY` is set) or `openai`                 |
| `GEMINI_API_KEY`                                                                      | AI          | ai-copilot   | Google AI Studio key for Gemini embeddings and chat                         |
| `AI_EMBEDDING_MODEL`                                                                  | Optional    | ai-copilot   | Embedding model; defaults to `gemini-embedding-001`                         |
| `AI_CHAT_MODEL`                                                                       | Optional    | ai-copilot   | Chat model; defaults to `gemini-2.5-flash`                                  |
| `AI_EMBEDDING_DIMENSION`                                                              | Optional    | ai-copilot   | Vector size; must match `ai_knowledge_base.embedding` (768)                 |
| `AI_TOP_K`                                                                            | Optional    | ai-copilot   | Chunks retrieved per question (1–10; default 3)                             |

`JWT_SECRET` is not used. Authentication is session-based.

See [`.env.example`](.env.example) for the full local configuration template.

### Email verification and delivery

Verification and delivery are separate modules. `AuthTokenService` owns the
verification lifecycle (secure token, SHA-256 hash at rest, 24-hour expiry,
single-use atomic consumption, rotation on resend); `User.emailVerifiedAt` is the
only verification status field. No separate verification table exists.

`EmailService` is a provider-independent facade. Callers (verification, password
reset, invitations, contact, notifications) pass the same message contract:
`{ from, to, subject, text, html? }`. The active provider is chosen by
`EMAIL_PROVIDER`; the default `smtp` adapter preserves the previous Nodemailer
behaviour exactly. Provider-specific code lives only under
`apps/api/src/common/email/providers/`.

**Verification lifecycle**

1. `POST /auth/register` creates the account and, when delivery is configured,
   best-effort sends a verification link.
2. `POST /auth/resend-verification` issues a new token (rotating the previous one)
   and always returns `202` so callers cannot enumerate accounts.
3. Emailed links point to `WEB_ORIGIN/verify-email?token=...`. The page only
   renders; opening it never consumes the token (browser prefetchers and email
   scanners stay harmless).
4. `POST /auth/verify-email` with `{ "token": ... }` in the body consumes the
   token (SHA-256 hash lookup, 24-hour expiry, single-use atomic claim), updates
   `User.emailVerifiedAt`, and returns `200` on success or a consistent
   `{ code, message }` error otherwise. The web page submits through an explicit
   "Verify email" button that prevents duplicate submissions.
5. `GET /auth/session` exposes `emailVerified` from `User.emailVerifiedAt`.

Resend is limited to 3 requests/minute, verification attempts to 10/minute, and
registration/login to 5/minute. Tokens are never logged: access logs redact
`token` query parameters, only SHA-256 hashes are stored, and verification links
are built from the trusted `WEB_ORIGIN`.

**Per-recipient email limits**

Registration and resend-verification additionally bound the _recipient_ mailbox,
independent of the IP/session buckets above, so a distributed attacker rotating
IPs cannot flood one address:

| Route                            | Recipient limit | Window |
| -------------------------------- | --------------- | ------ |
| `POST /auth/register`            | 2               | 1 hour |
| `POST /auth/resend-verification` | 3               | 1 hour |

Both the IP route bucket and the recipient bucket must pass; either rejection
returns `429`. Recipient identifiers are derived with
`HMAC-SHA256(INTEGRATION_ENCRYPTION_KEY, "orbitcrm:email-recipient:" + normalizedEmail)`
(trimmed and lower-cased), so raw email addresses never appear in Redis keys,
logs, rate-limit errors, or headers. In development without the key the
identifier falls back to a plain SHA-256 of the domain-separated value; in
production the key is mandatory at startup, so the fallback can never run.
Rotating `INTEGRATION_ENCRYPTION_KEY` changes recipient identifiers and therefore
resets per-recipient windows (ephemeral 1-hour buckets, so impact is minimal).

**Deprecated `GET /auth/verify-email?token=...`**

The legacy GET endpoint no longer consumes tokens. It only redirects to
`WEB_ORIGIN/verify-email?token=...` so links already delivered by email keep
working during the migration window. It is scheduled for removal; rely on
`POST /auth/verify-email` and the web verification page instead.

**Gmail API setup (first non-SMTP provider)**

1. In Google Cloud Console, enable the **Gmail API** for the project.
2. Create a **Web application** OAuth client dedicated to mail delivery (do not
   reuse the sign-in client). Add the redirect URI used by your one-time
   consent helper, e.g. `http://localhost/`.
3. Configure the OAuth consent screen with the scope
   `https://www.googleapis.com/auth/gmail.send` and add the sending mailbox as a
   test user (or publish the app).
4. Obtain a refresh token once with `access_type=offline` and `prompt=consent`,
   then store `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`,
   and `GMAIL_SENDER_EMAIL` as server-side secrets. The refresh token is used to
   renew access tokens automatically; credentials never reach the frontend.
5. Set `EMAIL_PROVIDER=gmail`. SMTP settings are no longer required in production.
   `GMAIL_SENDER_EMAIL` must be the authenticated mailbox or a verified alias.

The adapter sends via `gmail.users.messages.send` with RFC 2822 MIME and requests
only the `gmail.send` scope. Every Gmail API and OAuth token-refresh call runs
under a hard timeout (`GMAIL_REQUEST_TIMEOUT_MS`, default 15 s) so hung upstream
connections fail predictably instead of hanging the request lifecycle. Invalid
credentials, expired refresh tokens, API errors, timeouts, and rate limits are
normalized into `EmailDeliveryError` and never include tokens or message bodies
in logs.

**Switching providers** requires only a new adapter in `providers/`, a branch in
`createEmailProvider`, env validation entries, and `EMAIL_PROVIDER=<name>` — no
change to verification logic, endpoints, or templates. Run the mocked provider
tests (`pnpm --filter @orbitcrm/api test`) before and after a switch; automated
tests never send real email. A live smoke test with real credentials is required
to confirm delivery for any provider.

### AI copilot

The Python RAG service in `apps/ai-copilot` answers questions using **live CRM data** (read at query time from the database) plus **workspace notes** (stored in pgvector and retrieved via embeddings). Google Gemini is the recommended provider: one Google AI Studio key covers both embeddings and generation.

1. Create a free key at <https://aistudio.google.com/apikey>.
2. Set `GEMINI_API_KEY` and a random `AI_INTERNAL_TOKEN` in `.env` (both are required by the Python service; the API and copilot use `AI_INTERNAL_TOKEN` as an HMAC signing secret, not a static bearer token).
3. Install dependencies and start the service from the repo root, in a second terminal alongside `pnpm dev` (which runs only the Node apps):

   ```bash
   python3 -m pip install -r apps/ai-copilot/requirements.txt
   pnpm dev:copilot
   ```

4. Ingest workspace notes through the service's `POST /api/v1/ai/ingest` endpoint, then ask questions through `POST /api/v1/ai/query` (both proxied by the NestJS API). For every call the API mints a short-lived, single-scope token bound to the session workspace; the Python service verifies it, derives the tenant only from the token, and rejects client-supplied workspace IDs. The API automatically attaches a live CRM snapshot (up to 50 recent leads, companies, contacts, and deals) to every query.
5. Open <http://localhost:3000/copilot> and choose **AI Copilot** in the sidebar to use it from the browser. Local FastAPI docs at <http://localhost:8000/docs> show the schema, but protected AI endpoints require a signed `X-AI-Internal-Token` minted per request by the API — use the `/copilot` page or route through the API for live calls. Docs are disabled when `NODE_ENV=production`.

`gemini-embedding-001` defaults to 3072 dimensions, so the provider explicitly requests `AI_EMBEDDING_DIMENSION=768` to match the `vector(768)` column. Switching to an embedding model with a different output size requires a matching migration.

The copilot is an internal service: keep it on `127.0.0.1` locally. In production it runs in the same container as the API (started by `scripts/start-all.sh` on port 8000) and is reachable only by the API. Use an `AI_INTERNAL_TOKEN` of at least 32 characters. Tokens are HMAC-signed, short-lived (60 seconds), scoped to `ai:query` or `ai:ingest`, and bound to one workspace; `/health` and `/health/ready` remain unauthenticated for probes. `GET /health/ready` checks PostgreSQL availability and copilot reachability. The API also runs a background worker that consumes webhook delivery jobs; without it, deliveries stay pending.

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

| Area         | Examples                                                                                                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health       | `GET /health`, `GET /health/ready`                                                                                                                                                                       |
| Auth         | `/auth/login`, `/auth/register`, `/auth/google`, `/auth/session`, `/auth/workspace`, `/auth/logout`, `POST /auth/verify-email`, `/auth/resend-verification` (legacy `GET /auth/verify-email` deprecated) |
| Workspaces   | `/workspaces`, `/workspaces/current`, invitations                                                                                                                                                        |
| CRM          | `/leads`, `/companies`, `/contacts`, `/pipelines`, `/deals`                                                                                                                                              |
| Work         | `/activities`, `/tasks`, `/notifications`, `/teams`                                                                                                                                                      |
| Data         | `/search`, `/duplicates`, `/imports`, `/custom-fields`, `/reports`, `/audit`                                                                                                                             |
| Account      | `/account/profile`, `/account/password`, `/account/sessions`, `/account/preferences`                                                                                                                     |
| Integrations | `/integrations`, `/integrations/:id/test`, `/integrations/:id/deliveries`                                                                                                                                |
| AI           | `/ai/query` (proxied to the Python copilot), `/ai/ingest` (workspace notes)                                                                                                                              |

Authenticated requests use the `orbitcrm_session` cookie. Browser clients must send `credentials: "include"`.

## Security

- **Sessions:** 32 random bytes encoded as base64url; the SHA-256 hash is stored in PostgreSQL and used as the Redis key; 7-day absolute / 12-hour idle TTL; server-side revocation.
- **Cookies:** `orbitcrm_session`, `HttpOnly`, `Secure` in production, `SameSite=Lax`; an optional `COOKIE_DOMAIN` is accepted only in production for a validated parent domain of `WEB_ORIGIN`.
- **CSRF:** Origin/`Sec-Fetch-Site` validation for state-changing requests, with an explicit browser-origin requirement on login and register.
- **OAuth:** Google sign-in with a short-lived AES-256-GCM encrypted state carrying the PKCE transaction.
- **Authorization:** Role-based access control with a role ceiling and permission guards.
- **Tenant isolation:** Workspace scoping is enforced in application code. Tenant-owned business tables and `audit_events` additionally use forced PostgreSQL RLS with a transaction-local workspace GUC; identity, membership, and invitation tables remain outside RLS by design and use their own access controls. Seed scripts set the same GUC before writing tenant rows.
- **AI tokens:** `AI_INTERNAL_TOKEN` is an HMAC signing secret. The API mints 60-second, single-scope tokens bound to the session workspace; the Python copilot rejects unsigned or static tokens and client-supplied workspace IDs, and derives tenant scope only from the verified token.
- **Audit:** Append-only audit events with single-level metadata redaction.
- **Integration tokens:** Encrypted at rest with AES-256-GCM.
- **Webhooks:** SSRF-guarded outbound URLs; HTTPS is required in production.
- **Rate limiting:** Redis-backed counters that fail closed when the provider is unavailable.
- **CORS:** Restricted to `WEB_ORIGIN` with credentials enabled.
- **No JWT:** Authentication uses opaque, revocable session tokens.

## Deployment

| Platform | Role                                                                 |
| -------- | -------------------------------------------------------------------- |
| Vercel   | Next.js web application                                              |
| Render   | NestJS API + BullMQ worker + AI copilot (one container)              |
| Neon     | PostgreSQL database                                                  |
| Upstash  | Redis for rate limiting, health checks, and the worker queue backend |

### Render

- One web service (`runtime: docker`) built from the root `Dockerfile` runs the API, the BullMQ
  worker, and the AI copilot (uvicorn on `127.0.0.1:8000`) as **separate processes inside one
  container**. This is not a separate Render worker service.
- `tini` is PID 1 and forwards signals to `scripts/start-all.sh`, the process supervisor. It
  restarts the worker (max 5) and copilot (max 3) with bounded exponential backoff; an API exit
  stops the container so Render replaces it. On SIGTERM all children get a bounded grace period,
  then are force-stopped and reaped.
- Docker ignores the render.yaml build/start commands; the health check
  `/api/v1/health/ready` targets the API.
- Migrations: the CD workflow runs `pnpm db:deploy` before triggering the deploy hook
- Health check: `/api/v1/health/ready`. Liveness is `/api/v1/health`; readiness adds a
  `background` section reporting worker heartbeat and AI status. Worker unavailability marks it
  `degraded` but keeps HTTP 200, so a Redis blip does not restart the container. Detailed state
  is at `/api/v1/health/worker` and `/api/v1/health/ai` (Bearer `METRICS_TOKEN`; hidden in
  production when unset), and gauges at `/api/v1/metrics`.
- Worker writes a Redis heartbeat (10s refresh, 30s TTL); stale means unhealthy. BullMQ uses
  explicit stalled/lock settings and a per-attempt claim plus short-lived outcome cache to avoid
  duplicate webhook deliveries; processing remains at-least-once.
- Operational details, failure policy, test results and rollback: `docs/audit/ORB-007A-WORKER-RELIABILITY.md`.
- Keep-warm: the `Keep warm` workflow pings the health endpoint every 10 minutes so the
  free instance does not spin down; the auth forms also retry when a request arrives
  during a cold start.

Both `REDIS_URL` and the Upstash REST variables are required in production: the API uses
Upstash for sessions/rate limiting and `REDIS_URL` for readiness checks and the worker queue.

### Vercel

The web app proxies `/api/v1` to the API so session cookies are set on the web host. Set these
project environment variables (including for each Preview deployment):

```text
NEXT_PUBLIC_API_URL=/api/v1
NEXT_PUBLIC_SITE_URL=https://orbitcrm-um.vercel.app
API_ORIGIN=https://orbitcrm-1.onrender.com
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

The API has 58 Jest suites with 365 passing tests and an enforced coverage floor (30% lines, 25% branches/functions). The AI copilot has a Python unittest suite covering chunking, prompt injection boundaries, settings, request validation, provider failures, and workspace isolation; CI runs it alongside the Node quality gates. CI also applies every Prisma migration to a clean PostgreSQL database, verifies no migrations are pending, and blocks critical dependency advisories. There is no browser e2e runner yet; that is future work.

## Known Limitations

- Tenant isolation for `ai_knowledge_base`, `audit_events`, and the other tenant-owned business tables is enforced by forced PostgreSQL RLS with transaction-local workspace context. Identity, membership, and invitation tables are intentionally outside tenant RLS and rely on dedicated authorization rules; RLS effectiveness in production depends on the application connecting with a non-superuser, non-`BYPASSRLS` role.
- The AI copilot has no embedding-model versioning, chunk deduplication, or similarity threshold; workspace notes use RAG, while CRM data is read live at query time.
- The deploy workflow runs on `main` or manual dispatch; preview environments and automated promotion are not configured.
- Render's free tier spins the single container down after 15 minutes without traffic (~1 minute cold start on the next request) and blocks outbound SMTP ports, so account emails do not send from the free deployment; Google OAuth and demo credentials still work.
- The API allows one `WEB_ORIGIN` and one `GOOGLE_CALLBACK_URL`; each preview origin needs its own values.
- The CSV importer supports quoted fields, embedded commas/newlines, CRLF, and a UTF-8 BOM, with 5,000-row and 50-column limits; it does not read `.xlsx` uploads or multi-sheet workbooks. Exports neutralize formula-leading text cells.
- Password reset and email verification require a configured email provider (SMTP by default, or the Gmail API); without one those endpoints return `email_not_configured`.
- Gmail delivery can only send from the authenticated mailbox or a verified alias, and is subject to Gmail API quotas; there is no durable outbox or retry queue.
- No billing, passkeys, enterprise SSO, native mobile app, or browser e2e runner is implemented.
- The API, worker and AI copilot share one free instance's memory and CPU; concurrency is kept low
  for stability. Online webhook deliveries are at-least-once, not exactly-once. If paid Render
  infrastructure becomes available, the worker can move to a dedicated Background Worker service.
- No production topology, SLO, or load test is committed; the live deployment is a portfolio demo.

## License

UNLICENSED. This project is published for portfolio review.
