# Implementation status

Current delivery state of the repository. Feature behavior is specified under
[`../09-features/`](../09-features/README.md); this file records status only.

- **Tooling:** pnpm + Turborepo, strict TypeScript, ESLint, Prettier, Docker Compose, and a two-job
  CI workflow (`quality` and `migrations`). 15 Jest spec files with 105 passing unit tests.
  `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass locally and
  in CI. The `migrations` job validates the Prisma schema and applies every migration to an empty
  PostgreSQL database. The dependency audit is reporting-only while a transitive high-severity
  advisory remains.
- **API:** NestJS with approximately 21 wired feature modules backed by live Prisma/Postgres
  records — auth, account, workspaces, invitations, companies, contacts, pipelines, leads, deals,
  activities, tasks, notifications, teams, audit, reports, custom fields, duplicates, imports,
  integrations, search, and contact. A global guard chain runs in the order ThrottlerGuard →
  SessionAuthGuard → `PermissionsGuard`, registered as `APP_GUARD` providers in `app.module.ts`.
  `SessionAuthGuard` uses an explicit `@Public()` allowlist and `PermissionsGuard` is fail-closed;
  guarded routes declare their required permissions or opt out with `@SkipPermissions()`. All CRM
  queries use a shared workspace-scoping helper. Uncaught `AuthError`s are returned as structured
  JSON.
- **Web:** Next.js App Router with public, auth, app, and account routes; routes and dashboards are
  wired to live APIs. Role editing exists in members settings. The two dashboards marked "Live"
  fetch once on mount and do not poll.
- **Webhooks:** an SSRF guard validates caller-supplied webhook URLs in the integrations service.
- **Worker:** Nest bootstrap with queue, job, schedule, and event boundaries. Processors, retry,
  idempotency, schedules, and graceful shutdown are scaffolds, not functioning behavior.
- **Shared packages:** config, contracts, database, ui, validation; `utils` is a placeholder.

## Feature status

- [F-01 Authentication](../09-features/authentication.md) — password and Google sign-in, single-use
  reset/verification links, Google linking, TOTP MFA with recovery codes, password-strength checks,
  session hardening, account export/deletion, and security audit events.
- [F-02 Workspace Management](../09-features/workspace-management.md) — members, roles, and
  invitations with a role-editing UI; no database constraint on pending invitations.
- [F-03 Lead Management](../09-features/lead-management.md) — CRUD and import; lead conversion
  rules are not implemented.
- [F-04 Deal Management](../09-features/deal-management.md) — CRUD and by-stage totals; deal stage
  transitions are not implemented.
- [F-05 Task Management](../09-features/task-management.md) — CRUD with `completedAt`; no task
  detail or delete UI.

## Not implemented

Sign-in gating on email verification, passkeys and enterprise SSO, lead conversion rules, deal
stage transitions, vendor-specific integrations, an e2e runner, distributed tracing, and a strict
nonce-based CSP.

CI validates the schema and migrations against an empty database but has no deployment job; no
deploy step, environment promotion, or release automation exists, so deployment readiness is not
established. The dormant demo subsystem has been removed.
