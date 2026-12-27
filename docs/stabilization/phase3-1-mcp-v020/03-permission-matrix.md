# Permission Matrix — Karnama MCP v0.2.0

| Scope | Allowed Tools | Explicitly Excluded |
|---|---|---|
| `karnama:read` | `list_workspaces`, `list_projects`, `list_tasks`, `get_task`, `list_calendar`, `list_habits` | All writes, deletes, admin |
| `karnama:write` (existing v0.1.0 task scope) | `create_task`, `update_task`, `complete_task` | Habit/project/workspace writes, deletes, admin |
| `habits:write` (new) | `create_habit`, `update_habit` | Habit type change, history edit/log, archive, delete |
| `projects:write` (new) | `create_project`, `update_project` | Workspace move, archive, delete, membership/roles |
| `workspaces:write` (new) | `create_workspace`, `update_workspace` | Personal workspace rename, owner/members/roles/invites/visibility, delete |

**No automatic escalation:** Existing `karnama:read karnama:write` tokens do NOT gain `habits:write`, `projects:write`, or `workspaces:write`. Refresh requests attempting scope expansion fail with `invalid_scope`.
