# 0003 — Feature-driven delivery and documentation

## Status

Accepted 2026-11-20.

## Context

Most documents in the `docs/` taxonomy were stubs: the category READMEs stated what belonged
in each category but did not describe the behavior that had actually been delivered. Feature
behavior lived only in source code, and the authoritative role and permission matrix existed
only as machine-readable constants in `packages/contracts/src/auth.ts`. As features were added,
accepted ADR text drifted from the implementation, leaving stale statements about migrations
and delivery cycles in records that are meant to be historical. Readers had no single place
that connected a feature to its specification, its API, and its governing decisions.

## Decision

- Adopt Feature-driven development (FDD) as the organizing method for delivery, with feature
  IDs `F-01` through `F-05` and a blueprint/spec lifecycle for every feature.
- Keep the existing 12-category documentation taxonomy under `docs/`. Categories own their
  subject matter and link to one another instead of duplicating content.
- Code remains authoritative for machine-readable contracts and the permission matrix.
  Human-readable rendered tables in docs mirror that data and must be updated in the same
  change that alters the source.
- Accepted ADRs are amended with clearly marked status notes rather than rewritten. The
  original decision text is preserved verbatim so the record stays historical.
- Mermaid diagrams and per-feature endpoint tables are the convention for visual and reference
  documentation.

## Consequences

- Positive: every feature has a discoverable home in the docs, implementation and specification
  move together, and the current permission matrix is readable without losing a single source of
  truth in code.
- Negative: mirrored tables can drift if a change forgets the docs, and FDD adds the overhead of
  maintaining feature IDs and a blueprint/spec lifecycle.
- Follow-up: populate the feature blueprint and per-feature specs, keep the rendered permission
  matrix in step with `packages/contracts/src/auth.ts`, and record future choices as new ADRs.

## Alternatives considered

- **Document features only in code comments and READMEs:** rejected because behavior becomes
  undiscoverable and there is no stable reference connecting a feature to its decisions.
- **Rewrite accepted ADRs in place whenever implementation changes:** rejected because it
  destroys the historical record and hides what the original decision actually was.
- **Make duplicated documentation tables authoritative:** rejected because two sources of truth
  for contracts and permissions inevitably diverge; code stays authoritative instead.
- **Use a different organizing method with no feature IDs, such as a plain task board:** rejected
  because it does not provide the blueprint/spec lifecycle that ties a feature to its docs.
