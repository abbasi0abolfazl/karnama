# Phase 1.1 Self-Host Completion & API Compatibility Report

- **Date**: 2026-12-15
- **Branch**: `private/stabilization`
- **Baseline Commit**: `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`

## Test Results
- **Node.js `v24.24.0`** (`node:24-slim`): **107 / 107 passed** (exit 0, ~2.39s), including `self-host.test.mjs` and `phase1-1.test.mjs`.
- **Playwright `1.56.0`** (`mcr.microsoft.com/playwright/python:v1.56.0-noble`, Python 3.12, Chromium): **8 / 8 passed** (exit 0).

## Completed in Phase 1.1
- **Full Frontend API Surface**: Implemented `/team/me`, `/team/invite/:code`, `/team/teams/:teamId/members/:userId`, `/team/teams/:teamId/projects*`, `/team/delegations/:id`, `/team/push`, `/calendar/connection`, `/calendar/sync`, and `/ai/parse-task` (with Gemini `fetchImpl` + validation) in `reminder-server/src/app.js`.
- **End-to-End Idempotency**: `createDelegation` in `team.js` now generates and sends `Idempotency-Key` headers.
- **Nginx & Docker Security**: Replaced `.:/usr/share/nginx/html:ro` with `deploy/Dockerfile.web` copying only explicit public PWA assets.
- **CORS & Same-Origin**: `app.js` accepts same-origin requests without `Origin` and validates `Origin` against `APP_ORIGIN` when present.
- **Backup & Restore**: `scripts/backup.sh` and `scripts/restore.sh` are executable, use `node:sqlite` (`VACUUM INTO`), and verify `PRAGMA integrity_check` and `PRAGMA foreign_key_check`.
