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
- Single-use password-reset and email-verification links delivered by SMTP.
- TOTP multi-factor authentication with single-use recovery codes.
- Password-strength checks, idled-session expiry, revocation on credential/privilege changes, and account export/deletion.
- Account profile, preferences, password change, and session listing/revocation.

Out of scope (owned elsewhere): the role permission matrix and role-change rules in [authorization model](../05-security/authorization-model.md), workspace and membership lifecycle in [workspace management](workspace-management.md), tenant isolation in ADR 0002, and the shared Google configuration and Cloud Console setup in [Google authentication](../05-security/google-authentication.md).

Explicit non-goals: automatic linking of a Google identity to an existing email account, gating sign-in on email verification, and storing provider access or refresh tokens.

## User stories and workflows

- As a visitor, I register with name, email, and password and receive a session scoped to a new personal workspace.
- As a user, I sign in with a password or Google and resume work without choosing a workspace when I have one membership.
- As a member of several workspaces, I choose an active workspace after sign-in and can switch later.
- As a user who forgot my password, I request a single-use reset link and choose a new password.
- As a new password user, I verify my email address from the link sent after registration.
- As a security-conscious user, I enroll an authenticator app and keep recovery codes for MFA.
- As a user, I export my account data or permanently delete my account.
- As a signed-in user, I link a Google identity to my account from account security, provided the Google email matches my account email.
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
    API->>API: Create state, PKCE S256 verifier and nonce; encrypt into state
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
     User->>Web: Start linking from account security
     Web->>API: GET /auth/google?intent=link&redirect=/account/security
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
- **BR-11 Throttling.** Google start and callback allow 20 requests per 60 seconds, register 5, login 10, password change 5, reset request/reset 5, verification resend 3, and verification link 10, overriding the global `auth` bucket of 10 per 60 seconds.
- **BR-12 Email links.** Reset links expire after 30 minutes and verification links after 24 hours. Only the SHA-256 hash is stored in `auth_tokens`; issuing a new link invalidates earlier links of the same type, and consumption is atomic and single-use.
- **BR-13 Reset effects.** A completed reset replaces the password hash and revokes every active session for that user. Unknown addresses receive the same response as known ones, preventing enumeration.
- **BR-14 Verification.** Password registration sends a verification link on a best-effort basis; `emailVerifiedAt` is set only after the link is consumed. Google's `email_verified` claim and the link flow both satisfy verification. Sign-in is not gated on verification. The verified state is exposed on `AuthUser`.
- **BR-15 Password strength.** Registration, reset, and password change reject passwords scoring below 2 on zxcvbn; email, name, and common patterns are considered weak.
- **BR-16 MFA.** One confirmed TOTP factor per user; secrets are AES-256-GCM encrypted, codes use a one-step tolerance, recovery codes are hashed and single-use. Enrolled accounts receive a five-minute MFA challenge instead of a session at password login; the challenge is single-use.
- **BR-17 Session lifetime.** Sessions expire after 7 days or 12 hours idle, refresh `lastUsedAt` at most every 5 minutes, and are revoked on password change, password reset, and workspace role or membership changes.
- **BR-18 Account closure.** Export returns the user's own data. Deletion requires the current password for password accounts or explicit confirmation otherwise, removes sole-member workspaces, and cascades dependent records.

### Rules not implemented

- Automatic account linking, by design (BR-08).
- Passkeys, SMS MFA, and enterprise SSO providers beyond Google.

## Entities and data

The Prisma schema in `packages/database/prisma/schema.prisma` is authoritative; see the [data model](../04-data-and-api/model.md) for the catalog, constraints, and relationships. This feature touches:

- **User** — global account identity and profile; unique email, optional `passwordHash` and `emailVerifiedAt`.
- **OAuthIdentity** — linked external login; unique `(provider, providerAccountId)`, currently only `GOOGLE`.
- **Session** — database-backed login; unique `tokenHash`, `revokedAt`, and optional `activeWorkspaceId`.
- **AuthToken** — hashed single-use email link or MFA challenge; `type`, `expiresAt`, and `usedAt`.
- **MfaFactor** — encrypted TOTP secret and confirmation timestamp; one per user.
- **MfaRecoveryCode** — hashed single-use backup code.
- **Workspace** — tenant root created as the user's personal workspace at provisioning.
- **WorkspaceMembership** — the `OWNER` role binding that anchors the session's active workspace.

`UserPreference` stores the email-notification flag, locale, and time zone used by the account endpoints.

## Authorization slice

The full matrix belongs to [authorization model](../05-security/authorization-model.md); it is not repeated here. F-01 uses session identity, not workspace permissions: authentication and account routes carry no `@RequirePermissions`, so access is decided by a live session, and the workspace becomes an attribute of that session.

| Who                                 | Action                                                                                           | Resource                     | Scope                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------- | ------------------------------------------------------ |
| Anonymous (`@Public`)               | Register, sign in, start/complete Google sign-in, sign out, request/reset password, verify email | Own account and session      | Request; provider identity or single-use link verified |
| Signed-in user (`SessionAuthGuard`) | Read session and active workspace; select workspace                                              | Own session                  | Own session; membership revalidated on switch          |
| Signed-in user (`SessionAuthGuard`) | Read/update profile, read/update preferences, change password, list/revoke sessions              | Own account and own sessions | Own user id; revoke is filtered by `userId`            |

Most auth routes are `@Public` (Google start/callback, register, login, logout) or session-only (`/auth/session`, `/auth/workspace`). All `/account/*` endpoints require a live session via `SessionAuthGuard`. No permission is evaluated and no tenant filter is applied beyond the caller's own identifiers; role-based access applies only after a workspace is active, in other features.

## API endpoints

All paths are prefixed with `/api/v1` by `app.setGlobalPrefix("api/v1")`; conventions are in [api.md](../04-data-and-api/api.md).

| Method | Path                               | Access                                           | Purpose                                                         |
| ------ | ---------------------------------- | ------------------------------------------------ | --------------------------------------------------------------- |
| GET    | `/api/v1/auth/google`              | Public; `intent=link` requires a session         | Begin Google sign-in or link flow                               |
| GET    | `/api/v1/auth/google/callback`     | Public callback; link flow validates the session | Exchange code, verify identity, create session or link identity |
| POST   | `/api/v1/auth/register`            | Public                                           | Register with name, email, and password                         |
| POST   | `/api/v1/auth/login`               | Public                                           | Sign in with email and password                                 |
| POST   | `/api/v1/auth/forgot-password`     | Public                                           | Email a single-use password reset link                          |
| POST   | `/api/v1/auth/reset-password`      | Public                                           | Consume the reset link and replace the password hash            |
| POST   | `/api/v1/auth/resend-verification` | Public                                           | Email a single-use verification link                            |
| GET    | `/api/v1/auth/verify-email`        | Public                                           | Consume the verification link and redirect to the web app       |
| GET    | `/api/v1/auth/session`             | Session                                          | Return user, memberships, active workspace, expiry              |
| POST   | `/api/v1/auth/workspace`           | Session                                          | Set the active workspace after membership revalidation          |
| POST   | `/api/v1/auth/logout`              | Public; clears cookie if present                 | Revoke session token and clear cookie                           |
| POST   | `/api/v1/auth/mfa/enroll`          | Session                                          | Create an unconfirmed TOTP factor and return its URI            |
| POST   | `/api/v1/auth/mfa/confirm`         | Session                                          | Confirm enrollment and issue recovery codes                     |
| POST   | `/api/v1/auth/mfa/disable`         | Session                                          | Disable MFA after verifying a code                              |
| GET    | `/api/v1/auth/mfa/status`          | Session                                          | Report whether MFA is enabled                                   |
| POST   | `/api/v1/auth/mfa/verify`          | Public; MFA challenge                            | Consume the challenge and create a session                      |
| GET    | `/api/v1/account/export`           | Session                                          | Download the user's own account data                            |
| DELETE | `/api/v1/account`                  | Session                                          | Permanently delete the account after confirmation               |
| DELETE | `/api/v1/account/sessions`         | Session                                          | Revoke every other session                                      |
| GET    | `/api/v1/account/profile`          | Session                                          | Return the signed-in user's profile                             |
| PATCH  | `/api/v1/account/profile`          | Session                                          | Update the profile name                                         |
| GET    | `/api/v1/account/preferences`      | Session                                          | Return notification, locale, and time-zone preferences          |
| PATCH  | `/api/v1/account/preferences`      | Session                                          | Upsert preferences                                              |
| PATCH  | `/api/v1/account/password`         | Session                                          | Change password after current-password verification             |
| GET    | `/api/v1/account/sessions`         | Session                                          | List active sessions with the current one flagged               |
| DELETE | `/api/v1/account/sessions/:id`     | Session                                          | Revoke one of the caller's sessions                             |

## Frontend

App Router routes live under `apps/web/src/app`:

- `(auth)/login`, `(auth)/register`, `(auth)/forgot-password`, `(auth)/reset-password`, `(auth)/verify-email`, `(auth)/invite/[token]`, and the shared `(auth)/layout`.
- `select-workspace` for membership choice after sign-in.
- `account/profile`, `account/preferences`, `account/security`, `account/sessions`, `account/notifications`, and the shared `account/layout`.

Key components are `credentials-form.tsx`, `google-sign-in-button.tsx`, `auth-error-notice.tsx`, `auth-divider.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`, `resend-verification-form.tsx`, and `workspace-picker.tsx` under `apps/web/src/features/auth/components`, plus `profile-form.tsx`, `preferences-page.tsx`, `security-page.tsx` (including the Google link card), `sessions-list.tsx`, and `account-nav.tsx` under `apps/web/src/features/account/components`. Error codes from `packages/contracts/src/auth.ts` are mapped to text in `auth-error-notice.tsx`.

## Data flow

See [data flow](../03-architecture/data-flow.md) for the general request and write paths. Feature-specific notes: account provisioning runs in a single Prisma transaction and the session row is created only after it succeeds; the OAuth state, verifier, nonce, and link user id travel inside the encrypted `state` parameter, not a cookie or the database; email links are stored as SHA-256 hashes in `auth_tokens`; provider tokens are discarded after ID-token validation. No worker or queue is involved—session creation, revocation, account writes, and email sends are synchronous in the API process.

## Observability and audit

The API sets throttling headers (`setHeaders: true`). `AuthController` logs OAuth failures by error code and intent (unexpected failures by error name), and `GoogleOAuthClient` logs a sanitised upstream reason on token exchange or ID-token verification failure. Tokens, cookies, provider codes, and secrets are never logged. Session rows retain a truncated IP address (64 characters) and user agent (512 characters) for the session list.

Auth and account mutations emit `SECURITY`-classified `AuditEvent` rows with the request ID as correlation ID. Every response carries `X-Request-Id`; structured pino logs redact cookies, authorization headers, and password/token fields.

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
- **AC-F01-13** — Given a valid reset link, when it is consumed, then the password hash is replaced, every session is revoked, and the same link cannot be reused. Tests: `auth-token.service.spec.ts`, `auth.service.spec.ts`, `auth.controller.spec.ts`.
- **AC-F01-14** — Given a valid verification link, when it is consumed, then `emailVerifiedAt` is set; an invalid or expired link is rejected. Tests: `auth-token.service.spec.ts`, `auth.service.spec.ts`, `auth.controller.spec.ts`.

## Current limitations

- SMTP is required for reset and verification emails; without it those endpoints return `email_not_configured`. In development the pages remain usable but no message is delivered.
- MFA is TOTP-only; passkeys, SMS, and SAML/OIDC providers other than Google are not implemented.
- There is no end-to-end browser runner; live Google and SMTP flows need external credentials.

## Source map and related documents

- Controllers: `apps/api/src/modules/auth/auth.controller.ts`, `apps/api/src/modules/account/account.controller.ts`.
- Services: `auth.service.ts`, `auth-token.service.ts`, `session.service.ts`, `password.service.ts`, `oauth-transaction.service.ts`, `account.service.ts`, `google/google-oauth.client.ts`.
- Shared auth: `apps/api/src/common/auth/` (`auth.constants.ts`, `session-auth.guard.ts`), `apps/api/src/common/http/cookies.ts`, `apps/api/src/common/email/auth-email.service.ts`.
- Contracts and validation: `packages/contracts/src/auth.ts`, `packages/validation/src/auth.ts`.
- Schema: `packages/database/prisma/schema.prisma` and its migrations.
- Tests: `auth.controller.spec.ts`, `auth.service.spec.ts`, `auth-token.service.spec.ts`, `env.spec.ts`, `session.service.spec.ts`, `password.service.spec.ts`, `oauth-transaction.service.spec.ts`, `google/google-oauth.client.spec.ts`, `account.service.spec.ts`, `account.controller.spec.ts`, `common/http/cookies.spec.ts`.
- Related docs: [feature blueprint](../01-product/feature-blueprint.md), [requirements](../02-requirements/functional.md), [acceptance criteria](../02-requirements/acceptance-criteria.md), [Google authentication](../05-security/google-authentication.md), [authorization model](../05-security/authorization-model.md), [data model](../04-data-and-api/model.md), [data flow](../03-architecture/data-flow.md), [known issues](../11-project-tracking/known-issues.md).
