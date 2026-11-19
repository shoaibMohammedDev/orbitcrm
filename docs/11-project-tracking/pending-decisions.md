# Pending decisions

Questions that need an answer before the related work starts. Record the answer as an ADR in
[`../10-decisions/`](../10-decisions/README.md).

- **WorkspaceRole source of truth:** which package owns the canonical role/permission set?
- **Email verification:** is it required before password sign-in is enabled in production?
- **Password reset:** what delivery mechanism and token lifetime should be used?
- **Caching:** which data, if any, should use Redis before queues are introduced?
- **E2E runner:** which browser test runner should own `test:e2e`?
