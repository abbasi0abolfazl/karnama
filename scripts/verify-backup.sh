#!/usr/bin/env bash
# Restore-check a Karnama backup without touching the live database.
# Usage: verify-backup.sh [backup-dir|backup.sqlite]   (default: latest)
# Thin wrapper around backup-scheduled.sh --verify; see
# docs/deployment/backup-and-recovery.md.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$SCRIPT_DIR/backup-scheduled.sh" --verify "$@"
