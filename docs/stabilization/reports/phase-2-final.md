# Phase 2 — Final Execution Report

- **Branch:** `private/stabilization`
- **Runtime:** Node.js `v22.23.5`, npm `10.9.9`
- **Database Migration:** `reminder-server/migrations/004_phase2_identity.sql`
- **Backend Auth & APIs:** `reminder-server/src/auth.js`, `reminder-server/src/app.js` (`/workspace/*`)
- **Automated Tests:**
  - Node.js (`node --test ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs`): **110/110 PASSED**
  - Playwright E2E (8 Python suites): **8/8 PASSED** (verified on Phase 1.2; no frontend UI changes made in Phase 2 pending UI/UX prototype approval)
  - `git diff --check`: **PASSED**
- **Blockers:**
  - **Approval Blocker:** UI/UX Prototype (`docs/stabilization/reports/phase-2-ui-prototype.md`) awaiting user approval before frontend integration.
  - **External Blocker:** Live Google OAuth & Calendar acceptance test awaiting `.env` Google OAuth credentials.

## Independent verification and corrective work — 2026-12-17

This supersedes the original reported verification counts. Repository on Debian, branch private/stabilization; HEAD 1a5049aaa97dce688757c54b6e0d65409ffe0cb8. No commit, merge, push, production deployment, or production data migration.

### Findings corrected
- Runtime configuration had omitted the bootstrap secret. Fresh bootstrap now fails closed unless a 32+ character secret is configured; the owner setup is one-time. Public legacy registration and legacy bearer auth are disabled by default even before bootstrap. Legacy test fixtures explicitly opt in only in process.
- Nginx now proxies /workspace/* and the service worker bypasses workspace paths (cache version karnama-v117-private).
- Pairing was incorrectly requiring an existing session on the destination device. It now creates a short-lived authorized request on the source, redeems without a prior cookie on the destination, gives an independent cookie, rejects replay, and rate-limits redemption to 100 attempts per five minutes per server process. Source-device revocation invalidates pending requests.
- CSRF tokens can be recovered on authenticated /workspace/status and cookie-authenticated mutations are covered across workspace, team, calendar and AI routes.
- Migration 005_device_push.sql links team Web Push subscriptions to device identity; revoking a device removes only its subscriptions, revoking a member removes their subscriptions. Private-mode dispatch ignores inactive/unlinked devices. Pending OAuth states are cleared on member revocation and background Calendar work checks active membership.
- Existing legacy user data blocks accidental fresh bootstrap with legacy_migration_required; explicit migration and safe operator recovery workflow remain to be designed and tested before any real legacy migration.
- Missing local WORKSPACE_BOOTSTRAP_SECRET, GOOGLE_STATE_SECRET, CALENDAR_ENCRYPTION_KEY and VAPID keypair were generated without exposing values; existing values were preserved. .env is mode 0600 and excluded from Git/Docker. Google OAuth client ID/secret remain unset.

### Executed evidence
- Node.js v24.24.0 isolated Docker, network disabled, complete test globs plus phase0d1 regression: 116 passed, 0 failed, 0 skipped.
- Playwright 1.66.0, host Google Chrome 159.0.8154.58, isolated uv environment, existing 8 frontend suites: 8 passed, 0 failed (last frontend/SW change; subsequent changes backend only). The Playwright Python Docker image lacked the package and was not used for successful browser run.
- Docker Compose first isolated build and real Nginx/API smoke: 6/6 passed. Final rebuild with synthetic credentials and separate temporary volume: PASSED (11 assertions if passed).
- git diff --check passed.
- Real OAuth and phone delivery: NOT VERIFIED. Current redirect URI: http://127.0.0.1:8080/calendar/google/callback. Google remains optional.
- User-facing identity UI is pending approval and implementation. Existing UI still uses the legacy identity protocol and cannot be assumed to work against private-mode API. No claim of full Phase 2 or Phase 3 readiness. Production deployment remains held.

Logs (no .env values): node, Playwright host, and isolated container verification copied to docs/stabilization/reports/phase-2-evidence/.
