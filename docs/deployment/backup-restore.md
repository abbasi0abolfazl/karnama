# Backup & Restore
scripts/backup.sh [db] [out] — consistent SQLite VACUUM INTO snapshot + integrity/FK verification. Covers users, workspaces, teams, projects, tasks, history, blocks, habits, private plans, reminders, identity metadata in the single SQLite file.
scripts/restore.sh <backup> [target] — refuses while WAL/SHM sidecars exist (stop backend first), verifies integrity/FK/schema, atomic replace.
Secrets (.env: bootstrap secret, VAPID, Google/Gemini keys, calendar encryption key) are NOT in the DB backup; store separately in a password manager. Restore into isolated path first and boot with DB_PATH pointing there to verify before production restore.
