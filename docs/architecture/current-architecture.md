# Current Architecture

## Overview

Karnama is a Persian-first, local-first task & decision-support PWA deployed as a static frontend on GitHub Pages paired with a Cloudflare Worker backend (`reminder-server/worker.js`).

## Components

- **Frontend (Static PWA)**:
  - Vanilla JavaScript modules (`core.js`, `decision.js`, `memory.js`, `behavior.js`, `study.js`, `graph.js`, `clarify.js`, `team.js`, `views.js`).
  - Persists tasks, projects, learning weights, and team state in `localStorage`.
  - Offline caching and Web Push notification handling via `sw.js` (`karnama-v114`).
  - Voice capture via browser `SpeechRecognition` / `webkitSpeechRecognition`.
- **Backend (Cloudflare Worker + D1 + Durable Objects)**:
  - `reminder-server/worker.js`: Handles `/team/*`, `/calendar/*`, `/ai/parse-task`, `/key`, and `/schedule`.
  - D1 SQLite (`schema.sql`): Stores users, tokens, push devices, teams, team projects, delegated tasks, and Google Calendar connections/event maps.
  - Durable Objects (`ReminderDevice`): Schedules and dispatches Web Push alarms for personal tasks.
- **Legacy Standalone Server (`reminder-server/server.js`)**:
  - Minimal Node.js HTTP + `node:sqlite` server implementing only `/key` and `/schedule`.
