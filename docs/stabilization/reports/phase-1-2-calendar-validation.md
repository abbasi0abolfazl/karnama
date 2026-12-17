# Phase 1.2 — Google Calendar & OAuth Validation

- **Status:** `BLOCKED` (Live OAuth), `PASSED` (Mocked unit/integration tests in `reminder-server/calendar-sync.test.cjs`)
- **Configuration:** `.env` is not present in the workspace.
- **Required Callback URI:** `http://localhost:8080/calendar/google/callback`
- **Preserved Policy:** 15-minute and 5-minute popup reminders (upstream 15/0-minute change rejected).
- **Next Action:** User must create a Google Cloud project (`Karnama Private`), enable Google Calendar API, configure OAuth consent screen (External, Testing mode, test user), create Web application OAuth Client with redirect URI `http://localhost:8080/calendar/google/callback`, and populate `.env`.
