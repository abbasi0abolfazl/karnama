#!/usr/bin/env bash
set -euo pipefail
umask 077
DB_FILE="${1:-/data/karnama.sqlite}"
OUT_FILE="${2:-karnama-backup-$(date +%Y%m%d-%H%M%S).sqlite}"
[[ -f "$DB_FILE" && ! -e "$OUT_FILE" ]] || { echo "Missing DB or output exists" >&2; exit 1; }
node -e "
import {DatabaseSync} from 'node:sqlite';
const db = new DatabaseSync(process.argv[1], {readOnly:true});
db.exec(\"VACUUM INTO '\" + process.argv[2].replace(/'/g, \"''\") + \"'\");
db.close();
const chk = new DatabaseSync(process.argv[2], {readOnly:true});
const ic = chk.prepare('PRAGMA integrity_check').get();
if (ic.integrity_check !== 'ok') throw new Error('integrity_check failed');
const fk = chk.prepare('PRAGMA foreign_key_check').all();
if (fk.length) throw new Error('foreign_key_check failed');
chk.close();
" "$DB_FILE" "$OUT_FILE"
echo "Verified backup: $DB_FILE -> $OUT_FILE"
