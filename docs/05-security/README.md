# Security

Purpose: the security model and operational security requirements.

Belongs here: authentication flows, authorization rules, secrets handling, and the threat
model.

Documents: [Google authentication](google-authentication.md), [threat model](threat-model.md),
[authorization model](authorization-model.md), [secrets and environment handling](secrets.md).

Relationships: release-time security checks are tracked in
[`../08-operations/`](../08-operations/README.md); contract-level error codes live in
`packages/contracts`. Role hierarchy decisions are recorded in
[`0001-role-model.md`](../10-decisions/0001-role-model.md) and tenant scoping in
[`0002-tenant-isolation.md`](../10-decisions/0002-tenant-isolation.md).
