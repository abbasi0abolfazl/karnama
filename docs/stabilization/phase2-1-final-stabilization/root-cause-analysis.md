# Root Cause Analysis — Karnama Phase 2.1 Final Stabilization

1. **P1 — Today Task Projection Inconsistency (`viewToday()`):**
   - **Verified SQLite root cause:** Unassigned shared-workspace Tasks (`demo-t02`..`demo-t07`) have `assignee_id = null`. `scheduledTasksOn(today)` included them on Today's timeline, while `viewToday()`'s `todays` and `inProgress` filters strictly required `t.assignee === 'me'`, dropping them from Today's task list and header counter.
   - **Fix:** Introduced shared `taskCoversDate(t, date)` and `isTodayEligible(t)` helpers used by both `inProgress` and `todays`. Tasks explicitly assigned to another member remain excluded; unassigned shared-workspace tasks planned privately by the user or created/owned by the user are included.

2. **P2 — Repetitive Habit Persistence Banner (`renderSyncNotice()`):**
   - **Root cause:** Every habit interaction called `save()`, marking `dirty: true` and invoking `renderSyncNotice()` during the brief online debounce window before `syncNow()` completed, flashing the yellow `روی این دستگاه ذخیره شد` banner on every click.
   - **Fix:** Added `{ silentPending: true }` option to `save()` for habit toggle/step/day/move/input handlers. When online with `syncFailCount === 0`, the transient banner stays suppressed while `#syncStatus` truthfully reports pending sync; offline, storage failures, and sync/auth errors still show the full actionable banner.

3. **P2 — Persian RTL Free-Gap Duration Rendering (`agendaHTML()`):**
   - **Root cause:** The middle dot `·` in `<b>آزاد</b> · durLabel(...)` sat adjacent to Persian numerals (`۱`, `۲`, `۳۰`), visually colliding to resemble `۱۰ ساعت`, `۲۰ ساعت`, `۳۰۰ دقیقه`.
   - **Fix:** Split into separate semantic `<span class="free-gap-label"><b>آزاد</b><span class="free-gap-dur" dir="auto">...</span></span>` elements with flexbox spacing and tabular numerals.

4. **P2 — Duplicate Desktop Calendar Header Action (`viewCalendar()`):**
   - **Root cause:** The global `+ افزودن کار` button inside Calendar's `.page-head` was not wrapped in a desktop-hidden container, competing with the persistent sidebar `+ افزودن کار`.
   - **Fix:** Wrapped in `.cal-head-actions`, hidden strictly inside `@media(min-width:768px)` while remaining visible on mobile.

5. **P1 — Weekly Calendar Execution-Time Truncation (`calTaskChip()`):**
   - **Root cause:** `.day-col .cal-task .cm` used `white-space:nowrap;overflow:hidden;text-overflow:ellipsis` with the label first and time last, clipping start/end times in narrow columns.
   - **Fix:** Placed `<span class="cal-time" dir="ltr">...</span>` first with `unicode-bidi:isolate;white-space:nowrap;flex:none` and allowed `.cm` to wrap cleanly with `overflow:visible;text-overflow:clip`.

6. **P2 — Multi-Day Execution Continuation Presentation (`taskIntervalOn()` / `agendaHTML()`):**
   - **Root cause:** Multi-day tasks clipped to `00:00`–`1440` displayed `۱۴:۳۰ – ۲۴:۰۰ (۹ ساعت و ۳۰ دقیقه)` on Today without indicating continuation.
   - **Fix:** Added `contPrev`, `contNext`, and `multiDay` flags to `taskIntervalOn()` return value; rendered `از HH:MM / ادامه تا روز بعد`, `تا HH:MM / ادامه از روز قبل`, or `کل روز / چندروزه` plus original date range in card metadata without presenting clipped duration as total duration.

7. **P2 — Mobile Now/Next Bar Readability (`.now-bar` at `<=700px`):**
   - **Root cause:** `flex-wrap:nowrap;white-space:nowrap` clipped long active task titles and Next metadata at 390px.
   - **Fix:** Scoped `@media(max-width:700px)` wrap rule allowing clean 2-line wrapping with readable `اکنون`/`بعدی` timestamps and zero horizontal overflow.
