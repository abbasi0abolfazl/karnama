# Local Self-Hosted Deployment (Phase 1)

1. Copy `.env.example` to `.env` and set `APP_ORIGIN=http://127.0.0.1:8080`.
2. Start locally:
   ```bash
   docker compose up --build
   ```
3. Verify health and readiness:
   - `curl http://127.0.0.1:8080/health`
   - `curl http://127.0.0.1:8080/ready`
4. Backup & restore SQLite:
   - `./scripts/backup.sh /data/karnama.sqlite`
   - `./scripts/restore.sh <backup.sqlite> /data/karnama.sqlite`

## Phase 1.1-R: private deployment boundaries

This is an isolated / local release candidate, not approval for Internet exposure.
The legacy open registration and recovery flow remains scheduled for Phase 2.
Keep the reverse proxy on loopback or behind a trusted private network until the auth
redesign and deployment review are done.

### Google Calendar (optional)
- Set APP_ORIGIN to the exact HTTPS public origin of the private app (local testing may use an authorized loopback callback).
  It must be a bare origin (`https://karnama.example.com`, no path); a trailing slash is
  normalized, and a malformed value logs a startup warning and disables Google Calendar
  (the server still starts; Origin checks fail closed until it is fixed).
- Create a Google OAuth web client and enable Google Calendar API. Add the exact
  redirect URI: APP_ORIGIN + /calendar/google/callback.
- Populate GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, CALENDAR_ENCRYPTION_KEY and GOOGLE_STATE_SECRET.
  Generate **independent** high-entropy secrets of at least 32 characters for the two latter variables;
  retain them across restarts and backups. Do not put them in the repository.
  If any of the four is missing/short, Settings honestly shows that Google Calendar is
  not connected to the new version yet; there is no local on/off switch.
- Restart the private instance and connect in Settings (تقویم گوگل). V5 sync is one-way
  Karnama -> Google: your own time blocks (personal and shared blocks you created,
  including recurrence) go to a dedicated app-owned calendar named `chika`; edits patch
  the mapped event and deletions propagate. Sync runs on connect, after each V5 state
  sync, and via «همگام‌سازی اکنون» in Settings. Reconnecting the same Google account
  reuses the calendar and event map, so it creates no duplicates. Other members'
  blocks and your private task planning are never sent.
- Legacy behaviour is unchanged: a timed, unfinished legacy task
  is an event in the app-owned chika calendar with 15- and 5-minute popups.
  An undated task is not exported; a date-only task is all-day without a timed alarm.
  Completed non-recurring tasks have no reminders. Recurring series keep future reminders.
- This is Calendar Events integration, not Google Tasks objects. The public Tasks API discards time
  from due dates. See https://developers.google.com/tasks/reference/rest/v1/tasks and
  https://developers.google.com/workspace/calendar/api/v3/reference/events.
- Google notifications still depend on Calendar/device notification permissions.
  Live OAuth and delivery require a separately authorized test account; mocks are not delivery proof.
- No deletion from an incomplete personal snapshot. Personal deletion tombstones are deferred.
  Server-owned delegated items are reconciled; failed best-effort sync can be retried manually.
- Disconnect revokes the provider token before removing local mappings; it does not delete existing Google events.
  Reconnection after disconnect can create a new app-owned calendar; review the old calendar yourself.

### SQLite recovery
Backup uses a consistent SQLite snapshot, validates integrity and foreign keys, and refuses
missing sources or existing output files. Restore requires stopping the backend first;
never restore over a live DB. The script refuses WAL/SHM/journal sidecars, verifies a temporary
copy and replaces only after checks. A concurrent process start is not supported; keep services
stopped throughout restore. Keep backup files encrypted/off-host and retain the separate calendar
encryption secret. Test restoration to a scratch DB before any live restore.
