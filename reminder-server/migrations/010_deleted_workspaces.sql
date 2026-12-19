-- Wave 2.6 / deleted-workspace tombstones.
-- Workspace deletion is a hard DELETE, so a stale client syncing its
-- cached state afterwards would re-create the workspace (same id) —
-- the deleted workspace resurrects. The tombstone makes the id
-- permanently dead: sync entries for it are skipped with a warning and
-- explicit re-creation with the same id is refused (409).
CREATE TABLE IF NOT EXISTS deleted_workspaces (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT,
  deleted_at INTEGER NOT NULL
);
