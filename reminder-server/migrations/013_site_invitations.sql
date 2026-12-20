-- Part B: site invitation («دعوت به کارنامه») + account disable.
--
-- The site owner is the bootstrap user. is_site_owner marks exactly that
-- one account (partial unique index below); bootstrap sets it on fresh
-- installs and this migration backfills it on existing ones. disabled_at
-- is the account kill switch: non-NULL means every session is revoked
-- and login / pairing / recovery / invite redemption are blocked while
-- all data is retained. Re-enabling clears it; the user logs in again
-- via recovery code (old sessions/devices stay revoked).
--
-- site_invitations mirrors workspace_invitations (hashed single-use
-- token, expiry, revoke) minus the workspace: redeeming creates an
-- isolated account with its own personal workspace and NO shared
-- membership anywhere.

ALTER TABLE users ADD COLUMN is_site_owner INTEGER NOT NULL DEFAULT 0
  CHECK (is_site_owner IN (0, 1));
ALTER TABLE users ADD COLUMN disabled_at INTEGER;

-- At most one site owner, enforced by the schema itself.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_site_owner
  ON users(is_site_owner) WHERE is_site_owner = 1;

-- Backfill, most reliable signal first; each step is a no-op once an
-- owner exists, so an empty (pre-bootstrap) database stays ownerless
-- until bootstrap creates the account:
--   1. owner of the bootstrap workspace (bootstrap_completed = 1),
--   2. owner of the earliest personal workspace (covers installs whose
--      original bootstrap workspace was deleted — see auth.js
--      isWorkspaceBootstrapped; the bootstrap user's personal workspace
--      predates any invitee's lazily provisioned one),
--   3. owner of the earliest workspace of any kind,
--   4. earliest user row (legacy-only installs with no workspace).
UPDATE users SET is_site_owner = 1
WHERE id = (
  SELECT owner_user_id FROM workspaces
  WHERE bootstrap_completed = 1
  ORDER BY created_at ASC, rowid ASC
  LIMIT 1
);
UPDATE users SET is_site_owner = 1
WHERE NOT EXISTS (SELECT 1 FROM users WHERE is_site_owner = 1)
  AND id = (
    SELECT owner_user_id FROM workspaces
    WHERE kind = 'personal'
    ORDER BY created_at ASC, rowid ASC
    LIMIT 1
  );
UPDATE users SET is_site_owner = 1
WHERE NOT EXISTS (SELECT 1 FROM users WHERE is_site_owner = 1)
  AND id = (
    SELECT owner_user_id FROM workspaces
    ORDER BY created_at ASC, rowid ASC
    LIMIT 1
  );
UPDATE users SET is_site_owner = 1
WHERE NOT EXISTS (SELECT 1 FROM users WHERE is_site_owner = 1)
  AND id = (SELECT id FROM users ORDER BY rowid ASC LIMIT 1);

CREATE TABLE IF NOT EXISTS site_invitations (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL,
  redeemed_at INTEGER,
  redeemed_by TEXT REFERENCES users(id),
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_site_invitations_created
  ON site_invitations(created_at DESC);
