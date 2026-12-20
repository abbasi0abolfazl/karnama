# Karnama V5 Self-Hosted — Backup & Disaster Recovery

## Backup Policy
- **Frequency:** Daily scheduled backup via `scripts/backup-scheduled.sh` (cron or systemd timer, below). Each run takes a consistent SQLite snapshot (`VACUUM INTO` via `scripts/backup.sh`, never a raw `cp` of the live WAL database) and verifies it (`PRAGMA integrity_check` + `PRAGMA foreign_key_check`) before publishing it.
- **Location & retention:** `/var/backups/karnama/YYYYMMDD-HHMMSS/` on the server, newest **14** kept, older ones rotated out automatically. Root and each backup dir are `chmod 700`, files `600` (`umask 077`).
- **Contents of each backup:** `karnama.sqlite` (users, workspaces, teams, projects, tasks, history, blocks, habits, private plans, reminders, identity metadata), `.env` and `docker-compose.override.yml` copied from `/opt/karnama` when present, plus `meta.txt` (timestamp, host, git revision) and `SHA256SUMS`.
- **On-server only (owner decision):** backups are **not** copied off the server. They protect against a bad deploy, a bad migration, accidental deletion, and database corruption — they do **not** protect against disk failure or loss of the server. If that risk ever needs covering, copy `/var/backups/karnama` off-host (encrypt first with `age`/`gpg`, since backups contain `.env` secrets).
- **Secrets:** `.env` (`WORKSPACE_BOOTSTRAP_SECRET`, optional `VAPID_*`, `GEMINI_API_KEY`, `CALENDAR_ENCRYPTION_KEY`, `GOOGLE_*`) is copied into each backup so a restore brings config back with the data. It contains real secrets: keep the `700`/`600` permissions, never commit a backup to Git, and still keep a copy in an offline password manager (the on-server backup does not survive disk loss). Note `CALENDAR_ENCRYPTION_KEY` loss makes stored Google Calendar tokens unreadable even with a perfect DB restore.
- **WAL safety:** Never copy `/data/karnama.sqlite` with `cp` while `backend` is running; `VACUUM INTO` consolidates WAL frames into a consistent snapshot.

## Scheduled Backup Setup (production: `/opt/karnama`)
One-time: create the backup root and install the cron line (daily 03:30 server time). Run as root (or a user that can talk to Docker and write `/var/backups/karnama`).

```bash
install -d -m 700 /var/backups/karnama
# Test one run by hand first:
bash /opt/karnama/scripts/backup-scheduled.sh
bash /opt/karnama/scripts/verify-backup.sh
# Then schedule it:
crontab -e
```

```cron
30 3 * * * /usr/bin/bash /opt/karnama/scripts/backup-scheduled.sh >> /var/log/karnama-backup.log 2>&1
```

The script logs every run with a timestamp to stdout and to `/var/backups/karnama/backup.log`, exits nonzero on failure (so cron mail / monitoring can alert), takes a lock so overlapping runs cannot collide, and only publishes a backup directory once it is complete and verified — a failed run leaves no half-backup behind. Defaults assume `/opt/karnama` + Docker Compose service `backend`; override with `KARNAMA_HOME`, `KARNAMA_BACKUP_ROOT`, `KARNAMA_BACKUP_KEEP`, `KARNAMA_CONTAINER`, or `KARNAMA_DB_PATH` (direct file mode, no Docker) if the layout differs.

### systemd timer alternative
`/etc/systemd/system/karnama-backup.service`:
```ini
[Unit]
Description=Karnama scheduled backup
After=docker.service

[Service]
Type=oneshot
ExecStart=/usr/bin/bash /opt/karnama/scripts/backup-scheduled.sh
```
`/etc/systemd/system/karnama-backup.timer`:
```ini
[Unit]
Description=Daily Karnama backup

[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true

[Install]
WantedBy=timers.target
```
Enable with `systemctl enable --now karnama-backup.timer`. `Persistent=true` runs a missed backup after downtime, which cron does not.

## Verifying a Backup (restore-check, no live impact)
```bash
bash /opt/karnama/scripts/verify-backup.sh            # latest backup
bash /opt/karnama/scripts/verify-backup.sh /var/backups/karnama/20261220-033000
bash /opt/karnama/scripts/backup-scheduled.sh --verify /path/to/karnama.sqlite
```
Copies the backup DB to a temp file (the backup itself and the live DB are never touched), checks `SHA256SUMS` when present, runs `integrity_check` + `foreign_key_check`, confirms the Karnama schema marker, and prints per-table row counts. Exits nonzero on any failure. Run it after setup, after any restore, and occasionally (e.g. monthly) to prove backups are restorable. Verification uses host `node`/`sqlite3` when available, otherwise node inside the backend container.

## Restore Procedure
Restoring replaces the live database. Take a fresh backup first if the current DB has anything worth keeping.

1. Pick and verify the backup:
   ```bash
   ls /var/backups/karnama
   bash /opt/karnama/scripts/verify-backup.sh /var/backups/karnama/YYYYMMDD-HHMMSS
   ```
2. Stop the stack (the backend must not have the DB open):
   ```bash
   cd /opt/karnama && docker compose down
   ```
3. Restore the database into the volume. `scripts/restore.sh` re-verifies integrity/FK/schema and atomically replaces the target; it refuses to run while WAL/SHM sidecars exist (backend still running). Run it inside a one-off container that mounts the data volume, since the host may not have node:
   ```bash
   docker run --rm -v karnama_karnama_data:/data \
     -v /var/backups/karnama/YYYYMMDD-HHMMSS:/backup:ro \
     -v /opt/karnama/scripts:/scripts:ro \
     node:24.24.0-slim bash -c \
     'bash /scripts/restore.sh /backup/karnama.sqlite /data/karnama.sqlite && chown 1000:1000 /data/karnama.sqlite'
   ```
   The `chown` matters: the helper container runs as root, but the backend runs as uid 1000 (`node`) and must be able to write the DB and create WAL sidecars in `/data`.
   (Volume name is `<compose-project>_karnama_data`; check with `docker volume ls`. If node is installed on the host, restoring to a temp file first and copying it into the volume via a helper container works too — never `cp` over the DB while the backend runs.)
4. Restore config if needed: compare `/var/backups/karnama/YYYYMMDD-HHMMSS/.env` (and `docker-compose.override.yml`) with `/opt/karnama/.env`; copy back with `install -m 600` only if the current config is wrong/missing. Rolling back across a release that changed required env vars is the usual reason.
5. If rolling back code too, check out the matching release (`meta.txt` in the backup records the git revision at backup time) before starting.
6. Start and verify:
   ```bash
   cd /opt/karnama && docker compose up -d --build
   curl -fsS http://127.0.0.1:8080/ready
   docker compose ps   # backend + web healthy
   ```
   Then log in and spot-check recent data. Note additive migrations may leave new tables an older release ignores; a restore to a pre-migration backup plus older code is the clean rollback.

## Manual One-Off Backup (fallback)
`scripts/backup.sh [db] [out]` is the low-level snapshot used by the scheduled script. By hand against the running container:
```bash
STAMP=$(date +%Y%m%d-%H%M%S)
docker cp /opt/karnama/scripts/backup.sh karnama-backend-1:/tmp/backup.sh
docker exec karnama-backend-1 bash /tmp/backup.sh /data/karnama.sqlite "/tmp/karnama-${STAMP}.sqlite"
docker cp "karnama-backend-1:/tmp/karnama-${STAMP}.sqlite" "/var/backups/karnama/karnama-${STAMP}.sqlite"
docker exec karnama-backend-1 rm -f "/tmp/karnama-${STAMP}.sqlite"
```
Prefer `backup-scheduled.sh` — it also copies config, verifies after the copy, rotates, and logs.

## Measured Recovery Performance (Phase 4 Drill)
- **Backup (`VACUUM INTO` + integrity/FK check):** measured `< 1s` on representative 8-user DB (`432 KB` SQLite).
- **Isolated Restore (`restore.sh` + integrity/FK check):** measured `< 1s`.
- **Full Stack Restart to `/ready` 200:** measured `0.90s`.
