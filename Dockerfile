# syntax=docker/dockerfile:1

# ---------------------------------------------------------------
# Container for the OrbitCRM API and BullMQ worker.
# Render assigns a dynamic PORT to the web service; the API binds
# to it while the worker runs in the background under start-all.sh.
# The AI copilot now runs as a separate Render web service.
# ---------------------------------------------------------------

FROM node:24-bookworm-slim AS node-build

RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY apps/api/package.json ./apps/api/package.json
COPY apps/worker/package.json ./apps/worker/package.json

RUN pnpm install --frozen-lockfile

COPY tsconfig.base.json eslint.config.mjs .prettierrc .editorconfig .npmrc ./
COPY packages ./packages
COPY apps/api ./apps/api
COPY apps/worker ./apps/worker

RUN pnpm turbo run build --filter=@orbitcrm/api... --filter=@orbitcrm/worker...

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tini \
    && groupadd --system app \
    && useradd --system --gid app --home-dir /app --shell /usr/sbin/nologin app \
    && rm -rf /var/lib/apt/lists/*

COPY --from=node-build --chown=app:app /app/apps /app/apps
COPY --from=node-build --chown=app:app /app/node_modules /app/node_modules
COPY --from=node-build --chown=app:app /app/packages /app/packages
COPY --from=node-build --chown=app:app /app/tsconfig.base.json /app/tsconfig.base.json

# bust cache
ARG CACHEBUST=2
RUN echo $CACHEBUST

COPY --chown=app:app scripts/start-all.sh /usr/local/bin/start-all.sh

RUN chmod +x /usr/local/bin/start-all.sh

USER app

EXPOSE 3001

# tini is PID 1: it reaps orphaned grandchildren and forwards Render's SIGTERM
# to the supervisor. The API binds to ${PORT:-3001}; the worker stays private.
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/usr/local/bin/start-all.sh"]
