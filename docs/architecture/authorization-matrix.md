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
