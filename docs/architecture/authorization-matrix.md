# Karnama V5 Authorization Matrix (Phase 3.1)

Authorization is enforced identically across granular `/api/v5/*` endpoints and `POST /api/v5/sync`. Client-supplied role or ownership fields are never trusted.

| Entity / Action | Personal WS Owner | Shared WS Owner | Shared WS Member (Creator / Assignee) | Shared WS Member (Other) | Non-Member / Revoked |
|---|---|---|---|---|---|
| Read workspace & shared tasks | Own personal WS only | Allowed | Allowed | Allowed | `401` (revoked) / `403` / `404` |
| Rename / recolor workspace | Allowed | Allowed | Ignored in sync | Ignored in sync | `403 unauthorized_workspace` |
| Create team | `400 teams_require_shared_workspace` (both granular & sync) | Allowed | Allowed | Allowed | `403 unauthorized_workspace` |
| Rename team / edit team members | N/A | Allowed | Team creator only (`403 unauthorized_team` otherwise) | `403 unauthorized_team` | `403 unauthorized_workspace` |
| Create project | Allowed | Allowed | Allowed | Allowed | `403 unauthorized_workspace` |
| Rename / archive / resurrect project | Allowed | Allowed | Project creator only (`403 unauthorized_project` otherwise) | `403 unauthorized_project` | `403 unauthorized_workspace` |
| Soft-delete project | Allowed | Allowed | Project creator only | Ignored/Denied | `403` / Ignored |
| Create task | Allowed | Allowed | Allowed (`assigneeId` must be workspace member, else `400`) | Allowed | `403 unauthorized_workspace` |
| Edit task shared fields (`title`, `due`, `notes`, `assignee`, `ws`, `project`, `team`) | Allowed | Allowed | Task creator only (`403 assignee_read_only` for assignee on PATCH; ignored in sync) | Ignored in sync / `403` on PATCH | `403` / `404` |
| Edit task `status` / `done` / `assignmentStatus` | Allowed | Allowed | Creator or Assignee (incl. team member for `assignee='team'`) | Ignored in sync / `403` on PATCH | `403` / `404` |
| Edit task private plan (`planned`, `reminder`, `privateNote`, `blockId`) | Own `private_plans` row only | Own `private_plans` row only | Own `private_plans` row only (invisible to creator & teammates) | Own `private_plans` row only (sync) | `403` / `404` |
| Soft-delete task | Allowed | Allowed | Creator only (`403 unauthorized_task` for assignee) | `403` / Ignored | `403` / `404` |
| Time block (`visibility='personal'`) | Owner only | Owner only | Owner only (invisible to all other members) | Invisible / `403 unauthorized_block` | Invisible / `403` |
| Time block (`visibility='shared'`) | Owner only | Read all; edit/delete owner only | Read all; edit/delete owner only | Read all; edit/delete owner only | Invisible / `403` |
| Habits & habit entries | Owner only | Owner only | Owner only (always private; `404` on other users' IDs) | Owner only | `404` / `403` |

## Site owner («دعوت به کارنامه», migration 013)

The site owner is the bootstrap user (`users.is_site_owner`, exactly one,
enforced by a partial unique index; backfilled from the bootstrap
workspace owner on existing installs). Site ownership grants **no**
access to other users' workspaces or data — it only adds site
administration, enforced server-side in `auth.js` (`403
site_owner_required` for every regular account, which also never sees
the settings section):

| Action | Site owner | Regular user | Unauthenticated |
|---|---|---|---|
| Create/list/revoke site invitations (`/site/invitations`) | Allowed (max 20 active, 7-day single-use hashed tokens, `#join=TOKEN` fragment link) | `403` | `401` |
| List site users (`/site/users`) | Allowed (name, joined date, workspace count, status) | `403` | `401` |
| Disable/enable a site account | Allowed, except the site owner themselves (`400 cannot_disable_site_owner`) | `403` | `401` |
| Site invitation info/redeem (`/site/invitations/info`, `/redeem`) | n/a | n/a | Rate-limited; generic errors; redeem creates an isolated account + own personal workspace, no default projects, **no shared membership** |

Disabling an account (`users.disabled_at`) revokes all sessions/devices
immediately, deletes pairing codes/push subscriptions, and blocks
session auth, pairing, recovery-code redeem (generic error, no
enumeration) and redemption of invitations that user created. Data and
the recovery code are retained; re-enabling restores the account and
the user logs in again via recovery code (old sessions stay revoked).

Quotas: the 20-active-site-invitations cap above is the only quota.
Per-user entity/sync quotas (tasks, workspaces, storage) are
**deferred**: they need product limits that do not exist yet, and
adding caps now risks breaking existing behavior for the owner's own
account. Revisit when inviting people beyond a trusted circle.
