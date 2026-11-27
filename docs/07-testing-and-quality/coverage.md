# Coverage

| Field        | Value                                                                                                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Accepted                                                                                                                                                                      |
| Owner        | Engineering                                                                                                                                                                   |
| Last updated | 2026-11-20                                                                                                                                                                    |
| Related      | [Test strategy](strategy.md), [Quality gates](quality-gates.md), [API package](../../apps/api/package.json), [Acceptance criteria](../02-requirements/acceptance-criteria.md) |

## Current state

Jest coverage collection is configured but not activated. The Jest block in
[`apps/api/package.json`](../../apps/api/package.json) declares `collectCoverageFrom` as
`**/*.(t|j)s` and sets `coverageDirectory` to `../coverage`. The API `test` script is
`jest --passWithNoTests`; it does not pass `--coverage`, so a normal test run collects no
coverage data and writes no report.

No coverage thresholds are configured: the Jest block defines no `coverageThreshold`, and the
[CI workflow](../../.github/workflows/ci.yml) runs `pnpm test` without a coverage flag. CI
therefore publishes no coverage report and enforces no minimum. The `test` task in
[`turbo.json`](../../turbo.json) lists `coverage/**` as an output, but nothing currently produces
that directory during CI.

Coverage is a measurement gap, not a quality gate. The behavior that is verified today, and the
areas that are not verified, are recorded in the [test strategy](strategy.md).

## Measuring coverage locally

Run the API suite with coverage enabled:

```sh
pnpm --filter @orbitcrm/api test -- --coverage
```

The trailing `--` passes `--coverage` through pnpm to Jest. The run writes a coverage report to
`apps/api/coverage`, as configured by `coverageDirectory`. This is an optional local command; it
does not change the CI pipeline or any enforced threshold.

## Draft threshold proposal (not enforced)

The following values are a **DRAFT proposal for discussion only**. They are not a policy, are not
configured in Jest or Turbo, and are not checked by CI. They are recorded here as a target for a
future decision and require changes to configuration and tooling before they have any effect.

| Scope (proposed)                | Statements | Branches | Functions | Lines |
| ------------------------------- | ---------- | -------- | --------- | ----- |
| Global, all collected API files | 70%        | 65%      | 70%       | 70%   |
| Auth and authorization modules  | 85%        | 80%      | 85%       | 85%   |

The proposal is intentionally split so that security-sensitive areas carry a higher target than
the repository-wide baseline. It does not propose adding thresholds to untested workspaces by
decree; those workspaces need tests first. See [quality gates](quality-gates.md) for the checks
that are enforced today and for the absence of a coverage gate in that list.
