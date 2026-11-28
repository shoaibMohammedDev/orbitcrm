# Authentication

| Field         | Value                                                                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status        | Accepted                                                                                                                                                                                                               |
| Owner         | Engineering                                                                                                                                                                                                            |
| Last updated  | 2026-11-20                                                                                                                                                                                                             |
| Feature ID    | F-01                                                                                                                                                                                                                   |
| Related links | [Feature blueprint](../01-product/feature-blueprint.md), [Requirements](../02-requirements/functional.md), [Google authentication](../05-security/google-authentication.md), [Data model](../04-data-and-api/model.md) |

## Overview and goals

Authentication establishes who a caller is and which workspace they are acting in. F-01 covers password registration and sign-in, Google OpenID Connect sign-in, opaque database-backed sessions, active-workspace selection, and self-service account management (profile, preferences, password, and sessions). Its goal is to produce one session shape regardless of sign-in method, scoped to a personal workspace owned by the user.

The authoritative description of the Google protocol flow, scopes, secrets, and environment is [Google authentication](../05-security/google-authentication.md); this specification links to it rather than duplicating it. Requirements are owned by [functional requirements §F-01](../02-requirements/functional.md).

## Scope

In scope:

- Registration and password sign-in, with scrypt hashing and password policy.
- Google authorization-code sign-in with PKCE S256, nonce, and state.
- Opaque session tokens in an HttpOnly cookie, active-workspace selection, sign-out, and session revocation.
- Explicit Google account linking for an already signed-in user.
- Account profile, preferences, password change, and session listing/revocation.

Out of scope (owned elsewhere): the role permission matrix and role-change rules in [authorization model](../05-security/authorization-model.md), workspace and membership lifecycle in [workspace management](workspace-management.md), tenant isolation in ADR 0002, and the shared Google configuration and Cloud Console setup in [Google authentication](../05-security/google-authentication.md).

Explicit non-goals: automatic linking of a Google identity to an existing email account, application-level email verification for password accounts, password-reset delivery, and storing provider access or refresh tokens.

## User stories and workflows

- As a visitor, I register with name, email, and password and receive a session scoped to a new personal workspace.
- As a user, I sign in with a password or Google and resume work without choosing a workspace when I have one membership.
- As a member of several workspaces, I choose an active workspace after sign-in and can switch later.
- As a signed-in user, I link a Google identity to my account, provided the Google email matches my account email.
- As a signed-in user, I manage my profile and preferences, change my password, and revoke sessions.

Password sign-in follows the same session-creation path as registration; Google sign-in adds the provider exchange and the link-intent branch.

Sign-in workflow:

```mermaid
sequenceDiagram
    actor User
    participant Web as Web app
    participant API as Auth controller
    participant Google
    participant DB as PostgreSQL
    User->>Web: Choose Continue with Google
    Web->>API: GET /auth/google?redirect=/dashboard
    API->>API: Create state, PKCE S256 verifier and nonce; set OAuth cookie
    API-->>Web: 302 to Google authorization URL
    Web->>Google: Authorization request with state, challenge, nonce
    Google-->>API: GET /auth/google/callback?code&state
    API->>API: Validate state and transaction in constant time
    API->>Google: Exchange code with PKCE verifier
    Google-->>API: ID token
    API->>API: Verify signature, issuer, audience, expiry, nonce, verified email
    API->>DB: Transaction: user + identity + personal workspace + OWNER membership
    API->>DB: Create session; store only SHA-256 token hash
    API-->>Web: 302 with HttpOnly session cookie
    Web-->>User: Dashboard, or /select-workspace for multiple memberships
```

Google account linking intent:

```mermaid
sequenceDiagram
    actor User
    participant Web as Web app
    participant API as Auth controller
    participant Google
    participant DB as PostgreSQL
    User->>Web: Start linking from a signed-in account
    Web->>API: GET /auth/google?intent=link&redirect=/dashboard
    API->>API: Validate live session; bind linkUserId to transaction
    API-->>Web: 302 to Google authorization URL
    Web->>Google: Authorization request with state, challenge, nonce
    Google-->>API: GET /auth/google/callback?code&state
    API->>API: Validate state, nonce, verified email and same session user
    API->>DB: Insert identity for the signed-in user; set emailVerifiedAt
    API-->>Web: 302 to redirect path; no session cookie issued
    Note over API: Missing session, email mismatch or claimed identity returns an error
```

## Business rules

Only rules enforced in code are listed here.

- **BR-01 Password policy.** Registration accepts a password of 8 to 128 characters; emails are trimmed, lowercased, and capped at 320 characters; names are trimmed and capped at 200. Validation failures are rejected before any write.
- **BR-02 Hashing.** Passwords are stored as `scrypt$salt$derived` with a 16-byte salt and 64-byte derived key. Verification parses and length-checks the encoding, then compares derived keys with `timingSafeEqual`.
- **BR-03 Session token.** Each session gets `randomBytes(32).toString("base64url")`. Only its SHA-256 digest is persisted; the raw token exists solely in the cookie and is never serialized into a JSON body.
- **BR-04 Cookie attributes.** The session cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production, and has a 7-day `Max-Age`; an optional `COOKIE_DOMAIN` is validated against a hostname-only pattern. Sign-out revokes the token and clears the cookie.
- **BR-05 OAuth transaction.** State, PKCE verifier, and nonce are each 32 random bytes base64url-encoded; the verifier becomes a base64url SHA-256 challenge (S256). The transaction is encrypted with AES-256-GCM and carried in the OAuth `state` parameter with a 10-minute TTL and a 60-second future-skew tolerance; no OAuth cookie is set.
- **BR-06 OAuth comparisons and identity.** The state token's GCM tag is verified on decryption and the nonce uses constant-time comparison. The ID token audience is pinned to the configured client ID, only `email_verified` identities are accepted, and the email is normalized to lowercase.
- **BR-07 Redirect safety.** Redirect targets must be a single-slash relative path of at most 512 characters, with no backslash and no control characters; anything else falls back to `/dashboard`.
- **BR-08 No automatic linking.** A Google email matching an existing user returns `account_link_required` (409). Linking requires a live session; the callback must be completed by the same user recorded in the transaction. An identity already owned by another user returns `link_conflict`, and an email mismatch returns `link_email_mismatch`.
- **BR-09 Atomic provisioning.** User, OAuth identity (Google only), personal workspace, and `OWNER` membership are created in one Prisma transaction; a failure persists nothing. On later logins, `ensurePersonalWorkspace` uses idempotent upserts so no duplicate workspace is created.
- **BR-10 Workspace activation.** A session with exactly one membership starts with that workspace active. More than one membership leaves it null and redirects to `/select-workspace`. Switching revalidates membership and that the session is live and unrevoked before persisting; forbidden workspace returns 403 and a stale session returns 401.
- **BR-11 Throttling.** Google start and callback allow 20 requests per 60 seconds, register 5, login 10, and password change 5, overriding the global `auth` bucket of 10 per 60 seconds.

### Rules not implemented

- Email verification for password accounts and password-reset request/delivery; the corresponding web pages are previews. Google's `email_verified` claim is not an application verification flow.
- Automatic account linking, by design (BR-08).
- Audit-event emission for authentication and account mutations; see [Observability and audit](#observability-and-audit). FR-X-04 therefore does not yet hold for this feature.

## Entities and data

The Prisma schema in `packages/database/prisma/schema.prisma` is authoritative; see the [data model](../04-data-and-api/model.md) for the catalog, constraints, and relationships. This feature touches:

- **User** — global account identity and profile; unique email, optional `passwordHash` and `emailVerifiedAt`.
- **OAuthIdentity** — linked external login; unique `(provider, providerAccountId)`, currently only `GOOGLE`.
- **Session** — database-backed login; unique `tokenHash`, `revokedAt`, and optional `activeWorkspaceId`.
- **Workspace** — tenant root created as the user's personal workspace at provisioning.
- **WorkspaceMembership** — the `OWNER` role binding that anchors the session's active workspace.

`UserPreference` stores the email-notification flag, locale, and time zone used by the account endpoints.

## Authorization slice

The full matrix belongs to [authorization model](../05-security/authorization-model.md); it is not repeated here. F-01 uses session identity, not workspace permissions: authentication and account routes carry no `@RequirePermissions`, so access is decided by a live session, and the workspace becomes an attribute of that session.

| Who                                 | Action                                                                              | Resource                     | Scope                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------- |
| Anonymous (`@Public`)               | Register, sign in, start/complete Google sign-in, sign out                          | Own account and session      | Request; provider identity verified by Google |
| Signed-in user (`SessionAuthGuard`) | Read session and active workspace; select workspace                                 | Own session                  | Own session; membership revalidated on switch |
| Signed-in user (`SessionAuthGuard`) | Read/update profile, read/update preferences, change password, list/revoke sessions | Own account and own sessions | Own user id; revoke is filtered by `userId`   |

Most auth routes are `@Public` (Google start/callback, register, login, logout) or session-only (`/auth/session`, `/auth/workspace`). All `/account/*` endpoints require a live session via `SessionAuthGuard`. No permission is evaluated and no tenant filter is applied beyond the caller's own identifiers; role-based access applies only after a workspace is active, in other features.

## API endpoints

All paths are prefixed with `/api/v1` by `app.setGlobalPrefix("api/v1")`; conventions are in [api.md](../04-data-and-api/api.md).

| Method | Path                           | Access                                           | Purpose                                                         |
| ------ | ------------------------------ | ------------------------------------------------ | --------------------------------------------------------------- |
| GET    | `/api/v1/auth/google`          | Public; `intent=link` requires a session         | Begin Google sign-in or link flow                               |
| GET    | `/api/v1/auth/google/callback` | Public callback; link flow validates the session | Exchange code, verify identity, create session or link identity |
| POST   | `/api/v1/auth/register`        | Public                                           | Register with name, email, and password                         |
| POST   | `/api/v1/auth/login`           | Public                                           | Sign in with email and password                                 |
| GET    | `/api/v1/auth/session`         | Session                                          | Return user, memberships, active workspace, expiry              |
| POST   | `/api/v1/auth/workspace`       | Session                                          | Set the active workspace after membership revalidation          |
| POST   | `/api/v1/auth/logout`          | Public; clears cookie if present                 | Revoke session token and clear cookie                           |
| GET    | `/api/v1/account/profile`      | Session                                          | Return the signed-in user's profile                             |
| PATCH  | `/api/v1/account/profile`      | Session                                          | Update the profile name                                         |
| GET    | `/api/v1/account/preferences`  | Session                                          | Return notification, locale, and time-zone preferences          |
| PATCH  | `/api/v1/account/preferences`  | Session                                          | Upsert preferences                                              |
| PATCH  | `/api/v1/account/password`     | Session                                          | Change password after current-password verification             |
| GET    | `/api/v1/account/sessions`     | Session                                          | List active sessions with the current one flagged               |
| DELETE | `/api/v1/account/sessions/:id` | Session                                          | Revoke one of the caller's sessions                             |

## Frontend

App Router routes live under `apps/web/src/app`:

- `(auth)/login`, `(auth)/register`, `(auth)/forgot-password`, `(auth)/reset-password`, `(auth)/verify-email`, `(auth)/invite/[token]`, and the shared `(auth)/layout`.
- `select-workspace` for membership choice after sign-in.
- `account/profile`, `account/preferences`, `account/security`, `account/sessions`, `account/notifications`, and the shared `account/layout`.

Key components are `credentials-form.tsx`, `google-sign-in-button.tsx`, `auth-error-notice.tsx`, `auth-divider.tsx`, `workspace-picker.tsx`, and `auth-preview-notice.tsx` under `apps/web/src/features/auth/components`, plus `profile-form.tsx`, `preferences-page.tsx`, `security-page.tsx`, `sessions-list.tsx`, and `account-nav.tsx` under `apps/web/src/features/account/components`. Error codes from `packages/contracts/src/auth.ts` are mapped to text in `auth-error-notice.tsx`.

## Data flow

See [data flow](../03-architecture/data-flow.md) for the general request and write paths. Feature-specific notes: account provisioning runs in a single Prisma transaction and the session row is created only after it succeeds; the OAuth state, verifier, nonce, and link user id travel in a short-lived cookie scoped to `/api/v1/auth/google` rather than in the database; provider tokens are discarded after ID-token validation. No worker or queue is involved—session creation, revocation, and account writes are synchronous in the API process.

## Observability and audit

The API sets throttling headers (`setHeaders: true`) and `AuthController` logs only unexpected, non-`AuthError` failures by error name; known auth error codes are returned to the client without being logged. Tokens, cookies, provider codes, and secrets are never logged. Session rows retain a truncated IP address (64 characters) and user agent (512 characters) for the session list.

Limits: the auth and account modules emit no `AuditService` events, so sign-in, link, workspace selection, password change, and session revocation produce no `AuditEvent` rows (FR-X-04 remains open for F-01). Logging is limited to unexpected-error names, without per-event correlation identifiers.

## Acceptance criteria

Each criterion is traceable to a requirement in [functional requirements](../02-requirements/functional.md) and demonstrated by the named existing test file.

- **AC-F01-01** — Given valid registration data, when a user registers and signs in with that password, then an authenticated session is returned. [FR-F01-01](../02-requirements/functional.md). Tests: `auth.controller.spec.ts`, `auth.service.spec.ts`, `account.service.spec.ts`.
- **AC-F01-02** — Given a password of 8 to 128 characters, when it is hashed and verified, then storage uses `scrypt$salt$derived` and verification is constant time and rejects malformed encodings. FR-F01-01. Tests: `password.service.spec.ts`.
- **AC-F01-03** — Given a new Google identity with a verified email, when the callback completes, then a user, identity, personal workspace, and `OWNER` membership are created atomically and a session is issued. FR-F01-02. Tests: `google/google-oauth.client.spec.ts`, `auth.service.spec.ts`, `account.service.spec.ts`.
- **AC-F01-04** — Given a Google email matching an existing user, when sign-in is attempted, then `account_link_required` is returned and no identity is linked automatically. FR-F01-02. Tests: `account.service.spec.ts`.
- **AC-F01-05** — Given a signed-in user starting `intent=link`, when the callback is handled by a different or missing session, then it is rejected; a matching session links the identity only if the email matches and the identity is unclaimed. FR-F01-02. Tests: `auth.service.spec.ts`, `account.service.spec.ts`.
- **AC-F01-06** — Given state, nonce, redirect, and transaction inputs, when they are validated, then comparisons are constant time, transactions expire after 10 minutes with 60 seconds of skew, and non-relative or oversized redirects fall back to `/dashboard`. FR-F01-02. Tests: `oauth-transaction.service.spec.ts`, `common/http/cookies.spec.ts`.
- **AC-F01-07** — Given a successful sign-in, when the response is produced, then the token exists only in an HttpOnly, `SameSite=Lax` cookie with a 7-day lifetime, only its SHA-256 hash is stored, and the JSON body contains no token. FR-F01-03. Tests: `auth.controller.spec.ts`, `session.service.spec.ts`, `common/http/cookies.spec.ts`.
- **AC-F01-08** — Given one membership, when a session is created, then that workspace is active; given several, then activation is null and `/select-workspace` is used. Switching rejects non-members and stale sessions. FR-F01-04. Tests: `session.service.spec.ts`.
- **AC-F01-09** — Given a signed-in user, when they read or update their profile name, then only their own profile is returned or changed. FR-F01-05. Tests: `account.service.spec.ts`, `account.controller.spec.ts`.
- **AC-F01-10** — Given a signed-in user, when preferences are read or updated, then email notification, locale, and time zone are returned or upserted for that user. FR-F01-06. Tests: `account.service.spec.ts`, `account.controller.spec.ts`.
- **AC-F01-11** — Given the correct current password, when a password change is submitted, then the stored hash is replaced; an incorrect current password is rejected and the change is throttled at 5 per 60 seconds. FR-F01-07. Tests: `account.service.spec.ts`, `account.controller.spec.ts`, `password.service.spec.ts`.
- **AC-F01-12** — Given a signed-in user with several sessions, when sessions are listed or one is revoked, then only that user's unexpired sessions appear and revocation is scoped to their id. FR-F01-08. Tests: `session.service.spec.ts`, `account.controller.spec.ts`.

## Current limitations

- Email verification for password accounts and password-reset request/delivery are preview-only: the `(auth)/verify-email`, `forgot-password`, and `reset-password` pages render but are not connected to a delivery flow.
- There is no frontend caller for the Google link intent; `google-sign-in-button.tsx` sets only `redirect`, so linking is reachable only by calling `GET /api/v1/auth/google?intent=link` directly. See [known issues](../11-project-tracking/known-issues.md).
- There is no end-to-end test coverage; live Google sign-in requires external credentials and is not part of the automated suite.

## Source map and related documents

- Controllers: `apps/api/src/modules/auth/auth.controller.ts`, `apps/api/src/modules/account/account.controller.ts`.
- Services: `auth.service.ts`, `session.service.ts`, `password.service.ts`, `oauth-transaction.service.ts`, `account.service.ts`, `google/google-oauth.client.ts`.
- Shared auth: `apps/api/src/common/auth/` (`auth.constants.ts`, `session-auth.guard.ts`), `apps/api/src/common/http/cookies.ts`.
- Contracts and validation: `packages/contracts/src/auth.ts`, `packages/validation/src/auth.ts`.
- Schema: `packages/database/prisma/schema.prisma` and its migrations.
- Tests: `auth.controller.spec.ts`, `auth.service.spec.ts`, `session.service.spec.ts`, `password.service.spec.ts`, `oauth-transaction.service.spec.ts`, `google/google-oauth.client.spec.ts`, `account.service.spec.ts`, `account.controller.spec.ts`, `common/http/cookies.spec.ts`.
- Related docs: [feature blueprint](../01-product/feature-blueprint.md), [requirements](../02-requirements/functional.md), [acceptance criteria](../02-requirements/acceptance-criteria.md), [Google authentication](../05-security/google-authentication.md), [authorization model](../05-security/authorization-model.md), [data model](../04-data-and-api/model.md), [data flow](../03-architecture/data-flow.md), [known issues](../11-project-tracking/known-issues.md).
