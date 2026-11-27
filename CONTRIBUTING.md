# Contributing to OrbitCRM

Thanks for contributing. OrbitCRM is a pnpm and Turborepo monorepo; see the
[getting started guide](docs/06-engineering-standards/getting-started.md) for setup, local
services, and verification commands.

## Branches

Branch naming is a **proposal** documented in
[workflow.md](docs/06-engineering-standards/workflow.md): `type/F-NN-short-description`,
where `type` is one of `feat`, `fix`, `docs`, `refactor`, `test`, or `chore`, and `F-NN` is
the feature ID from the [feature blueprint](docs/01-product/feature-blueprint.md) when the
work belongs to a feature. Until the convention is adopted, any clear branch name is
acceptable.

## Commits

Use Conventional Commits: `type(scope): description`, for example
`feat(auth): add PKCE to Google sign-in` or `docs: clarify privacy draft status`. Common
types are `feat`, `fix`, `docs`, `refactor`, `test`, and `chore`. Keep the description in the
imperative mood and explain the "why" in the body when it is not obvious.

## Pull requests

1. Keep changes focused and describe the behavior changed and how it was verified.
2. Fill in the [pull request template](.github/pull_request_template.md), including the
   feature ID, tests, documentation, and the security/tenant-impact checklist.
3. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` locally; all four must
   pass (see [workflow.md](docs/06-engineering-standards/workflow.md)).
4. Address review comments before merge. CI runs on every push to `main` and on pull
   requests; see [CI/CD](docs/08-operations/ci-cd.md).

## Review checklist

Reviewers check the change against:

- [Coding standards](docs/06-engineering-standards/coding-standards.md), including the
  comment and review requirements (§9–10).
- [Documentation standards](docs/06-engineering-standards/documentation-standards.md),
  including its review checklist and metadata rules.
- [Change workflow](docs/06-engineering-standards/workflow.md), including the definition
  of done.

In particular, **documentation and comments must change with behavior**: when behavior
changes, update the authoritative documentation and the relevant code comments in the same
change rather than leaving stale descriptions behind.

## Intellectual property

By submitting a change, you agree that your contribution is licensed to OrbitCRM under the
same terms as the repository and that you have the right to submit it. This paragraph is a
**template to be confirmed by counsel**; a signed contributor agreement may be required
before it is relied upon. See [LICENSE](LICENSE).
