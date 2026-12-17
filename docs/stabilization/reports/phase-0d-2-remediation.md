# Phase 0D.2 Final Stabilization & Data Integrity Report

- **Date**: 2026-12-15
- **Branch**: `private/stabilization`
- **Baseline Commit**: `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`

## Runtime & Test Results
- **Node.js `v24.24.0`** (Docker `node:24-slim`): **105 / 105 passed** (exit 0, ~2.17s)
- **Playwright `1.56.0`** (Docker `mcr.microsoft.com/playwright/python:v1.56.0-noble`, Python 3.12, Chromium): **8 / 8 passed** (exit 0, ~47s)

## Resolved, Partially Resolved, and Deferred Findings
- **Resolved**:
  - `SEC-001`: Authenticated `POST /ai/parse-task` with bounded per-user rate limiting.
  - `SEC-002`: Removed hardcoded `'chika-dev-calendar-secret'` fallback; fails closed.
  - `BUG-002` & `SEC-004`: `sw.js` bumped to `karnama-v115` with explicit `PUBLIC_ASSET_PATHS` allowlist, API bypass, and `navigate`-only `index.html` fallback.
  - `ARCH-001`: `resolveKarnamaApiBase()` in `core.js` rejects protocol-relative URLs, unsafe schemes, credentials, query strings, and fragments.
  - `DATA-001`: `idempotency_records` in `schema.sql` and `Idempotency-Key` / `idempotencyKey` handling in `worker.js` (`409` on payload mismatch, cached `201` on retry).
  - `BUG-001`: `validSubscription` in `reminder-server/server.js` now uses an explicit push provider allowlist (`fcm.googleapis.com`, `web.push.apple.com`, `updates.push.services.mozilla.com`, `*.notify.windows.com`).
- **Deferred to Phase 1+**:
  - `SEC-003` (invite-only registration & device pairing)
  - `ARCH-002` (full Worker-to-Node.js + SQLite migration)
  - `ARCH-003` (`PRAGMA foreign_keys = ON` + `REFERENCES` constraints)
  - `B2` (multi-device personal task sync tombstone deletion, deferred to Personal Sync).

## Stabilization Gate
**Satisfied** for Phase 0D.2: all 105 Node.js 24 tests and all 8 Playwright 1.56.0 Chromium suites pass.
