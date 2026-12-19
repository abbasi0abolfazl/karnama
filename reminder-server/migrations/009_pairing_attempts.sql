-- Wave 2.6 / pairing-code attempt budget.
-- Failed pairing redemptions are counted per IP and per account in a
-- fixed window; exhausting the budget locks redemption (429 +
-- Retry-After) until the window ends. Persisted so a restart does not
-- reset an attacker's budget. bucket: 'ip:<addr>' | 'account:<user_id>'.
CREATE TABLE IF NOT EXISTS pairing_attempts (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  failures INTEGER NOT NULL DEFAULT 0
);
