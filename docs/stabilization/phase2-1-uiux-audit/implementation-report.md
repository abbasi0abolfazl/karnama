# Phase 2.1 Implementation Report (Task-Centric Architecture)

- **Baseline SHA:** `2f17ffbe5132c364980306b631a1753135073030`
- **Branch:** `private/phase2-1-uiux-audit-remediation`
- **Worktree:** `/home/abolfazl/workSpace/devSpace/karnama-phase2-1-uiux`
- **Service Worker Cache:** `karnama-v146-phase2-1-task-centric`

## Summary of Implemented Changes
1. **Complete Task-Centric Scheduling Architecture (`v5-app.js`):**
   - Replaced legacy `DB.blocks` projection in Today (`agendaHTML`, Now/Next bar), Calendar (`day`, `week`, `month`), Workspace (`برنامهٔ مشترک پیش رو`), and `conflictsFor(date)` with canonical scheduled `Task` projections (`taskIntervalOn`, `scheduledTasksOn`).
   - Added completed-task visibility toggle (`cal-toggle-done`) and Task-level half-open `[start, end)` overlap tags across calendar views.
   - Removed active legacy block workflows (`blockFormHTML`, `openBlockForm`, `#tf-block`, `syncBlockTaskLists`, `viewTaskDetail` «بلوک مرتبط», `openLegacyBlocksReview`, `convertLegacyBlock`, `review-legacy-blocks`, `edit-block`, `delete-block`).
   - Implemented owner-requested scoped Today default: opening `افزودن کار` from `امروز` prefills `planned = TODAY()`, automatically cleared if the user sets independent `سررسید` or `یادآور`, while Tasks/Workspaces/follow-ups remain undated by default.
2. **Backend Cleanup (`reminder-server/src/v5.js`):**
   - Removed temporary historical block conversion endpoints (`GET /api/v5/blocks/convertible`, `POST /api/v5/blocks/:id/convert`).
3. **Desktop V4, Accessibility & Routing (`v5.html`, `v5-app.js`, `manifest.json`, `index.html`):**
   - Scoped Desktop V4 polish strictly to `@media(min-width:768px)`, preserving non-calendar mobile layouts (`U15`, `U23` deferred).
   - Completed U03 hash routing, U04/U05 mobile month calendar indicators & drill-down, U06/U08 tab roving focus & RTL keyboard navigation, U09 Persian normalization, U10/U22 search empty state & live result count, U11/U12/U13/U14/U17/U18/U20/U21.
4. **Tests & Cache Sync (`sw.js`, `*.test.js`, `*.test.py`, `reminder-server/tests/phase2-1-task-centric.test.mjs`):**
   - Updated Service Worker cache name to `karnama-v146-phase2-1-task-centric` and synchronized test assertions across all root/browser suites.
