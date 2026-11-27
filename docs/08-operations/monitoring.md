# Monitoring and observability

| Field        | Value                                                                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                       |
| Owner        | Engineering                                                                                                                                                                                                    |
| Last updated | 2026-11-20                                                                                                                                                                                                     |
| Related      | [Data model](../04-data-and-api/model.md), [Secrets and environment handling](../05-security/secrets.md), [Environments](environments.md), [Health controller](../../apps/api/src/health/health.controller.ts) |

This document describes the observability that exists in the repository today. There is no
monitoring stack, and no production environment, as described in [Environments](environments.md).

## Health endpoints

The API exposes two endpoints through
[`HealthController`](../../apps/api/src/health/health.controller.ts) under the global `api/v1`
prefix. Both are marked `@Public`, so neither requires a session.

| Endpoint                   | Kind      | Behavior                                                                                                              |
| -------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health`       | Liveness  | Returns `{ status: "ok", uptime }`, where `uptime` is the process uptime in seconds. It performs no dependency check. |
| `GET /api/v1/health/ready` | Readiness | Runs `SELECT 1` through `PrismaService` and returns `{ status: "ok" }` on success.                                    |

Readiness checks PostgreSQL only. It does not check Redis, even though the API requires `REDIS_URL`
in production. Both endpoints return their success payload directly; a failed readiness query
propagates as an error rather than returning a structured degraded status.

## Audit events

The API records domain activity as `AuditEvent` rows. `AuditService.emit` persists an append-only
event with an action, actor, resource, workspace, classification, optional correlation identifier,
and redacted metadata. Sensitive metadata keys are replaced with `[REDACTED]` before writing;
redaction is single-level and best-effort, as documented in
[Secrets and environment handling](../05-security/secrets.md). The `AuditEvent` entity and its
tenancy are owned by the [Data model](../04-data-and-api/model.md).

Persisted events are readable through the audit module: `GET /api/v1/audit` requires the
`audit:read` permission and returns events scoped to the active workspace, with optional filters
for action, classification, and resource type. This is an application-level audit trail, not a
monitoring or alerting facility.

## Application logging

The only application logging in use is Nest's built-in `Logger`, instantiated in exactly two places:
`EmailService` and `AuthController`.

The API declares `pino`, `pino-http`, and `nestjs-pino` as dependencies, and the worker declares
`pino`; `LOG_LEVEL` appears in [`.env.example`](../../.env.example). However, no `LoggerModule` is
imported and no `useLogger` call is wired into either application. These packages and the variable
are therefore declared but unused: the system produces no structured logs and emits no request
identifiers.

## Not present

The repository currently has none of the following:

- metrics collection or exposition;
- distributed tracing;
- alerting or on-call routing;
- error tracking or crash reporting;
- centralized log aggregation or retention;
- a monitoring stack of any kind.

## Draft: target-state observability

The following is a proposal for future work. It is not implemented and must not be read as
describing current behavior.

- Wire `nestjs-pino` through `LoggerModule` or `useLogger` and honor `LOG_LEVEL`, replacing the two
  ad-hoc `Logger` instances with a single structured logger.
- Generate a correlation identifier per request, persist it in `AuditEvent.correlationId`, and
  include it in every log line so a request can be traced across components.
- Extend readiness to verify Redis as well as PostgreSQL, so an API with a broken queue backend is
  not reported as ready.
- Define alerting on health-endpoint failures and application errors once a deployment environment
  and log sink exist.

The production topology these capabilities would depend on remains undecided; see
[Pending decisions](../11-project-tracking/pending-decisions.md).
