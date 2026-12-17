# Phase 0B & 0C Audit Report

- **Date**: 2026-12-15
- **Branch**: `private/stabilization`
- **Baseline Commit**: `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`

## 1. Environment Readiness
- **Node.js**: `v22.23.5` (local)
- **Playwright E2E**: Isolated Docker container `mcr.microsoft.com/playwright/python:v1.56.0-noble` (Python 3.12, Playwright 1.56.0, Chromium).

## 2. Actual Test Results
- **Node.js Suite** (`node --test ./*.test.js ./reminder-server/*.test.cjs`): **102 / 102 passed** (exit 0, ~2.22s).
- **Playwright E2E Suite** (all 8 `.test.py` files in Docker): **8 / 8 passed** (exit 0, ~46s).
- **Targeted Reproduction Suite** (`node --test docs/stabilization/repro/phase0bc-repro.test.mjs`): **6 / 6 passed** (exit 0, ~81ms).

## 3. Reproduced Defects & Findings
- `SEC-001` (P0): `POST /ai/parse-task` in `reminder-server/worker.js` is unauthenticated.
- `SEC-002` (P0): `calendarSecretSource(env)` in `reminder-server/worker.js` falls back to `'chika-dev-calendar-secret'` when all 3 env secrets are unset.
- `SEC-003` (P1): `POST /team/auth` in `reminder-server/worker.js` allows open registration and has no rate limiting on `recoveryCode`.
- `BUG-001` (P1): `validSubscription` in `reminder-server/server.js` rejects Apple Web Push endpoints.
- `BUG-002` (P2): `sw.js` offline fallback returns `./index.html` for non-navigation `GET` requests.
- `DATA-001` (P1): `POST /team/delegations` in `reminder-server/worker.js` lacks an idempotency key, so retries after lost responses create duplicate rows.

## 4. Remaining Blockers
- None for baseline test execution.

## 5. Prioritized Remediation Batches
1. **Batch 1 (P0 Security & Config)**: Authenticate `/ai/parse-task`, remove hardcoded `'chika-dev-calendar-secret'` fallback, externalize backend URLs in `team.js` and `views.js`.
2. **Batch 2 (P0/P1 Backend Consolidation)**: Port `worker.js` routes to Node.js + SQLite (`server.js`) with `PRAGMA foreign_keys = ON`, idempotency keys, and Apple/Mozilla push support.
3. **Batch 3 (P1 Auth & PWA)**: Implement invite-only registration, device pairing, rate limiting, and fix `sw.js` offline navigation fallback.
