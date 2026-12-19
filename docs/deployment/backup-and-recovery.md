# Karnama V5 Self-Hosted — Backup & Disaster Recovery

## Backup Policy
- **Frequency:** Daily consistent SQLite snapshot via `scripts/backup.sh` (`VACUUM INTO` + `PRAGMA integrity_check` + `PRAGMA foreign_key_check`).
- **Retention:** Keep at least 7 daily backups and 4 weekly backups under `/var/backups/karnama` (`chmod 700`, `umask 077`).
- **WAL Safety:** Never copy `/data/karnama.sqlite` with `cp` while `backend` is running; always use `scripts/backup.sh` (`VACUUM INTO`) so WAL frames are safely consolidated.
- **Off-host Encryption:** Encrypt backups with `age` or `gpg` before copying to any off-host storage.
- **Secrets (Separate Recovery):** `.env` (`WORKSPACE_BOOTSTRAP_SECRET`, optional `VAPID_*`, `GEMINI_API_KEY`, `CALENDAR_ENCRYPTION_KEY`, `GOOGLE_*`) is **not** inside the SQLite backup; store it in an offline password manager.

## Backup Procedure
```bash
STAMP=$(date +%Y%m%d-%H%M%S)
docker cp /opt/karnama/scripts/backup.sh karnama-backend-1:/tmp/backup.sh
docker exec karnama-backend-1 bash /tmp/backup.sh /data/karnama.sqlite "/tmp/karnama-${STAMP}.sqlite"
docker cp "karnama-backend-1:/tmp/karnama-${STAMP}.sqlite" "/var/backups/karnama/karnama-${STAMP}.sqlite"
docker exec karnama-backend-1 rm -f "/tmp/karnama-${STAMP}.sqlite"
```

## Isolated Restore Verification (Before Production Restore)
```bash
bash /opt/karnama/scripts/restore.sh /var/backups/karnama/karnama-YYYYMMDD-HHMMSS.sqlite /tmp/verify-restore.sqlite
```
`scripts/restore.sh` refuses to overwrite a live DB with WAL/SHM sidecars, verifies `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check = 0`, and `schema_migrations`, then atomically replaces the target file.

## Measured Recovery Performance (Phase 4 Drill)
- **Backup (`VACUUM INTO` + integrity/FK check):** measured `< 1s` on representative 8-user DB (`432 KB` SQLite).
- **Isolated Restore (`restore.sh` + integrity/FK check):** measured `< 1s`.
- **Full Stack Restart to `/ready` 200:** measured `0.90s`.
