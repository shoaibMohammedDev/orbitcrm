# Privacy and data handling

| Field        | Value                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Draft                                                                                                                                                                                       |
| Owner        | Engineering                                                                                                                                                                                 |
| Last updated | 2026-11-20                                                                                                                                                                                  |
| Related      | [Security index](README.md), [Data model](../04-data-and-api/model.md), [Authorization model](authorization-model.md), [Privacy page](../../apps/web/src/app/%28public%29/privacy/page.tsx) |

> **Draft — requires legal review.** This document is scaffolding for privacy basics. It is
> not a published privacy notice, contains no legal conclusions, and grants no rights. Every
> item marked "to be confirmed by counsel" or "to be decided" is unresolved. Do not treat it
> as a binding policy or as evidence of compliance.

## Scope and roles

OrbitCRM is not yet offered as a paid or generally available service; accounts, workspaces and
customer records are used in the development environment only. This page inventories the
personal data the code is designed to process and records the decisions still needed before a
published notice can be produced.

The likely role allocation is a **proposal**: OrbitCRM acts as controller for account,
authentication, billing and service-security data, and as processor for personal data that a
workspace customer enters about its own leads, contacts and deals. The final allocation, and
the corresponding contractual terms, are **to be confirmed by counsel**. The public
[privacy page](../../apps/web/src/app/%28public%29/privacy/page.tsx) is a draft that mirrors
these topics at a high level.

## PII inventory

The schema is authoritative; see the [data model](../04-data-and-api/model.md) and the Prisma
schema it links to. The inventory below is a human-readable starting point, not a complete
catalogue. Lawful bases are **to be confirmed by counsel** for every row.

| Data / location                              | Category                | Purpose                                             | Lawful basis               | Notes                                                                                     |
| -------------------------------------------- | ----------------------- | --------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------- |
| `User.email`                                 | Identity / contact      | Authentication, account identification, invitations | To be confirmed by counsel | Contact address for the account.                                                          |
| `User.name`                                  | Identity / profile      | Display name and workspace member attribution       | To be confirmed by counsel | User-provided display name.                                                               |
| `User.avatarUrl`                             | Profile                 | Display avatar                                      | To be confirmed by counsel | May reference an external image URL; handling to be reviewed.                             |
| `User.passwordHash`                          | Credential              | Password sign-in                                    | To be confirmed by counsel | Stored as a salted hash, never as plaintext.                                              |
| `Session.ipAddress`                          | Technical / security    | Session security, abuse detection, audit context    | To be confirmed by counsel | Collected on session activity; retention to be decided.                                   |
| `Session.userAgent`                          | Technical / security    | Session security and troubleshooting                | To be confirmed by counsel | Client-provided string.                                                                   |
| `Session.tokenHash`                          | Credential digest       | Session lookup and validation                       | To be confirmed by counsel | SHA-256 digest only; the raw token is not persisted.                                      |
| `WorkspaceInvitation.email`                  | Contact                 | Inviting a member to a workspace                    | To be confirmed by counsel | Address supplied by the inviting member.                                                  |
| `WorkspaceInvitation.tokenHash`              | Credential digest       | Invitation acceptance                               | To be confirmed by counsel | Digest only; raw invitation token is not persisted.                                       |
| `AuditEvent.metadata`                        | Operational / security  | Audit trail for workspace actions                   | To be confirmed by counsel | May contain personal data; redaction is currently limited.                                |
| Customer records (`Lead`, `Contact`, `Deal`) | Workspace customer data | CRM operations chosen by the workspace controller   | To be confirmed by counsel | Includes names, email addresses, phone numbers, company and deal fields entered by users. |

## Purposes

Proposed purposes, subject to legal review: providing and authenticating access to the
service; administering workspaces, memberships and invitations; maintaining security and an
audit trail; responding to support and contact enquiries; and producing aggregate reporting
within a workspace. Any additional purpose requires review and, where applicable, a change
to the published notice before it is pursued.

## Retention

All periods are **to be decided**. Retention must distinguish account data from records owned
by a workspace and must account for backups before paid onboarding; see
[backup and recovery](../08-operations/backup-recovery.md), which is itself a draft with no
defined schedule.

| Data category                                  | Retention     | Notes                                                       |
| ---------------------------------------------- | ------------- | ----------------------------------------------------------- |
| Account details (`User` fields)                | To be decided | Must cover account closure.                                 |
| Sessions (`Session` fields)                    | To be decided | Includes expiry and revocation behavior.                    |
| Invitations (`WorkspaceInvitation` fields)     | To be decided | Includes expired and accepted invitations.                  |
| Audit events (`AuditEvent.metadata`)           | To be decided | Security value to be balanced against data minimization.    |
| Workspace customer records (Lead/Contact/Deal) | To be decided | Controller instructions and contract terms to be reflected. |
| Backups and derived copies                     | To be decided | No production backup process exists today.                  |

## Data subject rights

**Not implemented.** There is no verified request workflow, no export capability, and no
erasure capability today. The intended workflow below is a target, not current behavior.

- [ ] Receive and authenticate a request through a dedicated contact channel (channel not published).
- [ ] Record the request, its scope, and the decision, with tenant context preserved.
- [ ] Export: produce a portable copy of data for which OrbitCRM is controller.
- [ ] Erasure: delete or anonymize in-scope data, including applicable backups.
- [ ] For data controlled by a workspace customer, route the request to that customer.
- [ ] Respond within a period to be decided and retain a record of the outcome.

No timeline, owner, or template is committed. Legal review must determine which rights apply
and how they interact with workspace ownership.

## DPA and subprocessors

Template only. No data processing agreements are in place and no formal subprocessor list is
published. Complete this table after vendor review and before any production processing.

| Processor / category | Purpose              | Location      | DPA / agreement status | Notes                                         |
| -------------------- | -------------------- | ------------- | ---------------------- | --------------------------------------------- |
| PostgreSQL host      | Primary data storage | To be decided | To be confirmed        | Local Docker volume today; see backup doc.    |
| Redis host           | Cache and throttling | To be decided | To be confirmed        | Local Docker service today.                   |
| Google Identity      | OAuth authentication | To be decided | To be confirmed        | Receives authentication data.                 |
| SMTP provider        | Transactional email  | To be decided | To be confirmed        | Provider not selected; no production sending. |

## Related links

- Draft public [privacy page](../../apps/web/src/app/%28public%29/privacy/page.tsx)
- [Backup and recovery](../08-operations/backup-recovery.md)
- [Security index](README.md)
- [Authorization model](authorization-model.md)
