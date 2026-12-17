#!/usr/bin/env bash
set -euo pipefail
umask 077
BACKUP_FILE="${1:?Usage: restore.sh <backup.sqlite> [target.sqlite]}"
DB_FILE="${2:-/data/karnama.sqlite}"
# The operator must stop the backend before restoring. Never unlink SQLite sidecars.
if [[ ! -f "$BACKUP_FILE" || "$BACKUP_FILE" -ef "$DB_FILE" ]]; then echo "Invalid backup or identical target" >&2; exit 1; fi
for file in "$DB_FILE-wal" "$DB_FILE-shm" "$DB_FILE-journal" "$BACKUP_FILE-wal" "$BACKUP_FILE-shm" "$BACKUP_FILE-journal"; do
  if [[ -e "$file" ]]; then echo "Refusing restore: SQLite sidecar exists ($file). Stop the backend and checkpoint/close the database." >&2; exit 1; fi
done
TMP_FILE=$(mktemp "${DB_FILE}.restore.XXXXXX")
trap 'rm -f -- "$TMP_FILE"' EXIT
cp -- "$BACKUP_FILE" "$TMP_FILE"
node --input-type=module -e "
import {DatabaseSync} from 'node:sqlite';
const chk=new DatabaseSync(process.argv[1],{readOnly:true});
const ic=chk.prepare('PRAGMA integrity_check').get();
if(ic.integrity_check!=='ok'||chk.prepare('PRAGMA foreign_key_check').all().length) throw Error('Backup verification failed');
if(!chk.prepare(\"SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'\").get()) throw Error('Not a Karnama database');
chk.close();
" "$TMP_FILE"
for file in "$DB_FILE-wal" "$DB_FILE-shm" "$DB_FILE-journal"; do
  [[ ! -e "$file" ]] || { echo "Target opened during restore" >&2; exit 1; }
done
mv -f -- "$TMP_FILE" "$DB_FILE"
echo "Restored verified backup: $BACKUP_FILE -> $DB_FILE"
