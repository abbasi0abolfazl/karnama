-- Phase 2: Unified Task Flow, In-Progress Visibility & Follow-up Provenance.
--
-- 1. Private execution range & 24-hour times live on `private_plans` (per
--    task + user) so personal scheduling NEVER leaks to other workspace
--    members on a shared task.
--    - planned_end_date: optional inclusive civil ISO date (>= planned_date)
--    - planned_start_min: optional 0..1439 (minutes from midnight, 24h)
--    - planned_end_min: optional 0..1439 (minutes from midnight, 24h)
--
-- 2. Follow-up provenance (`source_task_id`) lives on `tasks`:
--    - Nullable self-reference with ON DELETE SET NULL so soft- or hard-
--      deleting a source task NEVER cascades to delete its follow-up tasks.
--    - Same-workspace and permission checks are enforced in src/v5.js.
--
-- Additive only: existing rows, legacy time_blocks, task_block_links, and
-- older clients remain untouched and compatible.

ALTER TABLE private_plans ADD COLUMN planned_end_date TEXT;
ALTER TABLE private_plans ADD COLUMN planned_start_min INTEGER
  CHECK (planned_start_min IS NULL OR (planned_start_min >= 0 AND planned_start_min <= 1439));
ALTER TABLE private_plans ADD COLUMN planned_end_min INTEGER
  CHECK (planned_end_min IS NULL OR (planned_end_min >= 0 AND planned_end_min <= 1439));

ALTER TABLE tasks ADD COLUMN source_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_source_task
  ON tasks(source_task_id) WHERE source_task_id IS NOT NULL;
