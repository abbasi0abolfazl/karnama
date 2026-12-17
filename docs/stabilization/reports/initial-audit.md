# Initial Repository Audit Report

- **Date**: 2026-12-15
- **Branch**: `private/stabilization`
- **Baseline Commit**: `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`
- **Scope**: Full codebase & security audit prior to Karnama Private Edition.

## Test Execution Summary

- **Node.js Suite**: **102 / 102 passed** (`node --test ./*.test.js ./reminder-server/*.test.cjs`, 2.22s).
- **Python Playwright Suite**: **Blocked (0 / 8 run)** — `playwright` is not installed in the Python environment.

## Key Findings

1. **Security (P0)**: `POST /ai/parse-task` in `reminder-server/worker.js` is unauthenticated, exposing `GEMINI_API_KEY` quota to any client spoofing `Origin`.
2. **Security (P0)**: `calendarSecretSource(env)` in `reminder-server/worker.js` falls back to a hardcoded string `'chika-dev-calendar-secret'` if env secrets are unset.
3. **Security (P1)**: `POST /team/auth` allows open registration and has no rate limiting on `recoveryCode` attempts.
4. **Architecture (P0)**: `team.js` and `views.js` hardcode `https://karnama-reminders.hosseini-hsa.workers.dev`.
5. **Architecture (P0)**: `reminder-server/server.js` only implements `/key` and `/schedule`; all team, calendar, and AI logic lives in Cloudflare Worker (`worker.js`).
6. **Bug (P1)**: `reminder-server/server.js` rejects non-FCM push endpoints (e.g., Apple Web Push).
7. **Bug (P2)**: `sw.js` falls back to `index.html` for all failed same-origin GETs, not just navigation requests.

## Recommended Stabilization Priorities

1. **P0 — Security & Config**: Authenticate `/ai/parse-task`, remove hardcoded `'chika-dev-calendar-secret'` fallback, and externalize backend URLs in `team.js` and `views.js`.
2. **P0 — Backend Consolidation**: Port `worker.js` routes to the self-hosted Node.js + SQLite server (`reminder-server/server.js`) with `PRAGMA foreign_keys = ON`.
3. **P1 — Auth & E2E**: Implement invite-only registration, device pairing, rate limiting, and install Playwright to unblock the 8 Chromium E2E tests.
