# API

Scope: the external REST contract.

Planned documents:

- `conventions.md` — versioning, URL shape, pagination, filtering, idempotency
- `errors.md` — error envelope and stable error codes
- `authentication.md` — session and token behavior
- `openapi.md` — where the generated specification is published

Contract types belong in [`packages/contracts`](../../packages/contracts). Generated
OpenAPI artifacts must not be hand-edited.
