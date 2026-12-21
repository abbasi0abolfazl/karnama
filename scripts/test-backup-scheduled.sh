#!/usr/bin/env bash
# Tests for scripts/backup-scheduled.sh (direct-file mode) and
# scripts/verify-backup.sh against temp fixtures. No Docker, no production
# paths: everything lives under a mktemp dir that is removed on exit.
# Run: bash scripts/test-backup-scheduled.sh
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf -- "$WORK"' EXIT

HOME_DIR="$WORK/opt-karnama"
ROOT="$WORK/backups"
mkdir -p "$HOME_DIR"
printf 'WORKSPACE_BOOTSTRAP_SECRET=test-only-not-a-real-secret\n' >"$HOME_DIR/.env"
printf 'services:\n  web:\n    ports: ["127.0.0.1:18080:80"]\n' >"$HOME_DIR/docker-compose.override.yml"

DB="$WORK/live.sqlite"
if command -v node >/dev/null 2>&1; then
  node --input-type=module -e "
import {DatabaseSync} from 'node:sqlite';
const db = new DatabaseSync(process.argv[1]);
db.exec('PRAGMA journal_mode=WAL');
db.exec('CREATE TABLE schema_migrations (id INTEGER PRIMARY KEY, name TEXT)');
db.exec(\"INSERT INTO schema_migrations VALUES (1, 'init')\");
db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)');
db.exec(\"INSERT INTO users VALUES (1, 'owner'), (2, 'member')\");
db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
db.close();
" "$DB"
elif command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" "PRAGMA journal_mode=WAL;
    CREATE TABLE schema_migrations (id INTEGER PRIMARY KEY, name TEXT);
    INSERT INTO schema_migrations VALUES (1, 'init');
    CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT);
    INSERT INTO users VALUES (1, 'owner'), (2, 'member');
    PRAGMA wal_checkpoint(TRUNCATE);"
else
  echo "SKIP: neither node nor sqlite3 available to build fixture" >&2
  exit 0
fi

export KARNAMA_HOME="$HOME_DIR"
export KARNAMA_BACKUP_ROOT="$ROOT"
export KARNAMA_DB_PATH="$DB"

fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "PASS: $*"; }
perms() { stat -c '%a' "$1"; }
live_sha_before="$(sha256sum "$DB" | awk '{print $1}')"

# 1. Basic backup: layout, permissions, copied config, log.
KARNAMA_BACKUP_STAMP=20260101-033000 bash "$SCRIPT_DIR/backup-scheduled.sh" >"$WORK/run1.log" 2>&1 \
  || { cat "$WORK/run1.log" >&2; fail "first backup run exited nonzero"; }
B1="$ROOT/20260101-033000"
[[ -d "$B1" ]] || fail "backup dir $B1 not created"
[[ "$(perms "$ROOT")" == "700" ]] || fail "backup root perms $(perms "$ROOT") != 700"
[[ "$(perms "$B1")" == "700" ]] || fail "backup dir perms $(perms "$B1") != 700"
for f in karnama.sqlite .env docker-compose.override.yml meta.txt SHA256SUMS; do
  [[ -f "$B1/$f" ]] || fail "missing $f in backup"
  [[ "$(perms "$B1/$f")" == "600" ]] || fail "$f perms $(perms "$B1/$f") != 600"
done
grep -q 'test-only-not-a-real-secret' "$B1/.env" || fail ".env content not copied"
grep -q 'OK backup complete' "$WORK/run1.log" || fail "success not logged to stdout"
grep -q 'OK backup complete' "$ROOT/backup.log" || fail "success not written to backup.log"
pass "backup creates timestamped dir with 700/600 perms, config copies, log"

# 2. Verify latest, explicit dir, and explicit file; row counts shown.
bash "$SCRIPT_DIR/verify-backup.sh" >"$WORK/verify1.log" 2>&1 \
  || { cat "$WORK/verify1.log" >&2; fail "verify latest exited nonzero"; }
grep -q 'users: 2' "$WORK/verify1.log" || fail "verify did not report users row count"
grep -q 'integrity_check=ok' "$WORK/verify1.log" || fail "verify did not report integrity ok"
bash "$SCRIPT_DIR/backup-scheduled.sh" --verify "$B1" >/dev/null 2>&1 \
  || fail "verify explicit dir failed"
bash "$SCRIPT_DIR/verify-backup.sh" "$B1/karnama.sqlite" >/dev/null 2>&1 \
  || fail "verify explicit file failed"
pass "verify latest / dir / file with integrity + row counts"

# 3. Same-stamp rerun does not clobber the existing backup.
KARNAMA_BACKUP_STAMP=20260101-033000 bash "$SCRIPT_DIR/backup-scheduled.sh" >/dev/null 2>&1 \
  || fail "same-stamp rerun exited nonzero"
[[ -d "$ROOT/20260101-033000-2" ]] || fail "same-stamp rerun did not create suffixed dir"
bash "$SCRIPT_DIR/verify-backup.sh" "$B1" >/dev/null 2>&1 || fail "original backup damaged by rerun"
pass "same-stamp rerun is idempotent-safe (suffixed, original intact)"

# 4. Rotation keeps only the newest KEEP backups.
export KARNAMA_BACKUP_KEEP=2
KARNAMA_BACKUP_STAMP=20260102-033000 bash "$SCRIPT_DIR/backup-scheduled.sh" >/dev/null 2>&1 \
  || fail "rotation run 1 failed"
KARNAMA_BACKUP_STAMP=20260103-033000 bash "$SCRIPT_DIR/backup-scheduled.sh" >/dev/null 2>&1 \
  || fail "rotation run 2 failed"
count="$(find "$ROOT" -mindepth 1 -maxdepth 1 -type d -name '20*' | wc -l)"
[[ "$count" == "2" ]] || fail "rotation kept $count backups, expected 2"
[[ -d "$ROOT/20260103-033000" && -d "$ROOT/20260102-033000" ]] \
  || fail "rotation kept the wrong backups"
[[ ! -e "$B1" ]] || fail "oldest backup was not rotated out"
unset KARNAMA_BACKUP_KEEP
pass "rotation keeps newest 2, deletes older"

# 5. Corrupted backup fails verification (nonzero), live DB untouched.
cp -a "$ROOT/20260103-033000" "$WORK/corrupt"
rm -f "$WORK/corrupt/SHA256SUMS"
printf 'not a sqlite database at all' >"$WORK/corrupt/karnama.sqlite"
if bash "$SCRIPT_DIR/verify-backup.sh" "$WORK/corrupt" >"$WORK/verify-corrupt.log" 2>&1; then
  fail "verify of corrupted backup unexpectedly succeeded"
fi
pass "corrupted backup fails verification with nonzero exit"

# 6. Missing database fails nonzero and leaves no partial backup behind.
before="$(find "$ROOT" -mindepth 1 -maxdepth 1 -type d | wc -l)"
if KARNAMA_DB_PATH="$WORK/does-not-exist.sqlite" KARNAMA_BACKUP_STAMP=20260104-033000 \
    bash "$SCRIPT_DIR/backup-scheduled.sh" >"$WORK/run-missing.log" 2>&1; then
  fail "backup with missing DB unexpectedly succeeded"
fi
after="$(find "$ROOT" -mindepth 1 -maxdepth 1 -type d | wc -l)"
[[ "$before" == "$after" ]] || fail "failed backup left a partial directory behind"
grep -q 'ERROR' "$WORK/run-missing.log" || fail "missing-DB failure not logged"
pass "missing DB exits nonzero, logs error, leaves no partial backup"

# 7. Missing .env warns but still backs up the database.
mkdir -p "$WORK/home-no-env"
KARNAMA_HOME="$WORK/home-no-env" KARNAMA_BACKUP_STAMP=20260105-033000 \
  bash "$SCRIPT_DIR/backup-scheduled.sh" >"$WORK/run-noenv.log" 2>&1 \
  || { cat "$WORK/run-noenv.log" >&2; fail "backup without .env exited nonzero"; }
[[ ! -e "$ROOT/20260105-033000/.env" ]] || fail ".env appeared in backup despite missing source"
grep -q 'WARNING: .*\.env not present' "$WORK/run-noenv.log" || fail "missing .env not warned about"
pass "missing .env warns, database backup still taken"

# 8. Live database file was never modified by backup or verify.
live_sha_after="$(sha256sum "$DB" | awk '{print $1}')"
[[ "$live_sha_before" == "$live_sha_after" ]] || fail "live DB file changed during backup/verify"
pass "live DB untouched"

# 9. Status file: success records ok+lastSuccessAt; failure flips ok
#    but preserves the last success (honesty wave alerting).
STATUS="$ROOT/status.json"
[[ -f "$STATUS" ]] || fail "status.json not written after successful backup"
grep -q '"ok":true' "$STATUS" || fail "status.json does not record ok:true after success"
grep -Eq '"lastSuccessAt":[0-9]{10,}' "$STATUS" || fail "status.json lacks lastSuccessAt"
success_at="$(grep -oE '"lastSuccessAt":[0-9]+' "$STATUS")"
if KARNAMA_DB_PATH="$WORK/does-not-exist.sqlite" KARNAMA_BACKUP_STAMP=20260106-033000 \
    bash "$SCRIPT_DIR/backup-scheduled.sh" >"$WORK/run-status-fail.log" 2>&1; then
  fail "backup with missing DB unexpectedly succeeded (status case)"
fi
grep -q '"ok":false' "$STATUS" || fail "status.json does not record ok:false after failure"
grep -q "$success_at" "$STATUS" || fail "failed run lost previous lastSuccessAt"
grep -q 'backup failed' "$STATUS" || fail "status.json lacks failure reason"
pass "status.json tracks success and failure, preserving lastSuccessAt"

echo "ALL BACKUP SCRIPT TESTS PASSED"
