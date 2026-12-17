# Phase 0D.1 Remediation Report

- **Date**: 2026-12-15
- **Branch**: `private/stabilization`
- **Baseline Commit**: `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`

## Test Results
- **Node.js + Phase 0D.1 Regression**: **105 / 105 passed** (exit 0, ~2.16s, Node.js `v22.23.5`).
- **Playwright E2E Suite** (Docker `mcr.microsoft.com/playwright/python:v1.56.0-noble`, Playwright `1.56.0`, Chromium): **8 / 8 passed** (exit 0, ~47s).

## Remediated Issues

### SEC-001: Secure `POST /ai/parse-task`
- **Status**: Resolved
- **Changed Files**: `reminder-server/worker.js`, `reminder-server/team.test.cjs`
- **Remediation**: Added `authenticateTeamUser(request, db)` check (`401` on missing/invalid token) and bounded per-user rate limiting (`checkAiRateLimit`, `429` after 20 req/min) before any Gemini API call.

### SEC-002: Calendar Secret Management
- **Status**: Resolved
- **Changed Files**: `reminder-server/worker.js`, `docs/stabilization/repro/phase0d1-regression.test.mjs`
- **Remediation**: Removed hardcoded `'chika-dev-calendar-secret'` fallback from `calendarSecretSource(env)`. Missing secrets now throw `calendar_secret_missing` (failing closed).

### BUG-002 & SEC-004: Service Worker Safety
- **Status**: Resolved
- **Changed Files**: `sw.js`, `docs/stabilization/repro/phase0d1-regression.test.mjs`
- **Remediation**: Restricted `./index.html` offline fallback to `e.request.mode === 'navigate'`, bypassed `/api/`, `/team/`, `/calendar/`, `/ai/`, `/schedule`, `/key`, and `Authorization` requests in `fetch`, and scoped cache cleanup to `karnama-*` caches.

### ARCH-001: Centralized Backend Configuration
- **Status**: Resolved
- **Changed Files**: `core.js`, `team.js`, `views.js`, `docs/stabilization/repro/phase0d1-regression.test.mjs`
- **Remediation**: Added `resolveKarnamaApiBase()` in `core.js` with URL/path validation, defaulting to same-origin `''` on self-hosted hosts and preserving `workers.dev` only on `hosseinihsa-dev.github.io` or when explicitly configured.
