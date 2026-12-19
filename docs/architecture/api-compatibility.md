# API Compatibility Matrix (Self-Hosted Node.js 24 + SQLite)

## Legacy & Phase 1 / 1.1-R Routes (Preserved)

| Endpoint | Method | Auth | Self-Host Status | Notes |
| --- | --- | --- | --- | --- |
| `/health` | `GET` | None | Implemented | Liveness check (`{ok: true}`) |
| `/ready` | `GET` | None | Implemented | Readiness check (verifies SQLite `SELECT 1`) |
| `/key` | `GET` | Origin | Implemented | Returns `{publicKey}` or `503` if VAPID unset |
| `/schedule` | `GET/PUT/DELETE` | Bearer device token | Implemented | Persistent SQLite `personal_reminders` table; 15/5-minute stages |
| `/ai/parse-task` | `POST` | Session / Bearer | Implemented | Rate-limited (`429`), optional `GEMINI_API_KEY` (`503` if unset) |
| `/team/auth` | `POST` | Origin | Disabled when bootstrapped | Returns `403 public_registration_disabled` once owner bootstrapped |
| `/team/me` | `GET` | Session | Implemented | User, teams with members, teammates excluding self, projects, inbox, outbox |
| `/team/teams` | `POST` | Session + CSRF | Implemented | Create legacy team |
| `/team/invite/:code` | `GET` | Origin | Implemented | Public invite preview (`inviteCode`, `teamName`, `memberCount`) |
| `/team/join` | `POST` | Session + CSRF | Implemented | Join legacy team by invite code |
| `/team/teams/:id/members/:uid` | `PATCH` | Session + CSRF | Implemented | Owner-only role update; boolean/member validation |
| `/team/teams/:id/projects/:pid` | `PATCH/DELETE` | Session + CSRF | Implemented | Validated metadata update and atomic cleanup on delete |
| `/team/push` | `POST/DELETE` | Session + CSRF | Implemented | Register/remove Web Push device (allow-listed hosts) |
| `/team/delegations` | `GET/POST` | Session + CSRF | Implemented | Transactional + `Idempotency-Key` (`409` on conflict), single/multi/team recipients |
| `/team/delegations/batch/:id` | `PATCH/DELETE` | Session + CSRF | Implemented | Sender-only atomic update/delete |
| `/team/delegations/:id` | `PATCH/DELETE` | Session + CSRF | Implemented | Allowed statuses, sender fields, recipient completion/reschedule |
| `/calendar/status` | `GET` | Session | Implemented | Returns `{configured: false}` when disabled |
| `/calendar/google/start` | `GET` | Session | Implemented | Authenticated OAuth start, single-use HMAC state, fixed callback origin |
| `/calendar/google/callback` | `GET` | Signed state | Implemented | Encrypted tokens (AES-GCM), app-owned calendar |
| `/calendar/sync` | `POST` | Session + CSRF | Implemented | Real provider upsert, stable event IDs, explicit alarms, no personal snapshot deletion |
| `/calendar/connection` | `DELETE` | Session + CSRF | Implemented | Provider revoke before local disconnect |

## Phase 2 Workspace Identity Routes

| Endpoint | Method | Auth | Rate Limit | Notes |
| --- | --- | --- | --- | --- |
| `/workspace/status` | `GET` | Optional session | — | Returns `{bootstrapped, authenticated, csrfToken, user}` |
| `/workspace/bootstrap` | `POST` | `WORKSPACE_BOOTSTRAP_SECRET` | 20 / 5 min per IP | Fail-closed owner initialization; sets HttpOnly session cookie |
| `/workspace/invitations` | `POST` | Owner session + CSRF | — | Single-use, expiring, hashed invitation token |
| `/workspace/invitations/:id` | `DELETE` | Owner session + CSRF | — | Revoke unused invitation |
| `/workspace/invitations/redeem` | `POST` | Invite token | 30 / 5 min per IP | Creates member account + device + session cookie |
| `/workspace/devices` | `GET` | Session | — | Lists caller's devices (`isCurrent` flag) |
| `/workspace/devices/pair` | `POST` | Session + CSRF | — | Short-lived 8-hex-char pairing code |
| `/workspace/devices/pair/redeem` | `POST` | Pairing code | 100 / 5 min per IP | Issues new device + session cookie |
| `/workspace/devices/:id` | `DELETE` | Session + CSRF | — | Revokes device + sessions + push devices immediately |
| `/workspace/members` | `GET` | Owner session | — | Lists workspace memberships |
| `/workspace/members/:id` | `DELETE` | Owner session + CSRF | — | Revokes member + all sessions/devices immediately |
| `/workspace/logout` | `POST` | Session + CSRF | — | Revokes current session + clears cookie |

## Phase 3 / 3.1 V5 Domain Routes

All `/api/v5/*` routes require an active authenticated session (`401 unauthorized` otherwise) and `X-CSRF-Token` on cookie-authenticated mutations (`403 csrf_invalid`). All JSON responses include `Cache-Control: no-store`.

| Endpoint | Method | Notes |
| --- | --- | --- |
| `/api/v5/state` | `GET` | V5 projection (`{...state, state, version}`). Read-only once personal workspace is provisioned. |
| `/api/v5/sync` | `POST` | Transactional reconcile (`{baseVersion, state, deleted}`). Explicit soft-deletes only; returns `{version, staleBaseVersion, state}`. |
| `/api/v5/tasks` | `GET` | `?scope=mine\|inbox\|delegated\|all` (`400 invalid_scope` otherwise). |
| `/api/v5/tasks` | `POST` | Creates task (`Idempotency-Key` deduped via `idempotency_records`, `409 idempotency_conflict`). |
| `/api/v5/tasks/:id` | `GET` | Single visible task projection (`404` if missing or unauthorized). |
| `/api/v5/tasks/:id` | `PATCH` | Creator/owner: all fields; Assignee: `done`/`status`, `assignmentStatus`, own private plan (`403 assignee_read_only` for shared fields). |
| `/api/v5/tasks/:id` | `DELETE` | Creator or workspace owner soft-delete (`403 unauthorized_task` otherwise). |
| `/api/v5/workspaces` | `POST` | Creates shared workspace owned by caller. Strict hex color & safe ID validation. |
| `/api/v5/workspaces/:id/teams` | `POST` | Creates team inside a shared workspace caller belongs to (`400 teams_require_shared_workspace` on personal). |
| `/api/v5/habits` | `POST` | Creates private habit for caller. |
| `/api/v5/habits/:id/entries` | `POST` | Upserts `{date, value}` for caller's own habit (`404` for other users' habits). |
| `/api/v5/reminders/due` | `GET` | `?window=24h[&at=<iso\|epoch>]` — caller's own due task/habit reminders. |

Error responses use JSON `{error: "<code>"}` (`400` validation, `401` unauthenticated, `403` forbidden/CSRF, `404` not found, `409` conflict, `413` payload too large, `429` rate limited). Cloudflare `worker.js` is retained only as legacy reference and is not required or packaged into Docker images.
