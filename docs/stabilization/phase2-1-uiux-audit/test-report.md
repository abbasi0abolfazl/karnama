# Phase 2.1 Test Report (Task-Centric Architecture — `v146`)

- **Runtime:** Node `v24.24.0` (`karnama-daily-backend:latest`), Python 3.11 + Playwright `1.66.1`, Google Chrome `153.0.8010.47` (`/usr/bin/google-chrome-stable`)
- **Unavailable Browser Engines:** Playwright Firefox and WebKit executables are not installed in `/home/abolfazl/.cache/ms-playwright/`.
- **Worktree:** `/home/abolfazl/workSpace/devSpace/karnama-phase2-1-uiux`
- **Baseline:** `2f17ffbe5132c364980306b631a1753135073030`
- **Service Worker:** `karnama-v146-phase2-1-task-centric`

## Backend, Isolated DB & Static Validation
- `node --test --test-concurrency=1 ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs` (Node `v24.24.0`, writable isolated copy):
  - **`304/304` passed** (`fail 0`, `cancelled 0`, `skipped 0`, exit `0`).
  - Includes `reminder-server/tests/phase2-1-task-centric.test.mjs` (isolated SQLite legacy block removal deletes zero `tasks` and preserves all `private_plans` execution fields/reminders/notes with `PRAGMA integrity_check = ok` and `foreign_key_check = 0`, plus verification that temporary `blocks/convertible` and `blocks/:id/convert` routes are removed).
- `bash scripts/test-backup-scheduled.sh`: **PASS**.
- Isolated backup & restore rehearsal (`scripts/backup.sh` + `scripts/restore.sh` across migrations `001..017` + synthetic scheduled Tasks): **PASS** (`integrity_check = ok`, `foreign_key_check = 0`).
- `git diff --check`: **PASS** (exit `0`).

## Browser Suites (`17/17` PASS, `0` failures)
- `advisor-card-chips.test.py` (`320×480`, `393×852`, `1280×800`): **PASS**
- `advisor-date-only.test.py`: **PASS**
- `clock24.test.py`: **PASS**
- `phase1-offline-save.test.py`: **PASS (`66/66`)**
- `phase2-1-uiux.test.py`: **PASS**
- `phase2-1-unified-calendar.test.py` (weekly default, zero active block/conversion controls, U20 inline dirty guard, execution intervals, start-time-only without invented duration, half-open adjacent vs overlap, completed visibility toggle, U04/U05 mobile month dots & day drill-down, Today two-column timeline + scoped Today-default rule, Workspace shared Tasks schedule): **PASS** (zero page/console/rejection/HTTP>=400/dialog errors)
- `phase2-taskflow.test.py`: **PASS**
- `phase3-1-browser.test.py` (`19/19` passed across `360..1920px`): **PASS**
- `phase3-e2e.test.py` (`17/17` passed): **PASS**
- `picker-legacy.test.py` (`320/390/525/768/1440px`): **PASS**
- `project-assignment.test.py`: **PASS**
- `project-task-dates.test.py`: **PASS**
- `shared-menu.test.py`: **PASS**
- `storage-failure.test.py`: **PASS**
- `task-sheet-actions.test.py`: **PASS**
- `ux-workspaces.test.py`: **PASS** (verified zero `new-block-room` / `edit-block`, workspace Tasks schedule, Jalali picker & `karnama-v146-phase2-1-task-centric` offline cache)
- `weekly-series.test.py`: **PASS**
- `en-US` locale smoke check (`/#/calendar?view=week`, `1440×900`): **PASS** (zero `pageerror`)

## M8 Independent Standalone Recovery Repetitions
- Executed `phase1-offline-save.test.py` in **5 consecutive standalone runs**:
  - Run 1/5: `66/66 passed` (exit `0`)
  - Run 2/5: `66/66 passed` (exit `0`)
  - Run 3/5: `66/66 passed` (exit `0`)
  - Run 4/5: `66/66 passed` (exit `0`)
  - Run 5/5: `66/66 passed` (exit `0`)
  - Total: **5/5 PASS** (`ALL 5/5 M8 RUNS PASSED`).
