# Karnama V5 Self-Hosted — Operations Guide

## Architecture Overview
- **Web / Edge (`web`):** `nginx:1.30.9-alpine` (pinned by tag + digest in `deploy/Dockerfile.web`) serving V5 (`/`), legacy (`/legacy`), static assets, PWA manifest (`/manifest.json`), and Service Worker (`/sw.js`), proxying `/api/*`, `/workspace/*`, `/team/*`, `/calendar/*`, `/ai/*`, `/health`, `/ready`, `/key`, `/schedule` to `backend:8080`. Bound to `127.0.0.1:8080` only.
- **Application (`backend`):** `node:24.24.0-slim` (pinned by tag + digest in `Dockerfile`), non-root `uid=1000(node)`, internal-only port `8080`, SQLite database in `/data/karnama.sqlite` (WAL mode + `PRAGMA foreign_keys = ON`).

## Day-2 Operational Checks
- **Liveness:** `curl -fsS http://127.0.0.1:8080/health` → `{"ok":true}`
- **Readiness (SQLite check):** `curl -fsS http://127.0.0.1:8080/ready` → `{"ok":true}`
- **Container health:** `docker compose ps` (both `backend` and `web` must show `(healthy)`)
- **Resource check:** `docker stats --no-stream` (expected idle: ~30 MiB total RAM, 0% CPU; under 8 concurrent users: ~45 MiB total RAM)
- **Logs:** `docker compose logs --tail=100 backend` and `docker compose logs --tail=100 web` (json-file rotation caps each service at 3 × 10 MB; resource limits: backend 512 MB / 1 CPU, web 256 MB / 0.5 CPU — see `docker-compose.yml`. Limit/logging changes apply when containers are recreated, e.g. `docker compose up -d`.)
- **Backups:** daily scheduled backup to `/var/backups/karnama` (keep 14) via `scripts/backup-scheduled.sh`; verify with `scripts/verify-backup.sh`. See [backup-and-recovery.md](backup-and-recovery.md).

## Security & Proxy Boundaries
- Never expose `backend:8080` directly. Always terminate TLS via a trusted reverse proxy (Caddy/Nginx) forwarding `X-Real-IP` and `X-Forwarded-Proto` to `127.0.0.1:8080`.
- `APP_ORIGIN` in `.env` must match the exact public HTTPS origin.
- Auth rate limiting protects `/workspace/bootstrap` (20/5m), `/workspace/invitations/redeem` (30/5m), and `/workspace/devices/pair/redeem` (100/5m) using `X-Real-IP` / rightmost non-proxy `X-Forwarded-For` hop when `TRUST_PROXY=true`.
- Legacy `/team/*` API is **disabled by default**: every `/team/*` route returns `403 legacy_team_disabled` and legacy bearer tokens are rejected everywhere. V5 never calls it (notifications use `/api/v5/notifications/*`). Set `LEGACY_TEAM_ENABLED=true` in `.env` only if `/legacy` clients must keep working — the old team invite codes are permanent and cannot be revoked, so treat enabling it as reopening that surface; the backend logs a warning at startup while it is on.
- Keep `.env` permissions `chmod 600 .env`; never commit `.env`, `.sqlite`, or backup files to Git.

## Optional Integrations
- **Web Push (VAPID):** Set ALL of `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` in `.env` and restart `backend`. Generate the pair once (`npx web-push generate-vapid-keys`), keep the same pair across deployments, and use a real contact for the subject (e.g. `mailto:you@example.com`). A partial trio fails loud: startup warning, `503` on `/key` and `/api/v5/notifications/key`, and «اعلان روی سرور پیکربندی نشده است» in Settings. Users enable per device in Settings (desktop Chrome, Android, installed iOS PWA); task reminders fire at the private reminder time, habit reminders daily, assignment pushes on create/reassign. Missed notifications send late within 2h, then drop with a log line. Works independently without Google or Gemini.
- **Google Calendar / Gemini:** Leave blank to disable cleanly. Core functionality has zero dependency on either.
