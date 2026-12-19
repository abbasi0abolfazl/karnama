-- Wave 2 / real V5 notifications.
-- Push subscriptions themselves reuse push_devices (001 + device_id from
-- 005): one row per browser subscription, tied to user_id + device_id.
-- This migration only adds the persistent queue / dedup state:
--
-- notification_outbox: assignment pushes queued inside the same
--   transaction that creates/reassigns the task, so a committed
--   assignment can never lose its notification (and a rolled-back sync
--   never queues one). status: pending -> sending -> sent | dropped.
-- push_sent_log: dedup claims for time-based reminders (task private
--   plan / habit). The PRIMARY KEY is the exactly-once guard across
--   scheduler ticks and restarts. status: claimed -> sent | dropped.
CREATE TABLE IF NOT EXISTS notification_outbox (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sending', 'sent', 'dropped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  claimed_at INTEGER,
  sent_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_notification_outbox_pending
  ON notification_outbox(status, created_at);
CREATE INDEX IF NOT EXISTS idx_notification_outbox_user
  ON notification_outbox(user_id, created_at);

CREATE TABLE IF NOT EXISTS push_sent_log (
  dedup_key TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  scheduled_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'claimed'
    CHECK (status IN ('claimed', 'sent', 'dropped')),
  created_at INTEGER NOT NULL,
  sent_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_push_sent_log_created
  ON push_sent_log(created_at);
