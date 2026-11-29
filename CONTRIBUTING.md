# Contributing to OrbitCRM

Thanks for contributing. OrbitCRM is a pnpm and Turborepo monorepo.

## Setup

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm infra:up
pnpm db:deploy
pnpm db:seed   # optional: recreate the sample workspace
pnpm dev
```

## Branches

Branch naming is a proposal: `type/F-NN-short-description`, where `type` is one of `feat`, `fix`,
`docs`, `refactor`, `test`, or `chore`, and `F-NN` is the feature number when the work belongs to a
feature. Until the convention is adopted, any clear branch name is acceptable.

## Commits

Use Conventional Commits: `type(scope): description`, for example
`feat(auth): add PKCE to Google sign-in`. Common types are `feat`, `fix`, `docs`, `refactor`,
`test`, and `chore`. Keep the description in the imperative mood and explain the "why" in the body
when it is not obvious.

## Pull requests

1. Keep changes focused and describe the behavior changed and how it was verified.
2. Fill in the [pull request template](.github/pull_request_template.md), including the feature
   ID, tests, and the security/tenant-impact checklist.
3. Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` locally;
   all must pass. CI runs the same gates on every pull request and push to `main`.
4. Address review comments before merge.

## Review checklist

Reviewers check the change against:

- strict TypeScript, shared contracts, and Zod validation at API boundaries;
- workspace scoping through the shared Prisma helpers, never caller-supplied tenant values;
- permission checks and fail-closed authorization on every protected handler;
- secrets kept out of code and logs, with audit events for security-relevant mutations;
- tests for new behavior and updated comments when behavior changes.

Documentation currently lives in this README and in code comments. A separate documentation tree
is intentionally not committed; keep explanations close to the code they describe.

## Intellectual property

By submitting a change, you agree that your contribution is licensed to OrbitCRM under the same
terms as the repository and that you have the right to submit it. This paragraph is a
**template to be confirmed by counsel**; a signed contributor agreement may be required before it
is relied upon. See [LICENSE](LICENSE).
