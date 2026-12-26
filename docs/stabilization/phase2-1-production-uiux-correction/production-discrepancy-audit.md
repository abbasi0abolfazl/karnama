# Production Discrepancy Audit — Phase 2.1 (`v146` → `v147`)

## Confirmed Root Causes & Fixes

### 1. Duplicate Desktop Primary Controls
- **Approved behavior:** Desktop sidebar (`side-quick`) holds the single persistent `افزودن کار` + `ضبط صدا` action pair; no competing duplicate header buttons. Mobile (`<=700px`) remains frozen using `#fabPair`.
- **Observed behavior (`ad40980`):** Both `viewToday()` and `viewTasks()` rendered `headActions()` containing a second `افزودن کار` and `ضبط صدا` button pair on desktop (`>700px`), while mobile already hid `.head-actions` via CSS.
- **Root cause:** `headActions()` was invoked unconditionally in `viewToday()` and `viewTasks()` without removing desktop duplication after `.side-quick` was added.
- **Corrected implementation:** Removed `headActions()` calls from `viewToday()` and `viewTasks()` in `v5-app.js` and added `.head-actions{display:none}` inside `@media(min-width:768px)` in `v5.html`.
- **Regression test:** `phase2-1-uiux-correction.test.js` (`desktop duplicate header actions removed while sidebar quick actions preserved`).
- **Status:** Fixed.

### 2. Desktop Space Utilization & Container Widths
- **Approved behavior:** Utilize available desktop viewport width cleanly, compact task rows, preserve fixed two-column Today layout and readability.
- **Observed behavior (`ad40980`):** `.content` was capped at `max-width:1180px`, `.list-card` at `1080px`, and `.cal-day-card` at `880px`, leaving large wasted side margins on 1280/1440/1920px screens.
- **Root cause:** Legacy container max-widths were not overridden in the `@media(min-width:768px)` Desktop V4 block.
- **Corrected implementation:** Inside `@media(min-width:768px)` (mobile `<768px` untouched): expanded `.content` to `max-width:1680px;width:100%`, `.list-card` and `.cal-day-card` to `max-width:none;width:100%`, tightened `.task-row`, `.card`, `.page-head`, `.now-bar`, and `.col-stack` spacing. Inside `@media(min-width:1024px)`: set `.today-grid` to `minmax(380px,1.08fr) minmax(0,.92fr)`.
- **Regression test:** `phase2-1-uiux-correction.test.js`.
- **Status:** Fixed.

### 3. Today Timeline Empty State
- **Approved behavior:** Preserve meaningful time-axis visibility, understandable free execution intervals, and canonical Task creation from available time slots.
- **Observed behavior (`ad40980`):** `agendaHTML()` replaced the entire timeline with `emptyState('برای این روز کار زمان‌بندی‌شده‌ای نیست', ...)` when `!timed.length`, leaving a blank column with no time axis or free intervals.
- **Root cause:** Early return in `agendaHTML()` bypassed `.agenda` rendering when `timed.length === 0`.
- **Corrected implementation:** Always render the `08:00`–`22:00` `.agenda-empty-axis` with clickable `new-task-slot` free interval rows (`08:00–12:00`, `12:00–16:00`, `16:00–20:00`, `20:00–22:00`) and a compact `.agenda-empty-note`.
- **Regression test:** `phase2-1-uiux-correction.test.js`.
- **Status:** Fixed.

### 4. Completed Scheduled Task Missing from Today/Calendar Day Timeline
- **Approved behavior:** Completed scheduled Tasks appear muted on the timeline when `نمایش انجام‌شده‌ها` (`ui.calShowDone !== false`) is enabled, without creating conflict warnings against active Tasks.
- **Observed behavior (`ad40980`):** A completed Task with execution time `10:00` appeared in Today's right column (`انجام‌شده`) displaying `10:00` (from `taskPlanTimeText(t)`), while Today's left timeline column was completely empty.
- **Root cause:** Both `scheduledTasksOn(date)` and `taskIntervalOn(t, date)` unconditionally filtered `!t.done`. Thus even with `ui.calShowDone !== false` (the default), completed scheduled Tasks were excluded from `agendaHTML()` on both Today and Calendar Day.
- **Corrected implementation:** Added `{ includeDone }` option (default `false` so `conflictsFor(date)` and Now/Next bar stay strictly active-only) to `taskIntervalOn()` and `scheduledTasksOn()`. Updated `agendaHTML()` to respect `ui.calShowDone !== false`, render completed scheduled Tasks with muted `.is-done` styling (checkmark + strikethrough + dashed border), exclude done tasks from conflict badges and active busy-time totals, and show a compact `انجام‌شده‌ها` toggle in Today's timeline header when completed scheduled tasks exist.
- **Regression test:** `phase2-1-uiux-correction.test.js`.
- **Status:** Fixed.

### 5. Dead Legacy `blockId` Badge Reference in `taskMeta()`
- **Observed behavior (`ad40980`):** `taskMeta()` retained `if(t.blockId&&blockById(t.blockId))` even though Task-centric mode retired active time blocks.
- **Corrected implementation:** Removed the dead legacy `blockId` badge line from `taskMeta()`.
- **Regression test:** `phase2-1-uiux-correction.test.js`.
- **Status:** Fixed.
