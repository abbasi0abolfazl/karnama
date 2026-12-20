# Backup & Restore
Full procedure (schedule, verify, restore): [backup-and-recovery.md](backup-and-recovery.md).

- `scripts/backup-scheduled.sh` — scheduled daily backup (cron/systemd): integrity-checked `VACUUM INTO` snapshot of the live DB via the backend container, `.env` + `docker-compose.override.yml` copied alongside, timestamped dir under `/var/backups/karnama` (`700`/`600`), keeps newest 14, logs with timestamps, nonzero exit on failure.
- `scripts/verify-backup.sh [dir|file]` — restore-check latest (or given) backup into a temp copy: SHA256, integrity/FK, schema, row counts. Never touches the live DB.
- `scripts/backup.sh [db] [out]` — low-level consistent SQLite `VACUUM INTO` snapshot + integrity/FK verification. Covers users, workspaces, teams, projects, tasks, history, blocks, habits, private plans, reminders, identity metadata in the single SQLite file.
- `scripts/restore.sh <backup> [target]` — refuses while WAL/SHM sidecars exist (stop backend first), verifies integrity/FK/schema, atomic replace.

Backups stay on the server by owner decision (protects against bad deploy/corruption, not disk loss). Each scheduled backup contains `.env` secrets — keep `700`/`600` permissions, never commit backups, and keep secrets in an offline password manager too.
