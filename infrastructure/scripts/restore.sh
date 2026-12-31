#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_FILE:?BACKUP_FILE is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

node "$(dirname "$0")/backup-crypto.mjs" decrypt < "$BACKUP_FILE" \
  | gunzip \
  | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
