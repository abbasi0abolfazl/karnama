# Bug Backlog & Audit Findings

## Summary

- **Security Findings**: 3 confirmed (`SEC-001`, `SEC-002`, `SEC-003`)
- **Bugs**: 2 confirmed (`BUG-001`, `BUG-002`)
- **Architectural Limitations**: 3 confirmed (`ARCH-001`, `ARCH-002`, `ARCH-003`)
- **Feature Requests (Private Edition)**: 2 (`FEAT-001`, `FEAT-002`)

---

### SEC-001: Unauthenticated `POST /ai/parse-task` endpoint
- **Category**: Security Finding
- **Severity / Priority**: High / P0
- **Verification Status**: Confirmed (static inspection of `reminder-server/worker.js`)
- **Evidence & Source Location**: `reminder-server/worker.js#L1795-L1796`, `reminder-server/worker.js#L1696-L1774`
- **Reproduction Steps**:
  1. Send `POST /ai/parse-task` with `Origin: <APP_ORIGIN>` and `{"text":"فردا جلسه"}` without an `Authorization` header.
- **Expected Behavior**: Endpoint requires a valid authenticated user/device token before invoking Gemini API.
- **Actual Behavior**: `handleAiParseTask` is called directly after only an `Origin` header check, which is trivially spoofed outside a browser.
- **Root Cause**: `handleAiParseTask` does not call `authenticateUser` or require a bearer token.
- **Proposed Remediation**: Require `authenticateUser` on `POST /ai/parse-task` and add per-user rate limiting.
- **Regression Test**: Add a test in `reminder-server/team.test.cjs` asserting `POST /ai/parse-task` without `Authorization` returns `401`.
- **Acceptance Criteria**: Unauthenticated requests to `/ai/parse-task` return `401`; authenticated requests succeed.

---

### SEC-002: Hardcoded fallback encryption/HMAC secret in Calendar sync
- **Category**: Security Finding
- **Severity / Priority**: High / P0
- **Verification Status**: Confirmed (static inspection of `reminder-server/worker.js`)
- **Evidence & Source Location**: `reminder-server/worker.js#L999-L1012`
- **Reproduction Steps**:
  1. Deploy or run `worker.js` without `CALENDAR_ENCRYPTION_KEY`, `GOOGLE_STATE_SECRET`, or `GOOGLE_CLIENT_SECRET`.
  2. `calendarSecretSource(env)` returns `'chika-dev-calendar-secret'`.
- **Expected Behavior**: Fail closed (return 503/throw configuration error) if encryption/signing secrets are missing.
- **Actual Behavior**: Silently uses the hardcoded `'chika-dev-calendar-secret'` string for AES-GCM token encryption and HMAC OAuth state signing.
- **Root Cause**: Fallback literal string in `calendarSecretSource(env)`.
- **Proposed Remediation**: Remove the hardcoded fallback and fail closed when required secrets are unset.
- **Regression Test**: Add a test in `reminder-server/calendar-sync.test.cjs` verifying missing secret configuration fails closed.
- **Acceptance Criteria**: No hardcoded cryptographic fallback exists; missing secret returns `503` or throws at startup.

---

### SEC-003: Open registration & unthrottled recovery code endpoint
- **Category**: Security Finding
- **Severity / Priority**: Medium / P1
- **Verification Status**: Confirmed (static inspection of `reminder-server/worker.js`)
- **Evidence & Source Location**: `reminder-server/worker.js#L221-L261`
- **Reproduction Steps**:
  1. Send `POST /team/auth` with `{"displayName":"test"}` to create arbitrary accounts.
  2. Send repeated `POST /team/auth` requests with `{"recoveryCode":"KRN-..."}`.
- **Expected Behavior**: For Private Edition, registration is invite-only and recovery/pairing attempts are rate-limited.
- **Actual Behavior**: Anyone can register unlimited users, and `recoveryCode` lookups have no rate limiting.
- **Root Cause**: Public multi-tenant registration design without invite gating or rate limiting.
- **Proposed Remediation**: Gate registration behind workspace invite/pairing tokens and add rate limiting on auth/recovery endpoints.
- **Regression Test**: Add auth rate-limit and invite-gating tests in `reminder-server/team.test.cjs`.
- **Acceptance Criteria**: Uninvited registration is rejected (`403`); excessive recovery attempts are throttled (`429`).

---

### BUG-001: `reminder-server/server.js` rejects non-FCM push endpoints
- **Category**: Bug
- **Severity / Priority**: Medium / P1
- **Verification Status**: Confirmed (static inspection of `reminder-server/server.js`)
- **Evidence & Source Location**: `reminder-server/server.js#L22-L30`
- **Reproduction Steps**:
  1. Send `PUT /schedule` to `server.js` with an Apple Web Push (`https://web.push.apple.com/...`) or Mozilla Push subscription.
- **Expected Behavior**: Standard HTTPS push endpoints (FCM, Apple Web Push, Mozilla) are accepted, matching `worker.js`.
- **Actual Behavior**: `validSubscription` checks `endpoint.origin === 'https://fcm.googleapis.com'`, returning `400` for Safari/iOS and Firefox.
- **Root Cause**: Legacy origin allowlist in `server.js` was not updated when `worker.js` added Apple Web Push support.
- **Proposed Remediation**: Align `validSubscription` in `server.js` with `worker.js` to allow standard HTTPS push endpoints.
- **Regression Test**: Add a Node.js test verifying Apple/Mozilla push endpoints are accepted.
- **Acceptance Criteria**: `PUT /schedule` accepts FCM, Apple Web Push, and Mozilla endpoints.

---

### BUG-002: Service Worker offline fallback serves `index.html` for all failed same-origin GETs
- **Category**: Bug
- **Severity / Priority**: Low / P2
- **Verification Status**: Confirmed (static inspection of `sw.js`)
- **Evidence & Source Location**: `sw.js#L9-L20`
- **Reproduction Steps**:
  1. Go offline and trigger a same-origin `GET` request to a non-HTML path (e.g., `/api/...` or an uncached asset) that is not in `caches`.
- **Expected Behavior**: Navigation requests (`request.mode === 'navigate'`) fall back to `./index.html`; API/asset requests return network error or `503` JSON.
- **Actual Behavior**: `caches.match(e.request).then(r => r || caches.match('./index.html'))` returns `index.html` for any uncached same-origin GET.
- **Root Cause**: Missing `e.request.mode === 'navigate'` check on the `./index.html` fallback.
- **Proposed Remediation**: Restrict `./index.html` fallback to navigation requests and bypass `/api/` or `/team/` routes in `sw.js`.
- **Regression Test**: Add a unit/SW test verifying non-navigation requests do not fall back to `index.html`.
- **Acceptance Criteria**: Offline navigation loads `index.html`; offline API/asset requests fail cleanly without returning HTML.

---

### ARCH-001: Hardcoded upstream Cloudflare Worker URL in frontend
- **Category**: Architectural Limitation
- **Severity / Priority**: High / P0
- **Verification Status**: Confirmed (static inspection of `team.js` and `views.js`)
- **Evidence & Source Location**: `team.js#L3`, `views.js#L2847`
- **Reproduction Steps**:
  1. Host Karnama on a self-hosted domain.
  2. Frontend still sends all team, push, calendar, and AI requests to `https://karnama-reminders.hosseini-hsa.workers.dev`.
- **Expected Behavior**: Frontend resolves the backend URL from configuration or same-origin `/api` for self-hosted deployments.
- **Actual Behavior**: `TEAM_SERVICE_URL` and `REMINDER_SERVICE_URL` are hardcoded to `https://karnama-reminders.hosseini-hsa.workers.dev`.
- **Root Cause**: Upstream GitHub Pages + Cloudflare Worker split-origin deployment model.
- **Proposed Remediation**: Centralize backend URL configuration (defaulting to same-origin or configurable endpoint).
- **Regression Test**: Verify frontend uses configured/same-origin URL in `team-sync.test.js`.
- **Acceptance Criteria**: Self-hosted instance communicates exclusively with its own backend.

---

### ARCH-002: Standalone Node.js server (`server.js`) lacks Team, Auth, Calendar, and AI routes
- **Category**: Architectural Limitation
- **Severity / Priority**: High / P0
- **Verification Status**: Confirmed (static inspection of `reminder-server/server.js` vs `reminder-server/worker.js`)
- **Evidence & Source Location**: `reminder-server/server.js#L41-L78`
- **Reproduction Steps**:
  1. Start `node reminder-server/server.js` and request `/team/auth`, `/calendar/status`, or `/ai/parse-task`.
- **Expected Behavior**: Self-hosted Node.js + SQLite backend serves all application APIs.
- **Actual Behavior**: `server.js` only handles `/key` and `/schedule` and returns `404` for all other routes.
- **Root Cause**: Full backend was implemented in Cloudflare Worker (`worker.js`) using D1 and Durable Objects.
- **Proposed Remediation**: Port `worker.js` routes and `schema.sql` to a unified Node.js + SQLite server.
- **Regression Test**: Run `team.test.cjs` and `calendar-sync.test.cjs` against the Node.js server.
- **Acceptance Criteria**: All API routes run on Node.js + SQLite without Cloudflare dependencies.

---

### ARCH-003: SQLite schema lacks foreign key constraints
- **Category**: Architectural Limitation
- **Severity / Priority**: Medium / P1
- **Verification Status**: Confirmed (static inspection of `reminder-server/schema.sql`)
- **Evidence & Source Location**: `reminder-server/schema.sql#L1-L107`
- **Reproduction Steps**:
  1. Inspect `schema.sql` for `REFERENCES` or `FOREIGN KEY` clauses.
- **Expected Behavior**: Relational tables enforce referential integrity with `FOREIGN KEY` constraints and `PRAGMA foreign_keys = ON`.
- **Actual Behavior**: No foreign keys are defined; orphaned rows are possible if deletions occur outside application logic.
- **Root Cause**: D1/SQLite schema omitted `REFERENCES` clauses.
- **Proposed Remediation**: Add `FOREIGN KEY` constraints and enable `PRAGMA foreign_keys = ON` in the Node.js SQLite connection.
- **Regression Test**: Add schema integrity test in `reminder-server/`.
- **Acceptance Criteria**: Invalid foreign key inserts fail; cascade/cleanup behavior is enforced.

---

### FEAT-001: Single private workspace & invite-only membership
- **Category**: Feature Request (Private Edition)
- **Severity / Priority**: High / P1
- **Verification Status**: Confirmed (gap vs Target Architecture)
- **Evidence & Source Location**: `reminder-server/worker.js#L221-L261`, `reminder-server/worker.js#L356-L374`
- **Proposed Remediation**: Restrict workspace to a single private instance with admin-issued invite codes.
- **Acceptance Criteria**: New users can only join via valid invite; open workspace creation is disabled.

---

### FEAT-002: Device pairing authentication
- **Category**: Feature Request (Private Edition)
- **Severity / Priority**: High / P1
- **Verification Status**: Confirmed (gap vs Target Architecture)
- **Evidence & Source Location**: `reminder-server/worker.js#L229-L239`
- **Proposed Remediation**: Replace/augment static recovery codes with short-lived, single-use device pairing codes.
- **Acceptance Criteria**: Second devices pair via expiring single-use code; device tokens can be listed and revoked.

## Phase 1.1-R verified remediation, 2026-12-17
- API-001: Node /team/me and delegation response schema mismatched UI; corrected, real HTTP/SQLite regression.
- DATA-002: Node multi-recipient/batch unsupported; transactional insert/response record and sender-only mutations corrected; frontend ambiguous-response retry survives reload.
- CAL-001: Node Calendar returned successful zero-sync without provider call; implemented optional real OAuth/provider upsert and error propagation.
- CAL-002: Worker created calendar events without explicit popup alarm; timed pending events now specify 15/5-minute alarms on both adapters. Google Tasks's public API cannot represent precise due time.
- PUSH-001: same-origin reminders disabled and cache mismatched; fixed, persistent two-stage scheduler tested with fake clock/sender.
- OPS-001: restoring live SQLite deleted WAL/SHM; now refuses sidecars, preserves target before verification.
- OPS-002: Nginx SPA fallback returned HTML for private/missing paths; root serves index, nonexistent files return 404 in isolated Docker smoke.
- TEST-001: wall-clock-dependent advisor test failed at night; fixed the test clock, decision engine unchanged.
- Deferred: SEC-003/FEAT-001/FEAT-002 legacy registration/recovery/pairing; personal deletion/sync tombstones;
  live Google OAuth, actual push on devices, durable retry/outbox for provider outages, recurrence edge cases,
  cross-tab concurrent client intent and public deployment review.
