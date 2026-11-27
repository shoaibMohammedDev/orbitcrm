# Secrets and environment handling

| Field        | Value                                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                                |
| Owner        | Engineering                                                                                                                                                                                             |
| Last updated | 2026-11-20                                                                                                                                                                                              |
| Related      | [Getting started](../06-engineering-standards/getting-started.md), [Environments](../08-operations/environments.md), [Google authentication](google-authentication.md), [Threat model](threat-model.md) |

This document describes how configuration and secrets enter the runtime and how token material is
stored. It does not repeat the Google sign-in flow, which is owned by
[Google authentication](google-authentication.md), or the permission rules in
[Authorization model](authorization-model.md).

## Configuration sources

| Application | Validation                                         | Behavior                                                                                                                                                    |
| ----------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API         | Strict Zod schema in `apps/api/src/config/env.ts`. | `validateEnv` fails startup and reports the offending field names when any value is invalid. Partial Google configuration is rejected in every environment. |
| Worker      | Manual parsing in `apps/worker/src/config/env.ts`. | `REDIS_URL` is trimmed and falls back to `redis://localhost:6379` when empty; `NODE_ENV` defaults to `development`. Invalid values do not fail startup.     |
| Web         | No runtime validation.                             | Browser-visible variables such as `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL` are read with `??` fallbacks.                                            |

In production the API requires the complete Google OAuth configuration
(`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_CALLBACK_URL` together),
`INTEGRATION_ENCRYPTION_KEY` of at least 32 characters, `REDIS_URL` and `WEB_ORIGIN`. It fails
startup when any of them is missing rather than running with degraded security. Development can
start without Google credentials and without an encryption key; the encryption key then becomes a
random per-process value. Only the API enforces these production requirements.

## Local environment files

The repository root contains `.env.example`, the template for local configuration. It is the only
environment file tracked by Git: `.env` and `.env.*` are gitignored, with `.env.example` explicitly
excluded from that ignore rule. Create `.env` with `cp .env.example .env` as described in
[Getting started](../06-engineering-standards/getting-started.md), and copy in missing variable
names rather than replacing existing credentials. Never commit `.env` or any file containing real
secrets.

## Secret handling by asset

| Asset                | Handling                                                                                                                                                                                                                                                                        | Limitation                                                                                                                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session tokens       | Random 32-byte base64url value. Only its SHA-256 hash is stored in PostgreSQL; the raw token is returned once in the session cookie.                                                                                                                                            | A database read does not reveal a usable token, but a stolen live cookie remains valid until expiry or logout.                                                                                                                |
| Invitation tokens    | Random 32-byte base64url value. Only its SHA-256 hash is stored; the raw token exists only in the invitation link.                                                                                                                                                              | Possession of the link is sufficient to act; there is no second factor.                                                                                                                                                       |
| Integration tokens   | Encrypted with the AES-256-GCM `TokenCipher` before storage. Ciphertext uses the versioned `v1:iv:tag:data` format; legacy three-part ciphertext is still accepted on decrypt. The key string is reduced to 32 bytes with SHA-256, and each token gets a fresh IV and auth tag. | Ciphertext carries no key identifier, so rotating `INTEGRATION_ENCRYPTION_KEY` makes all previously stored integration tokens undecryptable. In development the random per-process key means tokens do not survive a restart. |
| Google client secret | Server-side configuration only; required in production and never exposed through a `NEXT_PUBLIC_*` variable. Not persisted in the database.                                                                                                                                     | Stored in the environment file at rest; file access is equivalent to secret access.                                                                                                                                           |
| SMTP credentials     | Optional environment variables used when sending email; email is skipped when SMTP is not configured. Not persisted in the database.                                                                                                                                            | Same environment-file exposure as other secrets.                                                                                                                                                                              |

Credentials, authorization codes, tokens and cookies must not be written to application logs.

## Cookies

`serializeCookie` sets `HttpOnly` by default and `SameSite=Lax` by default, with `Path=/`. The
`Secure` attribute is added only when the caller passes it, which callers do in production;
development cookies are therefore not `Secure`. An optional `COOKIE_DOMAIN` shares the session
cookie between web and API subdomains and is validated against a hostname-only pattern, which
blocks CRLF and cookie-attribute injection. It must be a shared parent domain, never an unrelated
or public suffix.

Two cookies carry security-relevant material: `orbitcrm_session` holds the opaque session token,
and `orbitcrm_oauth` holds the short-lived OAuth transaction and is scoped to
`/api/v1/auth/google`. The OAuth values, lifetime and comparison rules are described in
[Google authentication](google-authentication.md).

## Audit redaction

`AuditService` scrubs metadata before writing an audit event. Any top-level key whose lowercase
name contains `password`, `token`, `secret`, `authorization`, `cookie` or `apikey` has its value
replaced with `[REDACTED]`. The check is a single-level substring match: nested objects and arrays
are not inspected, so callers must not place secrets in nested metadata. The blocklist is heuristic
and does not cover novel key names.

## Limitations

- There is no vault or secret manager today. Secrets are supplied through environment variables
  loaded from the local file or the deployment environment, and are read at process start.
- The API's strict validation does not extend to the worker or web applications. A misconfigured
  worker Redis URL silently degrades to the localhost default, and the web application silently
  uses fallback URLs.
- Token-cipher key rotation is not supported in place because ciphertext has no key identifier;
  a rotation requires a migration or a deliberate loss of stored integration tokens.
- Redaction is best-effort and one level deep; see [Threat model](threat-model.md) for the
  resulting residual risk.

## Related documents

- [Getting started](../06-engineering-standards/getting-started.md)
- [Environment configuration](../08-operations/environments.md)
- [Google authentication](google-authentication.md)
- [Threat model](threat-model.md)
