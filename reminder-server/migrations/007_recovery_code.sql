-- Account recovery code (wave 1, workstream 1).
-- Additive only. users.recovery_hash (001) is NOT NULL and belongs to the
-- legacy /team/auth flow (KRN- codes) / random filler at bootstrap and
-- invite redeem, so it cannot hold the new code: a dedicated nullable
-- column keeps "no recovery code set" representable and leaves legacy
-- semantics untouched. Only the SHA-256 hash of the normalized code is
-- stored; the code itself is shown once at generation time.
ALTER TABLE users ADD COLUMN recovery_code_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_recovery_code_hash
  ON users(recovery_code_hash) WHERE recovery_code_hash IS NOT NULL;
