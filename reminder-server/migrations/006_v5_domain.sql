-- Phase 3 / V5 domain: personal + shared workspaces, teams inside workspaces,
-- projects, tasks, private plans, time blocks and habits.
-- Additive only. Timestamps are epoch milliseconds (INTEGER), calendar dates
-- are TEXT 'YYYY-MM-DD', reminder_at is TEXT (ISO datetime, date, or 'HH:MM'
-- for time-of-day habit reminders). Idempotency reuses idempotency_records
-- from 001 (user_id, op_key, payload_hash, status_code, response_json).
--
-- Ownership note: a workspace owner always has access via owner_user_id,
-- whether or not a workspace_memberships row exists. Personal workspaces and
-- V5-created shared workspaces intentionally get NO membership row for the
-- owner, because auth.js authenticateSession() joins workspace_memberships
-- with LIMIT 1 (single-workspace session assumption); extra membership rows
-- could hijack the session workspace. Invited members still get rows.

ALTER TABLE workspaces ADD COLUMN kind TEXT NOT NULL DEFAULT 'shared'
  CHECK (kind IN ('personal', 'shared'));
ALTER TABLE workspaces ADD COLUMN color TEXT;

-- At most one personal workspace per user.
CREATE UNIQUE INDEX IF NOT EXISTS idx_workspaces_personal_owner
  ON workspaces(owner_user_id) WHERE kind = 'personal';
CREATE INDEX IF NOT EXISTS idx_workspaces_owner_kind
  ON workspaces(owner_user_id, kind);

CREATE TABLE IF NOT EXISTS workspace_teams (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_workspace_teams_ws
  ON workspace_teams(workspace_id, deleted_at);

CREATE TABLE IF NOT EXISTS workspace_team_members (
  team_id TEXT NOT NULL REFERENCES workspace_teams(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (team_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_workspace_team_members_user
  ON workspace_team_members(user_id);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_projects_ws
  ON projects(workspace_id, deleted_at, archived);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  team_id TEXT REFERENCES workspace_teams(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  creator_id TEXT NOT NULL REFERENCES users(id),
  assignee_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  assignee_name TEXT,
  due_date TEXT,
  reminder_at TEXT,
  recurrence TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  assignment_status TEXT NOT NULL DEFAULT 'none'
    CHECK (assignment_status IN ('none', 'pending', 'accepted', 'clarification')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tasks_ws_status
  ON tasks(workspace_id, deleted_at, status);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee
  ON tasks(assignee_id, deleted_at, status);
CREATE INDEX IF NOT EXISTS idx_tasks_creator
  ON tasks(creator_id, deleted_at, status);
CREATE INDEX IF NOT EXISTS idx_tasks_due
  ON tasks(due_date) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS task_history (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_task_history_task
  ON task_history(task_id, created_at);

CREATE TABLE IF NOT EXISTS time_blocks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL REFERENCES users(id),
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  date TEXT,
  start_min INTEGER NOT NULL CHECK (start_min >= 0 AND start_min <= 1440),
  end_min INTEGER NOT NULL CHECK (end_min >= 0 AND end_min <= 1440),
  recurrence TEXT,
  weekdays_json TEXT,
  visibility TEXT NOT NULL DEFAULT 'personal'
    CHECK (visibility IN ('personal', 'shared')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (end_min > start_min)
);
CREATE INDEX IF NOT EXISTS idx_time_blocks_owner_date
  ON time_blocks(owner_id, deleted_at, date);
CREATE INDEX IF NOT EXISTS idx_time_blocks_ws
  ON time_blocks(workspace_id, deleted_at, visibility);

-- Per-user private planning for a (possibly shared) task. Never projected
-- to anyone except user_id.
CREATE TABLE IF NOT EXISTS private_plans (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  planned_date TEXT,
  reminder_at TEXT,
  private_note TEXT,
  block_id TEXT REFERENCES time_blocks(id) ON DELETE SET NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (task_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_private_plans_user
  ON private_plans(user_id, planned_date);

CREATE TABLE IF NOT EXISTS task_block_links (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  block_id TEXT NOT NULL REFERENCES time_blocks(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, block_id)
);
CREATE INDEX IF NOT EXISTS idx_task_block_links_block
  ON task_block_links(block_id);

CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'count',
  unit TEXT,
  target REAL,
  weekly_target REAL,
  monthly_target REAL,
  weekdays_json TEXT,
  start_date TEXT,
  end_date TEXT,
  reminder_at TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_habits_user
  ON habits(user_id, deleted_at, archived);

CREATE TABLE IF NOT EXISTS habit_entries (
  id TEXT PRIMARY KEY,
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (habit_id, date)
);
CREATE INDEX IF NOT EXISTS idx_habit_entries_user_date
  ON habit_entries(user_id, date);

CREATE TABLE IF NOT EXISTS v5_sync_state (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
