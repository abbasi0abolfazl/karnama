import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

const SESSION_COOKIE_NAME = 'karnama_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PAIRING_TTL_MS = 5 * 60 * 1000;

export function hashToken(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}

function safeEqualStr(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function parseCookies(request) {
  const header = request.headers?.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) { try { out[k] = decodeURIComponent(v); } catch {} }
  }
  return out;
}

export function sessionCookieHeader(token, { secure = false, maxAgeSec = Math.floor(SESSION_TTL_MS / 1000) } = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookieHeader({ secure = false } = {}) {
  return sessionCookieHeader('', { secure, maxAgeSec: 0 });
}

function audit(db, { workspaceId = null, actorUserId = null, eventType, targetId = null, metadata = null, now = Date.now() }) {
  db.prepare(
    'INSERT INTO security_audit_log (id, workspace_id, actor_user_id, event_type, target_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(randomUUID(), workspaceId, actorUserId, eventType, targetId, metadata ? JSON.stringify(metadata) : null, now);
}

export function isWorkspaceBootstrapped(db) {
  // Bootstrapped if the flag workspace exists OR any workspace account/device exists (legacy team/auth users alone do not count).
  // The flag alone is fragile: deleting the original bootstrap workspace
  // (pre-personal-bootstrap installs) must not reopen owner bootstrap
  // while accounts remain.
  const row = db.prepare(
    'SELECT id FROM workspaces WHERE bootstrap_completed = 1 LIMIT 1'
  ).get()
    || db.prepare('SELECT id FROM devices LIMIT 1').get()
    || db.prepare('SELECT workspace_id AS id FROM workspace_memberships LIMIT 1').get();
  return Boolean(row);
}

function sessionCsrfToken(sessionToken) {
  return hashToken('karnama-csrf-v1:' + sessionToken);
}

function createDeviceAndSession(db, { userId, deviceName, now = Date.now() }) {
  const deviceId = randomUUID();
  const sessionId = randomUUID();
  const sessionToken = randomBytes(32).toString('hex');
  const csrfToken = sessionCsrfToken(sessionToken);
  const expiresAt = now + SESSION_TTL_MS;
  db.prepare(
    'INSERT INTO devices (id, user_id, display_name, status, created_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(deviceId, userId, deviceName, 'active', now, now);
  db.prepare(
    'INSERT INTO auth_sessions (id, user_id, device_id, token_hash, csrf_token_hash, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(sessionId, userId, deviceId, hashToken(sessionToken), hashToken(csrfToken), expiresAt, now, now);
  return { deviceId, sessionId, sessionToken, csrfToken, expiresAt };
}

export function bootstrapOwner(db, { displayName, deviceName = 'مرورگر اصلی', bootstrapSecret = '', providedSecret = '' }) {
  const name = String(displayName || '').trim();
  if (!name) return { status: 400, error: 'display_name_required' };
  if (name.length > 60) return { status: 400, error: 'invalid_display_name' };
  if (isWorkspaceBootstrapped(db)) return { status: 409, error: 'already_bootstrapped' };
  if (bootstrapSecret.length < 32) return { status: 503, error: 'bootstrap_not_configured' };
  if (!safeEqualStr(providedSecret, bootstrapSecret)) {
    return { status: 403, error: 'invalid_bootstrap_secret' };
  }
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (isWorkspaceBootstrapped(db)) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'already_bootstrapped' };
    }
    if (db.prepare('SELECT 1 FROM users LIMIT 1').get()) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'legacy_migration_required' };
    }
    const userId = randomUUID();
    const workspaceId = randomUUID();
    // The bootstrap user is the site owner (migration 013): the only
    // account that can invite people to Karnama itself («دعوت به
    // کارنما») and disable/enable site accounts. The partial unique
    // index on users.is_site_owner keeps it to exactly one.
    db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at, is_site_owner) VALUES (?, ?, ?, ?, 1)').run(
      userId,
      name,
      hashToken(randomBytes(32).toString('hex')),
      now
    );
    // Bootstrap creates only the owner's private personal workspace.
    // A shared workspace is created later, only when the owner asks for one.
    db.prepare('INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 1, ?, ?, ?)').run(
      workspaceId,
      'شخصی',
      userId,
      now,
      'personal',
      '#C6F16D'
    );
    db.prepare(
      'INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, ?, ?, ?)'
    ).run(workspaceId, userId, 'owner', 'active', now);
    // No default projects: fresh accounts start with zero projects;
    // the owner creates their own (wave-1 owner request).
    const cred = createDeviceAndSession(db, { userId, deviceName: String(deviceName || 'مرورگر اصلی').trim(), now });
    audit(db, { workspaceId, actorUserId: userId, eventType: 'owner_bootstrap', targetId: userId, now });
    db.exec('COMMIT');
    return {
      status: 201,
      workspace: { id: workspaceId, name: 'شخصی', kind: 'personal' },
      user: { id: userId, displayName: name, role: 'owner', isSiteOwner: true },
      device: { id: cred.deviceId, displayName: String(deviceName || 'مرورگر اصلی').trim() },
      sessionToken: cred.sessionToken,
      csrfToken: cred.csrfToken,
      expiresAt: cred.expiresAt,
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

export function createInvitation(db, { workspaceId, actorUserId, expiresInMs = DEFAULT_INVITE_TTL_MS }) {
  const ws = db.prepare('SELECT id, kind, owner_user_id FROM workspaces WHERE id = ?').get(workspaceId);
  if (!ws || ws.kind !== 'shared') return { status: 400, error: 'shared_workspace_required' };
  const member = db.prepare(
    'SELECT role, status FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?'
  ).get(workspaceId, actorUserId);
  const isOwner = ws.owner_user_id === actorUserId
    || (member && member.status === 'active' && member.role === 'owner');
  if (!isOwner) return { status: 403, error: 'owner_required' };
  const now = Date.now();
  const active = db.prepare(
    'SELECT COUNT(*) AS n FROM workspace_invitations WHERE workspace_id = ? AND revoked_at IS NULL AND redeemed_at IS NULL AND expires_at > ?'
  ).get(workspaceId, now).n;
  if (active >= 20) return { status: 429, error: 'too_many_active_invitations' };
  const ttl = Math.max(60_000, Math.min(30 * 24 * 60 * 60 * 1000, Number(expiresInMs) || DEFAULT_INVITE_TTL_MS));
  const id = randomUUID();
  const token = randomBytes(24).toString('hex');
  const expiresAt = now + ttl;
  db.prepare(
    'INSERT INTO workspace_invitations (id, workspace_id, token_hash, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, workspaceId, hashToken(token), actorUserId, expiresAt, now);
  audit(db, { workspaceId, actorUserId, eventType: 'invitation_created', targetId: id, now });
  const notifyUserIds = workspaceMemberIds(db, workspaceId);
  bumpSyncVersions(db, notifyUserIds, now);
  return { status: 201, invitation: { id, workspaceId, expiresAt }, token, notifyUserIds };
}

function ownsSharedWorkspace(db, workspaceId, actorUserId) {
  const ws = db.prepare('SELECT id, kind, owner_user_id FROM workspaces WHERE id = ?').get(workspaceId);
  if (!ws || ws.kind !== 'shared') return null;
  if (ws.owner_user_id === actorUserId) return ws;
  const member = db.prepare(
    'SELECT role, status FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?'
  ).get(workspaceId, actorUserId);
  return (member && member.status === 'active' && member.role === 'owner') ? ws : null;
}

export function listInvitations(db, { workspaceId, actorUserId }) {
  if (!ownsSharedWorkspace(db, workspaceId, actorUserId)) {
    return { status: 403, error: 'owner_required' };
  }
  const now = Date.now();
  const invitations = db.prepare(
    `SELECT id, workspace_id AS workspaceId, created_at AS createdAt,
            expires_at AS expiresAt, redeemed_at AS redeemedAt, revoked_at AS revokedAt
     FROM workspace_invitations
     WHERE workspace_id = ? AND revoked_at IS NULL AND redeemed_at IS NULL AND expires_at > ?
     ORDER BY created_at DESC`
  ).all(workspaceId, now).map(r => ({...r, status: 'active'}));
  return { status: 200, invitations };
}

export function revokeInvitation(db, { actorUserId, invitationId }) {
  // Authorization is based on the invitation's own workspace, not the
  // caller's session workspace (which is their personal workspace).
  const inv = db.prepare('SELECT id, workspace_id FROM workspace_invitations WHERE id = ?').get(invitationId);
  if (!inv) return { status: 404, error: 'invitation_not_found' };
  if (!ownsSharedWorkspace(db, inv.workspace_id, actorUserId)) {
    return { status: 403, error: 'owner_required' };
  }
  const now = Date.now();
  const info = db.prepare(
    'UPDATE workspace_invitations SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL AND redeemed_at IS NULL'
  ).run(now, invitationId);
  if (info.changes === 0) return { status: 404, error: 'invitation_not_found' };
  audit(db, { workspaceId: inv.workspace_id, actorUserId, eventType: 'invitation_revoked', targetId: invitationId, now });
  const notifyUserIds = workspaceMemberIds(db, inv.workspace_id);
  bumpSyncVersions(db, notifyUserIds, now);
  return { status: 200, ok: true, notifyUserIds };
}

export function invitationInfo(db, { token }) {
  // Possession of the token is the credential; reveals only what the
  // invitee needs to recognize the invitation. Never consumes it.
  const now = Date.now();
  const inv = db.prepare(
    `SELECT i.expires_at, i.redeemed_at, i.revoked_at,
            w.name AS workspace_name, u.display_name AS inviter_name,
            u.disabled_at AS inviter_disabled_at
     FROM workspace_invitations i
     JOIN workspaces w ON w.id = i.workspace_id
     LEFT JOIN users u ON u.id = i.created_by
     WHERE i.token_hash = ?`
  ).get(hashToken(token));
  // A disabled inviter's outstanding invitations are dead too (generic
  // error, same as revoked/expired); re-enabling revives unexpired ones.
  if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now || inv.inviter_disabled_at) {
    return { status: 404, error: 'invalid_or_expired_invitation' };
  }
  return {
    status: 200,
    workspaceName: inv.workspace_name,
    inviterName: inv.inviter_name || null,
    expiresAt: inv.expires_at,
  };
}

export function redeemInvitation(db, { token, displayName, deviceName = 'مرورگر جدید' }) {
  const name = String(displayName || '').trim();
  if (!name) return { status: 400, error: 'display_name_required' };
  if (name.length > 60) return { status: 400, error: 'invalid_display_name' };
  const tokenHash = hashToken(token);
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const inv = db.prepare(
      `SELECT i.id, i.workspace_id, i.expires_at, i.redeemed_at, i.revoked_at,
              u.disabled_at AS inviter_disabled_at
       FROM workspace_invitations i
       LEFT JOIN users u ON u.id = i.created_by
       WHERE i.token_hash = ?`
    ).get(tokenHash);
    if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now || inv.inviter_disabled_at) {
      db.exec('ROLLBACK');
      return { status: 400, error: 'invalid_or_expired_invitation' };
    }
    const userId = randomUUID();
    db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)').run(
      userId,
      name,
      hashToken(randomBytes(32).toString('hex')),
      now
    );
    const upd = db.prepare(
      'UPDATE workspace_invitations SET redeemed_at = ?, redeemed_by = ? WHERE id = ? AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > ?'
    ).run(now, userId, inv.id, now);
    if (upd.changes === 0) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'invitation_already_redeemed' };
    }
    db.prepare(
      'INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, ?, ?, ?)'
    ).run(inv.workspace_id, userId, 'member', 'active', now);
    const cred = createDeviceAndSession(db, { userId, deviceName: String(deviceName || 'مرورگر جدید').trim(), now });
    audit(db, { workspaceId: inv.workspace_id, actorUserId: userId, eventType: 'invitation_redeemed', targetId: inv.id, now });
    // Existing members learn about the new member live, not on next pull.
    const notifyUserIds = workspaceMemberIds(db, inv.workspace_id);
    bumpSyncVersions(db, notifyUserIds, now);
    db.exec('COMMIT');
    return {
      status: 201,
      notifyUserIds,
      user: { id: userId, displayName: name, role: 'member', workspaceId: inv.workspace_id, isSiteOwner: false },
      device: { id: cred.deviceId, displayName: String(deviceName || 'مرورگر جدید').trim() },
      sessionToken: cred.sessionToken,
      csrfToken: cred.csrfToken,
      expiresAt: cred.expiresAt,
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// Existing-account join: an already-authenticated user opens a workspace
// invite link and joins with their current account instead of creating a
// second one. Same single-use/expiry/revoke semantics as redeemInvitation;
// an already-active member gets a clear 409 and the invite is NOT consumed.
export function joinWorkspaceInvitation(db, { token, userId }) {
  const tokenHash = hashToken(token);
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const inv = db.prepare(
      `SELECT i.id, i.workspace_id, i.expires_at, i.redeemed_at, i.revoked_at,
              w.name AS workspace_name, u.disabled_at AS inviter_disabled_at
       FROM workspace_invitations i
       JOIN workspaces w ON w.id = i.workspace_id
       LEFT JOIN users u ON u.id = i.created_by
       WHERE i.token_hash = ?`
    ).get(tokenHash);
    if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now || inv.inviter_disabled_at) {
      db.exec('ROLLBACK');
      return { status: 400, error: 'invalid_or_expired_invitation' };
    }
    const existing = db.prepare(
      'SELECT role, status FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?'
    ).get(inv.workspace_id, userId);
    if (existing && existing.status === 'active') {
      db.exec('ROLLBACK');
      return { status: 409, error: 'already_member', workspaceId: inv.workspace_id, workspaceName: inv.workspace_name };
    }
    const upd = db.prepare(
      'UPDATE workspace_invitations SET redeemed_at = ?, redeemed_by = ? WHERE id = ? AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > ?'
    ).run(now, userId, inv.id, now);
    if (upd.changes === 0) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'invitation_already_redeemed' };
    }
    if (existing) {
      // Previously removed member rejoining via a fresh invite.
      db.prepare(
        "UPDATE workspace_memberships SET role = 'member', status = 'active', joined_at = ?, revoked_at = NULL, revoked_by = NULL WHERE workspace_id = ? AND user_id = ?"
      ).run(now, inv.workspace_id, userId);
    } else {
      db.prepare(
        'INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, ?, ?, ?)'
      ).run(inv.workspace_id, userId, 'member', 'active', now);
    }
    audit(db, { workspaceId: inv.workspace_id, actorUserId: userId, eventType: 'invitation_joined_existing', targetId: inv.id, now });
    const notifyUserIds = workspaceMemberIds(db, inv.workspace_id);
    bumpSyncVersions(db, notifyUserIds, now);
    db.exec('COMMIT');
    return { status: 200, ok: true, workspaceId: inv.workspace_id, workspaceName: inv.workspace_name, notifyUserIds };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

export function authenticateSession(db, request) {
  const cookies = parseCookies(request);
  let token = cookies[SESSION_COOKIE_NAME] || '';
  let viaCookie = Boolean(token);
  if (!token) {
    const m = /^Bearer ([a-f0-9]{64})$/.exec(request.headers?.authorization || '');
    if (m) {
      token = m[1];
      viaCookie = false;
    }
  }
  if (!token) return null;
  const now = Date.now();
  const row = db.prepare(`
    SELECT s.id AS sessionId, s.user_id AS userId, s.device_id AS deviceId, s.csrf_token_hash AS csrfTokenHash,
           s.expires_at AS expiresAt, s.revoked_at AS sessionRevokedAt, s.last_seen_at AS lastSeenAt,
           d.status AS deviceStatus, d.display_name AS deviceName, d.last_active_at AS deviceLastActiveAt,
           u.display_name AS displayName,
           (u.recovery_code_hash IS NOT NULL) AS hasRecoveryCode,
           u.is_site_owner AS isSiteOwner, u.disabled_at AS disabledAt,
           wm.workspace_id AS workspaceId, wm.role AS role, wm.status AS memberStatus
    FROM auth_sessions s
    JOIN devices d ON d.id = s.device_id
    JOIN users u ON u.id = s.user_id
    JOIN workspace_memberships wm ON wm.user_id = s.user_id
    WHERE s.token_hash = ?
    -- Prefer an active membership: a user removed from one workspace must
    -- keep authenticating via their remaining memberships instead of the
    -- LIMIT 1 landing on the revoked row. Oldest membership first keeps
    -- the session workspace stable (personal for the owner, first shared
    -- workspace for an invitee).
    ORDER BY CASE WHEN wm.status = 'active' THEN 0 ELSE 1 END, wm.joined_at ASC
    LIMIT 1
  `).get(hashToken(token));
  if (!row) return null;
  // Disabled accounts never authenticate, even if a session row somehow
  // escaped the revocation sweep in setSiteUserDisabled().
  if (row.sessionRevokedAt || row.expiresAt <= now || row.deviceStatus !== 'active' || row.memberStatus !== 'active' || row.disabledAt) {
    return null;
  }
  // Sliding renewal: once past half of SESSION_TTL, extend the expiry by a
  // full TTL from now. The write happens only when an extension is due
  // (at most once per half-TTL per session), never on every request.
  // Callers that hold the HTTP response re-issue the session cookie when
  // sessionRenewed is set, so the browser-side Max-Age slides too.
  let expiresAt = row.expiresAt;
  let sessionRenewed = false;
  // Throttle activity writes: last_seen/last_active only move when the
  // stored value is over 5 minutes old (sliding renewal above still
  // writes immediately when an extension is due).
  const activityStale = v => !v || now - Number(v) > 5 * 60 * 1000;
  if (expiresAt - now < SESSION_TTL_MS / 2) {
    expiresAt = now + SESSION_TTL_MS;
    sessionRenewed = true;
    db.prepare('UPDATE auth_sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')
      .run(now, expiresAt, row.sessionId);
  } else if (activityStale(row.lastSeenAt)) {
    db.prepare('UPDATE auth_sessions SET last_seen_at = ? WHERE id = ?').run(now, row.sessionId);
  }
  if (activityStale(row.deviceLastActiveAt)) {
    db.prepare('UPDATE devices SET last_active_at = ? WHERE id = ?').run(now, row.deviceId);
  }
  const csrfToken = sessionCsrfToken(token);
  const {lastSeenAt, deviceLastActiveAt, ...sessionRow} = row;
  return {
    ...sessionRow,
    hasRecoveryCode: Boolean(row.hasRecoveryCode),
    isSiteOwner: Boolean(row.isSiteOwner),
    expiresAt,
    viaCookie,
    csrfToken,
    sessionRenewed,
    // Only exposed on renewal, for re-issuing the cookie; never serialized
    // into a response body by callers.
    ...(sessionRenewed ? { sessionToken: token } : {}),
  };
}

export function verifyCsrf(request, session) {
  if (!session?.viaCookie) return true;
  const method = String(request.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const header = request.headers?.['x-csrf-token'] || '';
  if (!header) return false;
  return safeEqualStr(hashToken(header), session.csrfTokenHash) || safeEqualStr(header, session.csrfToken);
}

// Pairing codes: 12 Crockford-base32 chars = 60 bits of entropy (the old
// 8-hex code was 32 bits), displayed grouped XXXX-XXXX-XXXX. Only the
// hash of the normalized (ungrouped) code is stored. Issuing a new code
// invalidates every previous unused code for the user, so at most one
// code is ever live per account.
const PAIRING_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const PAIRING_CODE_LENGTH = 12;

export function normalizePairingCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function createPairingRequest(db, { userId, authorizingDeviceId, deviceName = 'دستگاه جدید' }) {
  // Defense in depth: a disabled account has no live session to reach
  // this with, but never issue a code for one.
  const account = db.prepare('SELECT disabled_at FROM users WHERE id = ?').get(userId);
  if (!account) return { status: 404, error: 'user_not_found' };
  if (account.disabled_at) return { status: 403, error: 'account_disabled' };
  const now = Date.now();
  const id = randomUUID();
  const bytes = randomBytes(PAIRING_CODE_LENGTH);
  let raw = '';
  // 256 is a multiple of 32, so masking is unbiased.
  for (let i = 0; i < PAIRING_CODE_LENGTH; i++) raw += PAIRING_ALPHABET[bytes[i] & 31];
  const code = raw.match(/.{4}/g).join('-');
  const expiresAt = now + PAIRING_TTL_MS;
  db.exec('BEGIN IMMEDIATE');
  try {
    // A fresh code kills every older unused one for this user.
    db.prepare('DELETE FROM device_pairing_requests WHERE user_id = ? AND redeemed_at IS NULL')
      .run(userId);
    // The owner asking for a new code also clears their account attempt
    // budget, so failed guesses cannot lock the owner out indefinitely.
    ensurePairingAttemptsTable(db);
    db.prepare('DELETE FROM pairing_attempts WHERE bucket = ?').run(`account:${userId}`);
    db.prepare(
      'INSERT INTO device_pairing_requests (id, user_id, code_hash, device_name, expires_at, created_at, authorized_at, authorized_device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, userId, hashToken(raw), String(deviceName || 'دستگاه جدید').trim(), expiresAt, now, now, authorizingDeviceId);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
  return { status: 201, pairing: { id, code, expiresAt } };
}

// Which account a presented code belongs to (any state), for attributing
// failed attempts to the per-account budget. Null for unknown codes:
// guessing never identifies an account, so those count per-IP only.
export function pairingAccountForCode(db, code) {
  const normalized = normalizePairingCode(code);
  if (normalized.length !== PAIRING_CODE_LENGTH) return null;
  const row = db.prepare('SELECT user_id FROM device_pairing_requests WHERE code_hash = ?')
    .get(hashToken(normalized));
  return row?.user_id || null;
}

// --- Pairing attempt budget (per IP + per account, fixed window) -----------
const pairingAttemptsReady = new WeakSet();
function ensurePairingAttemptsTable(db) {
  if (pairingAttemptsReady.has(db)) return;
  db.exec(`CREATE TABLE IF NOT EXISTS pairing_attempts (
    bucket TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    failures INTEGER NOT NULL DEFAULT 0
  )`);
  pairingAttemptsReady.add(db);
}

function pairingBuckets({ ip, accountId }) {
  const buckets = [];
  if (ip) buckets.push(`ip:${ip}`);
  if (accountId) buckets.push(`account:${accountId}`);
  return buckets;
}

export function checkPairingBudget(db, { ip, accountId, limit = 10, windowMs = 900_000, now = Date.now() }) {
  ensurePairingAttemptsTable(db);
  const max = Math.max(1, Number(limit) || 10);
  const window = Math.max(1000, Number(windowMs) || 900_000);
  for (const bucket of pairingBuckets({ ip, accountId })) {
    const row = db.prepare('SELECT window_start, failures FROM pairing_attempts WHERE bucket = ?')
      .get(bucket);
    if (!row || now - row.window_start >= window) continue;
    if (row.failures >= max) {
      return { ok: false, retryAfter: Math.max(1, Math.ceil((row.window_start + window - now) / 1000)) };
    }
  }
  return { ok: true };
}

export function recordPairingFailure(db, { ip, accountId, windowMs = 900_000, now = Date.now() }) {
  ensurePairingAttemptsTable(db);
  const window = Math.max(1000, Number(windowMs) || 900_000);
  for (const bucket of pairingBuckets({ ip, accountId })) {
    const row = db.prepare('SELECT window_start, failures FROM pairing_attempts WHERE bucket = ?')
      .get(bucket);
    if (!row || now - row.window_start >= window) {
      db.prepare(
        `INSERT INTO pairing_attempts (bucket, window_start, failures) VALUES (?, ?, 1)
         ON CONFLICT(bucket) DO UPDATE SET window_start = excluded.window_start, failures = 1`
      ).run(bucket, now);
    } else {
      db.prepare('UPDATE pairing_attempts SET failures = failures + 1 WHERE bucket = ?')
        .run(bucket);
    }
  }
}

export function clearPairingAttempts(db, { ip, accountId }) {
  ensurePairingAttemptsTable(db);
  for (const bucket of pairingBuckets({ ip, accountId })) {
    db.prepare('DELETE FROM pairing_attempts WHERE bucket = ?').run(bucket);
  }
}

export function authorizeAndRedeemPairing(db, { code, deviceName = 'دستگاه جفت‌شده' }) {
  const now = Date.now();
  const normalized = normalizePairingCode(code);
  if (normalized.length !== PAIRING_CODE_LENGTH) {
    return { status: 400, error: 'invalid_or_expired_pairing' };
  }
  const codeHash = hashToken(normalized);
  db.exec('BEGIN IMMEDIATE');
  try {
    const req = db.prepare(
      `SELECT p.id, p.user_id, p.expires_at, p.redeemed_at, u.disabled_at AS account_disabled_at FROM device_pairing_requests p JOIN devices d ON d.id=p.authorized_device_id AND d.user_id=p.user_id AND d.status='active' JOIN workspace_memberships m ON m.user_id=p.user_id AND m.status='active' JOIN users u ON u.id=p.user_id WHERE p.code_hash = ? AND p.authorized_at IS NOT NULL`
    ).get(codeHash);
    if (!req || req.redeemed_at || req.expires_at <= now || req.account_disabled_at) {
      db.exec('ROLLBACK');
      return { status: 400, error: 'invalid_or_expired_pairing', accountUserId: req?.user_id || null };
    }
    const upd = db.prepare(
      'UPDATE device_pairing_requests SET redeemed_at = ? WHERE id = ? AND redeemed_at IS NULL AND expires_at > ?'
    ).run(now, req.id, now);
    if (upd.changes === 0) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'pairing_already_redeemed' };
    }
    const userId = req.user_id;
    const cred = createDeviceAndSession(db, { userId, deviceName: String(deviceName || 'دستگاه جفت‌شده').trim(), now });
    audit(db, { actorUserId: userId, eventType: 'device_paired', targetId: cred.deviceId, now });
    bumpSyncVersions(db, [userId], now);
    db.exec('COMMIT');
    return {
      status: 201,
      userId,
      notifyUserIds: [userId],
      device: { id: cred.deviceId, displayName: String(deviceName || 'دستگاه جفت‌شده').trim() },
      sessionToken: cred.sessionToken,
      csrfToken: cred.csrfToken,
      expiresAt: cred.expiresAt,
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

export function revokeDevice(db, { actorUserId, workspaceId, deviceId }) {
  const dev = db.prepare('SELECT id, user_id, status FROM devices WHERE id = ?').get(deviceId);
  if (!dev) return { status: 404, error: 'device_not_found' };
  // Authorization is per-device-owner, never from the actor's session
  // role: every bootstrapped user is 'owner' of their personal
  // workspace, so the old actorRole check let any owner revoke any
  // device whose UUID they knew. Allowed: the device's own user
  // (settings device list), or the owner of a shared workspace the
  // device's user actively belongs to. A co-owner (owner-role member)
  // may not revoke the workspace owner's own device.
  let auditWorkspaceId = workspaceId;
  if (dev.user_id !== actorUserId) {
    const shared = db.prepare(
      `SELECT w.id FROM workspaces w
       LEFT JOIN workspace_memberships actor_m
         ON actor_m.workspace_id = w.id AND actor_m.user_id = ? AND actor_m.status = 'active'
       LEFT JOIN workspace_memberships target_m
         ON target_m.workspace_id = w.id AND target_m.user_id = ? AND target_m.status = 'active'
       WHERE w.kind = 'shared'
         AND (w.owner_user_id = ? OR actor_m.role = 'owner')
         AND (target_m.user_id IS NOT NULL OR w.owner_user_id = ?)
         AND NOT (w.owner_user_id = ? AND w.owner_user_id <> ?)
       LIMIT 1`
    ).get(actorUserId, dev.user_id, actorUserId, dev.user_id, dev.user_id, actorUserId);
    if (!shared) return { status: 403, error: 'forbidden' };
    auditWorkspaceId = shared.id;
  }
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE devices SET status = ?, revoked_at = ? WHERE id = ?').run('revoked', now, deviceId);
    db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE device_id = ? AND revoked_at IS NULL').run(now, deviceId);
    db.prepare('DELETE FROM device_pairing_requests WHERE authorized_device_id = ? AND redeemed_at IS NULL').run(deviceId);
    db.prepare('DELETE FROM push_devices WHERE device_id = ?').run(deviceId);
    audit(db, { workspaceId: auditWorkspaceId, actorUserId, eventType: 'device_revoked', targetId: deviceId, now });
    bumpSyncVersions(db, [dev.user_id], now);
    db.exec('COMMIT');
    return { status: 200, ok: true, notifyUserIds: [dev.user_id], revokedDeviceId: deviceId, revokedUserId: dev.user_id };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// A recovery code must not outlive the account's last workspace
// membership: redeemRecoveryCode re-provisions a personal workspace +
// owner membership for a user with none, so a member removed from their
// only workspace could otherwise resurrect a working account with a
// code generated before removal. Device/session revocation alone does
// NOT invalidate the code while a membership remains — regaining access
// after losing every device is exactly what the code exists for (the
// legacy revokeMember below kills all devices/sessions, but a target
// who still belongs to another workspace keeps their way back in).
// Call inside the removal transaction, after the membership update.
function invalidateRecoveryCodeIfNoMemberships(db, { userId, actorUserId, workspaceId, now }) {
  const active = db.prepare(
    "SELECT COUNT(*) AS n FROM workspace_memberships WHERE user_id = ? AND status = 'active'"
  ).get(userId).n;
  if (active > 0) return false;
  const info = db.prepare(
    'UPDATE users SET recovery_code_hash = NULL WHERE id = ? AND recovery_code_hash IS NOT NULL'
  ).run(userId);
  if (info.changes > 0) {
    audit(db, { workspaceId, actorUserId, eventType: 'recovery_code_invalidated', targetId: userId, now });
  }
  return info.changes > 0;
}

export function revokeMember(db, { actorUserId, workspaceId, targetUserId }) {
  if (actorUserId === targetUserId) return { status: 400, error: 'cannot_revoke_self' };
  // Resolve the shared workspace: explicit id, else any shared workspace the
  // actor owns where the target is an active member (the session workspace
  // is the owner's personal workspace and has no other members).
  let ws = db.prepare('SELECT id, kind, owner_user_id FROM workspaces WHERE id = ?').get(workspaceId);
  const targetIn = id => db.prepare(
    "SELECT 1 FROM workspace_memberships WHERE workspace_id = ? AND user_id = ? AND status = 'active'"
  ).get(id, targetUserId);
  if (!ws || ws.kind !== 'shared' || !targetIn(ws.id)) {
    ws = db.prepare(
      `SELECT w.id, w.kind, w.owner_user_id FROM workspaces w
       JOIN workspace_memberships wm ON wm.workspace_id = w.id AND wm.user_id = ? AND wm.status = 'active'
       WHERE w.kind = 'shared' AND w.owner_user_id = ? LIMIT 1`
    ).get(targetUserId, actorUserId) || ws;
  }
  if (!ws) return { status: 404, error: 'member_not_found' };
  workspaceId = ws.id;
  const actor = db.prepare(
    'SELECT role, status FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?'
  ).get(workspaceId, actorUserId);
  const isOwner = ws.owner_user_id === actorUserId
    || (actor && actor.status === 'active' && actor.role === 'owner');
  if (!isOwner) return { status: 403, error: 'owner_required' };
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const upd = db.prepare(
      'UPDATE workspace_memberships SET status = ?, revoked_at = ?, revoked_by = ? WHERE workspace_id = ? AND user_id = ? AND status = ?'
    ).run('revoked', now, actorUserId, workspaceId, targetUserId, 'active');
    if (upd.changes === 0) {
      db.exec('ROLLBACK');
      return { status: 404, error: 'member_not_found' };
    }
    invalidateRecoveryCodeIfNoMemberships(db, { userId: targetUserId, actorUserId, workspaceId, now });
    db.prepare('UPDATE devices SET status = ?, revoked_at = ? WHERE user_id = ?').run('revoked', now, targetUserId);
    db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, targetUserId);
    db.prepare('DELETE FROM device_pairing_requests WHERE user_id = ? AND redeemed_at IS NULL').run(targetUserId);
    db.prepare('DELETE FROM push_devices WHERE user_id = ?').run(targetUserId);
    db.prepare('DELETE FROM calendar_oauth_states WHERE user_id = ?').run(targetUserId);
    audit(db, { workspaceId, actorUserId, eventType: 'member_revoked', targetId: targetUserId, now });
    const notifyUserIds = [...workspaceMemberIds(db, workspaceId), targetUserId];
    bumpSyncVersions(db, notifyUserIds, now);
    db.exec('COMMIT');
    return { status: 200, ok: true, notifyUserIds, revokedUserId: targetUserId };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Account recovery code
//
// A recovery code is the only way back in when every session/device is gone
// (pairing needs a live session, invitations create a new user). The code
// stays valid until the user regenerates it: it is meant to be written down
// once and kept, like a printed backup code, so redeeming does NOT consume
// it. That is safe because the code carries ~100 bits of entropy, only its
// hash is stored, and redemption is rate-limited by the caller (app.js).
// Regenerating replaces the hash and thereby invalidates the old code.
// ---------------------------------------------------------------------------

// Crockford base32 alphabet (no I/L/O/U): 20 chars x 5 bits = 100 bits.
const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RECOVERY_CODE_LENGTH = 20;

export function normalizeRecoveryCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    // Crockford decoding: look-alike letters typed by hand map to digits.
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function generateRecoveryCode(db, { userId }) {
  const account = db.prepare('SELECT disabled_at FROM users WHERE id = ?').get(userId);
  if (!account) return { status: 404, error: 'user_not_found' };
  if (account.disabled_at) return { status: 403, error: 'account_disabled' };
  const bytes = randomBytes(RECOVERY_CODE_LENGTH);
  let raw = '';
  // 256 is a multiple of 32, so masking is unbiased.
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i++) raw += RECOVERY_ALPHABET[bytes[i] & 31];
  const recoveryCode = raw.match(/.{4}/g).join('-');
  const now = Date.now();
  const info = db.prepare('UPDATE users SET recovery_code_hash = ? WHERE id = ?')
    .run(hashToken(raw), userId);
  if (info.changes === 0) return { status: 404, error: 'user_not_found' };
  audit(db, { actorUserId: userId, eventType: 'recovery_code_generated', targetId: userId, now });
  bumpSyncVersions(db, [userId], now);
  // Shown once; only the hash is kept.
  return { status: 200, recoveryCode, notifyUserIds: [userId] };
}

export function redeemRecoveryCode(db, { code, deviceName = 'دستگاه بازیابی' }) {
  const normalized = normalizeRecoveryCode(code);
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const user = normalized.length === RECOVERY_CODE_LENGTH
      ? db.prepare('SELECT id, display_name, disabled_at, is_site_owner FROM users WHERE recovery_code_hash = ?')
          .get(hashToken(normalized))
      : null;
    // Disabled accounts get the same generic error as a wrong code:
    // unauthenticated callers must not learn an account exists or that
    // it was disabled. The code itself is NOT invalidated by disabling,
    // so it works again after re-enable.
    if (!user || user.disabled_at) {
      db.exec('ROLLBACK');
      // Generic error: never reveal whether a code/user exists.
      return { status: 400, error: 'invalid_recovery_code' };
    }
    // authenticateSession joins workspace_memberships, so a user with no
    // active membership (e.g. removed from their only shared workspace)
    // would get a session that never authenticates. Recovery must actually
    // let them back in: ensure their personal workspace + an active owner
    // membership row for it. No default projects are seeded.
    const activeMemberships = db.prepare(
      "SELECT workspace_id, role FROM workspace_memberships WHERE user_id = ? AND status = 'active' ORDER BY joined_at ASC"
    ).all(user.id);
    let personal = db.prepare(
      "SELECT id FROM workspaces WHERE owner_user_id = ? AND kind = 'personal'"
    ).get(user.id);
    if (activeMemberships.length === 0) {
      if (!personal) {
        const personalId = randomUUID();
        db.prepare(
          'INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)'
        ).run(personalId, 'شخصی', user.id, now, 'personal', '#8be0a4');
        personal = { id: personalId };
      }
      db.prepare(
        `INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at)
         VALUES (?, ?, 'owner', 'active', ?)
         ON CONFLICT(workspace_id, user_id)
         DO UPDATE SET role = 'owner', status = 'active', revoked_at = NULL, revoked_by = NULL`
      ).run(personal.id, user.id, now);
      activeMemberships.push({ workspace_id: personal.id, role: 'owner' });
    }
    const name = String(deviceName || 'دستگاه بازیابی').trim() || 'دستگاه بازیابی';
    const cred = createDeviceAndSession(db, { userId: user.id, deviceName: name, now });
    audit(db, { actorUserId: user.id, eventType: 'recovery_code_redeemed', targetId: cred.deviceId, now });
    bumpSyncVersions(db, [user.id], now);
    db.exec('COMMIT');
    // Same shape as invite redeem. Role/workspace prefer the personal
    // workspace the user owns, else their oldest active membership.
    const primary = personal
      ? { workspace_id: personal.id, role: 'owner' }
      : activeMemberships[0];
    return {
      status: 201,
      notifyUserIds: [user.id],
      user: { id: user.id, displayName: user.display_name, role: primary.role, workspaceId: primary.workspace_id, isSiteOwner: Boolean(user.is_site_owner) },
      device: { id: cred.deviceId, displayName: name },
      sessionToken: cred.sessionToken,
      csrfToken: cred.csrfToken,
      expiresAt: cred.expiresAt,
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Per-workspace member management
//
// Unlike the legacy revokeMember() above (global: kills every device and
// session), these operate on exactly one workspace. The removed user's
// sessions/devices are NOT revoked; they simply lose access to this
// workspace and keep everything else.
// ---------------------------------------------------------------------------

// Sync-version timestamp log: when each per-user sync version became
// current. v5.js stale-overwrite detection compares entity updated_at
// against the moment the client's baseVersion was current to tell
// "modified on the server after baseVersion" apart from a legitimate
// offline edit of an untouched entity. Lazily created like
// pairing_attempts (no migration); versions that predate the log have
// no row and stale detection falls back to warning conservatively.
// Only the newest 1000 versions per user are kept.
function ensureSyncVersionLog(db) {
  // No ready-cache: this runs inside caller transactions, and a rollback
  // would undo the CREATE while a cache still claimed the table exists.
  db.exec(`CREATE TABLE IF NOT EXISTS v5_sync_version_log (
    user_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, version)
  )`);
}

// Record the user's current v5_sync_state version as becoming current
// at `now`. Call right after bumping (or first creating) the row,
// inside the same transaction.
export function recordSyncVersion(db, userId, now = Date.now()) {
  ensureSyncVersionLog(db);
  const row = db.prepare('SELECT version FROM v5_sync_state WHERE user_id = ?').get(userId);
  if (!row) return;
  db.prepare(
    `INSERT INTO v5_sync_version_log (user_id, version, created_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id, version) DO UPDATE SET created_at = excluded.created_at`
  ).run(userId, row.version, now);
  db.prepare('DELETE FROM v5_sync_version_log WHERE user_id = ? AND version < ?')
    .run(userId, row.version - 1000);
}

// When `version` became current for the user, or null when unknown
// (predates the log, pruned, or never existed).
export function syncVersionCreatedAt(db, userId, version) {
  ensureSyncVersionLog(db);
  const row = db.prepare(
    'SELECT created_at FROM v5_sync_version_log WHERE user_id = ? AND version = ?'
  ).get(userId, version);
  return row ? row.created_at : null;
}

// Mirror of v5.js bumpVersions() without the SSE push (the subscriber map
// lives in the v5 handler closure). Callers return the bumped user ids as
// notifyUserIds and app.js pushes them through v5Handler.notifyUsers so
// clients pull immediately; the bump itself commits with the change.
function bumpSyncVersions(db, userIds, now) {
  for (const id of new Set(userIds)) {
    db.prepare(
      `INSERT INTO v5_sync_state (user_id, version, updated_at) VALUES (?, 1, ?)
       ON CONFLICT(user_id) DO UPDATE SET version = version + 1, updated_at = excluded.updated_at`
    ).run(id, now);
    recordSyncVersion(db, id, now);
  }
}

// Active members plus the workspace owner (who may have no membership
// row): everyone whose client must learn about a membership/invite change.
function workspaceMemberIds(db, workspaceId) {
  const ws = db.prepare('SELECT owner_user_id FROM workspaces WHERE id = ?').get(workspaceId);
  const ids = db.prepare(
    "SELECT user_id FROM workspace_memberships WHERE workspace_id = ? AND status = 'active'"
  ).all(workspaceId).map(r => r.user_id);
  if (ws) ids.push(ws.owner_user_id);
  return [...new Set(ids)];
}

function workspaceAccess(db, workspaceId, userId) {
  const ws = db.prepare('SELECT id, kind, owner_user_id, created_at FROM workspaces WHERE id = ?').get(workspaceId);
  if (!ws) return null;
  const member = db.prepare(
    "SELECT role, status FROM workspace_memberships WHERE workspace_id = ? AND user_id = ? AND status = 'active'"
  ).get(workspaceId, userId);
  const isOwner = ws.owner_user_id === userId || member?.role === 'owner';
  if (!isOwner && !member) return null;
  return { ws, member, isOwner };
}

export function listWorkspaceMembers(db, { workspaceId, actorUserId }) {
  if (!workspaceId) return { status: 400, error: 'workspace_id_required' };
  const access = workspaceAccess(db, workspaceId, actorUserId);
  // Unknown workspace and non-member are indistinguishable: 403 either way.
  if (!access) return { status: 403, error: 'forbidden' };
  const { ws } = access;
  const rows = db.prepare(
    `SELECT wm.user_id AS userId, u.display_name AS displayName, wm.role, wm.joined_at AS joinedAt
     FROM workspace_memberships wm JOIN users u ON u.id = wm.user_id
     WHERE wm.workspace_id = ? AND wm.status = 'active'
     ORDER BY wm.joined_at ASC`
  ).all(workspaceId);
  const members = rows.map(r => ({
    userId: r.userId,
    displayName: r.displayName,
    role: r.role,
    joinedAt: r.joinedAt,
    isOwner: r.userId === ws.owner_user_id || r.role === 'owner',
  }));
  // V5-created shared workspaces have no membership row for the owner
  // (see 006_v5_domain.sql); synthesize their entry like v5.js membersOf.
  if (!members.some(m => m.userId === ws.owner_user_id)) {
    const owner = db.prepare('SELECT display_name FROM users WHERE id = ?').get(ws.owner_user_id);
    if (owner) {
      members.unshift({
        userId: ws.owner_user_id,
        displayName: owner.display_name,
        role: 'owner',
        joinedAt: ws.created_at,
        isOwner: true,
      });
    }
  }
  return { status: 200, members };
}

export function removeWorkspaceMember(db, { workspaceId, actorUserId, targetUserId }) {
  if (!workspaceId) return { status: 400, error: 'workspace_id_required' };
  if (!targetUserId) return { status: 400, error: 'user_id_required' };
  if (actorUserId === targetUserId) return { status: 400, error: 'cannot_remove_self' };
  const access = workspaceAccess(db, workspaceId, actorUserId);
  if (!access || !access.isOwner) return { status: 403, error: 'owner_required' };
  const { ws } = access;
  if (targetUserId === ws.owner_user_id) return { status: 400, error: 'cannot_remove_owner' };
  const target = db.prepare(
    "SELECT role FROM workspace_memberships WHERE workspace_id = ? AND user_id = ? AND status = 'active'"
  ).get(workspaceId, targetUserId);
  if (!target) return { status: 404, error: 'member_not_found' };
  if (target.role === 'owner') return { status: 400, error: 'cannot_remove_owner' };

  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const upd = db.prepare(
      "UPDATE workspace_memberships SET status = 'revoked', revoked_at = ?, revoked_by = ? WHERE workspace_id = ? AND user_id = ? AND status = 'active'"
    ).run(now, actorUserId, workspaceId, targetUserId);
    if (upd.changes === 0) {
      db.exec('ROLLBACK');
      return { status: 404, error: 'member_not_found' };
    }
    // Losing the last active membership also kills the recovery code
    // (see invalidateRecoveryCodeIfNoMemberships); sessions/devices are
    // deliberately left alone below, they simply stop authenticating
    // when no active membership remains.
    invalidateRecoveryCodeIfNoMemberships(db, { userId: targetUserId, actorUserId, workspaceId, now });
    // Team memberships in this workspace's teams only.
    db.prepare(
      `DELETE FROM workspace_team_members
       WHERE user_id = ? AND team_id IN (SELECT id FROM workspace_teams WHERE workspace_id = ?)`
    ).run(targetUserId, workspaceId);
    // Tasks in this workspace assigned to the removed user revert to their
    // creator, unassigned. (Tasks they created for others are untouched.)
    db.prepare(
      `UPDATE tasks
       SET assignee_id = creator_id, assignee_name = NULL, assignment_status = 'none',
           updated_at = ?, version = version + 1
       WHERE workspace_id = ? AND assignee_id = ?`
    ).run(now, workspaceId, targetUserId);
    // Their private plans for this workspace's tasks go with the access.
    db.prepare(
      `DELETE FROM private_plans
       WHERE user_id = ? AND task_id IN (SELECT id FROM tasks WHERE workspace_id = ?)`
    ).run(targetUserId, workspaceId);
    audit(db, { workspaceId, actorUserId, eventType: 'member_removed', targetId: targetUserId, now });
    // Remaining members (incl. owner) + the removed user, so every client
    // pulls the new state. Sessions/devices are deliberately not revoked.
    const remaining = db.prepare(
      "SELECT user_id FROM workspace_memberships WHERE workspace_id = ? AND status = 'active'"
    ).all(workspaceId).map(r => r.user_id);
    const notifyUserIds = [...new Set([...remaining, ws.owner_user_id, targetUserId])];
    bumpSyncVersions(db, notifyUserIds, now);
    db.exec('COMMIT');
    return { status: 200, ok: true, notifyUserIds, removedUserId: targetUserId };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Site invitation («دعوت به کارنما») + site account management
//
// The site owner is the bootstrap user (users.is_site_owner, migration
// 013; exactly one, enforced by a partial unique index). Only the site
// owner can create/list/revoke site invitations and list/disable/enable
// site accounts; everyone else gets 403 site_owner_required.
//
// A site invitation mirrors a workspace invitation (hashed token,
// single-use, expiry, revoke, fragment link #join=TOKEN) but redeeming
// it creates an isolated account: its own personal workspace (no
// default projects) and NO membership in any of the owner's or anyone
// else's workspaces. Isolation is the existing workspace authz — the
// new account simply has no access rows for other people's workspaces.
//
// Quotas: active site invitations are capped at 20, like workspace
// invitations. Per-user entity/sync quotas (tasks, workspaces, storage)
// are deliberately deferred — see docs/architecture/
// authorization-matrix.md — because capping them safely needs product
// limits that do not exist yet and must not break current behavior.
// ---------------------------------------------------------------------------

const SITE_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ACTIVE_SITE_INVITATIONS = 20;

export function isSiteOwner(db, userId) {
  if (!userId) return false;
  const row = db.prepare('SELECT is_site_owner, disabled_at FROM users WHERE id = ?').get(userId);
  return Boolean(row && row.is_site_owner && !row.disabled_at);
}

export function createSiteInvitation(db, { actorUserId }) {
  if (!isSiteOwner(db, actorUserId)) return { status: 403, error: 'site_owner_required' };
  const now = Date.now();
  const active = db.prepare(
    'SELECT COUNT(*) AS n FROM site_invitations WHERE revoked_at IS NULL AND redeemed_at IS NULL AND expires_at > ?'
  ).get(now).n;
  if (active >= MAX_ACTIVE_SITE_INVITATIONS) {
    return { status: 429, error: 'too_many_active_invitations' };
  }
  const id = randomUUID();
  const token = randomBytes(24).toString('hex');
  const expiresAt = now + SITE_INVITE_TTL_MS;
  db.prepare(
    'INSERT INTO site_invitations (id, token_hash, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, hashToken(token), actorUserId, expiresAt, now);
  audit(db, { actorUserId, eventType: 'site_invitation_created', targetId: id, now });
  bumpSyncVersions(db, [actorUserId], now);
  return {
    status: 201,
    invitation: { id, expiresAt, createdAt: now },
    token,
    notifyUserIds: [actorUserId],
  };
}

export function listSiteInvitations(db, { actorUserId }) {
  if (!isSiteOwner(db, actorUserId)) return { status: 403, error: 'site_owner_required' };
  const now = Date.now();
  const invitations = db.prepare(
    `SELECT id, created_at AS createdAt, expires_at AS expiresAt,
            redeemed_at AS redeemedAt, revoked_at AS revokedAt
     FROM site_invitations
     WHERE revoked_at IS NULL AND redeemed_at IS NULL AND expires_at > ?
     ORDER BY created_at DESC`
  ).all(now).map(r => ({ ...r, status: 'active' }));
  return { status: 200, invitations };
}

export function revokeSiteInvitation(db, { actorUserId, invitationId }) {
  if (!isSiteOwner(db, actorUserId)) return { status: 403, error: 'site_owner_required' };
  const now = Date.now();
  const info = db.prepare(
    'UPDATE site_invitations SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL AND redeemed_at IS NULL'
  ).run(now, invitationId);
  if (info.changes === 0) return { status: 404, error: 'invitation_not_found' };
  audit(db, { actorUserId, eventType: 'site_invitation_revoked', targetId: invitationId, now });
  bumpSyncVersions(db, [actorUserId], now);
  return { status: 200, ok: true, notifyUserIds: [actorUserId] };
}

export function siteInvitationInfo(db, { token }) {
  // Possession of the token is the credential; reveals only the site
  // name and who invited them. Never consumes the invitation, and an
  // unknown/revoked/redeemed/expired token is indistinguishable.
  const now = Date.now();
  const inv = db.prepare(
    `SELECT i.expires_at, i.redeemed_at, i.revoked_at,
            u.display_name AS inviter_name, u.is_site_owner, u.disabled_at
     FROM site_invitations i
     LEFT JOIN users u ON u.id = i.created_by
     WHERE i.token_hash = ?`
  ).get(hashToken(token));
  if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now
    || !inv.is_site_owner || inv.disabled_at) {
    return { status: 404, error: 'invalid_or_expired_invitation' };
  }
  return {
    status: 200,
    siteName: 'کارنما',
    inviterName: inv.inviter_name || null,
    expiresAt: inv.expires_at,
  };
}

export function redeemSiteInvitation(db, { token, displayName, deviceName = 'مرورگر جدید' }) {
  const name = String(displayName || '').trim();
  if (!name) return { status: 400, error: 'display_name_required' };
  if (name.length > 60) return { status: 400, error: 'invalid_display_name' };
  const tokenHash = hashToken(token);
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const inv = db.prepare(
      `SELECT i.id, i.created_by, i.expires_at, i.redeemed_at, i.revoked_at,
              u.is_site_owner, u.disabled_at
       FROM site_invitations i
       LEFT JOIN users u ON u.id = i.created_by
       WHERE i.token_hash = ?`
    ).get(tokenHash);
    if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now
      || !inv.is_site_owner || inv.disabled_at) {
      db.exec('ROLLBACK');
      return { status: 400, error: 'invalid_or_expired_invitation' };
    }
    const userId = randomUUID();
    const workspaceId = randomUUID();
    db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)').run(
      userId,
      name,
      hashToken(randomBytes(32).toString('hex')),
      now
    );
    const upd = db.prepare(
      'UPDATE site_invitations SET redeemed_at = ?, redeemed_by = ? WHERE id = ? AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > ?'
    ).run(now, userId, inv.id, now);
    if (upd.changes === 0) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'invitation_already_redeemed' };
    }
    // Own personal workspace only — no default projects and NO shared
    // membership, exactly like bootstrap but without site ownership.
    // The owner membership row is what authenticateSession() joins on.
    db.prepare('INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)').run(
      workspaceId,
      'شخصی',
      userId,
      now,
      'personal',
      '#C6F16D'
    );
    db.prepare(
      'INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, ?, ?, ?)'
    ).run(workspaceId, userId, 'owner', 'active', now);
    const cred = createDeviceAndSession(db, { userId, deviceName: String(deviceName || 'مرورگر جدید').trim(), now });
    audit(db, { workspaceId, actorUserId: userId, eventType: 'site_invitation_redeemed', targetId: inv.id, now });
    // The site owner's settings list learns about the new account live.
    const notifyUserIds = [...new Set([userId, inv.created_by])];
    bumpSyncVersions(db, notifyUserIds, now);
    db.exec('COMMIT');
    return {
      status: 201,
      notifyUserIds,
      workspace: { id: workspaceId, name: 'شخصی', kind: 'personal' },
      user: { id: userId, displayName: name, role: 'owner', workspaceId, isSiteOwner: false },
      device: { id: cred.deviceId, displayName: String(deviceName || 'مرورگر جدید').trim() },
      sessionToken: cred.sessionToken,
      csrfToken: cred.csrfToken,
      expiresAt: cred.expiresAt,
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// users.created_at is TEXT-affinity: bootstrap/invite rows hold epoch-ms
// digit strings (node:sqlite binds JS numbers as REAL, so they land as
// e.g. '1797765565168.0'), legacy rows hold ISO strings. Normalize both
// to epoch ms.
function joinedAtMs(value) {
  if (typeof value === 'number') return Math.round(value);
  const s = String(value ?? '');
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

export function listSiteUsers(db, { actorUserId }) {
  if (!isSiteOwner(db, actorUserId)) return { status: 403, error: 'site_owner_required' };
  const rows = db.prepare(
    `SELECT u.id, u.display_name AS displayName, u.created_at AS createdAt,
            u.is_site_owner AS isSiteOwner, u.disabled_at AS disabledAt,
            (u.recovery_code_hash IS NOT NULL) AS hasRecoveryCode,
            (SELECT COUNT(*) FROM (
               SELECT id FROM workspaces WHERE owner_user_id = u.id
               UNION
               SELECT workspace_id FROM workspace_memberships
               WHERE user_id = u.id AND status = 'active'
             )) AS workspaceCount
     FROM users u
     ORDER BY u.is_site_owner DESC, u.rowid ASC`
  ).all();
  return {
    status: 200,
    users: rows.map(r => ({
      id: r.id,
      displayName: r.displayName,
      joinedAt: joinedAtMs(r.createdAt),
      workspaceCount: r.workspaceCount,
      isSiteOwner: Boolean(r.isSiteOwner),
      hasRecoveryCode: Boolean(r.hasRecoveryCode),
      disabledAt: r.disabledAt ?? null,
      status: r.disabledAt ? 'disabled' : 'active',
    })),
  };
}

export function setSiteUserDisabled(db, { actorUserId, targetUserId, disabled }) {
  if (!isSiteOwner(db, actorUserId)) return { status: 403, error: 'site_owner_required' };
  const target = db.prepare(
    'SELECT id, display_name, is_site_owner, disabled_at FROM users WHERE id = ?'
  ).get(targetUserId);
  if (!target) return { status: 404, error: 'user_not_found' };
  // The site owner can never be disabled (including by themselves):
  // that would lock the only account that can undo it.
  if (disabled && target.is_site_owner) {
    return { status: 400, error: 'cannot_disable_site_owner' };
  }
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (disabled) {
      // Sessions/devices die immediately and every way back in is
      // blocked (authenticateSession, pairing, recovery, invitations
      // this user created). Memberships, tasks and the recovery code
      // are retained untouched, so re-enabling restores the account
      // as-is; the user then logs in again via their recovery code
      // (old sessions/devices stay revoked, pairing codes are gone).
      db.prepare('UPDATE users SET disabled_at = ? WHERE id = ? AND disabled_at IS NULL')
        .run(now, targetUserId);
      db.prepare('UPDATE devices SET status = ?, revoked_at = ? WHERE user_id = ?')
        .run('revoked', now, targetUserId);
      db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
        .run(now, targetUserId);
      db.prepare('DELETE FROM device_pairing_requests WHERE user_id = ? AND redeemed_at IS NULL')
        .run(targetUserId);
      db.prepare('DELETE FROM push_devices WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM calendar_oauth_states WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM user_tokens WHERE user_id = ?').run(targetUserId);
      // Disabling an account must also revoke its delegated MCP connections;
      // re-enabling the account must not revive any old grant.
      db.prepare('UPDATE mcp_grants SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, targetUserId);
      db.prepare('DELETE FROM mcp_authorizations WHERE user_id = ?').run(targetUserId);
      audit(db, { actorUserId, eventType: 'site_user_disabled', targetId: targetUserId, now });
    } else {
      db.prepare('UPDATE users SET disabled_at = NULL WHERE id = ?').run(targetUserId);
      audit(db, { actorUserId, eventType: 'site_user_enabled', targetId: targetUserId, now });
    }
    const notifyUserIds = [...new Set([actorUserId, targetUserId])];
    bumpSyncVersions(db, notifyUserIds, now);
    db.exec('COMMIT');
    return {
      status: 200,
      ok: true,
      notifyUserIds,
      targetUserId,
      disabled: Boolean(disabled),
      user: {
        id: target.id,
        displayName: target.display_name,
        isSiteOwner: Boolean(target.is_site_owner),
        status: disabled ? 'disabled' : 'active',
      },
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

// Return path for a re-enabled account whose owner never created a
// recovery code (disable revoked every session/device, so without a
// code the account is locked forever): the site owner issues a fresh
// recovery code for the target user and hands it over out of band.
// Shown once, hash-only storage, audited; replaces any previous code.
export function issueRecoveryCodeForUser(db, { actorUserId, targetUserId }) {
  if (!isSiteOwner(db, actorUserId)) return { status: 403, error: 'site_owner_required' };
  const target = db.prepare(
    'SELECT id, display_name, disabled_at FROM users WHERE id = ?'
  ).get(targetUserId);
  if (!target) return { status: 404, error: 'user_not_found' };
  if (target.disabled_at) return { status: 409, error: 'account_disabled' };
  const res = generateRecoveryCode(db, { userId: targetUserId });
  if (res.error) return res;
  const now = Date.now();
  audit(db, { actorUserId, eventType: 'recovery_code_issued_by_site_owner', targetId: targetUserId, now });
  return {
    status: 200,
    recoveryCode: res.recoveryCode,
    user: { id: target.id, displayName: target.display_name },
    notifyUserIds: res.notifyUserIds,
  };
}
