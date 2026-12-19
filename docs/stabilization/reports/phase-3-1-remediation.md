# Phase 3.1 — Security, Synchronization, Regression Repair & Release Stabilization

- **Verdict:** `READY FOR SELF-HOSTED RELEASE REVIEW`
- **Branch:** `private/v5-release-stabilization`
- **Recovery Tag:** `phase3-1-recovery-base` (`d70babd`)
- **Reviewed Baseline:** `d70babd` (`origin/private/v5-selfhost-integration`)
- **Upstream Cutoff (verified 2026-12-19):**
  - Fork `origin/main`: `d81cf598ee704f8e64e588a5b291c88aa61ba458`
  - Upstream `hosseinihsa-dev/karnama` `main`: `690595db8b3c9169f5617d9439f1608c1255288a`

## 1. Original Findings Resolution Matrix

| ID | Severity | Defect | Fix Summary | Regression Test | Status |
|---|---|---|---|---|---|
| P3-01 | Critical | Stored XSS via `workspace.color`, `project.color`, `v5:` IDs, and unescaped `v5.html` attributes | Strict `HEX_COLOR_RE` + `SAFE_V5_ID_RE` / `SAFE_CLIENT_ID_RE` validation in `v5.js`; `safeColor()` sanitization for legacy DB rows; `esc()` + `safeColor()` across all `v5-app.js` templates; externalized `v5-app.js` with strict CSP `script-src 'self'`. | `phase3-1-stabilization.test.mjs` (A1) + `phase3-1-browser.test.py` | **RESOLVED** |
| P3-02 | Critical | UI task/block/habit deletions silently resurrect on sync | Durable identity-scoped `PENDING_DELETED` queue in `v5-app.js`, sent in `POST /api/v5/sync` (`deleted`), subtracted only after HTTP 200 ACK; undo untracks/retracks safely. | `phase3-1-browser.test.py` (B1) | **RESOLVED** |
| P3-03 | High | Accepted / returned inbox tasks revert on sync | `v5.js:taskProjection` requires `row.assignment_status === 'pending'` for `inbox: true`; `v5-app.js` sets `assignmentStatus: 'accepted'` / `'clarification'` instead of splicing. | `phase3-1-stabilization.test.mjs` (C1) | **RESOLVED** |
| P3-04 | High | `core.js` deleted `resolveKarnamaApiBase()` (`ARCH-001` regression) | Restored `resolveKarnamaApiBase()` in `core.js`; integrated `core.js`'s `classify()` + `titleFrom()` parser into `v5.html` / `v5-app.js`. | `docs/stabilization/repro/phase0d1-regression.test.mjs` (3/3) + `phase3-1-browser.test.py` (D2) | **RESOLVED** |
| P3-05 | High | Hardcoded `آذر ۱۴۰۵` month calendar (`firstOff=-26`) | Implemented dynamic `jalaliParts` / `jalaliMonthInfo` with `ماه قبل` / `امروز` / `ماه بعد` navigation and leap-year accuracy. | `phase3-1-browser.test.py` (C2) | **RESOLVED** |
| P3-06 | High | Logout leaves `localStorage` intact (cross-account leak & upload) | Partitioned `localStorage` by `karnama-v5:<origin>:<userId>:*`; `resetInMemorySession()` wipes memory, aborts in-flight fetches, and bumps `authEpoch` while preserving departing user's pending changes under their own key. | `phase3-1-browser.test.py` (A2) | **RESOLVED** |
| P3-07 | Medium | Nginx missing security headers, CSP, and forwarded headers | Hardened `deploy/nginx.conf` with `server_tokens off`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `CSP` (`script-src 'self'`), `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`. | Live Docker `curl -sSI` check | **RESOLVED** |
| P3-08 | Medium | `/api/v5/sync` authz bypasses (personal teams, non-owner team/project edits) | Unified `teams_require_shared_workspace`, `canManageTeam`, and `canManageProject` checks in `v5.js`. | `phase3-1-stabilization.test.mjs` (A3) | **RESOLVED** |
| P3-09 | Medium | Concurrent local edits overwritten by in-flight sync response | Added monotonic `localChangeSeq` + `authEpoch` + `sentDeleted` tracking in `v5-app.js` and `staleBaseVersion` reporting in `v5.js`. | `phase3-1-browser.test.py` (B2) + `phase3-1-stabilization.test.mjs` (B2) | **RESOLVED** |
| P3-10 | Medium | Add-Task sheet only shows first shared workspace | Rendered all `DB.workspaces.filter(w => w.shared)` in `#picker-dest` and refreshed team/assignee/project pickers on workspace change. | `phase3-1-browser.test.py` (C3) + `phase3-1-stabilization.test.mjs` (C3) | **RESOLVED** |
| P3-11 | Medium | No rate limiting on `/workspace/bootstrap` and `/workspace/invitations/redeem` (and XFF leftmost bypass caught in independent re-review) | Added bounded per-IP rate limiting with `Retry-After` on bootstrap/invite/pair; `clientKey()` uses `X-Real-IP` / rightmost non-proxy `X-Forwarded-For` hop when `TRUST_PROXY=true`. | `phase3-1-stabilization.test.mjs` (E1 & E1-proxy) | **RESOLVED** |
| P3-12 | Medium | Prototype `<title>` leftover & Settings `#accountInfo` stuck on loading | Updated `<title>کارنامه</title>`; rendered live `CURRENT_USER` in `viewSettings()`. | `phase3-1-browser.test.py` (C4) | **RESOLVED** |
| P3-13 | Low | 1024px sidebar breakpoint & 11.5px mobile badge font | Adjusted media query to `max-width:1023px` and `.bottomnav .badge` to `12px`. | `phase3-1-browser.test.py` (responsive check) | **RESOLVED** |
| P3-14 | Low | SQLite write tx on reads & N+1 queries in `v5.js` | Added `ensurePersonalIfNeeded()`, `userNamesMap()`, `projectNamesForWorkspaces()`, hoisted `viewerTeamIds`. | `reminder-server/tests/*.test.mjs` | **RESOLVED** |
| P3-15 | Low | Root container execution, test files in image, missing `restart` & `web` healthcheck | `Dockerfile` runs as `USER node` with minimal runtime files; updated `.dockerignore` and `docker-compose.yml`. | Live Docker Compose validation | **RESOLVED** |
| P3-16 | Low | Unconditional `check("backend ready", True)` in `phase3-e2e.test.py` & truncated API doc | Replaced with real `ready` assertion; restored detailed `docs/architecture/api-compatibility.md`. | `phase3-e2e.test.py` | **RESOLVED** |

## 2. Test Evidence

**Runtime:** Linux · Node `v22.23.5` · Python `3.11.16` · Playwright Chromium Headless Shell `156.0.8078.4` · Docker `29.10.0` · Docker Compose `5.8.0`

- `node --test ./*.test.js ./reminder-server/*.test.cjs` → **103/103 PASS**
- `node --test reminder-server/tests/*.test.mjs` → **20/20 PASS** (incl. 6 new Phase 3.1 tests)
- `node --test docs/stabilization/repro/phase0d1-regression.test.mjs` → **3/3 PASS** (`ARCH-001` restored)
- `phase3-e2e.test.py` → **17/17 PASS**
- `phase3-1-browser.test.py` → **19/19 PASS** (zero console/page errors; widths `360..1920`, zero horizontal overflow)

## 3. Docker Compose & Backup/Restore Evidence

- Built & started cleanly with fresh `.env` from `.env.example` and **no** Google/Gemini/VAPID credentials.
- Backend container runs non-root (`uid=1000(node) gid=1000(node)`) with only production runtime files (`migrations/`, `node_modules/`, `package.json`, `package-lock.json`, `server.js`, `src/`).
- Nginx returns `Server: nginx` (version hidden) and full security headers including strict CSP (`script-src 'self'`) on `/` and `/api/v5/*` (plus `Cache-Control: no-store` on API responses).
- Persistence verified across `docker compose restart` and `docker compose down && docker compose up -d --wait`.
- `scripts/backup.sh` → `scripts/restore.sh` verified into isolated DB: `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check = 0`, row counts intact (`users: 1, workspaces: 2, tasks: 1`).

## 4. Remaining Limitations / NOT VERIFIED (Optional External Integrations)

- Live Google OAuth / Google Calendar API delivery: **NOT VERIFIED** (optional; disabled by default; mocked tests pass).
- Live Gemini API calls: **NOT VERIFIED** (optional; disabled by default; mocked tests pass).
- Physical-device Web Push delivery & real iOS Safari / `fa-IR` SpeechRecognition accuracy: **NOT VERIFIED** (headless Chromium environment).
- Pixel-by-pixel comparison against raw `Karnama-v5-FROZEN.html`: **NOT VERIFIED** (file not present in repo; verified against `v5.html` prototype baseline and `docs/design-freeze.md`).
