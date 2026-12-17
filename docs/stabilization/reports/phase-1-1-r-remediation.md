# Phase 1.1-R — Stabilization and Calendar Reminders
Date: 2026-12-17
Branch: private/stabilization
Baseline HEAD: 1a5049aaa97dce688757c54b6e0d65409ffe0cb8

## Decision
Local stabilization gate passed. **Not cleared for public deployment**. Existing uncommitted
Phases 0/1/1.1 changes preserved; no commit, push, merge or live deployment. No changes
to decision.js, memory.js, behavior.js or study.js and no visual redesign.

## Findings and remediation
- API-001: corrected Node team response shape and full task fields, names/project metadata,
  invite preview, owner-only member roles, sender/recipient restrictions, atomic project cleanup.
- DATA-002: single and multi-recipient delegation transaction includes idempotency record;
  retry after lost HTTP response returns same rows; frontend retains pending operation key
  through reload; same acknowledged payload can become a distinct task. Include-self local
  task uses operation identity, storage write is checked before committing in-memory state.
- CAL-001: removed success-only Calendar stub. Implemented optional Node OAuth, signed single-use
  state, exact configured callback origin, encrypted provider tokens, access refresh, connection
  status and revoke, real upsert, stable provider event ID, no deletion based on partial
  personal snapshot. Manual sync includes delegated tasks; server-side team mutations attempt
  best-effort reconciliation. Integration errors are surfaced, not reported as success.
- CAL-002: both Worker and Node event resource specify explicit popup alarms at 15 and 5
  minutes for timed pending tasks; completed single tasks disable reminders. Date-only
  tasks remain all-day and no arbitrary time is invented. Google Tasks API due is date-only
  so actual timed reminders remain Calendar Events, not Google Tasks objects.
- PUSH-001: repaired same-origin enablement, versioned public asset cache and independent
  push metadata cache, allowlisted providers/standard port, persistent 15/5 minute stages,
  send diagnostics and safe merge after in-flight schedule changes. Optional team push events
  use provider allowlist and stale subscriptions are cleaned.
- OPS-001: restore rejects WAL/SHM/journal sidecars and verifies scratch file before atomic
  replacement. Backup validates source/output and integrity. Stop service during restore.
- OPS-002: Nginx serves explicit public assets, root index and backend paths; missing/private
  paths are 404. Build context ignores local secrets and DB files.
- TEST-001: initial run reproduced wall-clock-dependent advisor test (106/107). Fixed fixture
  clock instead of modifying production decision rules.

## Evidence
- Node.js 24.24.0 (node:24-slim, network none, repository read-only): 112 passed, 0 failed,
  0 skipped ~2.33 s. Baseline prior to new regression additions was 107 tests.
- Python 3.12.3 / Playwright 1.56.0 Chromium (network none, repo read-only): 8 suites passed,
  0 failed, second run after final frontend modifications.
- Docker 26.1.5: actual backend and nginx images built, temporary internal Docker network
  with isolated tmpfs SQLite; / and /core.js and /ready returned 200; /team/me 401;
  /.env, /reminder-server/server.js, /docs/stabilization/README.md, /missing.js 404.
  First smoke revealed root 404; fixed exact root location and reran successfully.
- Tests used no production credentials, did not send real provider notifications nor change
  an actual Google account. Google transport injected, including lost provider response,
  OAuth state replay, failures, deduplication, completion, no snapshot deletion.
- git diff --check passed. Logs in logs/phase-1-1-r/.

## Remaining limitations / release gates
- SEC-003 and FEAT-001/002: invite-only registration, device pairing, recovery throttling
  and user management still Phase 2; do not expose publicly.
- No personal sync deletion tombstones. Calendar date-only tasks have no timed reminder.
  Google Tasks integration not implemented; actual Calendar/device notification settings and
  live OAuth not tested. OAuth requires configured Google client and two independent secrets
  >=32 characters. Existing remote calendar/event state and re-connect recovery across accounts
  need live validation. Disconnect leaves existing calendar events intact.
- Team and calendar external dispatch is best-effort, not a durable outbox; missed updates
  require reconciliation. Multi-process and cross-tab concurrency, recurrence instances,
  Google provider rate limits and post-disconnect calendar reuse need further tests.
- Restore requires operator to keep backend stopped throughout; no multi-process lock.
- The browser regression suites use local frontend files; real HTTP+SQLite backend is
  independently exercised. A browser-to-backend integrated user-flow test remains desirable.
- No Jev-like Decision Engine, local inference, login redesign, or personal multi-device sync.
