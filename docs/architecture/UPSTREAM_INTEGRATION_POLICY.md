# Upstream Integration Policy

How changes from `upstream/main` (hosseinihsa-dev/karnama) and fork `main`
(abbasi0abolfazl/karnama) enter the Private Edition line
(`private/*` branches). Established in Phase 3, 2026-12-19, after the
v114 → v121 divergence audit
(`docs/stabilization/reports/phase-3-upstream-matrix.md`).

## Authority hierarchy

When sources conflict, the higher one wins:

1. **Owner decisions** — including the approved, frozen V5 design. V5 is the
   design authority; upstream/fork UI is input, never an override.
2. **`AGENTS.md` repository rules** — never modify `upstream` or `main`; work
   on `private/*`; no automatic commit/push/merge/deploy; preserve the
   decision engine (`decision.js`, `memory.js`, `behavior.js`, `study.js`)
   and UI/UX unless explicitly approved; Gemini optional and authenticated;
   no Jev-like models / fine-tuning / local AI inference.
3. **Self-host constraints** — Node 24 + SQLite (`node:sqlite`), single
   self-hosted deployment. **No mandatory Cloudflare (Workers/D1/Pages),
   Google (OAuth/Calendar), or Gemini.** Each may exist only as an optional,
   off-by-default integration that the app fully works without.
4. **This policy**, then per-phase matrices/reports in
   `docs/stabilization/reports/`.

Entity-model invariant (from V5): workspaces are the shared unit; teams and
projects live inside a workspace; personal planning of shared tasks is never
visible to workspace members; Task / Time Block / Habit remain independent
entities. Any upstream change that assumes a different model is adapted to
this model or rejected — never the reverse.

## Core principle: port behavior, never merge lines

- **Never merge `upstream/main` or fork `main` wholesale** into a `private/*`
  branch, and never fast-forward. The lines have divergent identity models
  (upstream: bearer `user_tokens` + recovery code, Cloudflare D1; private:
  workspace bootstrap + cookie sessions + devices, SQLite), divergent UI
  (pre-V5 vs frozen V5), and colliding version numbers (two different
  "v121"s). A merge imports all three conflicts at once.
- Integration is **commit-by-commit**: each upstream/fork commit is classified
  in a matrix (below), then its *behavior* is re-implemented or cherry-picked
  file-by-file as the classification dictates.
- Reference upstream by **SHA + date**, never by version number alone.

## Classification

Every commit in `merge-base..upstream/main` and `merge-base..origin/main` gets
exactly one primary classification, with sub-parts called out when they
differ:

| Label | Meaning | Typical handling |
|---|---|---|
| **ADOPT** | Take as-is | Cherry-pick or verbatim copy; tests come with it |
| **ADAPT** | Take the behavior, re-implement for self-host/V5 | Port Worker→`reminder-server/src/`, D1 migration→`00N_*.sql`, UI→V5 surfaces |
| **ALREADY IMPLEMENTED** | Baseline covers it (note if stronger/weaker) | No code; record evidence (file/route/table); adapt only named gaps |
| **DEFER** | Valuable, blocked on a decision or phase | Record the blocking decision explicitly |
| **REJECT** | Do not take | Record why (conflicts with authority hierarchy, security, model) |

Each matrix row must state: SHA, date, subject, files (`git show --stat`),
functional value, security implications, regression risk, V5/self-host
compatibility, and required tests. Honest labels: anything not actually run
(live OAuth, real-device push, iOS Safari) is marked NOT VERIFIED, not implied
working.

## Porting rules

### Backend

- Upstream backend code lives in `reminder-server/worker.js` (Cloudflare
  Worker + D1). It is **reference material only**. Ported logic goes into
  `reminder-server/src/` (`app.js` routes, `auth.js`, `calendar.js`,
  `reminders/`, `team-contract.js`) using `node:sqlite` synchronous prepared
  statements.
- Do not import upstream `schema.sql`, `migration-vN.sql` (D1), or
  `wrangler.toml` changes. Schema changes become the next
  `reminder-server/migrations/00N_<name>.sql` (sequence continues from 005;
  Phase 3 candidates: 006 `started_at`, 007 `normalized_name`), applied by
  `src/db/database.js` in filename order inside a transaction.
- Migrations must be safe on existing self-host databases: additive where
  possible; backfills handle dirty data (e.g. duplicate display names) with an
  explicit collision policy decided *before* the migration is written; never
  rely on `ALTER TABLE` succeeding on a column that a previous partial deploy
  may have added.
- Destructive multi-table operations (team delete/leave, member removal,
  account deletion) run in a **single SQLite transaction** with audit-log
  entries — upstream's sequential D1 deletes are not copied. External
  cleanups (calendar events, push) happen after commit, best-effort, and are
  idempotent.
- Authorization is re-derived from the Phase 2 model, not copied: workspace
  session + CSRF for mutations, owner/creator/lead checks as applicable,
  workspace scoping on every query. Upstream bearer-token checks, token-hash
  device IDs, and recovery-code flows are not reintroduced.
- New endpoints get: auth, input size/type limits, rate limiting where
  unauthenticated or expensive (AI, pairing, invite redeem), generic error
  codes that don't leak existence, and tests in `reminder-server/tests/`.

### Frontend / design

- V5 frozen design wins. Upstream `views.js`/`style.css`/`index.html` deltas
  are read for behavior, then re-expressed in V5 tokens/components. Wholesale
  CSS or view replacement is prohibited without owner approval.
- Preserve V5 invariants while adapting: voice-to-text prominent (header/
  mobile and inside add-task sheet), no habits or large capture bar on Today,
  minimal add-task sheet with progressive disclosure, workspace → team →
  assignee, private planning invisible to members.
- Version-bump churn (`index.html`, `manifest.json`, `sw.js` cache names) is
  reconciled with the private build's own versioning, never copied blindly;
  service-worker changes need a cache-invalidation check.

### Optional integrations

- **Gemini** (parse/transcribe): off unless `GEMINI_API_KEY` is set;
  authenticated + rate-limited; user-visible consent that text/audio leaves
  the device; local Persian NLP remains the default and full fallback.
- **Google Calendar/OAuth**: off unless configured; never required for login
  (workspace bootstrap/invitation/pairing is the identity path); tokens
  encrypted at rest; revocation handled.
- **Web Push**: VAPID optional; subscription validation keeps the baseline
  host allow-list — upstream relaxations are REJECT.

## Process per integration step

1. **Matrix first.** Update the phase matrix with classification + rationale
   before writing code. New upstream commits since the last matrix get new
   rows; previously classified commits are not silently re-decided.
2. **One commit's behavior per change** (or one coherent lifecycle, e.g. team
   delete/leave/remove/rotate sharing cleanup code — say so in the matrix).
3. **Tests travel with behavior.** Port upstream test cases to the self-host
   suites (`./*.test.js`, `reminder-server/*.test.cjs`,
   `reminder-server/tests/*.test.mjs`); a port without its tests is
   incomplete. Time-dependent tests must be made deterministic (inject/freeze
   dates; handle Jalali month boundaries) — never "fix" by deleting assertions.
4. **Gate:** `node --test ./*.test.js ./reminder-server/*.test.cjs` and
   `node --test reminder-server/tests/*.test.mjs` both green, or the failure
   is the documented pre-existing one with evidence. Isolated environment, no
   production credentials (AGENTS.md).
5. **Record outcome** in the matrix (landed SHA on the private branch, tests
   run, NOT VERIFIED items) and in the phase report. Documentation in
   `docs/stabilization/` (reports) and `docs/architecture/` (policy/design).
6. **No automatic commit/push/merge/deploy.** Integration work happens on
   `private/*` branches and lands only on explicit owner instruction.
   `upstream` and `main` are read-only inputs.

## Cadence and drift control

- Re-run the matrix whenever upstream or fork main advances past the last
  audited head; record audited heads + merge-base in the report header.
- Watch divergence counts (`git rev-list --left-right --count`): if the
  private line falls far behind on *parser/NLP* fixes (low-risk, high-value),
  prioritize those ADOPTs; identity/UI divergence is expected and managed by
  adaptation, not by catching up.
- If upstream adopts a conflicting identity or hosting assumption (mandatory
  Cloudflare/Google/Gemini), classify REJECT with the authority citation
  rather than negotiating the constraint in a matrix row.
