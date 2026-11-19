# Data and API

Purpose: the persistent data model and the external HTTP contract.

Belongs here: data-model explanations, database conventions, migration workflow, REST
conventions, error envelopes, and authentication behaviour.

Documents: [`database.md`](database.md), [`api.md`](api.md).

Planned documents: `model.md`, `conventions.md`, `migrations.md`, `errors.md`, `openapi.md`.

Relationships: the schema itself lives in
[`packages/database`](../../packages/database) and shared types in
[`packages/contracts`](../../packages/contracts); this category explains them and never
duplicates them.
