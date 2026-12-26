# Implementation Report — Phase 2.1 Production UI/UX Correction

- **Base Commit:** `ad4098054a7476303975f207679f2baee5545621`
- **Branch:** `private/phase2-1-production-uiux-correction`
- **Service Worker Cache:** `karnama-v147-phase2-1-uiux-correction`

## Modified Files
1. `v5.html` — Added `.ag-row.is-done`, `.block-card.is-done`, `.agenda-empty-note`; expanded desktop `@media(min-width:768px)` widths (`.content`, `.list-card`, `.cal-day-card`), hid duplicate `.head-actions` on desktop, tightened desktop card/row spacing, and refined `@media(min-width:1024px)` two-column `.today-grid`. Mobile `<768px` non-calendar rules remain untouched.
2. `v5-app.js` — Added `{ includeDone }` option to `taskIntervalOn()` and `scheduledTasksOn()` (default `false`); updated `agendaHTML()` to render completed scheduled Tasks muted when `ui.calShowDone !== false` and to always render the `08:00`–`22:00` time axis with free `new-task-slot` intervals when empty; removed duplicate `headActions()` calls from `viewToday()` and `viewTasks()`; added conditional `انجام‌شده‌ها` toggle in Today's timeline header; removed dead legacy `t.blockId` badge lookup from `taskMeta()`.
3. `sw.js` — Incremented cache name to `karnama-v147-phase2-1-uiux-correction` (existing `karnama-*` cleanup and offline snapshot preservation unchanged).
4. `phase2-1-uiux-correction.test.js` — Added 5 targeted Node.js regression tests.
5. Updated cache-version assertions in `declutter.test.js`, `gap-wave.test.js`, `honesty-wave.test.js`, `login-redesign.test.js`, `settings.test.js`, `site-invite.test.js`, `team-sync.test.js`, and `ux-workspaces.test.py`.
6. Updated desktop `new-task` selector in `phase2-1-unified-calendar.test.py` to click `#sideNav [data-action="new-task"]` (reflecting removed desktop header duplicate).
