# ORB-ENG-STD-002 — Code Documentation and Commenting Standard

**Project:** OrbitCRM  
**Document ID:** ORB-ENG-STD-002  
**Version:** 1.0.0  
**Status:** Accepted  
**Scope:** Entire OrbitCRM monorepo

---

## 1. Purpose

Establish consistent, maintainable and production-grade source-code documentation and commenting practices across OrbitCRM.

The standard ensures that code communicates its intent, business rules, security assumptions, architectural constraints and non-obvious implementation behavior.

Comments must improve understanding rather than duplicate the code.

## 2. Core Principles

1. Write self-explanatory code first.
2. Comment intent, not obvious operations.
3. Explain why important decisions exist.
4. Document non-obvious business rules.
5. Document security boundaries and assumptions.
6. Document public interfaces where useful.
7. Keep comments concise and accurate.
8. Update comments when implementation changes.
9. Prefer structured documentation for system-wide explanations.
10. Never use comments as a substitute for tests.

## 3. Comment Categories

### 3.1 Business Rule Comments

Explain important business constraints and decisions.

Examples:

- Workspace ownership requirements.
- Last-owner protection.
- Lead conversion restrictions.
- Deal stage transition rules.
- Invitation expiration.
- Duplicate merge precedence.
- Currency calculation rules.

### 3.2 Security Comments

Explain security-sensitive behavior and its purpose.

Examples:

- Tenant isolation.
- Permission evaluation.
- Session validation.
- Token handling.
- OAuth validation.
- Credential encryption.
- Input validation.
- Sensitive information redaction.

Security comments must not expose secrets or imply that an unverified security guarantee exists.

### 3.3 Architectural Comments

Explain implementation decisions that are not immediately obvious.

Examples:

- Transaction boundaries.
- Module boundaries.
- Event-driven workflows.
- Background processing.
- Idempotency requirements.
- Shared infrastructure usage.
- Compatibility constraints.

Architectural decisions affecting multiple modules should also be documented in architecture documentation or ADRs.

### 3.4 Algorithm and Logic Comments

Explain complex calculations, normalization, matching, ordering and other non-obvious behavior.

Comments should describe:

- The algorithm's purpose.
- Important assumptions.
- Relevant limitations.
- Non-obvious edge cases.

### 3.5 Public Interface Documentation

Use JSDoc for public reusable functions, services, types and APIs when their contracts are not self-evident.

Document relevant:

- Purpose.
- Parameters.
- Return values.
- Exceptions.
- Side effects.
- Important constraints.

Avoid redundant JSDoc for obvious private implementation details.

### 3.6 Operational Comments

Explain important infrastructure behavior.

Examples:

- Retry policies.
- Queue processing.
- Failure handling.
- Timeouts.
- Resource limits.
- Configuration dependencies.
- Shutdown behavior.

## 4. Commenting Conventions

Use the following conventions consistently:

| Convention   | Purpose                               |
| ------------ | ------------------------------------- |
| `//`         | Short explanation                     |
| `/* ... */`  | Multi-line implementation explanation |
| `/** ... */` | JSDoc documentation                   |
| `TODO:`      | Planned incomplete work               |
| `FIXME:`     | Known defect                          |
| `NOTE:`      | Important implementation detail       |
| `WARNING:`   | Significant risk or caution           |

Where possible, reference a stable task or issue identifier.

Examples:

- `TODO(ORB-142): Implement team-level filtering.`
- `FIXME(ORB-187): Handle concurrent invitation acceptance.`
- `NOTE: This operation must remain transactional.`
- `WARNING: Never log raw authentication tokens.`

Do not introduce arbitrary comment labels or custom conventions without engineering justification.

## 5. Language and Writing Style

All source-code comments and technical documentation must use clear professional English.

Requirements:

- Use complete sentences for multi-line explanations.
- Prefer concise wording.
- Use consistent terminology.
- Avoid ambiguous abbreviations.
- Explain domain-specific terms when necessary.
- Avoid personal opinions and conversational wording.
- Avoid unnecessary capitalization.
- Use present tense for current behavior.
- Clearly distinguish current behavior from planned behavior.

## 6. Rules by Code Area

### Backend

Prioritize comments around:

- Business services.
- Authorization.
- Workspace scoping.
- Transactions.
- Complex validation.
- Domain events.
- Background jobs.
- Error handling.

Controllers should remain straightforward and should not contain comments that merely restate route behavior.

### Frontend

Prioritize comments around:

- Complex state transitions.
- Non-obvious hooks.
- Permission-dependent behavior.
- Data transformation.
- Complex form logic.
- Accessibility workarounds.
- Significant interaction constraints.

Do not comment every JSX element or ordinary component prop.

### Database

Explain:

- Non-obvious constraints.
- Important indexes.
- Data migration transformations.
- Compatibility considerations.
- Transaction-sensitive behavior.

Keep database schema documentation and migration descriptions authoritative.

### Shared Packages

Document reusable contracts, utilities and public interfaces when their intended use or constraints are not self-evident.

### Worker and Queues

Document:

- Idempotency.
- Retry classification.
- Job lifecycle.
- Tenant context.
- Failure handling.
- Concurrency assumptions.

### Tests

Use descriptive test names.

Add comments only when the scenario, security assumption or test setup is not obvious.

## 7. Prohibited Practices

Do not:

- Comment every line.
- Repeat code in natural language.
- Leave large commented-out code blocks.
- Keep obsolete comments.
- Leave unexplained TODOs indefinitely.
- Include credentials, secrets or private data in comments.
- Claim security guarantees that are not enforced.
- Use comments to replace automated tests.
- Use comments to hide unclear or unnecessarily complex code.

## 8. Documentation Boundaries

Code comments explain local implementation behavior.

Feature specifications explain feature behavior and business requirements.

Architecture documents explain system structure and cross-module interactions.

ADRs explain important architectural decisions.

API documentation explains externally consumable interfaces.

Test documentation explains verification strategy where necessary.

Avoid duplicating authoritative information across these sources.

## 9. Review Requirements

During code review, verify:

1. Are comments necessary?
2. Do they explain intent or important constraints?
3. Are they accurate?
4. Are security assumptions explicit?
5. Are public interfaces understandable?
6. Are TODO and FIXME comments traceable?
7. Are comments consistent with actual implementation?
8. Should any explanation live in an ADR or feature specification instead?

## 10. Definition of Done

A code change satisfies this standard when:

- Non-obvious business rules are documented.
- Security-sensitive behavior is adequately explained.
- Complex logic has useful contextual comments.
- Public interfaces are understandable.
- No redundant or misleading comments are introduced.
- Existing comments remain accurate.
- Relevant architectural documentation is updated where required.
- Tests verify important behavior independently of comments.

---

**End of Document — ORB-ENG-STD-002**
