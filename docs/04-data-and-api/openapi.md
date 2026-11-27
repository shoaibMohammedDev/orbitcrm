# OpenAPI and REST contract

| Field        | Value                                                                                  |
| ------------ | -------------------------------------------------------------------------------------- |
| Status       | Draft                                                                                  |
| Owner        | Engineering                                                                            |
| Last updated | 2026-11-20                                                                             |
| Related      | [API](api.md), [Errors](errors.md), [Feature specifications](../09-features/README.md) |

## Status

No generated OpenAPI artifact exists today. The API has no Swagger dependency, no published
specification file, and no schema-generation pipeline. There is also no end-to-end test suite that
exercises the HTTP contract; unit and contract tests cover individual pieces only. This page
records the REST conventions that are currently in force and where the authoritative endpoint
lists live; it describes the target state in which a generated specification is published, not a
document that exists now.

## Global REST conventions

- Routes are mounted under the global prefix `/api/v1`.
- Request and response bodies are JSON. DTO types live in
  [`packages/contracts`](../../packages/contracts/src/index.ts); timestamps are ISO date strings.
- Authentication is cookie-based. The `orbitcrm_session` cookie is HttpOnly, `SameSite=Lax`, and
  `Secure` in production; handlers marked `@Public` bypass the session guard.
- Throttling uses two global buckets: `auth` at 10 requests per 60 seconds and `contact` at 5
  requests per 600 seconds with a 60-second block. Individual auth handlers override the auth
  bucket, including 20 per 60 seconds for the Google routes, 5 per 60 seconds for registration,
  and 10 per 60 seconds for login.
- CORS allows credentialed requests from `WEB_ORIGIN` with the `Content-Type` header and the
  `DELETE`, `GET`, `PATCH`, `POST`, and `OPTIONS` methods.
- Every response sets `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`.

## Where endpoints are defined

Endpoint inventories, request fields, and response shapes are owned by the feature specifications:

- [Authentication](../09-features/authentication.md)
- [Workspace management](../09-features/workspace-management.md)
- [Lead management](../09-features/lead-management.md)
- [Deal management](../09-features/deal-management.md)
- [Task management](../09-features/task-management.md)

This page links to those tables rather than duplicating them. Error behavior is described in
[errors](errors.md).

## Generation rule

If an OpenAPI artifact is introduced, it must be generated from the contracts and validation
schemas and published as a build output. Generated artifacts must never be hand-edited; correct
the source schemas and regenerate instead. Until generation exists, the feature specifications are
the contract reference for consumers.
