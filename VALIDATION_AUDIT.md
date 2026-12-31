# OrbitCRM Validation and Sanitization Audit

Date: 2026-12-03

## Scope

Repository-wide review of input validation, normalization, request limits, and context-appropriate sanitization across:

- `apps/api` (NestJS)
- `apps/web` (Next.js)
- `packages/validation`
- `packages/contracts`
- `apps/ai-copilot` (reviewed; no Python changes required)

No database migrations or authorization/tenancy semantic changes were made.

## Executive Summary

The existing application already had strong baseline protections:

- Prisma queries and raw SQL are parameterized.
- React escapes rendered user content.
- Email templates escape user-controlled values.
- CSRF, rate limiting, SSRF URL checks, and session token hashing are present.
- Session IP/user-agent values are truncated before persistence.
- Auth token and invitation token lengths are bounded before hashing/lookup.

The remaining risk was concentrated at API boundaries: malformed UUID path parameters, arbitrary custom-field JSON, missing account preference validation, weak CSV import parsing, inconsistent pagination limits, silent query fallbacks, CSV formula injection, and a body-size mismatch for imports.

All identified gaps have been addressed with server-side validation and regression tests.

## Decisions

- Pagination defaults to 20 items, maximum page size 100, maximum page 10,000.
- Custom-field values are validated per field type. SELECT/MULTI_SELECT membership is enforced when options are configured.
- CSV exports neutralize formula-leading text cells while leaving numeric values unchanged.
- Manual AI ingest is limited to 50,000 characters; internal CRM sync snapshots are limited to 200,000 characters.
- Normal API JSON bodies are limited to 100 KB by a declared-length check and by a parser-level byte check; the JSON parser itself is bounded at 3 MB so 2 MB CSV imports can reach validation.

## Changes by Area

### Shared validation

`packages/validation/src/common.ts`

- Added shared UUID, CRM entity, invitation token, and pagination schemas.
- Added `DEFAULT_PAGE_SIZE=20`, `MAX_PAGE_SIZE=100`, `MAX_PAGE=10_000`.
- Pagination now rejects oversized page/pageSize values.

`packages/validation/src/platform.ts`

- Added strict custom-field entity, options, definition, parameter, and value schemas.
- Added per-type value validation for TEXT, TEXTAREA, NUMBER, DECIMAL, BOOLEAN, DATE, DATETIME, SELECT, and MULTI_SELECT.
- Added strict webhook test, duplicate query, report ID, and audit classification schemas.
- Import and merge entity types now use the shared CRM enum.

`packages/validation/src/auth.ts`

- Added strict account deletion confirmation query validation.

### API boundary validation

Added `apps/api/src/common/validation/parse.ts` with reusable `parseOrBadRequest` and `parseUuidParam` helpers.

UUID path parameters are now validated in:

- `account`
- `activities`
- `companies`
- `contacts`
- `custom-fields`
- `deals`
- `integrations`
- `invitations`
- `leads`
- `notifications`
- `pipelines`
- `tasks`
- `teams`
- `workspaces`

Additional boundary fixes:

- `account`: preferences, delete confirmation, and session revoke IDs are validated.
- `audit`: invalid queries return 400 instead of silently resetting.
- `reports`: report IDs are whitelisted.
- `duplicates`: entity type is validated.
- `integrations`: invalid webhook test bodies return 400.
- `invitations`: opaque invitation tokens are format/length validated.
- `custom-fields`: list query, definition IDs, entity IDs, entity types, options, and values are validated.

### Custom fields

`custom-fields.service.ts` now:

- Rejects options on non-selectable field types during update.
- Loads the stored definition type/options before upserting a value.
- Rejects values that do not match the field type or configured options.
- Persists normalized parsed values.

### Imports

Added `apps/api/src/modules/imports/csv-parser.ts`:

- Supports quoted fields, escaped quotes, embedded commas/newlines, CRLF, and UTF-8 BOM.
- Rejects unterminated quotes, empty/duplicate/oversized headers, excessive columns, and excessive rows.
- Limits: 5,000 rows, 50 columns, 64-character headers, 2,000-character cells.

`imports.service.ts` now:

- Uses the new parser.
- Normalizes headers case-insensitively.
- Validates each row through the shared lead/company/contact create schemas.
- Records row-level errors without aborting the entire import.
- Preserves partial-import behavior.

### Pagination and request limits

`apps/api/src/common/pagination.ts` now uses the shared constants and caps the database offset via `MAX_PAGE`.

`apps/api/src/main.ts` now:

- Disables the default body parser.
- Applies a 100 KB `Content-Length` guard to non-import routes.
- Verifies the parsed byte length in the JSON parser's `verify` hook, so chunked requests cannot bypass the 100 KB limit.
- Registers JSON and URL-encoded parsers with a 3 MB global bound.
- Allows import routes to carry the 2 MB CSV payload.

### AI limits

`apps/api/src/ai/ai.service.ts` now enforces:

- 50,000 characters for manual ingest.
- 200,000 characters for internal CRM sync snapshots.

The Python service remains unchanged; its 200,000-character ingest cap is compatible with the internal sync path.

### CSV sanitization

`apps/api/src/modules/reports/csv.ts` now prefixes a leading apostrophe to string cells beginning with `=`, `+`, `-`, `@`, tab, or carriage return. Numeric values are not modified.

### Frontend consistency

- Import UI now states that quoted fields, embedded commas, and newlines are supported.
- CSV textarea is capped at 2,000,000 characters.
- Custom-field key/label inputs have matching `maxLength` values.

## Residual Risks and Intentional Behavior

- Non-import requests without a `Content-Length` header are capped at 100 KB by the parser-level byte check; field-level schemas still cap accepted values.
- Import routes are matched on the exact `/api/v1/imports` path or its children, so a similarly prefixed path does not inherit the 3 MB allowance.
- SELECT/MULTI_SELECT fields without configured options accept any bounded string value.
- Import processing remains sequential and capped at 5,000 rows per request.
- Search queries shorter than two characters return an empty result set by design.
- Manual AI ingest and internal CRM sync intentionally use different text limits.
- No file-upload/multipart endpoints exist; imports are JSON text only.
- No database constraints or tenant isolation logic were changed.

## Verification

Commands run from the repository root via WSL:

- `pnpm --filter @orbitcrm/validation build` — passed.
- `pnpm typecheck` — 8 tasks passed.
- `pnpm lint` — 11 tasks passed.
- `pnpm test` — passed.
  - API: 41 suites, 253 tests passed.
  - Web: 1 suite, 1 test passed.
- Changed files were formatted with Prettier.

No commits were created.
