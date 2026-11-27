# Decisions

Purpose: Architecture Decision Records (ADRs) that capture binding technical choices.

Belongs here: one `NNNN-short-title.md` file per decision, stating context, decision,
consequences, and alternatives considered.

## Records

- [`0001-role-model.md`](0001-role-model.md) — canonical roles, `MEMBER` as a legacy DB value,
  and the boundary between permissions and administrative hierarchy.
- [`0002-tenant-isolation.md`](0002-tenant-isolation.md) — shared Prisma workspace-scoping
  helper; application checks retained; no RLS.
- [`0003-feature-driven-delivery-and-documentation.md`](0003-feature-driven-delivery-and-documentation.md) —
  feature-driven delivery and documentation conventions.

Non-binding design discussion belongs in [`../03-architecture/`](../03-architecture/README.md).
