-- «بهتر است زودتر انجام شود» flag for timeless / deadline-only tasks.
--
-- Decision: `sooner` is a task field like status — visible to workspace
-- members on a shared task, because it says something about the task's
-- urgency, not about anyone's private schedule. The private plan
-- (planned_date / reminder / private_note in private_plans) stays
-- strictly per-user and is never joined into this column.
-- Additive with a 0 default: existing rows and stale clients that never
-- send the field keep working; absence in a sync payload preserves the
-- stored value (see normalizeTaskFields).
ALTER TABLE tasks ADD COLUMN sooner INTEGER NOT NULL DEFAULT 0
  CHECK (sooner IN (0, 1));
