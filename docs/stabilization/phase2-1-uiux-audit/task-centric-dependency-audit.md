# Task-Centric Dependency Audit — Phase 2.1

- **Branch:** `private/phase2-1-uiux-audit-remediation`
- **Baseline:** `2f17ffbe5132c364980306b631a1753135073030`
- **Service Worker:** `karnama-v146-phase2-1-task-centric`

## Audited Legacy Time-Block Surfaces & Disposition

| Surface | Previous Legacy Dependency | Disposition |
|---|---|---|
| `agendaHTML` (Today + Calendar Day timeline) | Projected `DB.blocks` via `blocksOn(date)`, `edit-block`, `reserve-gap` | **Replaced:** Projects exclusively scheduled canonical `Task`s (`scheduledTasksOn(date)` + `taskIntervalOn(t, date)`); click opens `openTaskDetail(t.id)`; free gaps open `new-task-slot`. |
| `viewToday` Now / Next Bar | Derived from `blocksOn(today)` | **Replaced:** Derived exclusively from `scheduledTasksOn(today)`. |
| `viewCalendar` Week & Month | Rendered `blocksOn(date)` cards, `.cal-block`, and «مرور بلوک‌های تاریخی» button (`review-legacy-blocks`) | **Replaced:** Renders exclusively canonical `Task`s (`calTaskChip` / month cells / `.evdot`), includes completed-task visibility toggle (`cal-toggle-done`), and removes `review-legacy-blocks` button. |
| `conflictsFor(date)` | Checked overlapping `blocksOn(date)` | **Replaced:** Half-open `[start, end)` (`a.start < b.end && b.start < a.end`) overlap detection strictly over scheduled canonical `Task`s. Adjacent intervals do not conflict. |
| `viewWorkspace` | «برنامهٔ مشترک پیش رو» queried `DB.blocks` (`expandBlockOccurrences`, `edit-block`) | **Replaced:** Displays scheduled workspace `Task`s (`!t.done && (t.planned || t.due)`) opening `openTaskDetail`. |
| `taskFormHTML` / `openTaskForm` / `viewTaskDetail` | Included `<select id="tf-block">`, `syncBlockTaskLists`, and «بلوک مرتبط» sidebar row | **Removed:** Removed `#tf-block` and «بلوک مرتبط» row; `blockFormHTML` & `openBlockForm` removed; existing `blockId` is preserved silently on edit without mutating blocks. |
| `reminder-server/src/v5.js` | Exposed temporary `GET /api/v5/blocks/convertible` and `POST /api/v5/blocks/:id/convert` | **Removed:** Temporary conversion endpoints removed from V5 router. |
| `authBrandHTML` & Settings copy | Referenced «بلوک‌های زمانی» | **Updated:** Reworded to canonical Task calendar scheduling terminology. |
| `reminder-server/src/calendar.js` & `006`/`017` schema | `time_blocks`, `task_block_links`, `syncV5Blocks` compatibility | **Preserved non-destructively:** Kept schema/migration chain intact without deleting user records or external Google Calendar events (`wave2-gcal` & `wave2-blocks` backend compatibility preserved). |
