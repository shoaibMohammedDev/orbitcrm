# Error contract

| Field        | Value                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                 |
| Owner        | Engineering                                                                              |
| Last updated | 2026-11-20                                                                               |
| Related      | [Authentication](../09-features/authentication.md), [API](api.md), [OpenAPI](openapi.md) |

## Scope

This page describes the HTTP error shapes the API produces today. Endpoint-level error cases are
specified in the five feature documents under [`../09-features/`](../09-features/README.md),
not repeated here.

## Error sources

| Source                        | Shape                                                                                                                                               | Typical status                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Zod validation in controllers | A failed `safeParse` is mapped to Nest `BadRequestException` with a fixed message such as `Invalid lead data`; the Zod issue detail is not returned | 400                             |
| Nest default errors           | Exceptions such as `UnauthorizedException` from the session guard and `NotFoundException` from scoped services produce the standard Nest JSON body  | 401, 404, and other defaults    |
| `AuthError`                   | `AuthErrorFilter` writes exactly `{ "code": ..., "message": ... }` with the error's status                                                          | `AuthError.status`, default 400 |
| Authentication handlers       | Registration, login, and OAuth handlers write their own `{ "code": ..., "message": ... }` bodies, including fallback codes on unexpected failures   | 400, 500                        |
| OAuth redirects               | A redirect to the web origin with `?error=<code>` instead of a JSON body                                                                            | 302                             |

`AuthErrorFilter` is registered globally through `APP_FILTER` in `AppModule`, but it is scoped to
`AuthError` by `@Catch(AuthError)`. Other exceptions keep their Nest defaults.

## Authentication codes

The canonical `AuthErrorCode` values are defined in
[`packages/contracts`](../../packages/contracts/src/auth.ts): `account_link_required`,
`email_already_registered`, `google_not_configured`, `invalid_credentials`,
`invalid_google_identity`, `invalid_oauth_state`, `invalid_registration`, `link_conflict`,
`link_email_mismatch`, `link_requires_sign_in`, `oauth_failed`, `password_auth_failed`,
`session_expired`, `workspace_forbidden`, and `workspace_not_found`.

Generic codes avoid leaking identity-provider detail. An unexpected OAuth or password failure is
reported as `oauth_failed` or `password_auth_failed` and logged server-side by error name only.
Redirects carry the error code and never provider messages: login-intent failures and sign-in
requirements return to `/login?error=<code>`, while link-intent failures return to
`/dashboard?error=<code>`. See [authentication](../09-features/authentication.md).

## Out-of-workspace references

Missing records and records outside the active workspace are reported uniformly as 404. Relation
checks reuse workspace-scoped queries, so a caller cannot distinguish a nonexistent ID from an ID
in another tenant through the response.

## Known gap

There is no global catch-all exception filter and no standardized error envelope across all
endpoints. `AuthError` responses use `{ code, message }`, while other failures use Nest's default
body shape, and a few handlers write their own JSON. Clients must not assume a single schema; a
future unified envelope would be a breaking change and belongs in a separate decision.
