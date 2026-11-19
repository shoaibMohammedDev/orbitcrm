# Route handlers

Reserved for Next.js Route Handlers if browser-side proxying is ever needed.

The application currently calls the separate NestJS API at `http://localhost:3001/api/v1`
directly; see `src/lib/api-base-url.ts`. Do not add proxy or business endpoints here without
an architecture decision in `docs/03-architecture/`.
