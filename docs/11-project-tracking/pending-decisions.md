# Pending decisions

Questions that need an answer before the related work starts. Record the answer as an ADR in
[`../10-decisions/`](../10-decisions/README.md).

- **OpenAPI:** generate an OpenAPI artifact from `packages/contracts`, or maintain a handwritten
  reference? No generated artifact is currently committed.
- **Coverage thresholds:** what minimum coverage should the quality gate enforce?
- **Key rotation:** how should the token cipher identify keys so rotation does not invalidate
  stored tokens?
- **Production topology and deployment:** what environment, host, and deployment recipe should be
  used? The infrastructure area currently covers local development only.
- **Email verification gating:** should sign-in require a verified address, and how should existing
  unverified accounts be migrated?
- **Record-level ownership policies:** should authorization extend beyond workspace roles to
  per-record ownership?
- **Transport hardening:** which CSP, HSTS, and CSRF measures should be adopted?
- **E2E runner:** which browser test runner should own a future end-to-end suite?

## Decided

- **Role model:** five canonical roles; `MEMBER` is legacy DB-only. See
  [ADR 0001](../10-decisions/0001-role-model.md).
- **Tenant isolation:** shared Prisma workspace-scoping helper, application checks retained, no
  RLS. See [ADR 0002](../10-decisions/0002-tenant-isolation.md).
- **Feature-driven delivery:** FDD feature IDs and the blueprint/spec lifecycle. See
  [ADR 0003](../10-decisions/0003-feature-driven-delivery-and-documentation.md).
