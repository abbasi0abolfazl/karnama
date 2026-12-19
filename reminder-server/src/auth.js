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
    db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)').run(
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
    for (const [pname, pcolor] of [['دانشگاه', '#7c9eff'], ['تدریس', '#ffb86b'], ['تحقیق', '#8be0a4']]) {
      db.prepare(
        'INSERT INTO projects (id, workspace_id, name, color, archived, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)'
      ).run(randomUUID(), workspaceId, pname, pcolor, userId, now, now);
    }
    const cred = createDeviceAndSession(db, { userId, deviceName: String(deviceName || 'مرورگر اصلی').trim(), now });
    audit(db, { workspaceId, actorUserId: userId, eventType: 'owner_bootstrap', targetId: userId, now });
    db.exec('COMMIT');
    return {
      status: 201,
      workspace: { id: workspaceId, name: 'شخصی', kind: 'personal' },
      user: { id: userId, displayName: name, role: 'owner' },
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
  return { status: 201, invitation: { id, workspaceId, expiresAt }, token };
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
  return { status: 200, ok: true };
}

export function invitationInfo(db, { token }) {
  // Possession of the token is the credential; reveals only what the
  // invitee needs to recognize the invitation. Never consumes it.
  const now = Date.now();
  const inv = db.prepare(
    `SELECT i.expires_at, i.redeemed_at, i.revoked_at,
            w.name AS workspace_name, u.display_name AS inviter_name
     FROM workspace_invitations i
     JOIN workspaces w ON w.id = i.workspace_id
     LEFT JOIN users u ON u.id = i.created_by
     WHERE i.token_hash = ?`
  ).get(hashToken(token));
  if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now) {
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
  const tokenHash = hashToken(token);
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const inv = db.prepare(
      'SELECT id, workspace_id, expires_at, redeemed_at, revoked_at FROM workspace_invitations WHERE token_hash = ?'
    ).get(tokenHash);
    if (!inv || inv.revoked_at || inv.redeemed_at || inv.expires_at <= now) {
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
    db.exec('COMMIT');
    return {
      status: 201,
      user: { id: userId, displayName: name, role: 'member', workspaceId: inv.workspace_id },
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
           s.expires_at AS expiresAt, s.revoked_at AS sessionRevokedAt,
           d.status AS deviceStatus, d.display_name AS deviceName,
           u.display_name AS displayName,
           wm.workspace_id AS workspaceId, wm.role AS role, wm.status AS memberStatus
    FROM auth_sessions s
    JOIN devices d ON d.id = s.device_id
    JOIN users u ON u.id = s.user_id
    JOIN workspace_memberships wm ON wm.user_id = s.user_id
    WHERE s.token_hash = ?
    LIMIT 1
  `).get(hashToken(token));
  if (!row) return null;
  if (row.sessionRevokedAt || row.expiresAt <= now || row.deviceStatus !== 'active' || row.memberStatus !== 'active') {
    return null;
  }
  db.prepare('UPDATE auth_sessions SET last_seen_at = ? WHERE id = ?').run(now, row.sessionId);
  db.prepare('UPDATE devices SET last_active_at = ? WHERE id = ?').run(now, row.deviceId);
  const csrfToken = sessionCsrfToken(token);
  return { ...row, viaCookie, csrfToken };
}

export function verifyCsrf(request, session) {
  if (!session?.viaCookie) return true;
  const method = String(request.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const header = request.headers?.['x-csrf-token'] || '';
  if (!header) return false;
  return safeEqualStr(hashToken(header), session.csrfTokenHash) || safeEqualStr(header, session.csrfToken);
}

export function createPairingRequest(db, { userId, authorizingDeviceId, deviceName = 'دستگاه جدید' }) {
  const now = Date.now();
  const id = randomUUID();
  const code = randomBytes(4).toString('hex').toUpperCase();
  const expiresAt = now + PAIRING_TTL_MS;
  db.prepare(
    'INSERT INTO device_pairing_requests (id, user_id, code_hash, device_name, expires_at, created_at, authorized_at, authorized_device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, userId, hashToken(code), String(deviceName || 'دستگاه جدید').trim(), expiresAt, now, now, authorizingDeviceId);
  return { status: 201, pairing: { id, code, expiresAt } };
}

export function authorizeAndRedeemPairing(db, { code, deviceName = 'دستگاه جفت‌شده' }) {
  const now = Date.now();
  const codeHash = hashToken(String(code || '').trim().toUpperCase());
  db.exec('BEGIN IMMEDIATE');
  try {
    const req = db.prepare(
      `SELECT p.id, p.user_id, p.expires_at, p.redeemed_at FROM device_pairing_requests p JOIN devices d ON d.id=p.authorized_device_id AND d.user_id=p.user_id AND d.status='active' JOIN workspace_memberships m ON m.user_id=p.user_id AND m.status='active' WHERE p.code_hash = ? AND p.authorized_at IS NOT NULL`
    ).get(codeHash);
    if (!req || req.redeemed_at || req.expires_at <= now) {
      db.exec('ROLLBACK');
      return { status: 400, error: 'invalid_or_expired_pairing' };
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
    db.exec('COMMIT');
    return {
      status: 201,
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

export function revokeDevice(db, { actorUserId, actorRole, workspaceId, deviceId }) {
  const dev = db.prepare('SELECT id, user_id, status FROM devices WHERE id = ?').get(deviceId);
  if (!dev) return { status: 404, error: 'device_not_found' };
  if (dev.user_id !== actorUserId && actorRole !== 'owner') {
    return { status: 403, error: 'forbidden' };
  }
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE devices SET status = ?, revoked_at = ? WHERE id = ?').run('revoked', now, deviceId);
    db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE device_id = ? AND revoked_at IS NULL').run(now, deviceId);
    db.prepare('DELETE FROM device_pairing_requests WHERE authorized_device_id = ? AND redeemed_at IS NULL').run(deviceId);
    db.prepare('DELETE FROM push_devices WHERE device_id = ?').run(deviceId);
    audit(db, { workspaceId, actorUserId, eventType: 'device_revoked', targetId: deviceId, now });
    db.exec('COMMIT');
    return { status: 200, ok: true };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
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
    db.prepare('UPDATE devices SET status = ?, revoked_at = ? WHERE user_id = ?').run('revoked', now, targetUserId);
    db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, targetUserId);
    db.prepare('DELETE FROM device_pairing_requests WHERE user_id = ? AND redeemed_at IS NULL').run(targetUserId);
    db.prepare('DELETE FROM push_devices WHERE user_id = ?').run(targetUserId);
    db.prepare('DELETE FROM calendar_oauth_states WHERE user_id = ?').run(targetUserId);
    audit(db, { workspaceId, actorUserId, eventType: 'member_revoked', targetId: targetUserId, now });
    db.exec('COMMIT');
    return { status: 200, ok: true };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}
