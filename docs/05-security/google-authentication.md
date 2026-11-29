# Google Authentication

OrbitCRM uses Google OpenID Connect with the OAuth 2.0 authorization-code flow. Email and
password registration and sign-in are also available; both methods create the same opaque
session and personal workspace. Google email addresses that match an existing account are
not linked automatically; sign in with that account first and link Google explicitly.

## Scopes and secrets

The API requests only `openid`, `email`, and `profile` with `access_type=online`. Google
access and refresh tokens are not stored; immediately after validating the ID token, the
API creates its own opaque session.

- `GOOGLE_CLIENT_SECRET` is server-side only. Never expose it through `NEXT_PUBLIC_*`.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` must be set
  together.
- Production startup fails if Google configuration is missing. Development starts
  without it, and Google endpoints return a configuration error instead.
- Never log authorization codes, ID tokens, access tokens, session cookies, or client
  secrets.

## Google Cloud setup

1. Create an OAuth client of type **Web application** in Google Cloud Console.
2. Add the exact authorized redirect URI:
   `http://localhost:3000/api/v1/auth/google/callback` for local development. The browser starts
   and finishes OAuth on the web host; the web app rewrites `/api/v1` to the API.
3. Put the generated client ID and secret in `.env`. Do not commit `.env`.
4. Keep `GOOGLE_CALLBACK_URL` identical to the URI registered in Google Cloud Console.
5. Add the production HTTPS callback URI when deploying; update the environment values
   and Google client together.

The callback must be handled by the API, not the frontend. The web app rewrites `/api/v1` to
the API so the browser starts and finishes OAuth on the web host; the API sets first-party
session cookies through that rewrite and then redirects back into the web app.

## Required environment

| Variable               | Purpose                                                           |
| ---------------------- | ----------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`     | OAuth client identifier                                           |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret; server-side only                             |
| `GOOGLE_CALLBACK_URL`  | Exact API callback URI registered with Google                     |
| `WEB_ORIGIN`           | Allowed browser origin for redirects and CORS                     |
| `NEXT_PUBLIC_API_URL`  | Browser-visible API base URL; use `/api/v1` for a same-origin app |
| `API_ORIGIN`           | API origin targeted by the web app's `/api/v1` rewrite            |
| `COOKIE_DOMAIN`        | Optional parent domain when web and API use different subdomains  |

## Flow and controls

1. `GET /api/v1/auth/google` creates a random state, PKCE S256 verifier, and nonce, encrypts
   them with AES-256-GCM into an authenticated `state` token, and puts it in the OAuth URL.
2. The user is redirected to Google with that state, the PKCE challenge, nonce, and minimum
   scopes.
3. Google redirects to `/api/v1/auth/google/callback` with a code and state.
4. The API decrypts and authenticates the state token, exchanges the code with the PKCE
   verifier, and verifies the ID token signature, issuer, audience, and expiry.
5. The nonce and verified Google email are checked before any account is changed.
6. An opaque session token is generated. Only its SHA-256 hash is stored in PostgreSQL.
   The raw token is placed in an HttpOnly `SameSite=Lax` cookie, with `Secure` enabled in
   production.
7. The state token expires after ten minutes; no OAuth cookie is set or cleared.

Redirect destinations are restricted to same-origin paths. Absolute URLs, protocol-relative
URLs, backslashes, and control characters are rejected.

The web server reads the session cookie to render authenticated pages. Keep the browser on one
host by setting `NEXT_PUBLIC_API_URL=/api/v1` and rewriting that path to the API, so the session
cookie stays first-party. If the web and API use different subdomains of the same
registrable domain, set `COOKIE_DOMAIN` to that shared parent (for example `.orbitcrm.com`).
`COOKIE_DOMAIN` must not be an unrelated or public suffix and cannot bridge `.vercel.app` and
`.onrender.com`.

## Account creation and linking policy

- A new Google identity creates a user and a personal workspace atomically. The user is
  the workspace `OWNER`.
- If a user has no workspace membership, a personal workspace is created idempotently.
- If the Google email matches an existing user, the API does **not** link automatically.
  The callback returns `account_link_required`.
- Linking is only available for an already-authenticated OrbitCRM session. Start it with
  `GET /api/v1/auth/google?intent=link&redirect=/dashboard`. The Google email must match
  the signed-in account's email, and an existing Google identity cannot be claimed by a
  second user.
- The session identifies the user. Workspace membership is checked separately; selecting
  a workspace that the user does not belong to is rejected.

Users with more than one workspace are redirected to `/select-workspace` after sign-in.
The chosen workspace is stored on the server-side session and can be changed later.

## API endpoints

| Method | Path                           | Authentication                                        |
| ------ | ------------------------------ | ----------------------------------------------------- |
| `GET`  | `/api/v1/auth/google`          | Public; `intent=link` requires a session              |
| `GET`  | `/api/v1/auth/google/callback` | Public callback; link flow also validates the session |
| `GET`  | `/api/v1/auth/session`         | Session cookie                                        |
| `POST` | `/api/v1/auth/workspace`       | Session cookie                                        |
| `POST` | `/api/v1/auth/logout`          | Session cookie if present; always clears it           |

Errors during sign-in redirect to `/login?error=<code>`. Errors during an authenticated
link flow redirect to `/dashboard?error=<code>`. Error codes are defined in
`packages/contracts/src/auth.ts` and mapped to user-facing text in
`apps/web/src/features/auth/components/auth-error-notice.tsx`.

## Database

Apply migrations before starting the API:

```bash
pnpm db:deploy   # existing environments
pnpm db:migrate  # local development with migration creation
```

The auth tables are `users`, `oauth_identities`, `sessions`, `workspaces`, and
`workspace_memberships`.

## Diagnostics

OAuth failures redirect to `/login?error=<code>` and are logged with the error code and intent only;
tokens, codes, state and cookies are never logged. Useful causes:

| Symptom                   | Likely cause                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `google_not_configured`   | One or more `GOOGLE_*` variables missing; all three must be present together.                   |
| `oauth_failed`            | Wrong client secret or callback URI, expired code, rate limit, or upstream Google failure.      |
| `invalid_oauth_state`     | State expired (>10 minutes) or the API restarted with a different `INTEGRATION_ENCRYPTION_KEY`. |
| `invalid_google_identity` | Unverified Google email, mismatched nonce, or ID token audience mismatch.                       |
| `account_link_required`   | An account already uses this email; sign in and link from account security.                     |
| Signed out after callback | Callback registered on the API host instead of the web host, so the cookie is set elsewhere.    |

## Verification

Automated tests mock Google and do not require credentials. Live verification requires:

1. PostgreSQL running and migrations applied.
2. Google credentials configured in `.env`.
3. API on port 3001 and web on port 3000.
4. A Google account with a verified email address.
5. The callback URI registered exactly in Google Cloud Console.

Live OAuth cannot be completed without these external credentials.
