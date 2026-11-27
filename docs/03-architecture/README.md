# Architecture

Purpose: system shape, boundaries, and cross-cutting technical decisions.

Belongs here: modular-monolith layout, the web/API/worker split, shared-package boundaries,
multi-tenancy strategy, and request/data flow.

Documents: [overview](overview.md), [multi-tenancy](multi-tenancy.md),
[authorization](authorization.md), [data flow](data-flow.md).

Relationships: data and transport contracts are in
[`../04-data-and-api/`](../04-data-and-api/README.md); binding design choices are recorded as
ADRs in [`../10-decisions/`](../10-decisions/README.md), including the
[canonical role model](../10-decisions/0001-role-model.md) and the
[tenant isolation strategy](../10-decisions/0002-tenant-isolation.md).
