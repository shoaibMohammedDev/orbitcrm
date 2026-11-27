# Database

| Field        | Value                                                                              |
| ------------ | ---------------------------------------------------------------------------------- |
| Status       | Accepted                                                                           |
| Owner        | Engineering                                                                        |
| Last updated | 2026-11-20                                                                         |
| Related      | [Data model](model.md), [Conventions](conventions.md), [Migrations](migrations.md) |

## Category guide

The database guide is split by concern:

- [Data model](model.md) is the engineering reference for all 24 entities, their tenancy rules,
  constraints, and deletion semantics.
- [Conventions](conventions.md) covers identifiers, timestamps, money, tokens, enums, archival,
  audit redaction, and validation boundaries.
- [Migrations](migrations.md) records the five applied migrations, the legacy role backfill, and
  the Prisma Migrate commands.

The authoritative schema is
[`packages/database/prisma/schema.prisma`](../../packages/database/prisma/schema.prisma), with
applied SQL under [`packages/database/prisma/migrations`](../../packages/database/prisma/migrations).
This category explains and governs those sources; it does not duplicate them. REST contract
questions belong in [api.md](api.md).
