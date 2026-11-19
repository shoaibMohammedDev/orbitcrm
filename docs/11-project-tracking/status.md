# Implementation status

Current state of the repository.

- **Tooling:** pnpm + Turborepo, strict TypeScript, ESLint, Prettier, Docker Compose, CI.
- **API:** NestJS bootstrap, Prisma/Postgres, auth (Google and email/password), workspaces,
  invitations, health endpoints.
- **Web:** Next.js App Router with public, auth, and app route groups; auth and workspace
  flows are wired to the API; dashboard is a sample-data preview.
- **Worker:** Nest bootstrap and queue/job boundaries; no processors or schedules yet.
- **Shared packages:** config, contracts, database, ui, validation; `utils` is a placeholder.
- **Not implemented:** CRM business modules, email verification, password reset, live data.
