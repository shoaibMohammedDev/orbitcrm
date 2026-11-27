# Module boundaries

| Field        | Value                                                                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                      |
| Owner        | Engineering                                                                                                                                                                                   |
| Last updated | 2026-11-20                                                                                                                                                                                    |
| Related      | [Architecture overview](../03-architecture/overview.md), [Coding standards](coding-standards.md), [Feature-driven development](feature-driven-development.md), [Root README](../../README.md) |

## Workspace packages and dependency directions

The repository is a pnpm workspace with `apps/*` and `packages/*`. Package names use the `@orbitcrm/*` scope. The table records the role of each package; the [root README](../../README.md) lists the scripts that operate on them.

| Package                | Role                                                             | Workspace dependencies            |
| ---------------------- | ---------------------------------------------------------------- | --------------------------------- |
| `@orbitcrm/config`     | Shared ESLint and tsconfig presets; no runtime code.             | none                              |
| `@orbitcrm/contracts`  | API and queue contracts, canonical roles and permissions.        | none                              |
| `@orbitcrm/validation` | Zod schemas derived from contracts.                              | contracts                         |
| `@orbitcrm/database`   | Prisma schema, migrations, generated client, and scoped helpers. | none (uses `@prisma/client`)      |
| `@orbitcrm/ui`         | Shared React components.                                         | none (React as a peer dependency) |
| `@orbitcrm/utils`      | Empty scaffold reserved for framework-agnostic utilities.        | none                              |

Allowed dependency direction, read left to right:

`config` and `contracts` → `validation` → `api`, `worker`, `web`; `database` → `api`, `worker`; `ui` → `web`.

`contracts` and `validation` do not depend on any app. `database` is consumed only by the API and worker, never by the web app. `ui` is consumed only by the web app, which transpiles it through `transpilePackages` in `apps/web/next.config.ts`. `utils` currently has no consumers. The system-level view and the binding choices are in [`../03-architecture/overview.md`](../03-architecture/overview.md) and [`../10-decisions/`](../10-decisions/README.md).

## Import conventions

- Import workspace packages by their `@orbitcrm/*` package name, not by relative paths into another package's `src` directory.
- Respect each package's declared `exports`; do not deep-import files that are not exported.
- Within `apps/web`, use the `@/*` alias defined in its `tsconfig.json` for local source files.
- Within a backend feature module, use relative imports for files in that module and package imports for shared code.
- Keep generated Prisma client imports behind `@orbitcrm/database`; application code does not import `@prisma/client` directly.

## Backend layout

The NestJS API in `apps/api/src` is organized as follows:

- `modules/<feature>/` — one feature module containing its `*.controller.ts`, `*.service.ts`, and `*.module.ts`. Feature names match code names; the [feature inventory](../01-product/feature-blueprint.md) maps display names to features.
- `common/` — cross-cutting code used by multiple features: authentication guards and decorators, authorization, tenancy context and relation checks, errors, audit, email, security utilities, and HTTP helpers.
- `infrastructure/` — adapters to external systems: Prisma service and module, Redis factory and throttler storage, and queue registry.
- `config/` — environment parsing, consumed once by `ConfigModule` in `app.module.ts`.

Shared infrastructure is registered globally in `AppModule`: `PrismaModule` provides the database client and `PlatformModule` provides the cross-cutting platform providers. Feature modules inherit them from the global registration instead of declaring their own copies.

## Frontend layout

`apps/web/src` separates feature code from routing:

- `features/<feature>/` — components, hooks, types, and data access for one feature.
- `app/` — thin App Router wrappers that compose feature components and define routes. Route files should not contain business logic.
- `components/` and `hooks/` — genuinely shared primitives and hooks that are not tied to a single feature.

## Shared infrastructure

Cross-cutting concerns are implemented once and reused. Workspace scoping, authentication, authorization, rate limiting, and Prisma access live in `common/` and `infrastructure/` on the API side; the [tenant isolation ADR](../10-decisions/0002-tenant-isolation.md) explains the scoping contract. Workers reuse `@orbitcrm/contracts`, `@orbitcrm/validation`, and `@orbitcrm/database` rather than duplicating domain logic.

## Forbidden couplings

These couplings are not allowed. A change that introduces one is not acceptable without a new ADR:

- No backend code imports `@orbitcrm/ui` or any React package.
- No web code imports `@orbitcrm/database`, `@prisma/client`, or backend-only packages.
- No feature imports another feature's internal files. Shared behavior belongs in `common/`, `contracts`, or a shared package.
- No shared package imports an app, and `contracts` and `validation` do not import framework or database code.
- No route file under `apps/web/src/app` implements feature business rules.

See [feature-driven development](feature-driven-development.md#mapping-features-to-code) for the feature-to-folder mapping and [coding standards](coding-standards.md) for commenting expectations in each area.
