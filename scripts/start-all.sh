#!/usr/bin/env bash
set -euo pipefail

# OrbitCRM single-container entrypoint.
#
# Runs all three processes inside one container:
#   - the NestJS API (Render's health-check target),
#   - the BullMQ worker,
#   - the AI copilot (uvicorn).
#
# This script stays the container PID 1 so it can forward SIGTERM to all
# children on shutdown; if any child exits non-zero, the whole container exits
# so Render can restart it.

API_CMD="node apps/api/dist/main.js"
WORKER_CMD="node apps/worker/dist/main.js"
COPILOT_HOST="${AI_COPILOT_LISTEN_HOST:-127.0.0.1}"
COPILOT_PORT="${AI_COPILOT_PORT:-8000}"

pids=()

cleanup() {
  trap - TERM INT
  for pid in "${pids[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
}

start_child() {
  local name="$1"
  shift
  "$@" &
  local pid=$!
  pids+=("$pid")
  echo "[orbitcrm] started $name (pid $pid)"
}

wait_for_children() {
  local status=0
  local pid

  # Poll instead of a single blocking `wait`: the API and worker run forever, so a
  # sequential wait would never notice the copilot exiting. If any child dies the
  # whole container must stop so Render can restart it with a fresh copilot.
  while [ "${#pids[@]}" -gt 0 ]; do
    for pid in "${pids[@]}"; do
      if ! kill -0 "$pid" 2>/dev/null; then
        wait "$pid" 2>/dev/null || status=1
        echo "[orbitcrm] child pid $pid exited; stopping the container" >&2
        return "$status"
      fi
    done
    sleep 5
  done

  return "$status"
}

trap cleanup TERM INT

start_child "worker" bash -c "cd /app && exec $WORKER_CMD"
start_child "ai-copilot" bash -c "cd /app/apps/ai-copilot && exec uvicorn main:app --host $COPILOT_HOST --port $COPILOT_PORT"

cd /app
echo "[orbitcrm] starting API (PORT=${PORT:-3001})"
bash -c "$API_CMD" &
pids+=("$!")

wait_for_children
