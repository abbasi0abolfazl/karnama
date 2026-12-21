-- Trash permanent-delete tombstones. Hard-deleting a soft-deleted row
-- would make its id reusable: a stale client syncing its cached copy
-- afterwards would re-insert (resurrect) the purged entity. The
-- tombstone makes the id permanently dead, mirroring
-- deleted_workspaces (010).
CREATE TABLE IF NOT EXISTS purged_entities (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  purged_at INTEGER NOT NULL
);
