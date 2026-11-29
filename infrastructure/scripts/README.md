# Infrastructure scripts

`backup.sh` and `restore.sh` provide encrypted PostgreSQL backups. Credentials are read from the
environment; no secrets are stored in the files.

```bash
export DATABASE_URL='postgresql://...'
export BACKUP_PASSPHRASE='a-long-random-passphrase'

# Backup (gzip + AES-256-CBC with PBKDF2), retaining 30 days by default.
./backup.sh

# Restore into an empty database. Verify restores on a schedule.
BACKUP_FILE=backups/orbitcrm-....sql.gz.enc ./restore.sh
```

Set `BACKUP_DIR` and `RETENTION_DAYS` to override the output directory and retention window. The
integration encryption key must be preserved alongside backups: tokens encrypted with the old key
need it in `INTEGRATION_ENCRYPTION_KEY_PREVIOUS` after rotation.
