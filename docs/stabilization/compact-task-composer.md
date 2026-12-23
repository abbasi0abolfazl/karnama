# Compact task composer and Jalali calendar

Owner-approved interactive reference: **Karnama-Reference-Compact.html** (۲ دی ۱۴۰۵, 2026-12-23), preserving the structure of the original 525 × 552 capture screenshot. Baseline: `ad238466224bd1ee82efafab463f9fb33c454089`.

## Changes

- V5 task creation/edit: keep hour/minute inline in two small columns on the left; date, project, recurrence and destination/assignee on the right. Compact title, note/advanced tools, and footer with save on the right and voice on the left. Optional expanded note, pickers, team assignments and advanced fields remain accessible and can scroll when their content exceeds the viewport.
- Exact 24-hour manual entry supports Persian/Arabic/ASCII digits. Invalid hours/minutes block save; the fields have separate labels, 44 px controls, wraparound steppers, quick times and an explicit no-time action. Manual time choices retain the existing dictation arbitration. Shared due/private planned date resolution, assignment, recurrence, project and task history models stay unchanged.
- Legacy capture retains the original layout and time behavior; the shorter clock, reduced spacing and clear-time control beneath the clock avoid consuming the entire viewport.
- Shared date picker: 348 px maximum width, compact centered card, 44 px day cells, actual variable month rows, month/year jump, quick picks and explicit cancel/confirm. Manual date entry replaces the calendar view until validated, rather than appending content. Required/minimum/optional date rules, ISO storage and Jalali validation remain unchanged.
- No backend, SQLite schema, migration, authentication, web push, compose, nginx or Android TWA change. Public asset caching version becomes `karnama-v137-compact-task-picker`; prior service-worker version expectations are updated to match.

## Validation

- Use the existing full isolated Node suite and both browser acceptance scripts; see `unified-jalali-picker.md` for the Node command.
- V5: actual form and date dialog at 320×568, 390×640, 525×552, 768×850, 1440×850. Check horizontal/vertical overflow in the default form and every calendar month, including six-week months. Confirm no mutation on Escape or cancel, inline time entry and validation, exact reminder persistence after edit, manual-over-parsed time, Jalali date conversion, role protection, history and offline cache. Independent private planned dates remain governed by the original shared task rules.
- Legacy: actual sheet and picker at five viewports including 525×552, with original inline clock, recurrence/end-date, follow-up, and note preservation checks.
- Physical phone and production browser verification remain owner acceptance after backup-first web-only deployment. No real account data used.

### Candidate evidence (2026-12-23)

- Full Node TAP suite: **301 passed, 0 failed, 0 skipped**.
- **11 Playwright script runs passed**: workspace/compact composer, legacy picker, weekly series, storage failure, shared menu, project assignment, task sheet actions, project task dates, advisor date-only, advisor card chips, Phase 3 E2E (17/17).
- Workspace acceptance includes actual persisted exact reminder `14:37` / Persian equivalent and unchanged due date after edit, history, date picker keyboard cancellation, six-week month and six-quick-date private planning checks at 320 px, and manual time precedence.
- The old `phase3-1-browser.test.py` has the previously documented obsolete workspace-name locator on the baseline. Not included in this pass count.
