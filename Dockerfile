# syntax=docker/dockerfile:1

# ---------------------------------------------------------------
# Single container for the OrbitCRM API, BullMQ worker and AI copilot.
# Render (and most PaaS hosts) assign a dynamic PORT to the web service;
# the API binds to it, while the worker and copilot stay inside the container.
# ---------------------------------------------------------------

FROM node:24-bookworm-slim AS node-build

RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY apps/api/package.json ./apps/api/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install --frozen-lockfile

COPY tsconfig.base.json eslint.config.mjs .prettierrc .editorconfig .npmrc ./
COPY packages ./packages
COPY apps/api ./apps/api
COPY apps/worker ./apps/worker

RUN pnpm turbo run build --filter=@orbitcrm/api... --filter=@orbitcrm/worker...

FROM python:3.12-slim AS python-build

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY apps/ai-copilot/requirements.txt ./requirements.txt

RUN python -m venv /opt/venv \
    && /opt/venv/bin/python -m pip install --upgrade pip \
    && /opt/venv/bin/python -m pip install -r requirements.txt

FROM python:3.12-slim AS runtime

ENV PATH="/opt/venv/bin:/usr/local/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    NODE_ENV=production

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tini \
    && groupadd --system app \
    && useradd --system --gid app --home-dir /app --shell /usr/sbin/nologin app \
    && rm -rf /var/lib/apt/lists/*

# Node runtime binaries from the same node:24 image used to build the apps.
COPY --from=node-build /usr/local/bin/node /usr/local/bin/node

COPY --from=python-build --chown=app:app /opt/venv /opt/venv
COPY --from=node-build --chown=app:app /app/apps /app/apps
COPY --from=node-build --chown=app:app /app/node_modules /app/node_modules
COPY --from=node-build --chown=app:app /app/packages /app/packages
COPY --from=node-build --chown=app:app /app/tsconfig.base.json /app/tsconfig.base.json

# ai-copilot is a Python app without a package.json; copy it directly from the context.
COPY apps/ai-copilot/main.py apps/ai-copilot/utils apps/ai-copilot/providers ./apps/ai-copilot/

# Trim build leftovers from the API/worker dists.
RUN rm -rf /app/apps/ai-copilot/tests \
    && find /app/apps/ai-copilot -name __pycache__ -type d -prune -exec rm -rf {} +

COPY --chown=app:app scripts/start-all.sh /usr/local/bin/start-all.sh

RUN chmod +x /usr/local/bin/start-all.sh

USER app

EXPOSE 8000

# tini is PID 1: it reaps orphaned grandchildren and forwards Render's SIGTERM
# to the supervisor. The API binds to ${PORT:-3001}; worker and copilot stay private.
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/usr/local/bin/start-all.sh"]
