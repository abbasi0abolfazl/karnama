# Karnama Private Edition Roadmap

## Phase 0: Repository Audit & Stabilization (Current)
- Verify baseline (`1a5049aaa97dce688757c54b6e0d65409ffe0cb8` on `private/stabilization`).
- Run isolated Node.js test suite (102/102 passing) and document Playwright E2E blocker.
- Establish `BUG_BACKLOG.md` and architecture documentation.

## Phase 1: Security & Configuration Hardening
- Require authentication and rate limiting on `POST /ai/parse-task` (`SEC-001`).
- Remove hardcoded `'chika-dev-calendar-secret'` fallback (`SEC-002`).
- Externalize `TEAM_SERVICE_URL` / `REMINDER_SERVICE_URL` in `team.js` and `views.js` (`ARCH-001`).
- Fix `sw.js` offline fallback for non-navigation requests (`BUG-002`).

## Phase 2: Unified Node.js + SQLite Backend
- Port `worker.js` routes to `reminder-server/server.js` with `node:sqlite` and `PRAGMA foreign_keys = ON` (`ARCH-002`, `ARCH-003`).
- Align `validSubscription` in `server.js` to support FCM, Apple Web Push, and Mozilla (`BUG-001`).
- Add `/health` endpoint and structured logging.

## Phase 3: Private Edition Auth & Membership
- Implement single private workspace mode and invite-only registration (`SEC-003`, `FEAT-001`).
- Implement expiring single-use device pairing codes and token revocation (`FEAT-002`).

## Phase 4: Verification & Deployment Readiness
- Install Playwright + Chromium and run all 8 E2E tests.
- Add deployment documentation and environment variable validation.
