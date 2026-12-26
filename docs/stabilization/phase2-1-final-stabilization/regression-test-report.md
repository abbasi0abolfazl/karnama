# Regression Test Report — Phase 2.1 Final Verification Gate (`v147`)

- **Runtime:** Node `v24.24.0`, Python `3.14.10` (`~/.venvs/karnama-qa` via `uv`), Playwright `1.66.1`, Google Chrome (`/usr/bin/google-chrome`)
- **Worktree:** `/home/abolfazl/workSpace/devSpace/karnama-phase2-1-uiux`
- **Branch / Base:** `private/phase2-1-production-uiux-correction` (`HEAD`: `ad4098054a7476303975f207679f2baee5545621`)
- **Service Worker:** `karnama-v147-phase2-1-uiux-correction`

## Final SHA-256 Fingerprints
- `v5.html`: `8776e1b24a4140bbb39eb9ee5eebdaa34dae86d76841cd75e49b5692d864b0bc`
- `v5-app.js`: `80503007bf20158f112875823d7698c970e010dea0a292966f47e8c949be619f`
- `sw.js`: `92509922d5ae018a1514e812346625452339d54409bf72160caea93e48473a01`
- `phase2-1-uiux-correction.test.js`: `41210b713188a0049b88eb21f127fd9354235584292c0bf5f62bc1a56a770ddf`
- `phase2-1-final-stabilization.test.js`: `9140694a17029a81b630b92cba8365f7aebbc1e75457d222bb805ab878014414`

## Backend & Static Validation
- **Node.js `v24.24.0`:** **316/316 PASS** (`0` fail, `0` skipped)
- **Scheduled Backup Script:** `bash scripts/test-backup-scheduled.sh` — **PASS**
- **Isolated Backup & Restore Rehearsal (`VACUUM INTO` + copy + verify):** **PASS** (`integrity_check: ok`, `foreign_key_check: 0`, exact row counts preserved: `users: 1, workspaces: 4, projects: 6, tasks: 50, subtasks: 11, habits: 4, time_blocks: 0`)
- **Whitespace Check:** `git diff --check` — **OK**

## Playwright Browser Suites (`17/17 PASS`, `0` failed)
1. `advisor-card-chips.test.py`: **PASS**
2. `advisor-date-only.test.py`: **PASS**
3. `clock24.test.py`: **PASS**
4. `phase1-offline-save.test.py`: **PASS** (`66/66`, verified 5/5 standalone)
5. `phase2-1-uiux.test.py`: **PASS**
6. `phase2-1-unified-calendar.test.py`: **PASS** (selector updated for removed desktop `.cal-head-actions`)
7. `phase2-taskflow.test.py`: **PASS** (selector updated to `#sideNav [data-action="new-task"]`)
8. `phase3-1-browser.test.py`: **PASS** (selector updated for hidden desktop `.cal-head-actions`)
9. `phase3-e2e.test.py`: **PASS**
10. `picker-legacy.test.py`: **PASS**
11. `project-assignment.test.py`: **PASS**
12. `project-task-dates.test.py`: **PASS**
13. `shared-menu.test.py`: **PASS**
14. `storage-failure.test.py`: **PASS**
15. `task-sheet-actions.test.py`: **PASS**
16. `ux-workspaces.test.py`: **PASS** (selector updated for hidden desktop `.cal-head-actions`, SW `karnama-v147-phase2-1-uiux-correction` verified)
17. `weekly-series.test.py`: **PASS**

## M8 Standalone Recovery Repetitions (`5/5 PASS`)
- Run 1/5: **PASS** (66 checks, 203s)
- Run 2/5: **PASS** (66 checks, 206s)
- Run 3/5: **PASS** (66 checks, 207s)
- Run 4/5: **PASS** (66 checks, 200s)
- Run 5/5: **PASS** (66 checks, 206s)
- Total: **5/5 PASS** (zero dialogs, zero page errors, zero unhandled rejections, zero unexpected console/HTTP/request errors).

## Notes
- Firefox and WebKit Playwright engines are not installed on this host.
- Three historical prototype HTML files (`Desktop V4`, `Mobile V2`, `Calendar Final V1`) are absent on this Debian host; only `Composer V6` is present and hash-verified.
