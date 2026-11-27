# OrbitCRM Documentation

Authoritative documentation for OrbitCRM. Each document lives in the category that owns
the decision; link instead of duplicating content.

## Start here

- [Feature blueprint](01-product/feature-blueprint.md) — planned features and their scope.
- [Features](09-features/README.md) — per-feature specifications.
- [Data model](04-data-and-api/model.md) — entities and relationships.
- [Authorization model](05-security/authorization-model.md) — roles and permissions.
- [Feature-driven development](06-engineering-standards/feature-driven-development.md) — delivery
  method and documentation conventions.

| Category                                                          | Owns                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------- |
| [`00-project/`](00-project/README.md)                             | Project charter, scope boundaries, source of truth map          |
| [`01-product/`](01-product/README.md)                             | Vision, personas, product vocabulary                            |
| [`02-requirements/`](02-requirements/README.md)                   | Functional and non-functional requirements, acceptance criteria |
| [`03-architecture/`](03-architecture/README.md)                   | System shape, module and package boundaries, request flow       |
| [`04-data-and-api/`](04-data-and-api/README.md)                   | Data model, database conventions, REST contract                 |
| [`05-security/`](05-security/README.md)                           | Authentication, authorization, secrets handling, threat model   |
| [`06-engineering-standards/`](06-engineering-standards/README.md) | Local setup, workflow, coding standards                         |
| [`07-testing-and-quality/`](07-testing-and-quality/README.md)     | Test strategy, coverage expectations, quality gates             |
| [`08-operations/`](08-operations/README.md)                       | Environments, CI/CD, monitoring, backup and recovery            |
| [`09-features/`](09-features/README.md)                           | Feature-by-feature specifications                               |
| [`10-decisions/`](10-decisions/README.md)                         | Architecture Decision Records                                   |
| [`11-project-tracking/`](11-project-tracking/README.md)           | Roadmap, status, known issues, pending decisions                |

Documents are added as decisions are made. ADRs belong in
[`10-decisions/`](10-decisions/README.md), not in the architecture category.
