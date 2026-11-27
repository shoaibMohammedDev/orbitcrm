# API

| Field        | Value                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                       |
| Owner        | Engineering                                                                                    |
| Last updated | 2026-11-20                                                                                     |
| Related      | [OpenAPI](openapi.md), [Errors](errors.md), [Feature specifications](../09-features/README.md) |

## Category guide

This category explains the external REST contract; it does not publish endpoint tables itself.

- [OpenAPI](openapi.md) records the current status of the REST contract reference, the global
  routing, authentication, throttling, CORS, and security-header conventions, and the rule for
  future generated artifacts.
- [Errors](errors.md) describes validation errors, Nest default errors, the `AuthError` filter,
  generic OAuth codes, uniform out-of-workspace 404s, and the current envelope gap.

Endpoint lists live in the five feature specifications:
[authentication](../09-features/authentication.md),
[workspace management](../09-features/workspace-management.md),
[lead management](../09-features/lead-management.md),
[deal management](../09-features/deal-management.md), and
[task management](../09-features/task-management.md). Shared DTO types live in
[`packages/contracts`](../../packages/contracts/src/index.ts) and validation schemas in
[`packages/validation`](../../packages/validation/src/index.ts).
