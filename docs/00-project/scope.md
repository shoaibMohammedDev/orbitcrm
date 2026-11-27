# Scope and Boundaries

| Field        | Value                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                          |
| Owner        | Engineering                                                                                                                                                                                       |
| Last updated | 2026-11-20                                                                                                                                                                                        |
| Related      | [Charter](charter.md), [Feature blueprint](../01-product/feature-blueprint.md), [Known issues](../11-project-tracking/known-issues.md), [Implementation status](../11-project-tracking/status.md) |

## In scope

The product scope is the five features below plus the shared foundations that support them. Feature status and behavior are not repeated here; see the [feature blueprint](../01-product/feature-blueprint.md) and the per-feature specifications under [`docs/09-features/`](../09-features/README.md).

| ID   | Feature              |
| ---- | -------------------- |
| F-01 | Authentication       |
| F-02 | Workspace Management |
| F-03 | Lead Management      |
| F-04 | Deal Management      |
| F-05 | Task Management      |

Shared foundations in scope:

- **Engineering foundations** — monorepo tooling, and coding and documentation standards; see [`docs/06-engineering-standards/`](../06-engineering-standards/README.md).
- **Data foundations** — the Prisma schema, migrations, and the REST and DTO contract; see [`docs/04-data-and-api/`](../04-data-and-api/README.md).
- **Authorization foundations** — canonical roles, permissions, sessions, and workspace scoping; see [`docs/05-security/`](../05-security/README.md) and [ADR 0002](../10-decisions/0002-tenant-isolation.md).

## Out of scope

The following are explicitly outside the current scope. Each is excluded for a stated reason. An item may enter scope through a future decision recorded as an ADR.

| Item                                      | Reason                                                                                                                                                                                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production deployment config              | The infrastructure area covers local development and explicitly excludes production deployment configuration. No production environment, host, or deployment recipe is committed; see [`infrastructure/README.md`](../../infrastructure/README.md). |
| Email verification delivery               | The `User.emailVerifiedAt` field exists, but no verification message is sent. The delivery mechanism is undecided; see [pending decisions](../11-project-tracking/pending-decisions.md).                                                            |
| Password-reset delivery                   | No reset token is delivered to users. The mechanism and token lifetime are undecided; see [pending decisions](../11-project-tracking/pending-decisions.md).                                                                                         |
| Worker async jobs                         | The worker has a Nest bootstrap and queue and job boundaries, but no processors or schedules. It is a scaffold, not a functioning async pipeline; see [status](../11-project-tracking/status.md).                                                   |
| Vendor integrations beyond webhook config | The `Integration` and `WebhookDelivery` models support webhook configuration and delivery records. Vendor-specific connectors are not implemented; see [known issues](../11-project-tracking/known-issues.md).                                      |
| End-to-end test runner                    | No `test:e2e` script or browser test runner is configured; adding one is a separate tooling task; see [known issues](../11-project-tracking/known-issues.md).                                                                                       |
| PostgreSQL row-level security             | Tenant isolation is enforced in application code with a shared scoping helper. ADR 0002 rejects row-level security for now because of migration and session-context complexity; see [ADR 0002](../10-decisions/0002-tenant-isolation.md).           |
| Record-level ownership policies           | Ownership fields exist on leads and deals, but no record-level ownership authorization is enforced; see [known issues](../11-project-tracking/known-issues.md).                                                                                     |
| Generated OpenAPI                         | No generated OpenAPI artifact is committed or published. `packages/contracts` is the authoritative contract source, and generated artifacts must not be hand-edited; see [`api.md`](../04-data-and-api/api.md).                                     |

## Scope changes

Scope changes are tracked in the [roadmap](../11-project-tracking/roadmap.md) and, when binding, recorded as an ADR in [`docs/10-decisions/`](../10-decisions/README.md). Delivery state is not duplicated here; it lives in [`status.md`](../11-project-tracking/status.md).
