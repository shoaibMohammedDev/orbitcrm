# Non-functional requirements

| Field        | Value                                                                                                                                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status       | Accepted                                                                                                                                                                                                                                                     |
| Owner        | Engineering                                                                                                                                                                                                                                                  |
| Last updated | 2026-11-20                                                                                                                                                                                                                                                   |
| Related      | [Tenant isolation](../10-decisions/0002-tenant-isolation.md), [Authorization model](../05-security/authorization-model.md), [Quality gates](../07-testing-and-quality/quality-gates.md), [Coding standards](../06-engineering-standards/coding-standards.md) |

## Scope and conventions

This category states cross-feature quality requirements. Each item is labelled with its state:
**Current (met)** describes behavior present in the repository today, **Current (gap)** describes a
requirement not yet satisfied, and **Target** describes the intended end state. A gap is not an
achieved requirement. Detailed feature rules and acceptance criteria stay in the feature
specifications under [`../09-features/`](../09-features/README.md).

## Security

| ID         | Requirement                                                                                                                                      | State                  | Notes                                                                                                                                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-SEC-01 | Tenant isolation is enforced on every workspace-scoped operation.                                                                                | Current (met), limited | Isolation is application-level through the shared scoping helper and context checks. PostgreSQL Row-Level Security is not used; a query that bypasses the helper is not automatically caught. See [ADR 0002](../10-decisions/0002-tenant-isolation.md). |
| NFR-SEC-02 | Session tokens are not stored in plaintext.                                                                                                      | Current (met)          | Only the SHA-256 digest is persisted; the raw token is returned only in the response cookie.                                                                                                                                                            |
| NFR-SEC-03 | OAuth authorization requests use PKCE with the S256 challenge method, state and nonce, and tokens are verified against the configured client ID. | Current (met)          | Only identities with a verified email are accepted. Upstream failure detail is not exposed to callers.                                                                                                                                                  |
| NFR-SEC-04 | Caller-supplied webhook URLs are guarded against server-side request forgery.                                                                    | Current (met), limited | HTTPS is required in production and loopback, private and link-local hosts are rejected. The hostname is checked before DNS resolution, so a public name resolving to a private address is not detected.                                                |
| NFR-SEC-05 | Authentication and contact endpoints are throttled.                                                                                              | Current (met)          | Per-endpoint limits override the shared `auth` bucket. Storage is Redis-backed with an in-process fallback; see [NFR-PER-03](#performance).                                                                                                             |
| NFR-SEC-06 | Sensitive values are redacted from audit metadata.                                                                                               | Current (gap)          | Redaction is a single-level substring blocklist on key names; nested objects and arrays are not inspected and must not carry secrets. Recursive redaction is the target.                                                                                |
| NFR-SEC-07 | Authentication and permission guards deny by default.                                                                                            | Current (met)          | The session guard is global with an explicit public allowlist, and the permissions guard rejects handlers with no declared permission. See the [authorization model](../05-security/authorization-model.md).                                            |

## Correctness

| ID         | Requirement                                                                                            | State                  | Notes                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-COR-01 | Source compiles under strict TypeScript with no unchecked index access or implicit optional looseness. | Current (met)          | `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are enabled in the shared TypeScript base configuration.                                     |
| NFR-COR-02 | Request input is validated before it is applied.                                                       | Current (met), limited | Zod schemas validate most mutation payloads. Some endpoints still rely on manual checks rather than a schema, so uniform schema validation is the target.          |
| NFR-COR-03 | Money totals use exact decimal arithmetic and do not mix currencies.                                   | Current (met)          | Open-deal totals are summed with Prisma decimal arithmetic and reported per currency without conversion; see [deal management](../09-features/deal-management.md). |

## Performance

| ID         | Requirement                                                                                            | State                  | Notes                                                                                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-PER-01 | Tenant-scoped list and report queries are supported by composite indexes that lead with `workspaceId`. | Current (met)          | The database schema defines workspace-leading composite indexes on the CRM tables.                                                                                                              |
| NFR-PER-02 | Cross-entity search bounds each entity's result set.                                                   | Current (met)          | Search returns at most five matches per entity type.                                                                                                                                            |
| NFR-PER-03 | Throttling counters are shared across process instances.                                               | Current (met), limited | Redis is used when `REDIS_URL` is configured and reachable; otherwise an in-process map is used. The fallback is per process and is not shared, so limits are weaker when Redis is unavailable. |

## Compatibility

| ID         | Requirement                                                       | State         | Notes                                                                                                            |
| ---------- | ----------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------- |
| NFR-CMP-01 | The platform targets Node 26, pnpm 12, PostgreSQL 17 and Redis 7. | Current (met) | Engine declarations require Node 26 and pnpm 12; the local infrastructure uses PostgreSQL 17 and Redis 7 images. |

## Maintainability

| ID         | Requirement                                                                                    | State                 | Notes                                                                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-MNT-01 | Non-obvious business rules, security assumptions and public interfaces are documented in code. | Target                | The commenting rules are defined by [ORB-ENG-STD-002](../06-engineering-standards/coding-standards.md), whose status is Accepted. Conformance is a review expectation, not a verified gate. |
| NFR-MNT-02 | Each implemented feature area has a dedicated FDD specification.                               | Current (in progress) | Specifications are being added under [`../09-features/`](../09-features/README.md); requirements link to them rather than duplicating their rules.                                          |

## Reliability and observability

| ID         | Requirement                                                     | State         | Notes                                                                                                                                              |
| ---------- | --------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-REL-01 | Liveness and readiness endpoints are available.                 | Current (met) | The health controller exposes liveness and a readiness check that queries the database.                                                            |
| NFR-REL-02 | The API drains in-flight work and closes resources on shutdown. | Current (gap) | No graceful-shutdown hooks are registered in the API bootstrap.                                                                                    |
| NFR-REL-03 | Background jobs execute asynchronously through the worker.      | Current (gap) | The worker is a scaffold: it has bootstrap and queue/job boundaries but no processors or schedules.                                                |
| NFR-OBS-01 | Logs are structured and consistently configured.                | Current (gap) | `pino`, `pino-http` and `nestjs-pino` are installed but not wired into the application or worker; the default Nest logger is used.                 |
| NFR-OBS-02 | Metrics and request tracing are exposed for operational use.    | Current (gap) | No metrics or tracing instrumentation exists.                                                                                                      |
| NFR-OBS-03 | End-to-end tests verify critical flows.                         | Current (gap) | No e2e runner is configured in any workspace, and no `test:e2e` script is defined; see the [test strategy](../07-testing-and-quality/strategy.md). |
| NFR-OBS-04 | A minimum coverage threshold gates the build.                   | Current (gap) | Jest collects coverage-related settings but defines no coverage threshold; see [quality gates](../07-testing-and-quality/quality-gates.md).        |
