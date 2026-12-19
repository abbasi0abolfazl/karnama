# Phase 3 — Upstream / Fork-Main Integration Matrix

Date: 2026-12-19 · Branch audited: `private/v5-selfhost-integration` @ `278c1ff`
(= `origin/private/phase2-ui`) · Merge-base with both mains: `1a5049a` (v114)

## Scope and method

Commit-level review of `git log 1a5049a..origin/main` (fork main, head `d81cf59`)
and `git log 1a5049a..upstream/main` (upstream, head `690595d`), with
`git show --stat` per commit and code inspection of the Phase 2 baseline
(`reminder-server/src/`, `team.js`, `views.js`, `core.js`, migrations) to judge
what already exists. Documentation only: nothing was merged, cherry-picked, or
changed in code.

Key structural fact: the first six commits (v115–v120) are **identical SHAs on
both mains**. The lines diverge only at "v121", which means two different
things: fork `d81cf59` = frozen V5 design; upstream `690595d` = logout /
devices / member removal / invite rotation. Version numbers must therefore
never be used alone to identify a change (see
`docs/architecture/UPSTREAM_INTEGRATION_POLICY.md`).

Classification key: **ADOPT** = take as-is (or near-verbatim) · **ADAPT** = take
the behavior, re-implement/port to self-hosted Node 24 + SQLite and the
approved V5 design · **ALREADY IMPLEMENTED** = Phase 2 baseline already covers
it (possibly better) · **DEFER** = valuable but not now · **REJECT** = do not
take. No commit in this range is a wholesale REJECT; several contain sub-parts
that are rejected (noted per row), mainly Cloudflare Worker code, version-bump
churn in `index.html`/`manifest.json`/`sw.js`, and UI that conflicts with V5.

## Summary

| SHA | Date (+0330) | Subject | On | Classification |
|---|---|---|---|---|
| `0fb4c5b` | 2026-12-15 20:47 | iOS MediaRecorder + Gemini audio transcription fallback, distinct speech errors (v115) | both | **ADAPT** |
| `5d54390` | 2026-12-16 14:23 | Team delete/leave; outbox edit into unified capture sheet (v116) | both | **ADAPT** |
| `1c910ad` | 2026-12-16 16:34 | Fractional/spoken Persian clocks, live-voice schedule-loss fix, duration false matches (v117) | both | **ADOPT** (parser logic + tests) |
| `0562bd3` | 2026-12-16 16:59 | Calendar popup reminders, cross-device Web Push validation/sync, persistent push cache (v118) | both | **ADAPT** (part ALREADY IMPLEMENTED) |
| `6017f41` | 2026-12-17 13:51 | `in_progress` status for delegated team tasks (v119) | both | **ADAPT** |
| `f202cc6` | 2026-12-17 14:25 | Unique normalized display names, safe account deletion (v120) | both | **ADAPT** (account deletion sub-part: DEFER) |
| `d81cf59` | 2026-12-19 09:39 | Frozen V5 design (fork v121): tokens, 44px circular completion, study off Today, desktop sidebar, task search, design-freeze doc | fork main | **ADAPT** (time-dependent test fixes: **ADOPT**) |
| `690595d` | 2026-12-17 21:01 | Hamburger logout, connected devices, member removal, invite rotation (upstream v121) | upstream | **ALREADY IMPLEMENTED** (core) / **ADAPT** (team-level gaps) |

## Per-commit detail

### `0fb4c5b` v115 — iOS MediaRecorder + Gemini transcription fallback — ADAPT

Files: `index.html`, `manifest.json`, `reminder-server/worker.js` (+141),
`reminder-server/worker.test.cjs`, `sw.js`, `team-sync.test.js`,
`team-ui.test.js`, `team.js`, `views.js` (9 files, +668/−102).

- **Functional value: high.** Voice-first capture is core philosophy; baseline
  relies only on `SpeechRecognition`/`webkitSpeechRecognition` (`views.js`),
  which iOS Safari lacks, so voice capture is dead there. Baseline has
  `parseTaskWithAi` (text) but no `MediaRecorder` and no
  `/ai/transcribe-task` route (`src/app.js` only has `/ai/parse-task`).
  Distinct speech-error messages are a straight UX win.
- **Security:** audio leaves the device to Gemini — must stay **optional and
  authenticated** (AGENTS.md rule 3; no mandatory Gemini). Port must keep/raise
  the bar vs upstream: session auth, per-user rate limit (baseline
  `/ai/parse-task` already limits 20/min), body-size cap, MIME allow-list
  (`sanitizeAudioMimeType`), no audio persistence/logging, clear user consent
  copy. API key stays server-side env only.
- **Regression risk: medium.** Touches capture flow in `views.js` (+300) — the
  most V5-sensitive surface. Do not cherry-pick `views.js`; re-implement the
  recorder state machine inside the V5 capture sheet and keep the existing
  Web Speech path primary where available.
- **V5/self-host fit:** Worker handler (`handleAiTranscribeTask`,
  `callGeminiJson`) must be ported to `reminder-server/src/app.js` (Node
  `fetch`), not copied. `worker.js`/`worker.test.cjs` changes are reference
  only.
- **Required tests:** port `worker.test.cjs` transcribe cases to
  `reminder-server/tests/*.test.mjs` (auth required, 503 when no key, MIME/size
  rejection, `no_speech` 422, transcript/task modes); `team-ui.test.js` cases
  for recorder fallback + error taxonomy; manual iOS Safari check (cannot be
  verified from this environment — label NOT VERIFIED until done).

### `5d54390` v116 — Team delete/leave + outbox edit in unified capture — ADAPT

Files: `index.html`, `manifest.json`, `reminder-server/team.test.cjs`,
`reminder-server/worker.js`, `sw.js`, `team-sync.test.js`, `team-ui.test.js`,
`team.js`, `views.js` (9 files, +483/−117).

- **Functional value: high.** Baseline self-host API has team create/join,
  project CRUD, and lead-flag PATCH, but **no team delete and no leave**
  (`src/app.js`): a team, once created, is permanent, and a member cannot
  exit. That is a real product and data-hygiene gap.
- **Security:** destructive and authorization-sensitive. Port must preserve
  upstream rules (only `teams.created_by` deletes; creator cannot leave;
  received delegations + calendar events cleaned up; other members notified)
  and add Phase 2 rules: workspace-session auth + CSRF, audit-log entries,
  single SQLite transaction (upstream does sequential D1 deletes — do not copy
  that; a mid-way failure orphans rows). Decide explicitly what happens to
  sent delegations, team projects, and local `meta.teamProject` references
  (`pruneLocalTeamState` equivalent).
- **Regression risk: medium-high** for the outbox-edit-into-capture-sheet half:
  it rewires editing UX in `views.js`. Adapt the *behavior* (one sheet for
  create/edit) into the V5 sheet; do not import the pre-V5 markup.
- **V5/self-host fit:** routes `DELETE /team/teams/:id` and
  `DELETE /team/teams/:id/members/me` port cleanly to `src/app.js`; no schema
  change needed.
- **Required tests:** port `team.test.cjs` delete/leave cases (403 non-creator,
  `creator_cannot_leave`, delegation/calendar/push cleanup, idempotent repeat
  delete); UI test that local state prunes and outbox edit still saves.

### `1c910ad` v117 — Fractional/spoken Persian clocks — ADOPT

Files: `core.js` (+149), `index.html`, `manifest.json`,
`persian-schedule.test.js`, `reminder-server/worker.js` (2 lines, version
bump), `sw.js`, `team-sync.test.js`, `team-ui.test.js`, `views.js`
(9 files, +199/−67).

- **Functional value: high.** Persian NLP is a differentiator: spoken/fractional
  clock expressions, preventing live-voice schedule loss, and fixing duration
  false matches all directly improve capture accuracy. Baseline `core.js`
  (Phase 2 also edited it, +171 in `88d3fd8`) lacks these fixes.
- **Security:** none (pure local parsing).
- **Regression risk: low-medium.** Parser changes can shift existing parses;
  mitigated by upstream's added `persian-schedule.test.js` cases (+28) and
  `team-ui.test.js` additions. Adopt logic + tests, rebase onto Phase 2
  `core.js`, run full suite; inspect any conflict hunk manually rather than
  auto-merging.
- **V5/self-host fit:** perfect — no backend, no UI redesign; `views.js` delta
  (+24) is wiring, adapt if it conflicts with V5 capture.
- **Required tests:** upstream new cases must pass unchanged; add regression
  cases for any Phase 2 NLP behavior the rebase touches.

### `0562bd3` v118 — Calendar popup reminders, Web Push validation/sync — ADAPT (part ALREADY IMPLEMENTED)

Files: `core.js`, `index.html`, `manifest.json`, `push-reminders.test.js`,
`reminder-server/calendar-sync.test.cjs`, `reminder-server/worker.js`,
`reminder-server/worker.test.cjs`, `sw.js`, `team-sync.test.js`, `team.js`,
`views.js` (11 files, +172/−63).

- **Functional value: medium-high.** Cross-device push that silently stops
  working is a trust killer; calendar popup reminders complete the Google
  Calendar story (optional integration).
- **Already implemented in baseline:** strict push-subscription validation
  exists and is arguably stronger — `validSubscription` in
  `src/reminders/scheduler.js` allow-lists push hosts
  (FCM/Apple/Mozilla/Windows), requires https, no port/credentials/query, and
  exact key shapes; `ensureTeamPushSynced` already exists in baseline
  `team.js`. Do not replace these with upstream's `validPushSubscription`.
- **Adapt the rest:** persistent push cache in `sw.js`, re-sync triggers, and
  calendar popup-reminder formatting in `src/calendar.js` (baseline calendar
  sync is mocked-test-covered, live NOT VERIFIED). Check for duplication with
  Phase 1.2 push work before porting each hunk.
- **Security:** subscription endpoints are SSRF-adjacent — keep the baseline
  allow-list; any relaxation is REJECT.
- **Regression risk: medium** (service-worker cache behavior is sticky;
  version-bump churn in `sw.js`/`index.html` must be reconciled with the V5
  build, not copied).
- **Required tests:** `push-reminders.test.js` + `calendar-sync.test.cjs`
  upstream cases ported; a two-device manual push check (NOT VERIFIED until
  run on real devices).

### `6017f41` v119 — `in_progress` delegated-task status — ADAPT

Files: `core.js`, `decision.js`, `decision.test.js`, `index.html`,
`manifest.json`, `push-reminders.test.js`, `reminder-server/migration-v4.sql`,
`reminder-server/schema.sql`, `reminder-server/team.test.cjs`,
`reminder-server/worker.js`, `style.css`, `sw.js`, `team-sync.test.js`,
`team-ui.test.js`, `team.js`, `views.js` (16 files, +484/−52).

- **Functional value: medium-high.** Delegated work needs a "started" state;
  baseline API rejects anything but `done`/`pending`
  (`src/app.js` delegation PATCH) and has no `started_at` column.
- **Security:** low; status transitions must stay recipient/sender-scoped
  exactly as upstream (recipient sets own status; sender notified on
  `in_progress`).
- **Regression risk: medium.** Touches `decision.js` — AGENTS.md says preserve
  the decision engine unless explicitly approved; the +6/−? delta must be
  reviewed line-by-line and approved as an exception, or the status taught to
  the engine via existing inputs. Calendar sync must treat `in_progress` as
  open (upstream query change) or events vanish.
- **V5/self-host fit:** schema change becomes self-host migration
  `006_*.sql` (`ALTER TABLE delegated_tasks ADD COLUMN started_at TEXT;`) —
  upstream `migration-v4.sql`/`schema.sql` (D1) are reference only. UI chip
  must use V5 tokens, not upstream `style.css` (+3).
- **Required tests:** port `team.test.cjs` status-transition cases (pending →
  in_progress → done, back to pending clears `started_at`/`completed_at`,
  invalid status 400, sender push); `team-sync`/`team-ui` cases; decision
  tests unchanged except approved delta.

### `f202cc6` v120 — Unique normalized display names + safe account deletion — ADAPT (deletion: DEFER)

Files: `index.html`, `manifest.json`, `push-reminders.test.js`,
`reminder-server/migration-v5.sql`, `reminder-server/schema.sql`,
`reminder-server/team.test.cjs`, `reminder-server/worker.js`, `style.css`,
`sw.js`, `team-sync.test.js`, `team-ui.test.js`, `team.js`, `views.js`
(13 files, +461/−33).

- **Unique normalized names — ADAPT, low urgency.** Baseline has no
  `normalized_name` and no uniqueness: bootstrap/invite-redeem accept any
  duplicate display name, which makes delegation pickers ambiguous. In the
  private, invite-only workspace this is a confusion risk, not an impersonation
  vector (identity is the session, not the name), so value is medium. Port
  `normalizeDisplayName` (Persian/Arabic-script normalization) + migration
  `007_*.sql` with backfill; **collision policy for existing duplicates must be
  decided first** (upstream only checks at registration and scans legacy rows;
  a unique index would fail on dirty data — upstream notably adds only a
  non-unique index). Enforcement points differ: baseline registration is
  bootstrap + invitation redeem, not public `/team/auth` (disabled).
- **Account deletion — DEFER (design first), then ADAPT.** Upstream
  `DELETE /team/account` (name-confirmation, owned-team succession to next
  member, cascade deletes, calendar cleanup) is well-shaped, but in Phase 2
  identity it must additionally handle: workspace ownership (owner deleting =
  workspace deletion or ownership transfer — upstream has no such concept),
  devices/sessions/pairing requests, audit log retention, push devices,
  calendar connection revocation, and local personal data. Copying it as-is
  would leave orphaned workspace state. Needs an explicit product decision
  before implementation.
- **Security:** deletion is the highest-blast-radius endpoint in the set;
  require re-confirmation, CSRF, audit entry, transaction, and tests for
  succession edge cases (sole member, owner, lead).
- **Required tests:** name-normalization unit cases (ي/ی, ك/ک, ZWNJ, spacing),
  duplicate rejection at bootstrap/redeem, migration backfill on seeded
  duplicates; deletion tests only after the design decision.

### `d81cf59` fork v121 — Frozen V5 design — ADAPT (test fixes ADOPT)

Files: `core.js`, `design-v121.test.js` (new), `docs/design-freeze.md` (new),
`index.html`, `manifest.json`, `push-reminders.test.js`, `style.css` (+548
churn), `sw.js`, `team-sync.test.js`, `team-ui.test.js`, `views.js`
(11 files, +466/−298).

- **Classification rationale:** the approved V5 design is the authority and its
  tokens are already the target; this commit is the fork-main *expression* of
  V5 on the pre-Phase-2 codebase, so it is **ADAPT, not cherry-pick**:
  `style.css` wholesale would clobber Phase 2 management-UI styles, and
  `views.js`/`index.html` deltas (task search, study off Today, desktop
  sidebar, 44px circular completion control with `aria-label`/`aria-pressed`)
  must be re-applied onto Phase 2 surfaces, checking each V5 rule (no habits /
  large capture bar on Today, prominent voice entry, minimal add-task sheet,
  workspace → team → assignee model). `docs/design-freeze.md` should be
  adopted as documentation. `design-v121.test.js` adapted to assert tokens on
  the integrated UI.
- **ADOPT sub-part — time-dependent `team-ui.test.js` fixes** (verified in the
  diff): (1) advisor-home fixture made time-of-day independent (title/category/
  slot derived from current hour); (2) follow-up calendar test navigates to
  next Jalali month when day+3 crosses a month boundary. These fix exactly the
  baseline's one failing test (see baseline audit) and are test-only,
  zero product risk. Take verbatim.
- **Security:** none. **Regression risk:** medium for CSS/layout (visual),
  low for search (additive, `S.taskQuery`).
- **Required tests:** `design-v121.test.js` adapted; full suite green
  including the previously failing follow-up test at a simulated month
  boundary; visual check desktop ≥1024px sidebar + mobile.

### `690595d` upstream v121 — Logout, devices, member removal, invite rotation — ALREADY IMPLEMENTED (core) / ADAPT (gaps)

Files: `index.html`, `manifest.json`, `push-reminders.test.js`,
`reminder-server/migration-v6.sql`, `reminder-server/schema.sql`,
`reminder-server/team.test.cjs`, `reminder-server/worker.js`, `style.css`,
`sw.js`, `team-sync.test.js`, `team-ui.test.js`, `team.js`, `views.js`
(13 files, +736/−59).

Evaluated against Phase 2 identity (`src/auth.js`, `src/app.js`,
migration `004_phase2_identity.sql`, management UI in `views.js`):

- **Logout — ALREADY IMPLEMENTED (stronger).** Baseline
  `POST /workspace/logout` revokes the server-side session row and clears the
  HttpOnly cookie; upstream deletes a bearer `user_tokens` row. Only the
  *placement* (hamburger menu) is worth adapting into V5 navigation; baseline
  logout currently lives in the management view.
- **Connected devices — ALREADY IMPLEMENTED (stronger).** Baseline has real
  `devices` + `auth_sessions` tables, `GET /workspace/devices`,
  `DELETE /workspace/devices/:id` cascading to sessions, pairing requests, and
  push devices, plus 5-minute pairing codes. Upstream infers "devices" from
  `user_tokens` rows (16-hex-char token-hash prefix as ID) and adds
  `push_devices.token_hash` (migration-v6) — **REJECT** that schema and ID
  scheme for self-host; baseline `push_devices.device_id` (migration 005)
  already does this properly.
- **Member removal — ALREADY at workspace level; GAP at team level.** Baseline
  owner can revoke a workspace member (`DELETE /workspace/members/:id`,
  cascading devices/sessions/push/calendar state, audit-logged). But there is
  no way to remove someone from a single *team* while keeping workspace
  membership — baseline team-member route is PATCH lead-flag only. Adapt
  upstream's team-level removal semantics (creator-only, delete received
  delegations, calendar cleanup, notify) to `DELETE
  /team/teams/:id/members/:userId`, reconciling with v116 leave/delete so the
  three operations share cleanup code.
- **Invite rotation — GAP at team level; ALREADY superior at workspace level.**
  Workspace invitations are already single-use, expiring, revocable, hashed
  tokens. But `teams.invite_code` is static, non-expiring, and shared by
  everyone who ever saw it; upstream's creator-only regenerate endpoint is
  worth adapting (`POST /team/teams/:id/invite/regenerate`) — or better,
  converge team invites onto the workspace-invitation model in a later phase.
  Until then rotation is the mitigation for a leaked code.
- **Security:** upstream rules to keep: cannot revoke current device, creator
  checks, push cleanup on logout/removal. Baseline session model already
  exceeds upstream here; nothing upstream weakens it if only the two team-level
  gaps are ported.
- **Regression risk:** low for the two adapted endpoints; **high if** anyone
  merges the commit wholesale (would reintroduce token-hash device identity
  alongside session identity — two competing auth models).
- **Required tests:** team member removal (403 non-creator, delegation/calendar
  cleanup, removed member loses team access but keeps workspace session);
  invite rotation (old code rejected on join/preview, new code works,
  non-creator 403); existing phase2-identity tests unchanged.

## Recommended integration order

1. `1c910ad` parser fixes + `d81cf59` test fixes (low risk, unblocks green suite).
2. `d81cf59` V5 design adaptation onto Phase 2 surfaces (design authority).
3. `5d54390` team delete/leave + `690595d` team member removal / invite
   rotation (one shared team-lifecycle cleanup implementation).
4. `6017f41` `in_progress` (+ migration 006; decision-engine delta approval).
5. `0562bd3` push/calendar remainder (after de-duplicating vs Phase 1.2).
6. `0fb4c5b` MediaRecorder/Gemini transcription (optional, consent copy, iOS check).
7. `f202cc6` unique names (after collision policy); account deletion only
   after workspace-ownership design decision.

Every step: port Worker logic to `reminder-server/src/`, never import
`worker.js`/`schema.sql`/D1 migrations; new self-host migrations continue the
`00N_*.sql` sequence; full test suite + matrix update per step. See
`docs/architecture/UPSTREAM_INTEGRATION_POLICY.md`.

## Phase 3.1 Verification Addendum (2026-12-19)

- **Remote heads re-verified:** `origin/main` = `d81cf598ee704f8e64e588a5b291c88aa61ba458` (unchanged); `upstream/main` (`https://github.com/hosseinihsa-dev/karnama.git`) fetched to `refs/remotes/upstream/main` = `690595db8b3c9169f5617d9439f1608c1255288a` (unchanged).
- **`690595d` (`upstream/main` v121) directly verified from git objects:** Confirmed `migration-v6.sql` adds `push_devices.token_hash` (token-hash device identity — **REJECTED** in favor of Phase 2 `devices` + `auth_sessions` + `push_devices.device_id`). Logout/devices/revocation are **ALREADY IMPLEMENTED** (stronger) on `/workspace/*`. Legacy team-level invite rotation and team-level member removal remain **DEFERRED**.
- **`1c910ad` (v117) correction:** `278c1ff` already contained `1c910ad`'s parser logic. Phase 3's wholesale `core.js` copy from `d81cf59` accidentally deleted `resolveKarnamaApiBase()` (`ARCH-001`). Phase 3.1 restored `resolveKarnamaApiBase()` in `core.js`, verified `docs/stabilization/repro/phase0d1-regression.test.mjs` (3/3 PASS), and wired `v5.html` / `v5-app.js` to load and invoke `core.js`'s real `classify()` + `titleFrom()` parser.
- **`d81cf59` (fork v121) constraints:** Adopted `1024px` desktop sidebar breakpoint (`max-width:1023px` for tablet rail) and `12px` typography floor on `.bottomnav .badge` while preserving the approved V5 prototype structure.
