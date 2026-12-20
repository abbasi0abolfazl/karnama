-- karnama:foreign-keys-off
-- Task detail: subtasks, progress reports, and an in_progress task status.
--
-- tasks.status gains 'in_progress' (باز / در حال انجام / بسته). SQLite
-- cannot widen a CHECK constraint in place, so the table is rebuilt with
-- the documented 12-step procedure: the migration runner disables
-- foreign-key enforcement around this file (marker above) and runs
-- PRAGMA foreign_key_check before committing, so private_plans /
-- task_history / task_block_links rows survive the rebuild untouched.
-- Timestamps are epoch milliseconds (INTEGER), as in migration 006.
--
-- Privacy: subtasks and reports inherit the parent task's visibility.
-- A personal-workspace task's subtasks/reports are owner-only; a shared
-- task's are visible to workspace members. Private plans stay separate
-- and are never joined into either table.

CREATE TABLE tasks_new (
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
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done')),
  assignment_status TEXT NOT NULL DEFAULT 'none'
    CHECK (assignment_status IN ('none', 'pending', 'accepted', 'clarification')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO tasks_new (
  id, workspace_id, project_id, team_id, title, notes, creator_id,
  assignee_id, assignee_name, due_date, reminder_at, recurrence, status,
  assignment_status, created_at, updated_at, deleted_at, version
)
SELECT
  id, workspace_id, project_id, team_id, title, notes, creator_id,
  assignee_id, assignee_name, due_date, reminder_at, recurrence, status,
  assignment_status, created_at, updated_at, deleted_at, version
FROM tasks;
DROP TABLE tasks;
ALTER TABLE tasks_new RENAME TO tasks;
CREATE INDEX IF NOT EXISTS idx_tasks_ws_status
  ON tasks(workspace_id, deleted_at, status);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee
  ON tasks(assignee_id, deleted_at, status);
CREATE INDEX IF NOT EXISTS idx_tasks_creator
  ON tasks(creator_id, deleted_at, status);
CREATE INDEX IF NOT EXISTS idx_tasks_due
  ON tasks(due_date) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS subtasks (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_subtasks_task
  ON subtasks(task_id, deleted_at, sort_order, created_at);

CREATE TABLE IF NOT EXISTS task_reports (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_task_reports_task
  ON task_reports(task_id, deleted_at, created_at);
