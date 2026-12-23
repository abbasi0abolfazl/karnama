# Unified Persian date and time picker

> Historical release record. The later owner-approved [compact task composer](compact-task-composer.md) supersedes the layout and cache version described below; the data/validation contract remains.

Approved interaction sample: the Calendar Prototype reviewed by the owner on ۲ دی ۱۴۰۵ (2026-12-23). Baseline `7688d4b8f5c1d582f9ecb02403694d4e03c7b9d5`.

## Why

Two separate selectors caused inconsistent interaction: the narrow v5 task form placed a three-select day/month/year control next to hour/minute steppers, and the legacy quick capture used an isolated boxed calendar with different controls. The new shared `picker.js` / `picker.css` supplies one dialog with date navigation, explicit confirmation, no-date/no-end where the original model permits it, keyboard date entry, and RTL Saturday-first month grid. Today and the draft selection are distinct. Mobile uses a height-constrained bottom sheet; desktop uses a centered dialog. Date and time in the v5 task form are independent controls; narrow widths stack instead of clipping.

## Data and retained behavior

- The date conversion helpers in `core.js` remain the existing Jalali conversion; selected values are still Gregorian ISO date-only strings for API/storage. Manual input validates month length, including Esfand leap years, and accepts Persian, Arabic and ASCII digits.
- The date dialog distinguishes an uncommitted draft from committed input. Cancel/Escape returns to the parent form, without changing date, time, notes or recurrence; today/tomorrow/week shortcuts are retained, private planning retains its day-after-tomorrow and next-week shortcuts. Required-date legacy and block contexts cannot clear a date; repeat end can be cleared.
- v5 task title, project, recurrence, workspace/destination, assignment, notes, exact private reminder, block link, task history and voice parsing retain their existing models. Manual date/time selection sets the same manual flags that prevent voice parsing from overriding a user choice. The task's shared due date and private planned date still use `resolveTaskFormDates`; no sync schema, SQLite, migration or backend modification.
- The legacy quick capture, recurrence end, reminder deferral, follow-up, delegated reschedule, and outbox edit use the shared date selector. Their existing business rules and time/note flows remain. Legacy capture's existing time inputs are retained, and v5 uses a separate 24-hour time dialog.
- Block/date-only forms and the inline deadline select store the same named hidden input; private planning is also offered the full calendar.
- Public assets are explicitly copied into the nginx web image and cached by the service worker (`karnama-v136-unified-picker`). Notification subscription, push handlers, authentication and database are unchanged. The separate experimental TWA branch/APK is untouched; TWA will load the site as usual after deployment.

## Verification

- Run `TZ=UTC node --test --test-concurrency=1 --test-reporter=tap ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs`.
- Use a local disposable backend/database and the browser with `KARNAMA_CHROMIUM`/ `CHROMIUM_PATH` set as needed. `ux-workspaces.test.py` covers actual v5 date/time, Escape preserving parent form at 320/390/768/1440, persisted ISO due and exact reminder, invalid leap date, valid Esfand, task history, offline public picker assets and existing workspace actions.
- `picker-legacy.test.py` covers actual legacy date cancellation and confirmation, existing time controls, recurrence end and no-end, and future-only follow-up preserving notes/time, at all four widths. `weekly-series.test.py` now exercises the shared dialog and verifies original recurrence, duplicate prevention, backup/restore and reload. Existing legacy and workspace regression suites are retained.
- Physical phone and a deployed production browser require owner acceptance after backup-first deployment. No production data or settings are changed by development or testing.

### Candidate evidence (2026-12-23)

- Node suite: **301/301 passed**, no skips.
- Playwright: **11 script runs passed** (eight previous regression scripts, extended workspace/date acceptance, new legacy picker, and Phase 3 E2E with 17/17 checks).
- Older `phase3-1-browser.test.py` stopped at the obsolete `input[name=workspaceName]` locator before its functional scenarios. Replayed against the untouched baseline `7688d4b`: identical locator timeout. This is a pre-existing harness issue, not a picker regression. Do not count it as a pass; current workspace acceptance was independently exercised.
- The workspace acceptance's loopback HTTP proxy emitted a BrokenPipe during deliberate offline testing; script exit 0, both public picker assets were fetched from service-worker cache, and browser errors assertion passed. No production access or data mutation.
