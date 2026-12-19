# Phase 4 — Staging Deployment & Operational Readiness Report

- **Final Readiness Verdict:** `READY FOR LOCAL DAILY-USE TRIAL ONLY`
  *(All core local Docker staging, Node.js 24, security, 8-user concurrent load, 2-device Playwright, PWA/SW, and timed backup/restore gates PASSED. Remote Debian VPS deployment is blocked only by unavailable remote server SSH credentials and owner-approved HTTPS domain.)*
- **Branch:** `private/v5-release-stabilization`
- **Previous RC Tag:** `v5.0.0-rc.1` (`c95cb92e0cf85ec218e6f03360104abca184bc11`) — preserved untouched
- **New RC Tag (Phase 4 PWA + frozen prototype + operational fixes):** `v5.0.0-rc.2` (local, unpublished)
- **Upstream Freeze Check (2026-12-19, read-only):**
  - Fork `origin/main`: `d81cf598ee704f8e64e588a5b291c88aa61ba458` (0 new commits)
  - Upstream `hosseinihsa-dev/karnama` `main`: `690595db8b3c9169f5617d9439f1608c1255288a` (0 new commits)

## Local Staging Rehearsal Environment
- **Host:** Linux x86_64 (`12` CPU cores, `14 GiB` RAM, `5.8 GiB` free disk, `Asia/Tehran` NTP-synced), Docker `29.10.0`, Compose `5.8.0`.
- **Containers:** `node:24-slim` (`v24.24.0`, non-root `uid=1000(node)`, internal-only port `8080`), `nginx:alpine` (`127.0.0.1:8080->80/tcp`, strict CSP `script-src 'self'`, `server_tokens off`, `client_body_buffer_size 128k`).
- **External APIs:** Google OAuth, Google Calendar, Gemini API, and VAPID all blank/disabled — core app operates 100% independently.

## Operational Readiness Improvements Added in Phase 4
1. **Preserved Approved V5 Prototype:** Located `Karnama-v5-Prototype (2).html`, verified free of personal/sensitive data, and preserved verbatim at `docs/design/Karnama-v5-FROZEN.html` (SHA-256 `626a5cbc948a1c310ed4d7444dae26a9a6f0f7102f86a29bdf0d8e82055dac3c`) alongside `docs/design/DESIGN_FREEZE.md`.
2. **V5 PWA & Service Worker Readiness:** Added `<link rel="manifest" href="/manifest.json">`, `<meta name="theme-color" content="#0B0C0F">`, and icon link to `v5.html`; updated `manifest.json` (`کارنامه`, `start_url: "./"`, `#0B0C0F`); registered `/sw.js` in `v5-app.js`; added `/v5.html` and `/v5-app.js` to `sw.js` public asset cache (keeping all API routes strictly uncached).
3. **Nginx Body Buffer Tuning:** Added `client_body_buffer_size 128k;` in `deploy/nginx.conf` to prevent sync payload temp-file buffering warnings observed during live staging.
