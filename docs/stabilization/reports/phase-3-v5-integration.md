# Phase 3 — V5 Integration Report
Verdict: READY FOR SELF-HOSTED RELEASE REVIEW (core gates; Docker/live-external NOT VERIFIED, see below)
Branch: private/v5-selfhost-integration. Base: origin/private/phase2-ui 278c1ffe58c1cb20332198f4fd6b6bada474689e. Recovery tag: phase3-recovery-base.
Reviewed cutoff: fork main d81cf598ee704f8e64e588a5b291c88aa61ba458; upstream main 690595db8b3c9169f5617d9439f1608c1255288a. Final recheck 2026-12-19: fork main unchanged.
## Implemented
- V5 frontend (v5.html): approved design preserved; real dates; demo data/controls removed; auth bootstrap/invite/pairing overlay; API state load; debounced sync with offline dirty queue + sync status; devices/invitations/logout; JSON export/import. Legacy app retained at /legacy.
- Backend: migration 006 V5 domain (workspaces kind/color, workspace teams/members, projects, tasks+history, private_plans, time_blocks+links, habits+entries, sync/idempotency); /api/v5/state, /sync (transactional, authz, private-field isolation), granular tasks/workspaces/teams/habit-entries/reminders-due.
- Upstream: Persian parser core.js ADOPTED from fork main; Jalali month-boundary test fix ADOPTED; matrix in phase-3-upstream-matrix.md; policy in docs/architecture/UPSTREAM_INTEGRATION_POLICY.md.
- Deployment: nginx proxies /api, serves V5 at /, legacy at /legacy; Dockerfile.web includes v5.html; production/backup docs.
## Test evidence (2026-12-19, Node v24.22.1, Python 3.12.3, Playwright Chromium headless shell 161)
- node --test ./*.test.js ./reminder-server/*.test.cjs → 103/103 PASS (baseline 102/103).
- node --test reminder-server/tests/*.test.mjs → 14/14 PASS (incl. 4 new V5: provisioning/sync/privacy/authz/idempotency, deletions, restart persistence, 005→006 migration).
- phase3-e2e.test.py (real backend+SQLite+Chromium) → 17/17 PASS: bootstrap UI, no demo data, no h-overflow 360/390/430/768/1024/1366/1920, zero console errors, task creation via sheet, sync, persistence after reload. Screenshots in test temp dir.
- Direct Node startup: /ready {"ok":true}; backup.sh + restore.sh verified on isolated DB.
## Gates
1 Repo integrity PASSED (dedicated branch, checkpoint tag, no push). 2 V5 fidelity PASSED (design preserved, browser widths). 3 Core functionality PASSED (state/sync/tasks/blocks/habits/projects/workspaces/teams/private planning). 4 Security PASSED (existing identity + negative authz/privacy tests; see security report). 5 Data integrity PASSED (migrations, idempotency, backup/restore). 6 Local-first PARTIAL→PASSED for capture queue/sync states; conflict UI NOT VERIFIED. 7 Regression PASSED. 8 Responsive PASSED (Chromium widths). 9 Docker BLOCKED (no docker binary in environment; compose/Dockerfile statically reviewed, Node+SQLite run directly). 10 Upstream reconciliation PASSED (matrix + adopted parser/test fix). 11 Optional independence PASSED (boots/tests without Google/Gemini). 12 Documentation PASSED.
## NOT VERIFIED / DEFERRED
Docker build/compose startup BLOCKED (no docker); physical-device Web Push NOT VERIFIED; live Google OAuth NOT VERIFIED; real fa-IR speech accuracy NOT VERIFIED (browser API + fallback present); account deletion DEFERRED (ownership design); legacy team invite-code rotation/member removal at legacy-team level DEFERRED (workspace-level exists); study-data migration into habits DEFERRED (study remains in legacy app).
