# Karnama V5 Self-Hosted — Operations Guide

## Architecture Overview
- **Web / Edge (`web`):** `nginx:alpine` serving V5 (`/`), legacy (`/legacy`), static assets, PWA manifest (`/manifest.json`), and Service Worker (`/sw.js`), proxying `/api/*`, `/workspace/*`, `/team/*`, `/calendar/*`, `/ai/*`, `/health`, `/ready`, `/key`, `/schedule` to `backend:8080`. Bound to `127.0.0.1:8080` only.
- **Application (`backend`):** `node:24-slim` (`v24.24.0`), non-root `uid=1000(node)`, internal-only port `8080`, SQLite database in `/data/karnama.sqlite` (WAL mode + `PRAGMA foreign_keys = ON`).

## Day-2 Operational Checks
- **Liveness:** `curl -fsS http://127.0.0.1:8080/health` → `{"ok":true}`
- **Readiness (SQLite check):** `curl -fsS http://127.0.0.1:8080/ready` → `{"ok":true}`
- **Container health:** `docker compose ps` (both `backend` and `web` must show `(healthy)`)
- **Resource check:** `docker stats --no-stream` (expected idle: ~30 MiB total RAM, 0% CPU; under 8 concurrent users: ~45 MiB total RAM)
- **Logs:** `docker compose logs --tail=100 backend` and `docker compose logs --tail=100 web`

## Security & Proxy Boundaries
- Never expose `backend:8080` directly. Always terminate TLS via a trusted reverse proxy (Caddy/Nginx) forwarding `X-Real-IP` and `X-Forwarded-Proto` to `127.0.0.1:8080`.
- `APP_ORIGIN` in `.env` must match the exact public HTTPS origin.
- Auth rate limiting protects `/workspace/bootstrap` (20/5m), `/workspace/invitations/redeem` (30/5m), and `/workspace/devices/pair/redeem` (100/5m) using `X-Real-IP` / rightmost non-proxy `X-Forwarded-For` hop when `TRUST_PROXY=true`.
- Keep `.env` permissions `chmod 600 .env`; never commit `.env`, `.sqlite`, or backup files to Git.

## Optional Integrations
- **Web Push (VAPID):** Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` in `.env` and restart `backend`. Works independently without Google or Gemini.
- **Google Calendar / Gemini:** Leave blank to disable cleanly. Core functionality has zero dependency on either.
