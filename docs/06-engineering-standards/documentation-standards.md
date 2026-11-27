# Documentation standards

| Field        | Value                                                                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                |
| Owner        | Engineering                                                                                                                                                             |
| Last updated | 2026-11-20                                                                                                                                                              |
| Related      | [Documentation index](../README.md), [Source of truth](../00-project/source-of-truth.md), [Glossary](../01-product/glossary.md), [Decisions](../10-decisions/README.md) |

## Taxonomy

Documentation is organized into twelve numbered categories under `docs/`. Each category owns a subject and links to other categories instead of duplicating their content. The category list and ownership map are defined in [`../README.md`](../README.md); this document does not repeat them.

## Document metadata

Every document starts with a title, then this metadata table:

| Field        | Value                                                              |
| ------------ | ------------------------------------------------------------------ |
| Status       | Draft, Accepted, or Superseded                                     |
| Owner        | Engineering                                                        |
| Last updated | YYYY-MM-DD                                                         |
| Related      | Two to four relative links to governing or complementary documents |

`Status` follows the [lifecycle](#status-lifecycle). `Last updated` is the date of the last substantive change. `Related` links must resolve; prefer category READMEs for stable targets. ADRs use their own status convention, described below.

## Status lifecycle

| Status     | When to use it                                                                                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft      | A new document that is not yet reviewed or not yet an accurate description of current behavior. Drafts may describe a proposal; label the proposal explicitly. |
| Accepted   | A document that accurately describes current behavior or an approved convention. Current-state documents use this status.                                      |
| Superseded | A document that has been replaced by a newer authoritative document. Keep it for history and add a link to its replacement.                                    |

When a behavior changes, update the Accepted document in the same change rather than creating a parallel document. If a decision is revised, amend the ADR as described below.

## ADR rules

Binding decisions are recorded in [`../10-decisions/`](../10-decisions/README.md) using these rules:

- File name is `NNNN-short-title.md`, with `NNNN` as a four-digit sequence number and a lowercase hyphenated title.
- Required sections are `## Status`, `## Context`, `## Decision`, `## Consequences`, and `## Alternatives considered`.
- An accepted ADR is amended, not rewritten. Preserve the original decision text verbatim and add a clearly marked status or implementation note with its date.
- A revised decision is recorded in a new ADR that links to the one it supersedes.
- Non-binding design discussion belongs in [`../03-architecture/`](../03-architecture/README.md), not in an ADR.

## Feature specification template

The authoritative feature-specification template, including its section order and its `FR-` and `AC-` linking rules, is defined in [feature-driven development](feature-driven-development.md#feature-specification-template). Per-feature documents live in [`../09-features/`](../09-features/README.md).

## Mermaid diagrams

Diagrams use fenced `mermaid` code blocks and GitHub-compatible syntax. Keep node labels short and plain; avoid HTML, custom styling, and advanced flowchart features that render inconsistently. A diagram illustrates a relationship that is also described in prose; it is not the sole record of a decision.

## Non-duplication and source of truth

Each concern has one authoritative artifact, mapped in [`../00-project/source-of-truth.md`](../00-project/source-of-truth.md). Code is authoritative for machine-readable contracts, validation, the data model, and the permission matrix; documentation explains them and links to the artifact. Where a rendered table mirrors code, changing the code and the documentation in the same change is required. Specifically:

- the command list is owned by the [root README](../../README.md);
- local service details are owned by [`infrastructure/README.md`](../../infrastructure/README.md);
- source-code commenting rules are owned by [coding standards](coding-standards.md);
- feature behavior is owned by the individual specification in [`../09-features/`](../09-features/README.md).

Never copy source code into documentation. When an artifact and a document disagree, correct the document.

## Terminology

Use the product vocabulary defined in [`../01-product/glossary.md`](../01-product/glossary.md) consistently across all documents. Prefer the glossary term over synonyms, use feature IDs and requirement identifiers exactly as the [inventory](../01-product/feature-blueprint.md) and [`../02-requirements/`](../02-requirements/README.md) define them, and write in professional English with present tense for current behavior.

## Documentation review checklist

A documentation change is ready when:

- [ ] The metadata table is present and complete, with accurate status, owner, date, and resolving `Related` links.
- [ ] The document stays within its category's ownership and links rather than duplicates content owned elsewhere.
- [ ] Statements about current behavior match the authoritative artifact and the implementation.
- [ ] Changes to behavior are accompanied by changes to documentation and comments in the same change.
- [ ] `FR-` and `AC-` references resolve, and acceptance criteria are traceable.
- [ ] ADRs follow the naming and section rules and amend rather than rewrite accepted records.
- [ ] Mermaid blocks use simple, GitHub-compatible syntax.
- [ ] Terminology matches the glossary, and status labels distinguish current behavior from proposals.
- [ ] Links to sibling documents and code artifacts resolve.
