#!/usr/bin/env bash
# Karnama scheduled local backup + restore verification.
#
# Backup mode (default): take a consistent, integrity-checked SQLite snapshot
# of the live database (VACUUM INTO via scripts/backup.sh -- never a raw cp of
# a live WAL database), copy .env and docker-compose.override.yml alongside it
# into a timestamped directory with restricted permissions, verify, rotate.
# Designed to run unattended from cron/systemd on the production host
# (/opt/karnama, Docker Compose). Backups stay ON this server by owner
# decision: they protect against a bad deploy / corruption, not disk loss.
#
# Verify mode (--verify [dir|file]): restore-check the latest (or given)
# backup into a temp file and run integrity/FK checks + row counts. Never
# touches the live database or the backup itself.
#
# Environment overrides (defaults are the production layout):
#   KARNAMA_HOME            checkout dir holding .env / compose files (/opt/karnama)
#   KARNAMA_BACKUP_ROOT     backup root (/var/backups/karnama)
#   KARNAMA_BACKUP_KEEP     timestamped backups to retain (14)
#   KARNAMA_DB_PATH         direct DB file path; skips Docker entirely
#   KARNAMA_CONTAINER       backend container id/name; skips compose lookup
#   KARNAMA_COMPOSE_SERVICE compose service name for the backend (backend)
#   KARNAMA_LOG_FILE        log file (default $KARNAMA_BACKUP_ROOT/backup.log;
#                           set empty to log to stdout/stderr only)
#   KARNAMA_BACKUP_STAMP    timestamp override (testing only)
#   KARNAMA_BACKUP_STATUS   status JSON path ($KARNAMA_BACKUP_ROOT/status.json);
#                           read by the backend (/ready + site-owner settings)
#                           via a copy in the data volume. Set empty to skip.
#
# Exit status: 0 on success (including "another run is in progress"),
# nonzero on any backup/verification failure.
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KARNAMA_HOME="${KARNAMA_HOME:-/opt/karnama}"
BACKUP_ROOT="${KARNAMA_BACKUP_ROOT:-/var/backups/karnama}"
KEEP="${KARNAMA_BACKUP_KEEP:-14}"
DB_PATH="${KARNAMA_DB_PATH:-}"
CONTAINER="${KARNAMA_CONTAINER:-}"
COMPOSE_SERVICE="${KARNAMA_COMPOSE_SERVICE:-backend}"
LOG_FILE="${KARNAMA_LOG_FILE-$BACKUP_ROOT/backup.log}"
STATUS_FILE="${KARNAMA_BACKUP_STATUS-$BACKUP_ROOT/status.json}"
BACKUP_MODE=0

TMP_DIR=""
CONTAINER_TMP_DB=""

log() {
  local line="[$(date '+%Y-%m-%d %H:%M:%S %z')] $*"
  printf '%s\n' "$line"
  if [[ -n "$LOG_FILE" && -d "$(dirname "$LOG_FILE")" ]]; then
    printf '%s\n' "$line" >>"$LOG_FILE" 2>/dev/null || true
  fi
}

die() {
  log "ERROR: $*"
  exit 1
}

# Machine-readable outcome for alerting/settings: {ok,lastRunAt,
# lastSuccessAt,error}. A failed run preserves the previous
# lastSuccessAt so staleness stays visible. Best-effort: writing the
# status must never mask the backup result itself.
write_status() {
  local ok="$1" err="${2:-}"
  [[ -n "$STATUS_FILE" ]] || return 0
  local now_ms prev_success=""
  now_ms="$(date +%s)000"
  if [[ -f "$STATUS_FILE" ]]; then
    prev_success="$(sed -n 's/.*"lastSuccessAt": *\([0-9][0-9]*\).*/\1/p' "$STATUS_FILE" | head -n 1)"
  fi
  local success="$prev_success"
  [[ "$ok" == "true" ]] && success="$now_ms"
  local err_json="null"
  if [[ -n "$err" ]]; then
    err_json="\"$(printf '%s' "$err" | tr -d '"\\' | cut -c1-200)\""
  fi
  local tmp="${STATUS_FILE}.tmp.$$"
  if printf '{"ok":%s,"lastRunAt":%s,"lastSuccessAt":%s,"error":%s}\n' \
      "$ok" "$now_ms" "${success:-null}" "$err_json" >"$tmp" 2>/dev/null; then
    chmod 600 "$tmp" 2>/dev/null || true
    mv -- "$tmp" "$STATUS_FILE" 2>/dev/null || rm -f -- "$tmp"
    # Copy into the backend data volume so /ready and the site-owner
    # settings indicator can read it (host path is invisible inside).
    if [[ -z "$DB_PATH" ]] && resolve_container 2>/dev/null; then
      docker cp "$STATUS_FILE" "$CONTAINER:/data/backup-status.json" >/dev/null 2>&1 || true
    fi
  else
    rm -f -- "$tmp" 2>/dev/null || true
  fi
}

cleanup() {
  local rc=$?
  if [[ -n "$TMP_DIR" && -d "$TMP_DIR" ]]; then
    rm -rf -- "$TMP_DIR"
  fi
  if [[ -n "$CONTAINER_TMP_DB" && -n "$CONTAINER" ]]; then
    docker exec "$CONTAINER" rm -f "$CONTAINER_TMP_DB" /tmp/karnama-backup.sh >/dev/null 2>&1 || true
  fi
  if [[ $rc -ne 0 && $rc -ne 2 ]]; then # 2 = usage error, already reported
    log "FAILED (exit $rc)"
    if [[ "$BACKUP_MODE" == "1" ]]; then
      write_status false "backup failed (exit $rc); see backup.log"
    fi
  fi
  exit "$rc"
}
trap cleanup EXIT

usage() {
  cat <<'EOF'
Usage:
  backup-scheduled.sh                  Take a scheduled backup (cron entry point)
  backup-scheduled.sh --verify [path]  Verify latest backup, or the given
                                       backup directory / .sqlite file,
                                       without touching the live database
  backup-scheduled.sh --help
See docs/deployment/backup-and-recovery.md for cron/systemd setup and restore.
EOF
}

# --- database verification -------------------------------------------------
# Shared by host node, host sqlite3 fallback, and in-container node.
# Checks integrity, foreign keys, and the Karnama schema marker; prints
# per-table row counts. Exits nonzero on any failure.
VERIFY_JS="$(cat <<'EOF'
import {DatabaseSync} from 'node:sqlite';
const path = process.argv[1];
const db = new DatabaseSync(path, {readOnly: true});
const ic = db.prepare('PRAGMA integrity_check').all().map(r => r.integrity_check);
if (ic.length !== 1 || ic[0] !== 'ok') {
  console.error('integrity_check failed: ' + ic.join('; '));
  process.exit(1);
}
const fk = db.prepare('PRAGMA foreign_key_check').all();
if (fk.length) {
  console.error('foreign_key_check failed: ' + fk.length + ' violation(s)');
  process.exit(1);
}
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get()) {
  console.error('schema_migrations table missing: not a Karnama database');
  process.exit(1);
}
const tables = db.prepare(
  "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
).all().map(r => r.name);
for (const t of tables) {
  const n = db.prepare('SELECT COUNT(*) AS n FROM "' + t.replace(/"/g, '""') + '"').get().n;
  console.log('  ' + t + ': ' + n);
}
db.close();
console.log('integrity_check=ok foreign_key_check=ok tables=' + tables.length);
EOF
)"

verify_with_sqlite3() {
  local db="$1" ic fk t n
  ic="$(sqlite3 -readonly "$db" 'PRAGMA integrity_check;')"
  [[ "$ic" == "ok" ]] || { echo "integrity_check failed: $ic" >&2; return 1; }
  fk="$(sqlite3 -readonly "$db" 'PRAGMA foreign_key_check;')"
  [[ -z "$fk" ]] || { echo "foreign_key_check failed: $fk" >&2; return 1; }
  [[ "$(sqlite3 -readonly "$db" "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='schema_migrations';")" == "1" ]] \
    || { echo "schema_migrations table missing: not a Karnama database" >&2; return 1; }
  while IFS= read -r t; do
    n="$(sqlite3 -readonly "$db" "SELECT COUNT(*) FROM \"${t//\"/\"\"}\";")"
    printf '  %s: %s\n' "$t" "$n"
  done < <(sqlite3 -readonly "$db" "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;")
  echo "integrity_check=ok foreign_key_check=ok"
}

# verify_db <file>: host node, else host sqlite3, else node in the backend
# container (production hosts often have neither node nor sqlite3 installed).
verify_db() {
  local db="$1"
  if command -v node >/dev/null 2>&1; then
    node --input-type=module -e "$VERIFY_JS" "$db"
  elif command -v sqlite3 >/dev/null 2>&1; then
    verify_with_sqlite3 "$db"
  elif resolve_container; then
    local remote="/tmp/karnama-verify-$$.sqlite"
    docker cp "$db" "$CONTAINER:$remote" >/dev/null
    local rc=0
    docker exec "$CONTAINER" node --input-type=module -e "$VERIFY_JS" "$remote" || rc=$?
    docker exec "$CONTAINER" rm -f "$remote" >/dev/null 2>&1 || true
    return "$rc"
  else
    echo "No node, sqlite3, or backend container available to verify $db" >&2
    return 1
  fi
}

have_host_verifier() {
  command -v node >/dev/null 2>&1 || command -v sqlite3 >/dev/null 2>&1
}

resolve_container() {
  if [[ -n "$CONTAINER" ]]; then
    return 0
  fi
  command -v docker >/dev/null 2>&1 || return 1
  CONTAINER="$(docker compose --project-directory "$KARNAMA_HOME" ps -q "$COMPOSE_SERVICE" 2>/dev/null || true)"
  [[ -n "$CONTAINER" ]]
}

# --- backup ----------------------------------------------------------------

snapshot_via_docker() {
  local out="$1" stamp="$2"
  resolve_container || die "backend container not found (compose service '$COMPOSE_SERVICE' in $KARNAMA_HOME); is the stack up?"
  CONTAINER_TMP_DB="/tmp/karnama-backup-${stamp}.sqlite"
  # scripts/backup.sh runs VACUUM INTO + integrity/FK check inside the
  # container, where node and the live WAL database are.
  docker cp "$SCRIPT_DIR/backup.sh" "$CONTAINER:/tmp/karnama-backup.sh" >/dev/null \
    || die "docker cp of backup.sh into container failed"
  docker exec "$CONTAINER" bash /tmp/karnama-backup.sh /data/karnama.sqlite "$CONTAINER_TMP_DB" \
    || die "in-container backup (VACUUM INTO) failed"
  # Compare hashes across the copy so a truncated docker cp cannot pass.
  local remote_sha="" local_sha=""
  remote_sha="$(docker exec "$CONTAINER" sha256sum "$CONTAINER_TMP_DB" 2>/dev/null | awk '{print $1}' || true)"
  docker cp "$CONTAINER:$CONTAINER_TMP_DB" "$out" >/dev/null \
    || die "docker cp of backup out of container failed"
  if [[ -n "$remote_sha" ]] && command -v sha256sum >/dev/null 2>&1; then
    local_sha="$(sha256sum "$out" | awk '{print $1}')"
    [[ "$local_sha" == "$remote_sha" ]] || die "sha256 mismatch after docker cp (copy corrupted)"
  else
    log "WARNING: sha256 cross-check skipped (sha256sum unavailable on one side)"
  fi
  docker exec "$CONTAINER" rm -f "$CONTAINER_TMP_DB" /tmp/karnama-backup.sh >/dev/null 2>&1 || true
  CONTAINER_TMP_DB=""
}

snapshot_direct() {
  local out="$1"
  [[ -f "$DB_PATH" ]] || die "database file not found: $DB_PATH"
  if command -v node >/dev/null 2>&1; then
    bash "$SCRIPT_DIR/backup.sh" "$DB_PATH" "$out" || die "backup.sh (VACUUM INTO) failed for $DB_PATH"
  elif command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 -readonly "$DB_PATH" "VACUUM INTO '${out//\'/\'\'}';" \
      || die "sqlite3 VACUUM INTO failed for $DB_PATH"
    verify_with_sqlite3 "$out" >/dev/null || die "snapshot verification failed for $DB_PATH"
  else
    die "neither node nor sqlite3 available for direct backup of $DB_PATH"
  fi
}

list_backups() {
  # Timestamped backup dirs, oldest first. Names only.
  local d name
  shopt -s nullglob
  for d in "$BACKUP_ROOT"/*/; do
    name="$(basename "$d")"
    if [[ "$name" =~ ^[0-9]{8}-[0-9]{6}(-[0-9]+)?$ ]]; then
      printf '%s\n' "$name"
    fi
  done
  shopt -u nullglob
}

rotate() {
  local keep_dir="$1"
  [[ "$KEEP" =~ ^[0-9]+$ && "$KEEP" -ge 1 ]] || die "KARNAMA_BACKUP_KEEP must be a positive integer (got: $KEEP)"
  local -a all=()
  mapfile -t all < <(list_backups | sort)
  local excess=$((${#all[@]} - KEEP))
  local i name
  for ((i = 0; i < excess; i++)); do
    name="${all[i]}"
    # Never delete the backup just taken, and only ever delete a
    # timestamp-named directory directly under the backup root.
    [[ "$BACKUP_ROOT/$name" == "$keep_dir" ]] && continue
    [[ "$name" =~ ^[0-9]{8}-[0-9]{6}(-[0-9]+)?$ ]] || continue
    rm -rf -- "$BACKUP_ROOT/$name"
    log "rotated out old backup: $name"
  done
}

do_backup() {
  BACKUP_MODE=1
  [[ "$KEEP" =~ ^[0-9]+$ && "$KEEP" -ge 1 ]] || die "KARNAMA_BACKUP_KEEP must be a positive integer (got: $KEEP)"
  mkdir -p -- "$BACKUP_ROOT" || die "cannot create backup root $BACKUP_ROOT"
  chmod 700 "$BACKUP_ROOT" || die "cannot chmod 700 $BACKUP_ROOT"
  if [[ -n "$LOG_FILE" ]]; then
    touch "$LOG_FILE" 2>/dev/null && chmod 600 "$LOG_FILE" 2>/dev/null || true
  fi

  # One backup at a time; an overlapping cron run is not a failure.
  if command -v flock >/dev/null 2>&1; then
    exec 9>"$BACKUP_ROOT/.lock"
    if ! flock -n 9; then
      log "another backup run is in progress; skipping"
      exit 0
    fi
  fi

  local stamp="${KARNAMA_BACKUP_STAMP:-$(date +%Y%m%d-%H%M%S)}"
  [[ "$stamp" =~ ^[0-9]{8}-[0-9]{6}$ ]] || die "invalid backup stamp: $stamp"

  # Build in a hidden temp dir; publish by rename only once complete and
  # verified, so a failed run never leaves a half-backup that looks valid.
  TMP_DIR="$(mktemp -d "$BACKUP_ROOT/.incomplete-XXXXXX")"
  chmod 700 "$TMP_DIR"
  local db_out="$TMP_DIR/karnama.sqlite"

  if [[ -n "$DB_PATH" ]]; then
    log "backup start (direct file): $DB_PATH"
    snapshot_direct "$db_out"
  else
    log "backup start (docker compose service '$COMPOSE_SERVICE' in $KARNAMA_HOME)"
    snapshot_via_docker "$db_out" "$stamp"
  fi
  chmod 600 "$db_out"

  # Re-verify the snapshot on the host when a verifier exists here. In docker
  # mode backup.sh already verified it in-container and the sha256 cross-check
  # covered the copy; in direct mode backup.sh/sqlite3 verified it above.
  if have_host_verifier; then
    verify_db "$db_out" >/dev/null || die "host-side verification of snapshot failed"
    log "snapshot verified (integrity_check + foreign_key_check)"
  else
    log "host-side re-verification skipped (no node/sqlite3 on host); in-container verification already passed"
  fi

  # Secrets/config that are not in git and not in the database. .env holds
  # real secrets: 600 files inside a 700 directory, always.
  local f
  for f in .env docker-compose.override.yml; do
    if [[ -f "$KARNAMA_HOME/$f" ]]; then
      install -m 600 "$KARNAMA_HOME/$f" "$TMP_DIR/$f" || die "failed to copy $f"
      log "copied $f"
    else
      log "WARNING: $KARNAMA_HOME/$f not present; backup will not contain it"
    fi
  done

  {
    printf 'created: %s\n' "$(date '+%Y-%m-%d %H:%M:%S %z')"
    printf 'host: %s\n' "$(hostname 2>/dev/null || echo unknown)"
    printf 'source: %s\n' "${DB_PATH:-docker compose service $COMPOSE_SERVICE ($KARNAMA_HOME)}"
    printf 'karnama_home: %s\n' "$KARNAMA_HOME"
    if command -v git >/dev/null 2>&1; then
      printf 'git_rev: %s\n' "$(git -C "$KARNAMA_HOME" rev-parse HEAD 2>/dev/null || echo unknown)"
    fi
  } >"$TMP_DIR/meta.txt"
  chmod 600 "$TMP_DIR/meta.txt"

  if command -v sha256sum >/dev/null 2>&1; then
    local -a hashed=(karnama.sqlite meta.txt)
    [[ -f "$TMP_DIR/.env" ]] && hashed+=(.env)
    [[ -f "$TMP_DIR/docker-compose.override.yml" ]] && hashed+=(docker-compose.override.yml)
    (cd "$TMP_DIR" && sha256sum "${hashed[@]}" >SHA256SUMS)
    chmod 600 "$TMP_DIR/SHA256SUMS"
  fi

  # Publish. Same-second rerun gets a numeric suffix instead of clobbering.
  local dest="$BACKUP_ROOT/$stamp" n=2
  while [[ -e "$dest" ]]; do
    dest="$BACKUP_ROOT/${stamp}-${n}"
    n=$((n + 1))
  done
  mv -- "$TMP_DIR" "$dest"
  TMP_DIR=""
  chmod 700 "$dest"

  rotate "$dest"
  write_status true
  log "OK backup complete: $dest (keeping newest $KEEP)"
}

# --- verify ----------------------------------------------------------------

do_verify() {
  local target="${1:-}"
  if [[ -z "$target" ]]; then
    local latest
    latest="$(list_backups | sort | tail -n 1)"
    [[ -n "$latest" ]] || die "no backups found under $BACKUP_ROOT"
    target="$BACKUP_ROOT/$latest"
  fi

  local db_file="" dir=""
  if [[ -d "$target" ]]; then
    dir="$target"
    db_file="$target/karnama.sqlite"
    [[ -f "$db_file" ]] || die "no karnama.sqlite in backup dir $target"
  elif [[ -f "$target" ]]; then
    db_file="$target"
    dir="$(dirname "$target")"
  else
    die "backup not found: $target"
  fi

  log "verify start: $target"
  if [[ -d "$target" ]]; then
    local perms
    perms="$(stat -c '%a' "$target" 2>/dev/null || echo '?')"
    [[ "$perms" == "700" ]] || log "WARNING: backup dir permissions are $perms, expected 700 (it may contain .env secrets)"
    if [[ -f "$target/.env" ]]; then
      log ".env present in backup"
    else
      log "WARNING: no .env in this backup; secrets would need separate recovery"
    fi
    if [[ -f "$target/SHA256SUMS" ]] && command -v sha256sum >/dev/null 2>&1; then
      (cd "$target" && sha256sum -c SHA256SUMS >/dev/null) \
        || die "SHA256SUMS check failed for $target"
      log "SHA256SUMS ok"
    fi
  fi

  # Work on a temp copy: verification must not modify the backup (opening a
  # WAL-mode file can create sidecars) and never touches the live database.
  TMP_DIR="$(mktemp -d)"
  chmod 700 "$TMP_DIR"
  local copy="$TMP_DIR/verify.sqlite"
  install -m 600 "$db_file" "$copy" || die "cannot copy $db_file to temp for verification"

  log "row counts:"
  verify_db "$copy" || die "verification failed for $db_file"
  log "OK backup verified: $target"
}

case "${1:-}" in
  "") do_backup ;;
  --verify) do_verify "${2:-}" ;;
  --help|-h) usage ;;
  *) usage >&2; exit 2 ;;
esac
