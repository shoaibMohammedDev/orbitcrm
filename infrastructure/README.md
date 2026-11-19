# Infrastructure

Local development infrastructure for OrbitCRM.

## Docker Compose

The existing `docker-compose.yml` stays at the repository root so that `docker compose`
works from the project root and is discovered by tooling. It defines PostgreSQL and
Redis with health checks, localhost-only port bindings, and named volumes.

```bash
pnpm infra:up     # docker compose up -d
pnpm infra:down   # docker compose down
pnpm infra:logs   # docker compose logs -f
```

Environment values are read from the root `.env` (see `.env.example`).

## Connection model

Applications run directly in WSL2, not inside Docker containers. Use host-published
endpoints only: PostgreSQL `localhost:5432` and Redis `localhost:6379`. Do not use the
Compose service names (`postgres`, `redis`) from application code.

Verification without printing credentials:

```bash
docker compose config --quiet
docker compose ps
docker compose exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT current_database()"'
docker compose exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli ping'
```

Prisma lifecycle:

```bash
pnpm db:generate
pnpm db:deploy
```

## Troubleshooting

- API fails at startup with `Invalid environment configuration: DATABASE_URL, WEB_ORIGIN`:
  the root `.env` is missing app variables. Copy the missing names from `.env.example`,
  keeping the existing Docker credentials unchanged.
- Prisma reports authentication failure: rebuild `DATABASE_URL` from the actual
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` values in `.env`, and
  URL-encode special characters in the password.
- Redis reports `NOAUTH`/`WRONGPASS`: `REDIS_URL` must include the same password as
  `REDIS_PASSWORD`, URL-encoded, in the form `redis://:<password>@localhost:6379`.
- Containers are down or unhealthy: run `pnpm infra:up`, then `pnpm infra:logs`.
  Never use `docker compose down -v`; named volumes hold local data.
- Changes to `.env` are not reflected: restart the dev process. Nest `ConfigModule`
  caches configuration and Prisma CLI loads `.env` at startup.
- `ECONNREFUSED 127.0.0.1:5432/6379`: confirm the published ports belong to the
  OrbitCRM containers and that no other local service occupies them.

## Subdirectories

- [`docker/`](docker/README.md) — reserved for Dockerfiles and Compose overrides.
- [`scripts/`](scripts/README.md) — reserved for repeatable local-development scripts.

Provider-specific assets such as database init scripts and local TLS certificates belong in
these subdirectories as they are introduced. Production deployment configuration is out of
scope for this directory.
