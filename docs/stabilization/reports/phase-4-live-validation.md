# Phase 4 — Live Staging Validation Report

Executed against the live Docker Compose staging stack (`http://127.0.0.1:8080`, `node:24-slim` `v24.24.0`, `nginx:alpine` with strict CSP `script-src 'self'`, blank Google/Gemini/VAPID credentials).

| Area | Result | Evidence |
|---|---|---|
| Owner bootstrap + 7 invited members (8 users) | **PASSED** | `p4_load_bench.mjs`: 8 distinct authenticated sessions created cleanly |
| Device pairing (2 independent browser profiles) | **PASSED** | Desktop (`1440×900`) and Mobile (`390×844`) paired via 8-char codes under live Nginx CSP |
| PWA manifest & Service Worker | **PASSED** | `/manifest.json` valid (`کارنامه`, `rtl`, `standalone`, 3 icons); `/sw.js` active (`swActive: true`) |
| Cross-device task sync (Dev1 → Dev2) | **PASSED** | Task synced via `POST /api/v5/sync` (200) and persisted in SQLite (`کار چنددستگاهی فاز`); note: `فاز ۴` triggered bare-clock heuristic (logged as P3 in `phase-4-open-issues.md`) |
| Recurring time block (Sat / Mon / Wed) | **PASSED** | Saved `کلاس هفتگی ش-د-چ` with custom weekdays `[0, 2, 4]` |
| Weekly review metrics | **PASSED** | Rendered workload & habit adherence (`مرور هفتگی`, `پایبندی به عادت‌ها`) |
| 7 Responsive viewports (`360, 390, 430, 768, 1024, 1440, 1920`) | **PASSED** | `overflow=0` across all 7 widths; 0 console/CSP/page errors |
| Live Google Calendar OAuth | **NOT VERIFIED** | Optional; no owner OAuth credentials configured (mocked suite passes) |
| Live Gemini API | **NOT VERIFIED** | Optional; no `GEMINI_API_KEY` configured (core parser works without it) |
