#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"

retention_days="${RETENTION_DAYS:-30}"
directory="${BACKUP_DIR:-backups}"
mkdir -p "$directory"

filename="orbitcrm-$(date -u +%Y%m%dT%H%M%SZ).sql.gz.enc"
target="$directory/$filename"

pg_dump "$DATABASE_URL" --no-owner --no-privileges \
  | gzip \
  | node "$(dirname "$0")/backup-crypto.mjs" encrypt > "$target"

find "$directory" -name 'orbitcrm-*.sql.gz.enc' -mtime "+$retention_days" -delete

echo "$target"
