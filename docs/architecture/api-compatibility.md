# API Compatibility Matrix (Cloudflare Worker -> Node.js 24 + SQLite)

| Endpoint | Method | Auth | Phase 1 Self-Host Status | Notes |
| --- | --- | --- | --- | --- |
| `/health` | `GET` | None | Implemented | Liveness check (`{ok: true}`) |
| `/ready` | `GET` | None | Implemented | Readiness check (verifies SQLite `SELECT 1`) |
| `/key` | `GET` | Origin | Implemented | Returns `{publicKey}` or `503` if VAPID unset |
| `/schedule` | `GET/PUT/DELETE` | Bearer device token | Implemented | Persistent SQLite `personal_reminders` table |
| `/ai/parse-task` | `POST` | Bearer user token | Implemented | Rate-limited (`429`), optional `GEMINI_API_KEY` (`503` if unset) |
| `/team/auth` | `POST` | Origin | Implemented | Registration & recovery code login |
| `/team/me` | `GET` | Bearer user token | Implemented | User, teams, teammates, projects, inbox, outbox |
| `/team/teams` | `POST` | Bearer user token | Implemented | Create team |
| `/team/invite/:code` | `GET` | Origin | Implemented | Public invite preview |
| `/team/join` | `POST` | Bearer user token | Implemented | Join team by invite code |
| `/team/push` | `POST/DELETE` | Bearer user token | Implemented | Register/remove Web Push device |
| `/team/delegations` | `GET/POST` | Bearer user token | Implemented | Transactional + `Idempotency-Key` (`409` on conflict) |
| `/team/delegations/:id` | `PATCH/DELETE` | Bearer user token | Implemented | Sender/recipient updates |
| `/calendar/status` | `GET` | Bearer user token | Implemented | Returns `{configured: false}` when disabled |
| `/calendar/google/*` | `GET/POST` | Bearer user token | Implemented | Disabled by default unless secrets configured |

## Phase 1.1-R corrections (Node 24)
| Route | Verified behavior |
| --- | --- |
| /team/me | teams include members; teammates exclude self; teamProjects field and teamName populated |
| /team/invite/:code | inviteCode, teamName, memberCount |
| /team/teams/:id/members/:uid | owner-only role update; boolean / member validation |
| /team/teams/:id/projects/:pid | validated metadata update and atomic cleanup on delete |
| /team/delegations | camelCase fields + names, full task metadata, single/multiple/team recipients, transactional idempotency |
| /team/delegations/batch/:id | sender-only atomic update/delete |
| /team/delegations/:id | allowed statuses, sender fields, recipient completion/reschedule |
| /schedule | schedule + next/nextAt/pending/diagnostic, persistent 15/5-minute stages |
| /calendar/google/start | authenticated OAuth start, single-use signed state, fixed callback origin |
| /calendar/google/callback | signed state (not bearer), encrypted tokens, app-owned calendar |
| /calendar/sync | real provider create/update, stable event IDs, explicit alarms, honest provider errors; no personal snapshot deletion |
| /calendar/connection | provider revoke before local disconnect |

Team push dispatch is best-effort; tested using synthetic subscription and injected sender.
Google and Gemini are optional, tested with injected provider responses. Public auth redesign
and real device delivery remain unverified.
