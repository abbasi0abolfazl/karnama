-- Migration 020: Interstitial daily capture entries synced across devices.
-- Additive-only: never modifies existing tables or data.
CREATE TABLE IF NOT EXISTS daily_note_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_date TEXT NOT NULL,
  entry_time TEXT NOT NULL,
  content TEXT NOT NULL,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE SET NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  is_important INTEGER NOT NULL DEFAULT 0,
  linked_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_daily_note_entries_user_date
  ON daily_note_entries(user_id, note_date, created_at);
