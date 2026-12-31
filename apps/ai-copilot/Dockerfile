FROM python:3.12-slim AS builder

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt .

RUN python -m venv /opt/venv \
    && /opt/venv/bin/python -m pip install --upgrade pip \
    && /opt/venv/bin/python -m pip install -r requirements.txt

FROM python:3.12-slim AS runtime

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tini \
    && groupadd --system app \
    && useradd --system --gid app --home-dir /app --shell /usr/sbin/nologin app \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder --chown=app:app /opt/venv /opt/venv
COPY --chown=app:app main.py ./main.py
COPY --chown=app:app security.py ./security.py
COPY --chown=app:app utils ./utils
COPY --chown=app:app providers ./providers

USER app

EXPOSE 8000

# tini is PID 1: it reaps orphaned grandchildren and forwards Render's SIGTERM.
ENTRYPOINT ["/usr/bin/tini", "--"]

# Render (and most PaaS hosts) assign a dynamic port. Default to 8000 locally.
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
