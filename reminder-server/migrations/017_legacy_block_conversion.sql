-- Phase 2.1: Additive durable tracking for explicit historical time-block conversion.
--
-- Neither column triggers automatic conversion. Existing rows keep NULL values
-- and remain visible/editable as historical records until an authorized user
-- explicitly confirms conversion.
--
-- `converted_at` is the durable conversion tombstone: even if the converted
-- Task is later deleted (causing `converted_task_id` to become NULL via
-- ON DELETE SET NULL), `converted_at IS NOT NULL` prevents duplicate
-- re-conversion of the same historical block.

ALTER TABLE time_blocks ADD COLUMN converted_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL;
ALTER TABLE time_blocks ADD COLUMN converted_at TEXT;

CREATE INDEX IF NOT EXISTS idx_time_blocks_unconverted
  ON time_blocks(workspace_id, owner_id)
  WHERE converted_at IS NULL AND deleted_at IS NULL;
