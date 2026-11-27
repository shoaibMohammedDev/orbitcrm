# Change workflow

| Field        | Value                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                                    |
| Owner        | Engineering                                                                                                                                                                                 |
| Last updated | 2026-11-20                                                                                                                                                                                  |
| Related      | [Coding standards](coding-standards.md), [Documentation standards](documentation-standards.md), [Feature-driven development](feature-driven-development.md), [Root README](../../README.md) |

## Current CI

The workflow is defined in [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). It runs on every push to `main` and on every pull request, with no path filters. A `quality` job performs `pnpm install --frozen-lockfile`, then `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`, plus a reporting-only dependency audit. A second `migrations` job applies all Prisma migrations to an empty PostgreSQL 17 service. Both use Node 26 and the pinned pnpm version, and concurrent runs for the same ref are cancelled in favour of the newest one. There is no deploy job and no end-to-end suite.

Because CI is the only automated gate, a change must pass these checks locally before review. The [definition of done](#definition-of-done) below states the remaining obligations.

## Review expectations

Reviewers verify that the change is correct, tested, and documented:

1. Behavior matches the relevant feature specification and acceptance criteria.
2. Tests cover the new or changed behavior; see [`../07-testing-and-quality/`](../07-testing-and-quality/README.md).
3. Comments follow [coding standards §9](coding-standards.md#9-review-requirements).
4. Documentation and comments changed together with behavior; stale documentation is corrected in the same change.
5. Authoritative artifacts and their human-readable counterparts stay in step, as required by the [source-of-truth map](../00-project/source-of-truth.md).
6. CI checks pass.

## Branch and pull request convention

The repository currently has **no documented branch naming rule and no pull request template**. The following is a **proposal**, not existing practice; it is recorded here to give reviewers a shared target and does not change any tooling.

Proposed branch names use `type/F-NN-short-description`, where `type` is one of `feat`, `fix`, `docs`, `refactor`, `test`, or `chore`, and `F-NN` is the [feature ID](../01-product/feature-blueprint.md) when the work belongs to a feature. Examples: `feat/F-03-lead-conversion`, `docs/FDD-template`.

Proposed pull request contents: a short summary, the feature ID and [lifecycle state](feature-driven-development.md#lifecycle) when applicable, linked requirements and acceptance criteria, a note on documentation or comment changes, and the result of the verification commands. Until this convention is adopted, any branch and any pull request description that states the behavior and verification results is acceptable.

## Definition of done

A change is done when every applicable item holds:

- [ ] Code review requirements in [coding standards §9](coding-standards.md#9-review-requirements) are satisfied.
- [ ] The code definition of done in [coding standards §10](coding-standards.md#10-definition-of-done) is satisfied.
- [ ] Documentation follows [documentation standards](documentation-standards.md) and its review checklist.
- [ ] Feature work follows the [feature-driven development definition of done](feature-driven-development.md#definition-of-done).
- [ ] Verification commands pass locally and in CI.
- [ ] Documentation and source-code comments changed in the same change as the behavior they describe.
