# Stabilization Baseline

- **Repository**: `/home/abolfazl/workSpace/devSpace/karnama`
- **Branch**: `private/stabilization`
- **Baseline Commit**: `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`
- **Upstream**: `https://github.com/hosseinihsa-dev/karnama`
- **Working Tree**: Clean at audit start

## Runtime Environment Observed

- **Node.js**: `v22.23.5` (Note: `reminder-server/package.json` specifies `"node": ">=24"`; `node:sqlite` emits `ExperimentalWarning` on v22.23.5)
- **Python**: `3.13.5`
- **Playwright**: Not installed (`ModuleNotFoundError: No module named 'playwright'`)

## Key Source Inventory

- **Frontend (vanilla JS PWA)**: `index.html`, `core.js` (1,210 lines), `views.js` (2,995 lines), `team.js` (949 lines), `decision.js` (187 lines), `memory.js` (108 lines), `behavior.js` (76 lines), `study.js` (159 lines), `graph.js` (59 lines), `clarify.js` (70 lines), `sw.js` (123 lines).
- **Backend**:
  - `reminder-server/worker.js` (1,893 lines) — Cloudflare Worker + Durable Objects + D1 (Team, Auth, Push, Calendar Sync, Gemini AI).
  - `reminder-server/server.js` (120 lines) — Standalone Node.js HTTP server (`node:sqlite`, `web-push`) supporting only `/key` and `/schedule`.
  - `reminder-server/schema.sql`, `migration-v2.sql`, `migration-v3.sql` — SQLite/D1 schema.
