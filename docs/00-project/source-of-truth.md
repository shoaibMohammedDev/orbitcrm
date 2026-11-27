# Source of Truth

| Field        | Value                                                                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                           |
| Owner        | Engineering                                                                                                                                        |
| Last updated | 2026-11-20                                                                                                                                         |
| Related      | [Charter](charter.md), [Scope](scope.md), [Documentation index](../README.md), [Coding standards](../06-engineering-standards/coding-standards.md) |

## Concern-to-artifact map

Each concern has one authoritative artifact. Documentation explains and governs these artifacts; it does not replace them.

| Concern                    | Authoritative artifact                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| API and DTO contracts      | [`packages/contracts`](../../packages/contracts/src/index.ts)                                                                           |
| Validation rules           | [`packages/validation`](../../packages/validation/src/index.ts)                                                                         |
| Data model                 | [`packages/database/prisma/schema.prisma`](../../packages/database/prisma/schema.prisma)                                                |
| Role and permission matrix | [`ROLE_PERMISSIONS` in `packages/contracts/src/workspace.ts`](../../packages/contracts/src/workspace.ts)                                |
| Binding decisions          | [`docs/10-decisions/`](../10-decisions/README.md)                                                                                       |
| Per-feature behavior       | [`docs/09-features/`](../09-features/README.md)                                                                                         |
| Architecture               | [`docs/03-architecture/`](../03-architecture/README.md)                                                                                 |
| Commenting standard        | [`docs/06-engineering-standards/coding-standards.md`](../06-engineering-standards/coding-standards.md)                                  |
| Commands and setup         | [root README](../../README.md) and [`docs/06-engineering-standards/getting-started.md`](../06-engineering-standards/getting-started.md) |
| Infrastructure             | [`infrastructure/README.md`](../../infrastructure/README.md)                                                                            |

## Human-readable counterparts

The documentation translates the artifacts above for readers without duplicating them:

- entities and invariants are explained in [`model.md`](../04-data-and-api/model.md), with the schema as the authority;
- roles and permissions are explained in [`authorization-model.md`](../05-security/authorization-model.md), with `ROLE_PERMISSIONS` as the authority;
- system structure is explained in [`overview.md`](../03-architecture/overview.md), with binding choices in the ADRs.

Where a documentation table mirrors a table in code, the code artifact named in the map is authoritative. Documentation summaries point to it rather than restating it.

## Update rule

1. Change the authoritative artifact and the human-readable documentation in the same change.
2. Never copy source code into documentation; link to it instead.
3. When an artifact and a document disagree, the artifact is correct and the document is corrected to match.
