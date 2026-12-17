# Self-Host Architecture (Phase 1)

## Overview

Karnama Private Edition Phase 1 replaces the Cloudflare Worker + D1 + Durable Objects backend with a self-hosted **Node.js 24** HTTP server and **SQLite** (`node:sqlite`) database.

## Module Structure

- `reminder-server/src/config.js` — Environment configuration and validation.
- `reminder-server/src/db/database.js` — `DatabaseSync` connection with WAL mode, `PRAGMA foreign_keys = ON`, and versioned SQL migrations (`reminder-server/migrations/`).
- `reminder-server/src/reminders/scheduler.js` — Persistent SQLite-backed reminder scheduler (recovers pending reminders on startup) and allowlisted Web Push validation.
- `reminder-server/src/app.js` — Runtime-independent HTTP router for `/health`, `/ready`, `/key`, `/schedule`, `/ai/parse-task`, `/team/*`, and `/calendar/*`.
- `reminder-server/server.js` — Process entrypoint wiring config, database, HTTP server, and scheduler.
