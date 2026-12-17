# Phase 2 — Google OAuth Acquisition & Live Calendar Validation

- **Branch:** `private/stabilization`
- **Runtime:** Node.js `v22.23.5`, npm `10.9.9`
- **OAuth Scope (`reminder-server/src/calendar.js`):** `openid email https://www.googleapis.com/auth/calendar.app.created`
- **Configured `APP_ORIGIN` (`.env`):** `http://127.0.0.1:8080`
- **Expected Redirect URI:** `http://127.0.0.1:8080/calendar/google/callback`

## Status Summary

- **Google Cloud Console (`/browser`):** `BLOCKED` — Navigation to `https://console.cloud.google.com/` failed with `net::ERR_CONNECTION_CLOSED`.
- **OAuth Credential Installation:** `BLOCKED` — Dependent on Google Cloud Console access.
- **Live OAuth Callback & Provider Event/Reminder Verification:** `BLOCKED` — Dependent on OAuth credentials.
- **Real Device Notification Delivery:** `NOT VERIFIED`
- **Mocked Calendar & Security Regression Suite (`node --test ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs docs/stabilization/repro/phase0d1-regression.test.mjs`):** `PASSED` (116/116)

## Remaining Blocker

`https://console.cloud.google.com/` is unreachable from the browser environment (`net::ERR_CONNECTION_CLOSED`). Restore network/VPN/proxy connectivity to Google Cloud Console, then re-run `/browser` to create the `Karnama Private` project, enable Google Calendar API, create the `Karnama Self-host` Web application OAuth client with redirect URI `http://127.0.0.1:8080/calendar/google/callback`, and run the isolated live validation.
