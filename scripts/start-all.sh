#!/usr/bin/env bash
set -uo pipefail

API_CMD="${API_CMD:-node apps/api/dist/main.js}"
WORKER_CMD="${WORKER_CMD:-node apps/worker/dist/main.js}"
COPILOT_HOST="${AI_COPILOT_LISTEN_HOST:-127.0.0.1}"
COPILOT_PORT="${AI_COPILOT_PORT:-8000}"
COPILOT_CMD="${COPILOT_CMD:-uvicorn main:app --host $COPILOT_HOST --port $COPILOT_PORT}"

API_WORKDIR="${API_WORKDIR:-/app}"
WORKER_WORKDIR="${WORKER_WORKDIR:-/app}"
COPILOT_WORKDIR="${COPILOT_WORKDIR:-/app/apps/ai-copilot}"

WORKER_MAX_RESTARTS="${WORKER_MAX_RESTARTS:-5}"
COPILOT_MAX_RESTARTS="${COPILOT_MAX_RESTARTS:-3}"
RESTART_WINDOW_SECONDS="${RESTART_WINDOW_SECONDS:-600}"
RESTART_RESET_SECONDS="${RESTART_RESET_SECONDS:-300}"
BACKOFF_BASE_SECONDS="${BACKOFF_BASE_SECONDS:-1}"
BACKOFF_MAX_SECONDS="${BACKOFF_MAX_SECONDS:-30}"
SHUTDOWN_GRACE_SECONDS="${SHUTDOWN_GRACE_SECONDS:-12}"

declare -A PID_NAME=()
declare -A PID_CMD=()
declare -A PID_WORKDIR=()
declare -A RESTART_COUNT=([worker]=0 [ai-copilot]=0)
declare -A FIRST_RESTART_AT=([worker]=0 [ai-copilot]=0)

shutting_down=0
force_shutdown=0

log() {
  printf '[orbitcrm] %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

log_error() {
  printf '[orbitcrm] %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2
}

interruptible_sleep() {
  local remaining="$1"
  while [ "$remaining" -gt 0 ] && [ "$shutting_down" -eq 0 ] && [ "$force_shutdown" -eq 0 ]; do
    sleep 1
    remaining=$((remaining - 1))
  done
}

launch() {
  local name="$1" cmd="$2" workdir="$3"
  (
    cd "$workdir" || exit 127
    exec bash -c "$cmd"
  ) &
  local pid=$!
  PID_NAME["$pid"]="$name"
  PID_CMD["$pid"]="$cmd"
  PID_WORKDIR["$pid"]="$workdir"
  log "started $name (pid $pid)"
}

reset_restart_count() {
  local name="$1" now="$2" first="${FIRST_RESTART_AT[$name]:-0}"
  if [ "$first" -gt 0 ] && [ $((now - first)) -ge "$RESTART_RESET_SECONDS" ]; then
    RESTART_COUNT["$name"]=0
    FIRST_RESTART_AT["$name"]=0
    log "$name restart counter reset after stable run"
  fi
}

backoff_for() {
  local name="$1" count="$2" delay=$BACKOFF_BASE_SECONDS i
  for ((i = 1; i < count; i++)); do
    delay=$((delay * 2))
    [ "$delay" -ge "$BACKOFF_MAX_SECONDS" ] && delay=$BACKOFF_MAX_SECONDS && break
  done
  local jitter=$((delay * RANDOM / 32768 / 5))
  printf '%s' "$((delay + jitter))"
}

restart_child() {
  local name="$1" now="$2"
  local limit=0
  case "$name" in
    worker) limit=$WORKER_MAX_RESTARTS ;;
    ai-copilot) limit=$COPILOT_MAX_RESTARTS ;;
  esac

  local count=${RESTART_COUNT[$name]}
  if [ "$count" -eq 0 ]; then
    FIRST_RESTART_AT["$name"]=$now
  fi
  if [ $((now - FIRST_RESTART_AT[$name])) -ge "$RESTART_WINDOW_SECONDS" ]; then
    count=0
    FIRST_RESTART_AT["$name"]=$now
  fi

  count=$((count + 1))
  RESTART_COUNT["$name"]=$count

  if [ "$count" -gt "$limit" ]; then
    log_error "$name exceeded restart limit ($limit) in ${RESTART_WINDOW_SECONDS}s; stopping all processes"
    shutdown_all 1 "$name restart limit exceeded"
  fi

  local delay
  delay=$(backoff_for "$name" "$count")
  log_error "restarting $name (attempt $count/$limit) in ${delay}s"
  interruptible_sleep "$delay"
  [ "$shutting_down" -eq 1 ] && return

  case "$name" in
    worker) launch "$name" "$WORKER_CMD" "$WORKER_WORKDIR" ;;
    ai-copilot) launch "$name" "$COPILOT_CMD" "$COPILOT_WORKDIR" ;;
  esac
}

shutdown_all() {
  local code="$1" reason="${2:-}"
  if [ "$shutting_down" -eq 1 ]; then
    return
  fi
  shutting_down=1
  log "shutting down: ${reason:-signal received}"

  local pid
  for pid in "${!PID_NAME[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
      log "sent SIGTERM to ${PID_NAME[$pid]} (pid $pid)"
    fi
  done

  local deadline=$((SECONDS + SHUTDOWN_GRACE_SECONDS))
  while [ "${#PID_NAME[@]}" -gt 0 ] && [ "$force_shutdown" -eq 0 ] && [ "$SECONDS" -lt "$deadline" ]; do
    for pid in "${!PID_NAME[@]}"; do
      if ! kill -0 "$pid" 2>/dev/null; then
        wait "$pid" 2>/dev/null || true
        unset 'PID_NAME[$pid]' 'PID_CMD[$pid]' 'PID_WORKDIR[$pid]'
      fi
    done
    [ "${#PID_NAME[@]}" -eq 0 ] && break
    sleep 0.2
  done

  if [ "${#PID_NAME[@]}" -gt 0 ]; then
    log_error "grace period expired; sending SIGKILL to ${#PID_NAME[@]} child(ren)"
    for pid in "${!PID_NAME[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then
        kill -KILL "$pid" 2>/dev/null || true
      fi
    done
    for pid in "${!PID_NAME[@]}"; do
      wait "$pid" 2>/dev/null || true
      unset 'PID_NAME[$pid]' 'PID_CMD[$pid]' 'PID_WORKDIR[$pid]'
    done
  fi

  log "shutdown complete (exit $code)"
  exit "$code"
}

on_signal() {
  if [ "$shutting_down" -eq 0 ]; then
    shutdown_all 0 "received $1"
  else
    force_shutdown=1
    log_error "received second $1; forcing shutdown"
  fi
}

trap 'on_signal TERM' TERM
trap 'on_signal INT' INT

launch "worker" "$WORKER_CMD" "$WORKER_WORKDIR"
launch "ai-copilot" "$COPILOT_CMD" "$COPILOT_WORKDIR"
launch "api" "$API_CMD" "$API_WORKDIR"

while [ "${#PID_NAME[@]}" -gt 0 ]; do
  [ "$shutting_down" -eq 1 ] && break

  local_now=$(date +%s)
  for name in worker ai-copilot; do
    reset_restart_count "$name" "$local_now"
  done

  exited=""
  status=0
  wait -n -p exited "${!PID_NAME[@]}"
  status=$?
  [ "$shutting_down" -eq 1 ] && break

  if [ -z "$exited" ] || [ -z "${PID_NAME[$exited]:-}" ]; then
    continue
  fi

  name="${PID_NAME[$exited]}"
  log_error "$name (pid $exited) exited (status $status)"
  unset 'PID_NAME[$exited]' 'PID_CMD[$exited]' 'PID_WORKDIR[$exited]'

  if [ "$name" = "api" ]; then
    shutdown_all "$status" "API process exited; stopping container"
  fi

  case "$status" in
    0) status=1 ;;
  esac
  if [ "$status" -gt 255 ]; then
    status=1
  fi
  restart_child "$name" "$(date +%s)"
done

if [ "$shutting_down" -eq 1 ]; then
  exit 0
fi
log_error "no supervised processes remain; exiting"
exit 1
