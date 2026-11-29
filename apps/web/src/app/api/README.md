# Route handlers

Reserved for Next.js Route Handlers if browser-side proxying is ever needed.

The browser calls the API at the same-origin `/api/v1` base, which `next.config.ts` rewrites to
`API_ORIGIN`; see `src/lib/api-base-url.ts`. Do not add proxy or business endpoints here without
an architecture decision recorded in the repository README.
