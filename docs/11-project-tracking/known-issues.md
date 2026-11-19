# Known issues

Accepted limitations and defects. Promote any item here to a tracked fix when it is scheduled.

- Two `@typescript-eslint/consistent-type-imports` errors remain in API files outside the auth
  module; `pnpm lint` is therefore not clean.
- Repository-wide Prettier drift is pre-existing; `pnpm format:check` reports many files.
- `WorkspaceRole` is declared in the Prisma schema, `contracts`, and `validation` with
  slightly different value sets.
- `packages/utils` contains only `export {}`.
- The web app has no end-to-end test runner; `test:e2e` is not wired to a suite.
