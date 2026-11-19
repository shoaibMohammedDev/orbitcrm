# Tests

Unit tests are colocated with source as `*.spec.ts` and run with Jest (configured in
`package.json`). The shared setup that stubs Nest decorators lives in `src/test/setup.ts`.

This directory is reserved for integration and end-to-end tests that exercise the Nest
application through Supertest or a running service. No such suites exist yet.
