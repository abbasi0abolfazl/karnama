# Phase 3 — Baseline Audit (Phase 2 line)

Date: 2026-12-19 · Repo: `~/workspace/karnama-phase3` · Branch:
`private/v5-selfhost-integration` @ `278c1ff` (tracking
`origin/private/phase2-ui`, 0/0) · Documentation only; no code changed, no
branch switched, nothing committed.

Labels: **VERIFIED-BY-CODE** = read in source during this audit ·
**TEST-COVERED** = exercised by the suites below · **NOT VERIFIED** = not run
live in this audit (real devices, live Google/Gemini, iOS Safari, Docker
runtime). Claims from earlier phase reports are not repeated as fact unless
re-checked here.

## Branch topology

Merge-base of HEAD with both mains: `1a5049a` (v114, 2026-12-15 15:50 +0330).
Divergence counts are `git rev-list --left-right --count HEAD...<ref>`
(left = private-only, right = ref-only).

| Ref | Head | Date (+0330) | Subject | Merge-base w/ HEAD | Divergence |
|---|---|---|---|---|---|
| `private/v5-selfhost-integration` (HEAD) | `278c1ff` | 2026-12-17 15:45 | feat(workspace): complete phase 2 management UI | — | — |
| `origin/private/phase2-ui` | `278c1ff` | 2026-12-17 15:45 | (same) | `278c1ff` | 0 / 0 |
| `origin/main` (fork) | `d81cf59` | 2026-12-19 09:39 | Frozen V5 design (fork v121) | `1a5049a` | 3 / 7 |
| `upstream/main` | `690595d` | 2026-12-17 21:01 | Logout/devices/member removal/invite rotation (upstream v121) | `1a5049a` | 3 / 7 |
| `origin/private/stabilization` | `1a5049a` | 2026-12-15 15:50 | v114 | `1a5049a` | 3 / 0 |
| `origin/design/phase-2-5-handoff` | `9394831` | 2026-12-17 23:35 | Responsive Persian planning wireframes + transfer guide | `278c1ff` | 0 / 2 |
| `origin/pr/management-tab` | `54806a0` | 2026-12-17 15:14 | Management tab prototype | `1a5049a` | 3 / 5 |

Notes: private line = 3 commits over v114 (`88d3fd8` Phase 1.2/2 identity +
self-host, `2e2041b` management prototype, `278c1ff` management UI).
`pr/management-tab` is a parallel line (v115–v118 + prototype) superseded by
Phase 2 — do not merge. `design/phase-2-5-handoff` sits directly on HEAD
(+2 docs/WIP commits) and is the only branch that fast-forwards cleanly.
Both mains share v115–v120 SHAs and diverge only at their different v121s
(see `phase-3-upstream-matrix.md`).

## AGENTS.md rules (in force)

1. Never modify `upstream` or `main`; work on `private/*`; do not
   automatically commit, push, merge, or deploy.
2. Node suite: `node --test ./*.test.js ./reminder-server/*.test.cjs`;
   isolated environment, no production credentials.
3. Preserve decision engine (`decision.js`, `memory.js`, `behavior.js`,
   `study.js`) and UI/UX unless explicitly approved; no Jev-like models,
   fine-tuning, or local AI inference; Gemini optional and authenticated.
4. Stabilization docs in `docs/stabilization/`, architecture docs in
   `docs/architecture/`, roadmap in `docs/roadmap/PRIVATE_EDITION.md`.

Phase 3 owner constraints applied on top: approved V5 design is authority;
self-hosted Node 24 + SQLite; no mandatory Cloudflare/Google/Gemini/Pages.

## Backend inventory (VERIFIED-BY-CODE)

Runtime: Node ≥24 (`reminder-server/package.json` engines; `node:sqlite`
`DatabaseSync`), single dependency `web-push`. Entry `reminder-server/server.js`
(30 lines): config → DB+migrations → app → scheduler → HTTP server, graceful
SIGINT/SIGTERM. Docker: `node:24-slim`, `/data` volume, healthcheck on
`/ready`; compose adds nginx web service on `127.0.0.1:8080`.

| File | Lines | Role |
|---|---|---|
| `reminder-server/src/app.js` | 622 | All HTTP routes (below), CORS/origin gate, CSRF gate, AI parse, team/delegation API |
| `reminder-server/src/auth.js` | 359 | Bootstrap, invitations, sessions, pairing, device/member revoke, audit log |
| `reminder-server/src/calendar.js` | 418 | Optional Google Calendar OAuth + sync, AES-GCM token encryption, HMAC state |
| `reminder-server/src/team-contract.js` | 131 | Delegation formatting/validation, sender/recipient field rules |
| `reminder-server/src/reminders/scheduler.js` | 81 | Personal reminder schedule + dispatch, strict push-subscription validation |
| `reminder-server/src/reminders/team-push.js` | 27 | Team push fan-out, private-mode membership/device filtering |
| `reminder-server/src/db/database.js` | 30 | SQLite open (WAL, FK on, busy_timeout), ordered `00N_*.sql` migrations in transactions |
| `reminder-server/src/config.js` | 17 | Env config (port/bind/DB, origin, bootstrap secret, VAPID, Gemini, Google) |
| `reminder-server/worker.js` | 1948 | **Legacy Cloudflare Worker — not the self-host runtime** (see defects) |

Routes: `GET /health`, `GET /ready`; workspace identity
(`GET /workspace/status`, `POST /workspace/bootstrap`,
`POST /workspace/invitations[/redeem]`, `DELETE /workspace/invitations/:id`,
`POST /workspace/logout`, `GET /workspace/devices`,
`POST /workspace/devices/pair[/redeem]`, `DELETE /workspace/devices/:id`,
`GET /workspace/members`, `DELETE /workspace/members/:id`); optional calendar
(`/calendar/google/callback|start`, `/calendar/status|sync|connection`);
personal reminders (`GET /key`, `GET/PUT/DELETE /schedule`); optional AI
(`POST /ai/parse-task`); team API (`POST /team/auth` — disabled, see defects;
`GET /team/me`, `GET /team/invite/:code`, `POST/DELETE /team/push`,
`POST /team/teams`, `POST /team/join`,
`PATCH /team/teams/:id/members/:userId` lead-flag only,
`POST /team/teams/:id/projects`, `PATCH/DELETE …/projects/:id`,
`GET/POST /team/delegations`, `PATCH/DELETE /team/delegations/:id|batch/:id`
with idempotency keys).

### Migrations

Applied in filename order, recorded in `schema_migrations`:

| Migration | Contents |
|---|---|
| `001_initial.sql` (123) | users, user_tokens, push_devices, teams, team_members, team_projects, delegated_tasks, idempotency_records, personal_reminders, calendar_connections, calendar_event_map + indexes |
| `002_calendar_oauth.sql` (5) | calendar_oauth_states |
| `003_reminder_diagnostic.sql` (1) | `personal_reminders.diagnostic_json` |
| `004_phase2_identity.sql` (89) | workspaces, workspace_memberships, workspace_invitations, devices, auth_sessions, device_pairing_requests, security_audit_log |
| `005_device_push.sql` (2) | `push_devices.device_id` + index |

Legacy D1 artifacts also present and **not** used by the Node runtime:
`reminder-server/schema.sql`, `migration-v2.sql`, `migration-v3.sql`,
`wrangler.toml`, `worker.js` + its tests.

### Tests inventory

Root: 14 `*.test.js` (advisor-countdown, clear-tasks, decision, graph,
persian-schedule, planner-overlap, push-reminders, study-advisor, task-clock,
task-spaces, task-voice, team-nlp, team-sync, team-ui, weekly-series — 15
files incl. weekly-series) + 8 `*.test.py` (not in the Node gate).
Server: `reminder-server/{calendar-sync,team,worker}.test.cjs` +
`reminder-server/tests/{phase1-1,phase1r,phase2-identity,self-host}.test.mjs`.

### Baseline test results (provided for this audit)

- `node --test ./*.test.js ./reminder-server/*.test.cjs` → **103 tests,
  102 pass, 1 fail**: `team-ui` follow-up calendar day+3 cell missing at a
  Jalali month boundary — time-dependent, pre-existing on this baseline, not
  caused by Phase 3. Fork main `d81cf59` contains the fix (navigate to next
  month in the test); matrix classifies it ADOPT.
- `node --test reminder-server/tests/*.test.mjs` → **10/10 pass**
  (phase1-1, phase1r, phase2-identity, self-host).

## Verified functionality (code-inspected; test coverage as noted)

- **Workspace identity (TEST-COVERED, phase2-identity):** one-time owner
  bootstrap gated by ≥32-char `WORKSPACE_BOOTSTRAP_SECRET` (timing-safe
  compare, transactional, refuses if legacy users exist); single-use expiring
  hashed invitations (owner-only create/revoke); cookie sessions (HttpOnly,
  SameSite=Lax, Secure on https origin, 30-day TTL, server-side revocation on
  logout); CSRF token required on cookie-authenticated mutations; device list
  + revoke cascading to sessions/pairing/push; 5-minute device pairing codes;
  owner member-revoke cascading devices/sessions/push/calendar state;
  security audit log. Management UI in `views.js` (`workspaceManageView`,
  tab 12) wired to these routes.
- **Team/delegation API (TEST-COVERED, team-sync/team.cjs):** teams, join by
  invite code, lead flag, team projects CRUD (lead-only), delegations
  create/list/patch/delete incl. batch + idempotency-key conflict detection,
  sender/recipient field restrictions (`team-contract.js`), push
  notifications on delegation events, private-mode push filtering to active
  members/devices.
- **Personal app:** local-first tasks/projects in `localStorage`, Persian NLP
  capture, decision/advisor engine, study, planner, graph, voice via Web
  Speech API, optional Gemini text parse (authenticated, 20/min/user rate
  limit, 503 when unconfigured).
- **Reminders/push (TEST-COVERED, push-reminders):** personal schedule with
  15/5-minute dispatch, strict subscription allow-list validation, dead
  subscription cleanup (404/410), diagnostics.
- **Google Calendar (mocked TEST-COVERED; live NOT VERIFIED):** OAuth with
  HMAC-signed state, AES-GCM-encrypted tokens, dedicated app calendar,
  delegation sync, `invalid_grant` → revoked handling, disconnect/revoke.
  Optional; nothing else depends on it.
- **Self-host packaging (VERIFIED-BY-CODE; runtime NOT VERIFIED here):**
  Dockerfile/compose/env example, `/health` + `/ready`, WAL SQLite on a
  volume, localhost-bound web port.

## Defects and incomplete areas

1. **Failing time-dependent test** (above) — suite is red at Jalali month
   boundaries until the `d81cf59` test fix is adopted. Any other
   date-dependent tests should be audited for the same class.
2. **Legacy auth is dead code with a migration trap.** `config.allowLegacyAuth`
   is never set by `loadConfig`, so `POST /team/auth` always returns
   `403 public_registration_disabled` and legacy bearer tokens never
   authenticate once bootstrapped — intended, but: a database containing
   pre-Phase-2 `users` rows makes bootstrap fail with
   `legacy_migration_required` and there is **no implemented migration path**
   for those users/teams/delegations into workspace identity. Decide:
   implement migration, or document fresh-start as the only supported path.
3. **Missing team lifecycle:** no team delete, no leave, no team-level member
   removal, static non-expiring `teams.invite_code` with no rotation
   (upstream v116/v121 gaps — see matrix). Anyone holding a leaked code can
   join until… forever; join requires an authenticated workspace session,
   which limits but does not remove the risk.
4. **Missing upstream functionality:** `in_progress` delegation status +
   `started_at`; unique normalized display names (duplicate names currently
   allowed at bootstrap/redeem → ambiguous pickers); account deletion;
   iOS `MediaRecorder` + transcription fallback (voice capture unavailable on
   iOS Safari); fractional/spoken-clock NLP fixes (v117).
5. **Dual backend confusion:** `worker.js` (1948 lines), `wrangler.toml`,
   `schema.sql`, `migration-v2/v3.sql` remain in-tree and still get test
   coverage (`worker.test.cjs` in the gate), implying a supported Cloudflare
   deployment that the self-host direction has superseded. Risk: fixes land
   in the wrong backend; new contributors deploy the wrong thing. Needs an
   explicit keep/archive/remove decision.
6. **Leftovers:** `workspace-prototype.html` (129 lines, superseded by
   in-app management view); management UI uses inline `onclick="wsAction(…)"`
   with `esc()`-interpolated IDs — works, but is the kind of pattern that
   breaks under a future CSP; personal tasks have no server sync/backup
   (localStorage only; backup is manual export).

## Security risks (code-inspected)

- **Pairing code entropy/rate limit:** 8 hex chars (32 bits), 5-minute TTL,
  single-use, transactional — but the attempt limiter is a single global
  counter (100/5 min for all clients, in-memory), not per-IP/per-code; a
  distributed guesser is bounded mainly by TTL+entropy, and one attacker can
  DoS pairing for everyone. Invitation redeem has **no rate limit** (mitigated
  by 48-hex-char token entropy).
- **Session bearer fallback:** `authenticateSession` also accepts the session
  token as `Authorization: Bearer …` (CSRF-exempt). Convenient for non-browser
  clients; widens token exposure surface (logs, localStorage if a client
  stores it). Document or restrict.
- **Origin gate:** requests without an `Origin` header bypass the origin
  check (normal for non-browser clients; CSRF token still required for cookie
  mutations). CORS reflects only the configured `APP_ORIGIN` — good; ensure
  production `APP_ORIGIN` is https so `Secure` cookies engage.
- **Multi-workspace ambiguity:** session lookup joins `workspace_memberships`
  with `LIMIT 1` and no workspace selector — correct only while exactly one
  workspace/membership per user exists. Schema permits more; a second
  membership would silently pick an arbitrary workspace/role.
- **Team authorization scope:** teams are not tied to a `workspace_id`;
  membership in the (single) workspace plus team membership is the effective
  boundary. Fine for single-workspace self-host; must be revisited before any
  multi-workspace support. `/team/invite/:code` preview requires auth when
  bootstrapped — good.
- **Secrets handling:** all secrets via env; Gemini/Google keys server-side
  only; calendar tokens encrypted at rest; session/invite/pairing tokens
  hashed at rest; bootstrap secret timing-safe compared. `.env.example`
  contains placeholders only. No secret values were read for this audit.
- **Push endpoint SSRF:** mitigated by host allow-list + shape checks in
  `validSubscription`; keep as-is (see policy).
- **Scheduler:** in-process 15s interval — correct for single-instance
  self-host; would double-send if ever scaled to multiple backend replicas.
  Document single-instance assumption.

## Migration needs (forward-looking)

| Need | Trigger | Notes |
|---|---|---|
| `006_started_at.sql` | Adopting v119 `in_progress` | Additive column; status-transition + calendar-sync handling |
| `007_normalized_name.sql` | Adopting v120 unique names | Backfill + duplicate-collision policy decided first; enforcement at bootstrap/redeem |
| Legacy-user → workspace migration | Any pre-Phase-2 database | Currently bootstrap hard-fails; implement or document fresh-start |
| Team invite hardening | v121 rotation or invitation-model convergence | Rotation needs no schema change; convergence would add expiry/single-use to team invites |
| Account deletion schema/audit | After workspace-ownership design decision | Owner succession/transfer, audit retention, cascade inventory |
| Legacy Cloudflare artifacts | Keep/archive/remove decision | Removing `worker.js` also removes `worker.test.cjs` from the gate — update AGENTS.md test command accordingly |

## Bottom line

Baseline is a coherent single-workspace, self-hosted Node 24 + SQLite app:
identity/devices/members are ahead of upstream; team lifecycle, delegation
status, display-name uniqueness, iOS voice, and NLP fixes are behind it
(matrix has the per-commit plan). The one failing test is pre-existing and
time-dependent with a known fix on fork main. Biggest structural risks are
the un-migrated legacy-auth path, the in-tree Cloudflare backend ambiguity,
and static team invite codes — all decisions, not code accidents.
