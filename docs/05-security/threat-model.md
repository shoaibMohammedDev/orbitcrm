# Threat model

| Field        | Value                                                                                                                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                           |
| Owner        | Engineering                                                                                                                                                                                        |
| Last updated | 2026-11-20                                                                                                                                                                                         |
| Related      | [Google authentication](google-authentication.md), [Authorization model](authorization-model.md), [Secrets handling](secrets.md), [Tenant isolation ADR](../10-decisions/0002-tenant-isolation.md) |

## Scope

This document records the assets, trust boundaries and threat mitigations that apply to OrbitCRM
today. It describes current behavior, including known gaps, and does not claim guarantees that
are not enforced in code. The Google sign-in flow is owned by
[Google authentication](google-authentication.md); roles and permissions are specified in
[Authorization model](authorization-model.md); environment and key handling is specified in
[Secrets handling](secrets.md). Binding decisions live in
[ADR 0001](../10-decisions/0001-role-model.md) and
[ADR 0002](../10-decisions/0002-tenant-isolation.md).

## Assets

| Asset              | Description                                                                              | Protection today                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Session tokens     | Opaque bearer tokens that identify a signed-in user and their active workspace.          | Only the SHA-256 hash is stored in PostgreSQL. The raw token travels in an HttpOnly, `SameSite=Lax` cookie, with `Secure` in production. |
| Invitation tokens  | Opaque tokens sent to invitees to accept a workspace invitation.                         | Only the SHA-256 hash is stored; the raw token exists only in the invitation link.                                                       |
| Integration tokens | Third-party secrets supplied by workspace administrators for webhook integrations.       | Encrypted with AES-256-GCM before storage and omitted from API responses.                                                                |
| Workspace data     | CRM and operations records, custom fields, teams, imports and workspace settings.        | Workspace-scoped queries keyed by the session's active workspace; application-level authorization.                                       |
| Audit events       | Records describing who performed which action on which resource, with optional metadata. | Stored in PostgreSQL; metadata is scrubbed with a one-level key blocklist before writing.                                                |

## Trust boundaries

The API is the only component that validates sessions and enforces permissions. The browser,
PostgreSQL, Redis, Google and webhook targets are each a separate boundary; none is trusted merely
because of its network location. Database and cache connections are protected by credentials in
the connection URL, and the API enforces workspace scope in application code rather than in the
database.

```mermaid
flowchart LR
  subgraph BrowserZone["Browser"]
    B["Web app and session cookie"]
  end
  subgraph ApiZone["API boundary"]
    A["NestJS API<br/>SessionAuthGuard, PermissionsGuard, throttler"]
  end
  subgraph DataZone["Data zone"]
    PG[("PostgreSQL<br/>SHA-256 token hashes, workspace-scoped rows")]
    R[("Redis<br/>rate-limit counters")]
  end
  subgraph ExternalZone["External"]
    G["Google IdP<br/>authorization and token endpoints"]
    W["Webhook targets<br/>caller-supplied URLs"]
  end
  B -->|"HTTPS, cookie"| A
  A -->|"TLS, scoped queries"| PG
  A -->|"TLS, atomic increment"| R
  B -->|"redirect and authorization code"| G
  G -->|"ID token to API callback"| A
  A -->|"outbound fetch, 5s timeout"| W
```

Crossing from the browser to the API requires a valid session cookie except on public handlers.
Crossing from the API to PostgreSQL requires both a valid session context and explicit workspace
scoping; there is no PostgreSQL Row-Level Security. Crossings to Google and to webhook targets
are outbound and validated as described below.

## Threats and mitigations

| Threat                                        | Mitigation in place                                                                                                                                                                                                                                                                                                          | Residual risk                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-tenant access                           | Session-derived workspace context, shared `scopedWhere`/`scopedCreate` helpers and relation checks; services re-check that the context workspace matches the identifier used; `PermissionsGuard` reads the role from that same context.                                                                                      | Isolation is application-level only. No RLS exists, so a query that omits the helper is not automatically blocked, and caller-supplied filters must never override the session scope. Isolation is claimed only for operations covered by the helpers, the retained checks and their tests ([ADR 0002](../10-decisions/0002-tenant-isolation.md)). |
| Session or invitation token theft             | Raw tokens are shown once; only SHA-256 hashes are stored. Cookies are HttpOnly, `SameSite=Lax` and `Secure` in production; OAuth state is authenticated ciphertext. Idle timeout, revocation on credential/privilege changes, CSP, HSTS, X-Frame-Options and an Origin check on cookie-auth mutations add defence in depth. | A stolen live cookie still works until revoked. CSP currently allows inline Next.js scripts/styles, so nonce-based strict CSP remains a future hardening step.                                                                                                                                                                                     |
| OAuth CSRF and replay                         | Random state, PKCE S256 verifier and challenge, and a nonce carried in an AES-256-GCM authenticated state token; the nonce is compared with `timingSafeEqual` after a length check. Transactions expire after 10 minutes with a 60-second future tolerance for clock skew, so no OAuth cookie is needed.                     | The state token is authenticated but not single-use; replay resistance relies on the provider accepting each authorization code once and on nonce verification. Rotating the encryption key invalidates in-flight tokens. See [Google authentication](google-authentication.md) for the flow itself.                                               |
| Open redirect                                 | `sanitizeRedirectPath` accepts only a single-leading-slash relative path; absolute URLs, protocol-relative `//` paths, backslashes, control characters and paths over 512 characters fall back to `/dashboard`. It is applied both when creating and when parsing the OAuth transaction.                                     | Same-origin paths are accepted without an allow-list of known routes. An attacker cannot redirect to another origin, but can choose any in-app path.                                                                                                                                                                                               |
| Privilege escalation                          | Access is an explicit allow-list per role, not derived from rank. `checkRoleChange` applies an OWNER-only rule, a role ceiling, a self-modification rule and a peer-or-higher rule, with owner exemptions, plus last-owner and last-workspace protection. `PermissionsGuard` is fail-closed.                                 | There are no record-level policies or row-level ownership: a role with a write permission can act on any record it can reach within its workspace. Raw database writes, or a future endpoint that omits the hierarchy check, bypass the ceiling. See [Authorization model](authorization-model.md).                                                |
| SSRF through webhook URL validation           | `assertPublicUrl` requires HTTPS in production (HTTP only in development) and rejects `localhost`, `0.0.0.0`, `::1`, `127/8`, `10/8`, `192.168/16`, `169.254/16` and `172.16–31/16`. Validation runs on create and on test; delivery uses a five-second timeout.                                                             | The hostname is checked before DNS resolution, so DNS rebinding and public names that resolve to private addresses are not detected. Redirects followed by the HTTP client are not re-validated.                                                                                                                                                   |
| Secret leakage through logs and audit records | Audit metadata is redacted recursively by sensitive key name. Integration tokens and TOTP secrets are encrypted with AES-256-GCM; the token format now carries a key id and accepts a previous key during rotation. Structured pino logs redact cookies, authorization headers and password/token fields.                    | Redaction remains a blocklist, so unusual key names can slip through. Logs are local unless an operator configures aggregation; TOTP recovery codes are shown once and stored only as hashes.                                                                                                                                                      |
| Rate-limit bypass                             | Throttling uses Redis with an atomic Lua increment; trackers combine client IP and email for auth endpoints, and login/reset endpoints block after the limit. `TRUST_PROXY` resolves client IPs behind the configured proxy.                                                                                                 | In production a Redis failure fails closed rather than weakening limits, which can cause an outage until Redis recovers. Distributed credential-stuffing across IPs and emails remains possible without a global signal.                                                                                                                           |
| Missing hardening                             | CORS is restricted to `WEB_ORIGIN`. Responses set CSP, HSTS in production, X-Frame-Options, Permissions-Policy, Referrer-Policy and nosniff, with an `X-Request-Id` on every response. The API enables shutdown hooks.                                                                                                       | The worker remains a scaffold with no signal handling. CSP is not nonce-based; HSTS preload is not requested.                                                                                                                                                                                                                                      |

## Residual risk

The strongest controls here are the token-hash storage, the cookie attributes and the explicit
permission model. Tenant isolation, SSRF protection and rate limiting depend on application code
being applied deliberately, and the hardening gaps above remain open. These are accepted for the
current stage; revisit them when stricter isolation or multi-instance deployment is required, as
recorded in [ADR 0002](../10-decisions/0002-tenant-isolation.md).

## Related documents

- [Google authentication](google-authentication.md)
- [Authorization model](authorization-model.md)
- [Secrets handling](secrets.md)
- [Environment configuration](../08-operations/environments.md)
