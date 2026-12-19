# Karnama V5 Self-Hosted — Final Release Candidate Closure Report

## Executive Verdict

**`READY FOR PRIVATE STAGING DEPLOYMENT`**

*(Automated tests, security audits, Docker validation, and 11-entity backup/restore gates all passed on the production Node.js 24 runtime. Real daily-use trial follows private staging deployment.)*

---

## 1. Release Identity & Git Verification

- **Branch:** `private/v5-release-stabilization`
- **Recovery Tag:** `phase3-1-recovery-base` (`d70babd`)
- **Release Candidate Tag (local):** `v5.0.0-rc.1`
- **Untouched Branches:** `main` (`d81cf598ee704f8e64e588a5b291c88aa61ba458`), `upstream/main` (`690595db8b3c9169f5617d9439f1608c1255288a`)
- **Additional RC Closure Fix Applied:** Resolved Scenario C (Delete vs. Update) tombstone resurrection bug in `reminder-server/src/v5.js` (stale sync updates to soft-deleted tasks, blocks, habits, and projects are now ignored unless explicit `restore: true` is sent by an authorized owner/creator; `v5-app.js` sets `restore: true` on intentional Undo).

---

## 2. Production Runtime Test Inventory (Node.js `v24.24.0` + Chromium `156.0.8078.4`)

| Suite / Command | Runtime | Pass | Fail | Skip | Duration | Notes |
|---|---|---:|---:|---:|---:|---|
| `node --test ./*.test.js ./reminder-server/*.test.cjs` | Node `v24.24.0` (Docker `node:24-slim`) | **103** | 0 | 0 | 2.09s | Core parser, decision engine, graph, study, legacy UI, worker contract |
| `node --test reminder-server/tests/*.test.mjs` | Node `v24.24.0` (Docker `node:24-slim`) | **23** | 0 | 0 | 0.65s | Phase 1.1, 1.1-R, Phase 2, Phase 3 V5, Phase 3.1 Security/Proxy, RC Sync Conflicts (A/B/C/E) |
| `node --test docs/stabilization/repro/phase0d1-regression.test.mjs` | Node `v24.24.0` (Docker `node:24-slim`) | **3** | 0 | 0 | 0.09s | `SEC-002`, `BUG-002/SEC-004`, `ARCH-001` (`resolveKarnamaApiBase`) |
| `python phase3-e2e.test.py` | Python 3.11.16 + Playwright Chromium | **17** | 0 | 0 | 9.34s | Bootstrap, no demo data, 360..1920 widths, task sync & reload |
| `python phase3-1-browser.test.py` | Python 3.11.16 + Playwright Chromium | **19** | 0 | 0 | 32.55s | XSS prevention, durable deletions (task/block/habit), concurrent sync, cross-account isolation + offline recovery, `core.js` parser, dynamic Jalali calendar + leap years, multi-workspace, Settings, 360..1920, 0 console errors |

**Total Automated Tests:** **165 / 165 PASS (0 fail, 0 skip)**.

*(Legacy root `*.test.py` suites — `advisor-card-chips.test.py`, `advisor-date-only.test.py`, `project-assignment.test.py`, `project-task-dates.test.py`, `shared-menu.test.py`, `storage-failure.test.py`, `task-sheet-actions.test.py`, `weekly-series.test.py` — target the legacy `/legacy` `index.html` DOM and are retained intact; equivalent V5 behavioral coverage lives in `phase3-e2e.test.py` and `phase3-1-browser.test.py`.)*

---

## 3. Synchronization Conflict Matrix (Scenarios A–G)

| Scenario | Behavior Verified | Evidence | Status |
|---|---|---|---|
| **A — Different Fields** | Granular `PATCH /api/v5/tasks/:id` preserves untouched fields (`title` vs `due` vs `notes`) | `rc-sync-conflicts.test.mjs` | **PASSED** |
| **B — Same Field** | Deterministic server-order LWW + `staleBaseVersion: true` reported | `rc-sync-conflicts.test.mjs` | **PASSED** |
| **C — Delete vs Update** | **Tombstone wins**: stale Device B updates never resurrect soft-deleted tasks/blocks/habits/projects; explicit `restore: true` works for authorized Undo | `rc-sync-conflicts.test.mjs` | **PASSED** |
| **D — Delayed ACK** | `localChangeSeq` prevents in-flight sync response from overwriting newer local edits; follow-up sync automatically pushes them | `phase3-1-browser.test.py` | **PASSED** |
| **E — Interrupted Response** | Retried `POST /api/v5/tasks` (`Idempotency-Key`) and `POST /api/v5/sync` create zero duplicates and keep version unchanged | `rc-sync-conflicts.test.mjs` | **PASSED** |
| **F — Account Switch** | Identity-scoped `karnama-v5:<origin>:<userId>:*` cache + `authEpoch` + abort isolate User A's offline data from User B and recover A's pending changes on A's re-login | `phase3-1-browser.test.py` | **PASSED** |
| **G — Browser Reload** | Pending local mutations and `PENDING_DELETED` tombstones persist across reload and sync cleanly | `phase3-1-browser.test.py` | **PASSED** |

---

## 4. Approved V5 Design Reference & Checksums

- Raw `Karnama-v5-FROZEN.html` is **not present** in the repository; visual/behavioral fidelity was verified against:
  - `docs/design-freeze.md` (`main @ d81cf59`): SHA-256 `88450e67b3ee4d0420b0cd08127e332ae9e5b2fd96c50bcc5830864553f7577c`
  - Original Phase 3 `v5.html` (`d70babd`): SHA-256 `b1bbbfdf8bf14b2de6588163422f9b41fc1cfc7a680f8893e81b4fb006a4d9f2`
  - Final `v5.html`: SHA-256 `d63720a1579f1052b92fcbc2a861a53f10afc35b17b7afec1cc43fc02f0b4d0b`
  - Final `v5-app.js`: SHA-256 `4e537dad80946ce4eaa92215330b846fdabc4683a7da8fee18ab0d58a5b33a95`
- **Design Fidelity Gate:** `PARTIALLY VERIFIED` against raw `Karnama-v5-FROZEN.html` (unavailable in repo), `PASSED` against `docs/design-freeze.md` and the Phase 3 V5 prototype across all 7 widths (`360, 390, 430, 768, 1024, 1366, 1920`).

---

## 5. Docker Production Runtime & 11-Entity Backup/Restore Evidence

- **Container Runtime:** `node:24-slim` (`v24.24.0`), non-root `uid=1000(node) gid=1000(node)`, backend internal-only (`8080/tcp`), web bound to `127.0.0.1:8080->80/tcp`, both healthchecks `healthy`, **zero** Google/Gemini/VAPID credentials configured.
- **11-Entity Complete Backup & Isolated Restore:**
  - Seeded & backed up via `scripts/backup.sh`, restored via `scripts/restore.sh` into a separate isolated Node 24 backend container:
  - `PRAGMA integrity_check`: **`ok`**, `PRAGMA foreign_key_check`: **`0` errors**
  - Verified row counts: `users: 2`, `workspaces: 3`, `workspace_teams: 1`, `projects: 7`, `tasks: 2`, `private_plans: 3`, `time_blocks: 1`, `task_block_links: 1`, `habits: 1`, `habit_entries: 1`, `task_history: 3` (plus 4 due reminders verified on `/api/v5/reminders/due`).
  - Application-level HTTP retrieval on isolated restored instance: User A retrieved all entities (`habitVal: 4`); User B retrieved accepted assignment (`inbox: false`, `bNote: "Member private plan"`) with `seesOwnerPersonal: false`.

---

## 6. Release Gate Summary

| Gate | Status |
|---|---|
| Final Commit & Git Integrity (`main`/`upstream` untouched, no secrets) | **PASSED** |
| Production Runtime Node.js 24 Test Suite (129/129 Node + 36/36 Browser) | **PASSED** |
| Final Security Review (XSS, CSP, Cache Isolation, Authz, Proxy Rate Limits) | **PASSED** |
| Synchronization Conflict Closure (Scenarios A–G, Tombstone-Wins) | **PASSED** |
| Real Docker Compose Build, Non-Root, Headers, Persistence | **PASSED** |
| Complete 11-Entity Backup & Isolated Restore | **PASSED** |
| Optional Integration Independence (No Google/Gemini/Cloudflare/GH Pages) | **PASSED** |
| Private Staging Runbook & Rollback Docs (`docs/deployment/debian-staging-runbook.md`) | **PASSED** |
| Approved V5 Design Reference (vs `docs/design-freeze.md` + `d70babd:v5.html`; raw `Karnama-v5-FROZEN.html` unavailable) | **NOT VERIFIED** (raw file) / **PASSED** (frozen spec) |
| Live Google OAuth / Gemini / Physical Web Push / Real iOS Safari Speech | **NOT VERIFIED** (optional) |
