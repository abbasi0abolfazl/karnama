-- karnama:foreign-keys-off
-- Migration 021: Add terminal 'canceled' task status (لغو‌شده) with optional
-- cancel_reason and canceled_at metadata.
--
-- SQLite cannot widen a CHECK constraint in place, so tasks is rebuilt with
-- the documented 12-step procedure (matching migration 012). The migration
-- runner disables foreign_keys around this transaction and verifies
-- PRAGMA foreign_key_check before committing. Every row, UUID, FK, and
-- index is preserved untouched.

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
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'done', 'canceled')),
  assignment_status TEXT NOT NULL DEFAULT 'none'
    CHECK (assignment_status IN ('none', 'pending', 'accepted', 'clarification')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  version INTEGER NOT NULL DEFAULT 1,
  sooner INTEGER NOT NULL DEFAULT 0
    CHECK (sooner IN (0, 1)),
  source_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  cancel_reason TEXT,
  canceled_at INTEGER
);

INSERT INTO tasks_new (
  id, workspace_id, project_id, team_id, title, notes, creator_id,
  assignee_id, assignee_name, due_date, reminder_at, recurrence, status,
  assignment_status, created_at, updated_at, deleted_at, version,
  sooner, source_task_id, cancel_reason, canceled_at
)
SELECT
  id, workspace_id, project_id, team_id, title, notes, creator_id,
  assignee_id, assignee_name, due_date, reminder_at, recurrence, status,
  assignment_status, created_at, updated_at, deleted_at, version,
  sooner, source_task_id, NULL, NULL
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
CREATE INDEX IF NOT EXISTS idx_tasks_source_task
  ON tasks(source_task_id) WHERE source_task_id IS NOT NULL;
