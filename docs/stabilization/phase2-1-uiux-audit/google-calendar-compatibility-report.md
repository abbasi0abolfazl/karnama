# Google Calendar Compatibility Report — Phase 2.1

- **Inspected file:** `reminder-server/src/calendar.js`
- **Inspected tests:** `reminder-server/tests/wave2-gcal.test.mjs`

## Current State & Decision
1. `reminder-server/src/calendar.js` implements one-way push of rows from `time_blocks` (`source_kind = 'v5block'` in `calendar_event_map`) via `syncV5Blocks(conn)` and delegated tasks (`source_kind = 'delegated'`) via `syncDelegated(conn)` into the user's `chika` Google Calendar.
2. No destructive changes were made to `calendar.js`, `calendar_event_map`, or existing `v5block` mappings during Phase 2.1 so connected accounts do not suffer unexpected event deletions in Google Calendar and all `wave2-gcal.test.mjs` compatibility tests continue to pass (`5/5`).
3. Because active legacy block creation/editing UI has been removed from V5, no new `v5block` entries are created by active V5 user workflows; existing Google Calendar connection status, OAuth flows, and settings UI remain intact with Task-centric copy (`برنامهٔ زمانی کارها در تقویم گوگل`).
4. **Follow-up scope (deferred intentionally):** Extending Google Calendar one-way export to canonical scheduled Tasks (`source_kind = 'v5task'`) should be handled as an additive dedicated step to avoid altering unrelated backend sync surfaces during this stabilization release.
