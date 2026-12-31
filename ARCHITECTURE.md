# OrbitCRM Architecture Document

## Overview

OrbitCRM is a **multi-tenant CRM SaaS** built as a **monorepo** using **pnpm workspaces** and **Turborepo** for build orchestration. The system follows a **modular, service-oriented architecture** with clear separation between API, worker, and web frontend.

---

## Repository Structure

```
orbitcrm/
├── apps/
│   ├── api/          # NestJS REST API (port 3001)
│   ├── worker/       # Background job processor (BullMQ)
│   └── web/          # Next.js 16 React frontend (port 3000)
├── packages/
│   ├── database/     # Prisma schema + generated client
│   ├── contracts/    # Shared TypeScript types/Zod schemas
│   ├── validation/   # Shared validation logic (Zod)
│   ├── ui/           # Shared React component library
│   ├── utils/        # Shared utilities
│   └── config/       # Shared ESLint/TSConfig/Prettier configs
├── infrastructure/   # Backup/restore scripts
├── scripts/          # Operational scripts
└── docker-compose.yml
```

---

## Technology Stack

| Layer                | Technology                                                   |
| -------------------- | ------------------------------------------------------------ |
| **Language**         | TypeScript 5.9 (strict)                                      |
| **Runtime**          | Node.js 24+                                                  |
| **Package Manager**  | pnpm 12+                                                     |
| **Build**            | Turborepo 2.11                                               |
| **API Framework**    | NestJS 12                                                    |
| **Frontend**         | Next.js 16 (App Router), React 19                            |
| **Database**         | PostgreSQL + Prisma 7                                        |
| **Queue**            | BullMQ 6 + Redis                                             |
| **Rate Limiting**    | Upstash Redis (serverless-ready)                             |
| **Auth**             | Session-based (SHA-256 token hash), Google OAuth, MFA (TOTP) |
| **Observability**    | Pino logging, Prometheus metrics, health endpoints           |
| **Email**            | Nodemailer (SMTP) + Gmail API                                |
| **Styling**          | TailwindCSS 4                                                |
| **State Management** | TanStack Query v5                                            |
| **Testing**          | Jest (API/worker), Vitest (web)                              |

---

## Core Architectural Principles

### 1. Multi-Tenancy (Workspace Isolation)

- **Tenant root**: `Workspace` model (not covered by RLS)
- **All business tables** include `workspaceId` column
- **Row-Level Security (RLS)** enforced via PostgreSQL policies on every workspace-scoped table, including `AuditEvent` and `AiKnowledgeBase` (migrations `20261130120000_add_leads_rls`, `20261204120000_add_rls_all_tenant_tables`, `20261207120000_add_ai_knowledge_base_rls`, and `20261226000000_add_audit_events_rls`). Identity tables, workspace memberships, and invitations are intentionally excluded because they are read/written before a workspace is active.
- **Application-level enforcement**: `RlsContextInterceptor` binds the active `workspaceId` in `AsyncLocalStorage`; `TenantPrismaService` runs each tenant query in a transaction and executes `SELECT set_config('app.current_workspace_id', $1, true)` (transaction-local) so the RLS policies fail closed when context is missing or wrong.
- **Audit and seed paths**: `AuditService.emit` and `AuditServiceQueries.list` run inside a transaction that sets the same GUC, and the demo/AI knowledge-base seeds write tenant rows inside a GUC-scoped transaction, so seeds remain subject to RLS.

### 2. Shared Contracts Package

- Single source of truth for DTOs, enums, and API contracts
- Used by API, worker, and web apps
- Zero runtime dependencies (pure TypeScript types)

### 3. Separation of Concerns

| App        | Responsibility                                           |
| ---------- | -------------------------------------------------------- |
| **API**    | HTTP requests, auth, business logic, webhook ingestion   |
| **Worker** | Async job processing (webhook delivery, scheduled tasks) |
| **Web**    | Server/Client components, React Query for data fetching  |

### 4. Security by Default

- Helmet-style headers (CSP, HSTS, X-Frame-Options, etc.)
- CSRF protection (Origin/`Sec-Fetch-Site` validation, with explicit browser-origin checks on login/register)
- Rate limiting per-session (not IP) via Upstash
- Encrypted integration secrets (AES-256-GCM with key rotation)
- Session tokens never stored in plaintext (SHA-256 hash is the Redis key and the PostgreSQL audit hash)
- MFA (TOTP) + recovery codes

---

## API Application (`apps/api`)

### Module Structure

```
src/
├── main.ts                    # Bootstrap, middleware, security headers
├── app.module.ts              # Root module, global providers
├── config/
│   └── env.ts                 # Zod-validated environment config
├── common/
│   ├── auth/                  # SessionAuthGuard, cookie/session helpers (no JWT)
│   ├── authorization/         # PermissionsGuard, roles
│   ├── context/               # RequestContext (requestId, workspaceId)
│   ├── errors/                # AuthErrorFilter
│   ├── guards/                # UpstashRatelimitGuard, CsrfGuard
│   ├── interceptors/          # RlsContextInterceptor
│   ├── observability/         # Pino logger config
│   ├── platform/              # PlatformModule (global pipes/filters)
│   └── validation/            # ParsePipe, schemas
├── health/
│   ├── health.controller.ts   # /health, /ready, /live
│   ├── metrics.controller.ts  # Prometheus /metrics
│   └── worker-health.*        # Worker heartbeat monitoring
├── infrastructure/
│   ├── database/              # PrismaModule, TenantPrismaService
│   ├── redis/                 # RedisModule (Upstash REST client)
│   └── queue/                 # BullMQ connection, webhook queues
├── modules/
│   ├── auth/                  # Login, register, MFA, OAuth
│   ├── account/               # User profile, preferences, sessions
│   ├── workspaces/            # CRUD, members, invitations
│   ├── teams/                 # Team management
│   ├── companies/             # Company CRUD
│   ├── contacts/              # Contact CRUD
│   ├── leads/                 # Lead lifecycle, conversion
│   ├── pipelines/             # Pipeline + stage management
│   ├── deals/                 # Deal CRUD, stage transitions
│   ├── activities/            # Activity logging
│   ├── tasks/                 # Task management
│   ├── notifications/         # In-app notifications
│   ├── audit/                 # Audit log
│   ├── reports/               # Pipeline/revenue reports
│   ├── custom-fields/         # Dynamic fields per entity
│   ├── duplicates/            # Duplicate detection
│   ├── imports/               # CSV import jobs
│   ├── integrations/          # Webhook management
│   ├── search/                # Full-text search
│   ├── contact/               # Unified contact view
│   └── ai/                    # AI copilot proxy
└── scripts/                   # Seed scripts
```

### Request Flow

```
HTTP Request
    │
    ├─► Trust Proxy (configurable)
    ├─► Request ID middleware (X-Request-Id header)
    ├─► Metrics middleware (Prometheus histograms)
    ├─► CORS (WEB_ORIGIN)
    ├─► Body size limit (100KB default, 3MB for /imports)
    ├─► Security headers (CSP, HSTS, etc.)
    ├─► Global Guards (execution order):
    │     1. SessionAuthGuard  → sets request.user, request.session
     │     2. CsrfGuard         → validates Origin/Sec-Fetch-Site (state-changing)
    │     3. UpstashRatelimitGuard → per-session buckets
    │     4. PermissionsGuard  → role-based access control
    ├─► RlsContextInterceptor → binds workspaceId in AsyncLocalStorage (TenantPrisma sets app.current_workspace_id per transaction)
    └─► Route handler
```

### Key Services

- **TenantPrismaService**: Extends PrismaClient, enforces workspace scoping
- **SessionAuthGuard**: Validates session cookie, loads user + active workspace
- **PermissionsGuard**: Checks `WorkspaceRole` against required permissions
- **UpstashRatelimitGuard**: Sliding window rate limiting (distributed)
- **TokenCipher**: AES-256-GCM encryption for integration secrets

---

## Worker Application (`apps/worker`)

### Purpose

Offloads long-running / unreliable operations from API:

- Webhook delivery with retry + idempotency
- Scheduled jobs (cleanup, aggregations)
- Heartbeat monitoring for worker health

### Module Structure

```
src/
├── main.ts                    # Bootstrap, graceful shutdown
├── worker.module.ts           # Providers registration
├── config/env.ts              # Worker-specific env validation
├── infrastructure/
│   ├── bullmq.connection.ts   # Redis connection parsing
│   ├── worker-runtime.ts      # Job registration, concurrency
│   ├── worker-heartbeat.service.ts  # Redis-based heartbeat
│   ├── worker-redis.service.ts      # Shared Redis client
│   └── delivery-idempotency.service.ts  # Deduplication keys
├── processors/
│   └── webhook-delivery.processor.ts   # BullMQ processor
├── queues/
│   ├── queue.registry.ts      # Queue name constants
│   └── webhook-delivery-result.queue.ts  # Result handling
├── jobs/
│   ├── job-envelope.ts        # Typed job payload wrapper
│   └── webhook-delivery-job.ts        # Job data types
├── schedules/
│   └── schedule.registry.ts   # Cron job definitions
└── security/public-url.ts     # Public URL signing
```

### Webhook Delivery Flow

```
API receives event
    │
    ├─► Creates WebhookDelivery record (status=PENDING)
    ├─► Enqueues job to BullMQ (webhook-delivery queue)
    │
Worker picks up job
    │
    ├─► Checks idempotency key (Redis SETNX)
    ├─► Decrypts webhook secret (TokenCipher)
    ├─► POSTs to webhookUrl with signature header
    ├─► On success: updates status=DELIVERED
    ├─► On failure: retries with exponential backoff (max 3)
    └─► Publishes result to webhook-delivery-result queue
```

---

## Web Application (`apps/web`)

### Structure (Next.js 15 App Router)

```
src/
├── app/
│   ├── (auth)/                # Auth pages (login, register, MFA, invite)
│   ├── (public)/              # Marketing pages (pricing, features)
│   ├── (app)/                 # Authenticated CRM pages
│   │   ├── dashboard/
│   │   ├── pipeline/          # Kanban board (@dnd-kit) + pipeline overview
│   │   ├── deals/
│   │   ├── contacts/
│   │   ├── companies/
│   │   ├── leads/
│   │   ├── activities/
│   │   ├── tasks/
│   │   ├── notifications/
│   │   ├── reports/
│   │   ├── audit-log/
│   │   ├── integrations/
│   │   ├── duplicates/
│   │   ├── imports/
│   │   ├── copilot/           # AI assistant
│   │   └── settings/
│   │       ├── workspace/
│   │       ├── members/
│   │       ├── teams/
│   │       ├── roles/
│   │       ├── pipeline/
│   │       └── custom-fields/
│   ├── account/               # User account pages
│   ├── select-workspace/      # Workspace switcher
│   ├── layout.tsx             # Root layout
│   └── page.tsx               # Landing page
├── components/
│   ├── layout/                # AppShell, navigation
│   └── ui/                    # Shared UI primitives (from @orbitcrm/ui)
├── features/
│   ├── crm/                   # CRM-specific components
│   ├── dashboard/
│   └── marketing/
├── hooks/                     # Custom React hooks
├── lib/
│   ├── api-base-url.ts        # API URL resolution
│   ├── session.ts             # Server-side session helpers
│   ├── navigation.ts          # Navigation config
│   ├── pagination.ts          # Pagination helpers
│   └── use-paginated-list.ts  # TanStack Query wrapper
└── types/
```

### Data Fetching

- **Server Components**: Direct API calls via `fetch` (with `next: { tags }` for revalidation)
- **Client Components**: TanStack Query v5 with `usePaginatedList` hook
- **Auth**: `requireActiveSession()` in layout.tsx loads session server-side

---

## Database Schema (Prisma)

### Core Models

| Model                                        | Purpose                        | Tenant-Scoped |
| -------------------------------------------- | ------------------------------ | ------------- |
| `Workspace`                                  | Tenant root                    | No (RLS root) |
| `User`                                       | Global user account            | No            |
| `WorkspaceMembership`                        | User↔Workspace + role          | Yes           |
| `WorkspaceInvitation`                        | Email invitations              | Yes           |
| `Lead`                                       | Lead management                | Yes           |
| `Company`                                    | Company accounts               | Yes           |
| `Contact`                                    | People at companies            | Yes           |
| `Pipeline` / `PipelineStage`                 | Sales pipelines                | Yes           |
| `Deal`                                       | Opportunities                  | Yes           |
| `DealStageTransition`                        | Stage history                  | Yes           |
| `Activity`                                   | Calls, emails, meetings, notes | Yes           |
| `Task`                                       | To-do items                    | Yes           |
| `Notification`                               | In-app notifications           | Yes           |
| `AuditEvent`                                 | Immutable audit trail          | Yes           |
| `Team` / `TeamMembership`                    | Team organization              | Yes           |
| `CustomFieldDefinition` / `CustomFieldValue` | Dynamic fields                 | Yes           |
| `Integration` / `WebhookDelivery`            | Webhook management             | Yes           |
| `ImportJob`                                  | CSV imports                    | Yes           |
| `AiKnowledgeBase`                            | Vector embeddings (pgvector)   | Yes           |

### Auth Models

- `Session`: SHA-256 token hash, active workspace, expiry
- `OAuthIdentity`: Google OAuth links
- `MfaFactor`: TOTP secret (encrypted)
- `MfaRecoveryCode`: Backup codes (hashed)
- `AuthToken`: Password reset, email verification, MFA challenge

### Indexing Strategy

- All tenant tables: composite index leading with `workspaceId`
- Common query patterns: `(workspaceId, createdAt)`, `(workspaceId, status)`, `(workspaceId, stageId)`

---

## Authentication & Authorization

### Session Management

1. User logs in → API creates a `Session` audit record and an opaque 256-bit token whose SHA-256 hash keys the Redis session entry (Redis decides validity; PostgreSQL is the audit log)
2. Sets `orbitcrm_session` cookie (HttpOnly, Secure in production, SameSite=Lax, optional validated parent domain)
3. Subsequent requests: `SessionAuthGuard` validates cookie against Redis → loads user + active workspace
4. Session expires at `expiresAt`, on idle timeout, or on explicit revocation

### Roles (WorkspaceRole)

| Role            | Permissions                                   | Tier   |
| --------------- | --------------------------------------------- | ------ |
| `OWNER`         | Full access, delete workspace                 | Admin  |
| `ADMIN`         | Manage members, roles, settings, integrations | Admin  |
| `SALES_MANAGER` | Manage pipelines, reports, team deals         | Member |
| `SALES_REP`     | Own leads/deals/contacts, create activities   | Member |
| `VIEWER`        | Read-only access                              | Viewer |
| `MEMBER`        | Legacy → mapped to VIEWER                     | —      |

`roleTier()` in `@orbitcrm/contracts` collapses the five canonical roles into the three user-facing
Admin / Member / Viewer tiers; route-level UI gates use `hasWorkspacePermission()` so the API
permission matrix remains the single source of truth.

### Permission Model

- `PermissionsGuard` checks required permissions per route
- Permissions and role allow-lists are defined in `@orbitcrm/contracts` (`workspace.ts`)
- Team-based access for deal visibility (future)

---

## API Contracts (`packages/contracts`)

### Public Exports

```
auth.ts        # Login, register, MFA, session types
common.ts      # Pagination, sorting, error responses
contact.ts     # Unified contact view types
crm.ts         # Lead, Company, Contact, Pipeline, Deal DTOs
platform.ts    # Platform/ops contracts (integrations, imports, custom fields)
workspace.ts   # Permissions, roles, workspace, membership, invitation types
worker.ts      # Job envelope, webhook delivery types
```

### Example: Lead DTO

```typescript
interface LeadDto {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  phone: string | null;
  status: LeadStatus; // NEW | CONTACTED | QUALIFIED | UNQUALIFIED | CONVERTED
  source: string | null;
  ownerId: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}
```

---

## Infrastructure & Deployment

### Docker Compose (Local Development)

```yaml
services:
  postgres: # PostgreSQL 17 + pgvector
  redis: # Redis 7 (local session/BullMQ backbone)
  ai-copilot: # FastAPI + pgvector RAG service
```

The API, worker and web app run on the host via `pnpm dev` against these services (see README).

### Environment Variables (Key)

| Variable                               | Required   | Description                          |
| -------------------------------------- | ---------- | ------------------------------------ |
| `DATABASE_URL`                         | Yes        | PostgreSQL connection string         |
| `REDIS_URL`                            | Yes (prod) | Redis for BullMQ + sessions          |
| `WEB_ORIGIN`                           | Yes        | Frontend origin (CORS)               |
| `GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL` | Yes (prod) | Google OAuth                         |
| `INTEGRATION_ENCRYPTION_KEY`           | Yes (prod) | 32+ char AES key                     |
| `UPSTASH_REDIS_REST_URL/TOKEN`         | Yes (prod) | Rate limiting                        |
| `EMAIL_PROVIDER`                       | No         | `smtp` or `gmail`                    |
| `AI_COPILOT_URL` + `AI_INTERNAL_TOKEN` | No         | AI service URL + HMAC signing secret |

### CI/CD (GitHub Actions)

- `.github/workflows/ci.yml`: Lint, typecheck, test, build
- `.github/workflows/deploy.yml`: Deploy to Render/Fly.io
- `.github/workflows/keep-warm.yml`: Prevent cold starts

---

## Observability

### Logging

- **Pino** structured JSON logs
- Request ID correlation (`X-Request-Id` header)
- Log levels: `fatal`, `error`, `warn`, `info`, `debug`, `trace`

### Metrics (Prometheus)

- `http_requests_total` (counter by method, route, status)
- `http_request_duration_seconds` (histogram)
- Custom business metrics via `prom-client`

### Health Endpoints

| Endpoint             | Purpose                                |
| -------------------- | -------------------------------------- |
| `GET /health`        | Liveness (always 200 if process alive) |
| `GET /ready`         | Readiness (DB + Redis connectivity)    |
| `GET /metrics`       | Prometheus scrape                      |
| `GET /health/worker` | Worker heartbeat status                |

---

## Key Design Decisions (ADRs)

### ADR 0001: Role Migration

- Legacy `MEMBER` role retained in DB for compatibility
- Runtime mapping: `MEMBER` → `VIEWER`
- New roles: `OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP`, `VIEWER`

### ADR 0002: RLS Enforcement

- PostgreSQL RLS policies on all tenant tables
- Application sets `app.current_workspace_id` via `set_config(..., true)` inside a transaction (equivalent to `SET LOCAL`)
- Defense in depth: app-level scoping + DB-level enforcement

### ADR 0003: Session over JWT

- Stateful sessions with server-side storage
- Token hash only in DB and Redis (never plaintext)
- Enables revocation, device management, audit trail

### ADR 0004: Worker Separation

- Webhook delivery moved to separate process
- Prevents API latency spikes from external HTTP calls
- Enables independent scaling

### ADR 0005: Contracts Package

- Shared types prevent drift between API and web
- Single source of truth for validation schemas
- Enables end-to-end type safety

### ADR 0006: Signed Workspace-Bound AI Tokens

- `AI_INTERNAL_TOKEN` is an HMAC-SHA256 signing secret shared by the API and the Python copilot
- The API mints a 60-second token per request (`ai:query` or `ai:ingest` scope) bound to the session workspace and sends it as `X-AI-Internal-Token`
- The Python service verifies signature, scope, and lifetime, derives `workspace_id` only from the token, and rejects workspace IDs in request bodies
- RLS on `ai_knowledge_base` remains defense in depth; `/health` and `/health/ready` stay unauthenticated for probes

---

## Development Workflow

### Common Commands

```bash
# Install dependencies
pnpm install

# Start all services (Docker)
pnpm infra:up

# Run database migrations
pnpm db:migrate

# Seed demo data
pnpm db:seed

# Start development (all apps)
pnpm dev

# Build all
pnpm build

# Lint + Typecheck
pnpm lint && pnpm typecheck

# Run tests
pnpm test
```

### Adding a New Feature

1. Define types in `packages/contracts`
2. Add validation in `packages/validation`
3. Create Prisma migration in `packages/database`
4. Implement API module in `apps/api/src/modules/`
5. Add UI components in `apps/web/src/features/`
6. Wire up data fetching with TanStack Query

---

## Security Considerations

- **Secrets**: Never committed (`.env.example` for reference)
- **Encryption**: Integration secrets encrypted at rest (AES-256-GCM)
- **Rate Limiting**: Per-session (not IP) to prevent NAT collision
- **CSRF**: Origin/`Sec-Fetch-Site` validation; login and register require a browser-origin signal
- **CSP**: Strict policy (`default-src 'none'`)
- **HSTS**: Enabled in production
- **Cookie Security**: `orbitcrm_session`, HttpOnly, Secure in production, SameSite=Lax; `COOKIE_DOMAIN` validated at startup
- **Dependency Scanning**: Dependabot + npm audit in CI

---

## Scaling Considerations

| Component     | Scaling Strategy                              |
| ------------- | --------------------------------------------- |
| API           | Horizontal (stateless), behind load balancer  |
| Worker        | Horizontal (BullMQ handles distribution)      |
| Web           | Vercel/Next.js edge + ISR                     |
| Database      | Read replicas, connection pooling (PgBouncer) |
| Redis         | Upstash (serverless) or clustered Redis       |
| Rate Limiting | Upstash (distributed, serverless-native)      |

---

## Future Extensibility Points

1. **Plugin System**: Custom field definitions + webhook events
2. **AI Integration**: `AiKnowledgeBase` + copilot proxy ready
3. **Marketplace**: Integration model supports third-party apps
4. **Multi-region**: Workspace-level data residency (future)
5. **Advanced Permissions**: Team-based deal visibility (planned)

---

_Generated from codebase analysis. Update when architecture evolves._
