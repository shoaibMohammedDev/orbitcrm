# Backup and recovery

| Field        | Value                                                                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status       | Draft                                                                                                                                                                                                              |
| Owner        | Engineering                                                                                                                                                                                                        |
| Last updated | 2026-11-20                                                                                                                                                                                                         |
| Related      | [Pending decisions](../11-project-tracking/pending-decisions.md), [Infrastructure](../../infrastructure/README.md), [Secrets and environment handling](../05-security/secrets.md), [Environments](environments.md) |

Backup and restore scripts exist under [`infrastructure/scripts/`](../../infrastructure/scripts/README.md).
Scheduling, retention ownership, and a tested RPO/RTO remain deployment decisions, so the target
state below is still a draft.

## Current state

- The root Docker Compose project stores PostgreSQL data in the named volume `postgres_data` and
  Redis data in the named volume `redis_data`. These volumes back local development only; service
  details are owned by [Infrastructure](../../infrastructure/README.md).
- `backup.sh` and `restore.sh` in [`infrastructure/scripts/`](../../infrastructure/scripts/README.md)
  produce AES-256-encrypted compressed dumps and restore them with `psql`. Defaults retain 30 days;
  a destination and schedule still need to be configured.
- No production backup destination, alerting, or disaster recovery procedure is defined. See
  [Environments](environments.md).
- [Infrastructure](../../infrastructure/README.md) explicitly warns against
  `docker compose down -v`, because that command removes the named volumes holding local data.
  Local developers should use the documented `pnpm infra:down` command instead.

## Target-state principles (not implemented)

The following principles are proposals only:

- **Identify every stateful asset.** A complete backup must cover PostgreSQL data, Redis
  persistence (the Compose service uses AOF), and the `INTEGRATION_ENCRYPTION_KEY`.
- **Protect the encryption key separately.** The key is not stored in this repository. Losing it
  makes stored integration tokens undecryptable, and rotating it is not supported in place;
  see [Secrets and environment handling](../05-security/secrets.md). A backup of database bytes
  without the matching key is not restorable in full.
- **Verify restores, not just backups.** A backup is valid only after a restore has been performed
  into an isolated target and its data and application connectivity checked.
- **Keep credentials out of artifacts and scripts.** Restore material must read credentials from
  the environment, consistent with current secret-handling guidance.

## Backup template (not implemented)

The following is a documentation template, not a runbook. Every unresolved value is marked as
undecided; no commands, schedules, owners, or destinations are asserted.

| Section                        | Content                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| Scope                          | PostgreSQL data; Redis persistence; integration encryption key.         |
| Method                         | To be decided.                                                          |
| Schedule                       | To be decided.                                                          |
| Retention                      | To be decided.                                                          |
| Destination                    | To be decided.                                                          |
| Encryption at rest             | To be decided.                                                          |
| Owner                          | To be decided.                                                          |
| Restore procedure              | To be decided; must include verification of restored data.              |
| Restore verification           | To be decided; must be exercised before the backup is considered valid. |
| Recovery point objective (RPO) | To be decided.                                                          |
| Recovery time objective (RTO)  | To be decided.                                                          |

## Open decisions

Production topology, deployment, backup destination, schedules, retention, and the RPO/RTO targets
are all open. Record their answers as ADRs in [`../10-decisions/`](../10-decisions/README.md) and
track the open questions in [Pending decisions](../11-project-tracking/pending-decisions.md).
No backup or recovery procedure should be treated as authoritative until those decisions are made
and this Draft is replaced with an implemented runbook.
