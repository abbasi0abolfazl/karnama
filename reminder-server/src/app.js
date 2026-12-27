import {createHash, randomBytes, randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createTeamPush} from './reminders/team-push.js';
import {createCalendarService} from './calendar.js';
import {formatDelegation, DELEGATION_SELECT, parseValidDate, parseValidTime, parseValidSlot, resolveTeamProject, validateSenderPatchFields, RECIPIENT_FORBIDDEN_FIELDS} from './team-contract.js';
import {inferReportCategory, REPORT_CATEGORY_IDS} from './report-helpers.js';

const AUDIO_MIME_MAP = {
  'audio/mp4': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/mp4a-latm': 'audio/mp4',
  'audio/m4a': 'audio/m4a',
  'audio/aac': 'audio/aac',
  'audio/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mp3',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
};
const MAX_AUDIO_BASE64_CHARS = 5_600_000;
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const MAX_AUDIO_REQUEST_BYTES = 6_000_000;

function normalizeAudioMime(raw) {
  if (typeof raw !== 'string') return null;
  const base = raw.split(';')[0].trim().toLowerCase();
  return AUDIO_MIME_MAP[base] || null;
}

function validateAudioBase64(raw) {
  if (typeof raw !== 'string') return {ok: false, status: 400, error: 'invalid_audio'};
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return {ok: false, status: 400, error: 'invalid_audio'};
  if (cleaned.length > MAX_AUDIO_BASE64_CHARS) return {ok: false, status: 413, error: 'audio_too_large'};
  if (cleaned.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    return {ok: false, status: 400, error: 'invalid_audio'};
  }
  const pad = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const approxBytes = Math.floor((cleaned.length * 3) / 4) - pad;
  if (approxBytes <= 0) return {ok: false, status: 400, error: 'invalid_audio'};
  if (approxBytes > MAX_AUDIO_BYTES) return {ok: false, status: 413, error: 'audio_too_large'};
  return {ok: true, data: cleaned};
}

function parseStrictTime(raw) {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : null;
}

function extractGeminiJsonText(payload) {
  return (payload?.candidates?.[0]?.content?.parts || [])
    .find(p => !p?.thought && typeof p?.text === 'string')?.text || '';
}
import {saveReminderSchedule, scheduleStatus, validSubscription} from './reminders/scheduler.js';
import {createPushSender, vapidStatus, vapidWarning} from './reminders/push.js';
import {queueAssignmentNotifications} from './reminders/v5-notifications.js';
import {createV5Handler} from './v5.js';
import {createKarnamaMcp} from './mcp.js';
import {
  isWorkspaceBootstrapped,
  bootstrapOwner,
  createInvitation,
  revokeInvitation,
  listInvitations,
  invitationInfo,
  redeemInvitation,
  joinWorkspaceInvitation,
  authenticateSession,
  verifyCsrf,
  sessionCookieHeader,
  clearSessionCookieHeader,
  createPairingRequest,
  authorizeAndRedeemPairing,
  pairingAccountForCode,
  checkPairingBudget,
  recordPairingFailure,
  clearPairingAttempts,
  revokeDevice,
  revokeMember,
  generateRecoveryCode,
  redeemRecoveryCode,
  listWorkspaceMembers,
  removeWorkspaceMember,
  createSiteInvitation,
  listSiteInvitations,
  revokeSiteInvitation,
  siteInvitationInfo,
  redeemSiteInvitation,
  listSiteUsers,
  setSiteUserDisabled,
  issueRecoveryCodeForUser,
  isSiteOwner,
} from './auth.js';

function sha256Hex(input) {
  return createHash('sha256').update(String(input)).digest('hex');
}

function randomCode(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

async function readJsonBody(request, maxBytes = 16_384) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) return {ok: false, status: 413};
    chunks.push(chunk);
  }
  try {
    const body = Buffer.concat(chunks).toString('utf8');
    return {ok: true, data: body ? JSON.parse(body) : {}};
  } catch {
    return {ok: false, status: 400};
  }
}

export function createApp({db, config, fetchImpl = fetch, pushImpl}) {
  const push = createTeamPush(db,config,pushImpl);
  const pushSender = createPushSender(db,config,{send:pushImpl});
  // Partial VAPID config is a misconfiguration: say so at startup
  // instead of silently swallowing every notification.
  const partialVapid = vapidWarning(config);
  if (partialVapid && !pushImpl) console.warn(`[karnama] ${partialVapid}`);
  if (config.legacyTeamEnabled === true) {
    console.warn('[karnama] WARNING: LEGACY_TEAM_ENABLED=true — legacy /team/* routes '
      + '(permanent invite codes, bearer-token auth) are reachable. '
      + 'Unset it unless /legacy clients still need them.');
  }
  const notify = (d,type,to) => push([to],{type,id:d.id,batchId:d.batchId,fromName:d.fromName,toName:d.toName,title:d.title,teamName:d.teamName}).catch(()=>{});
  const calendar = createCalendarService({db,config,fetchImpl});
  const v5Handler = createV5Handler({
    db,
    sseHeartbeatMs: config.sseHeartbeatMs,
    onAssignment: (taskId, actorId) => queueAssignmentNotifications(db, taskId, actorId),
    // One-way V5 blocks -> Google Calendar after each committed sync;
    // no-op when calendar is unconfigured or the user is not connected.
    onSync: userId => calendar.syncUser(userId),
  });
  const mcp = createKarnamaMcp({db,config,domain:v5Handler.mcpDomain,clientKey});
  // Auth/membership changes bump sync versions inside auth.js; push the
  // new versions over SSE immediately so members see invite/membership
  // changes live instead of on the 60s safety pull.
  const notifyAuthChange = res => {
    if (res?.notifyUserIds?.length) v5Handler.notifyUsers(res.notifyUserIds);
  };
  // Scheduled-backup status (written by scripts/backup-scheduled.sh):
  // {ok, lastRunAt, lastSuccessAt, error}. Missing/unreadable file is
  // "unknown" — surfaced in /ready and site-owner settings, never an
  // error by itself. Stale = no success in over 48h (daily schedule).
  const backupStatus = () => {
    const path = config.backupStatusPath;
    if (!path) return {configured: false, ok: null, stale: null};
    try {
      const raw = JSON.parse(readFileSync(path, 'utf8'));
      const lastSuccessAt = Number(raw.lastSuccessAt) || null;
      const ageMs = lastSuccessAt ? Date.now() - lastSuccessAt : null;
      return {
        configured: true,
        ok: raw.ok === true,
        lastRunAt: Number(raw.lastRunAt) || null,
        lastSuccessAt,
        error: typeof raw.error === 'string' ? raw.error.slice(0, 300) : null,
        stale: ageMs === null ? true : ageMs > 48 * 60 * 60 * 1000,
      };
    } catch {
      return {configured: true, ok: null, lastRunAt: null, lastSuccessAt: null, error: null, stale: null};
    }
  };
  const aiRateLimits = new Map();
  const authRateLimits = new Map();
  const isTrustedProxyAddr = addr => {
    if (!addr) return false;
    const ip = String(addr).replace(/^::ffff:/, '');
    return ip === '127.0.0.1' || ip === '::1' || ip.startsWith('10.') || ip.startsWith('192.168.')
      || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
  };
  function clientKey(request) {
    const remote = request.socket?.remoteAddress || 'unknown';
    if (config.trustProxy && isTrustedProxyAddr(remote)) {
      const realIp = String(request.headers['x-real-ip'] || '').trim();
      if (realIp && realIp.length <= 64 && !isTrustedProxyAddr(realIp)) return realIp;
      const parts = String(request.headers['x-forwarded-for'] || '')
        .split(',')
        .map(s => s.trim())
        .filter(s => s && s.length <= 64);
      // Walk from right to left (proxy-appended end) and pick the first non-trusted-proxy hop.
      for (let i = parts.length - 1; i >= 0; i--) {
        if (!isTrustedProxyAddr(parts[i])) return parts[i];
      }
      if (realIp && realIp.length <= 64) return realIp;
    }
    return remote;
  }
  function allowAuthAttempt(bucket, request, max, now = Date.now()) {
    const windowMs = Math.max(1000, config.authRateWindowMs || 300_000);
    const key = `${bucket}:${clientKey(request)}`;
    if (authRateLimits.size >= 2000) {
      for (const [k, v] of authRateLimits) {
        if (now - v.windowStart >= windowMs) authRateLimits.delete(k);
      }
    }
    const entry = authRateLimits.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      if (!entry && authRateLimits.size >= 2000) return {ok: false, retryAfter: Math.ceil(windowMs / 1000)};
      authRateLimits.set(key, {windowStart: now, count: 1});
      return {ok: true};
    }
    if (entry.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((windowMs - (now - entry.windowStart)) / 1000));
      return {ok: false, retryAfter};
    }
    entry.count += 1;
    return {ok: true};
  }
  const checkAiRateLimit = (userId, now = Date.now()) => {
    if (aiRateLimits.size >= 1000) {
      for (const [k, v] of aiRateLimits) {
        if (now - v.windowStart >= 60_000) aiRateLimits.delete(k);
      }
    }
    const entry = aiRateLimits.get(userId);
    if (!entry || now - entry.windowStart >= 60_000) {
      if (!entry && aiRateLimits.size >= 1000) return false;
      aiRateLimits.set(userId, {windowStart: now, count: 1});
      return true;
    }
    if (entry.count >= 20) return false;
    entry.count += 1;
    return true;
  };

  const authUser = (request) => {
    const session = authenticateSession(db, request);
    if (session) {
      return {
        id: session.userId,
        display_name: session.displayName,
        role: session.role,
        isSiteOwner: session.isSiteOwner,
        workspaceId: session.workspaceId,
        deviceId: session.deviceId,
        session,
      };
    }
    if (isWorkspaceBootstrapped(db) || config.allowLegacyAuth !== true) return null;
    const m = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization || '');
    if (!m) return null;
    const tokenHash = sha256Hex(m[1]);
    const legacy = db.prepare('SELECT u.id, u.display_name, u.created_at, u.disabled_at FROM user_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?').get(tokenHash);
    return legacy && !legacy.disabled_at ? legacy : null;
  };

  const handler = async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const path = url.pathname;
    const reply = (status, data = {}) => {
      response.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
      response.end(JSON.stringify(data));
    };

    if (mcp?.matches(path)) return mcp.handle(request,response);

    if (path === '/health' && request.method === 'GET') return reply(200, {ok: true});
    if (path === '/ready' && request.method === 'GET') {
      try {
        db.prepare('SELECT 1').get();
        // Backup health rides along for monitoring; a stale/failed
        // backup is visible here but never fails readiness by itself.
        return reply(200, {ok: true, backup: backupStatus()});
      } catch { return reply(503, {ok: false}); }
    }

    const origin = request.headers.origin;
    if (origin && origin !== config.appOrigin) return reply(403);
    if (origin) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key, X-CSRF-Token');
      response.setHeader('Access-Control-Allow-Credentials', 'true');
      response.setHeader('Vary', 'Origin');
    }
    if (request.method === 'OPTIONS') { response.writeHead(204); return response.end(); }
    const sendWebResponse = async result => {
      response.writeHead(result.status,Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    };
    if (path === '/calendar/google/callback' && request.method === 'GET') return sendWebResponse(await calendar.callback(url));

    const isHttps = String(config.appOrigin || '').startsWith('https://');
    // Sliding session renewal: authenticateSession extends expires_at once
    // past half the TTL; re-issue the cookie (same attributes as login) so
    // the browser Max-Age slides with it. Login-style routes below set
    // their own Set-Cookie afterwards and overwrite this one.
    const earlySession = authenticateSession(db, request);
    if (earlySession?.sessionRenewed && earlySession.viaCookie) {
      response.setHeader('Set-Cookie', sessionCookieHeader(earlySession.sessionToken, { secure: isHttps }));
    }
    if (path === '/workspace/status' && request.method === 'GET') {
      const bootstrapped = isWorkspaceBootstrapped(db);
      const user = authUser(request);
      return reply(200, {
        bootstrapped,
        authenticated: Boolean(user),
        csrfToken: user?.session?.csrfToken || null,
        user: user ? { id: user.id, displayName: user.display_name, role: user.role || 'member', isSiteOwner: Boolean(user.isSiteOwner), deviceId: user.deviceId || null } : null,
      });
    }
    if (path === '/workspace/bootstrap' && request.method === 'POST') {
      const rl = allowAuthAttempt('bootstrap', request, config.bootstrapRateLimit || 20);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 8192);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      const res = bootstrapOwner(db, {
        displayName: parsed.data?.displayName,
        deviceName: parsed.data?.deviceName,
        bootstrapSecret: config.bootstrapSecret || '',
        providedSecret: parsed.data?.bootstrapSecret || '',
      });
      if (res.error) return reply(res.status, { error: res.error });
      response.setHeader('Set-Cookie', sessionCookieHeader(res.sessionToken, { secure: isHttps }));
      return reply(201, { workspace: res.workspace, user: res.user, device: res.device, csrfToken: res.csrfToken });
    }
    if (path === '/workspace/invitations/info' && request.method === 'POST') {
      const rl = allowAuthAttempt('invite-info', request, config.inviteRateLimit || 30);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 4096);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      const res = invitationInfo(db, { token: parsed.data?.token || '' });
      return reply(res.status, res.error ? { error: res.error }
        : { workspaceName: res.workspaceName, inviterName: res.inviterName, expiresAt: res.expiresAt });
    }
    if (path === '/workspace/invitations/redeem' && request.method === 'POST') {
      const rl = allowAuthAttempt('invite', request, config.inviteRateLimit || 30);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 8192);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      const res = redeemInvitation(db, {
        token: parsed.data?.token,
        displayName: parsed.data?.displayName,
        deviceName: parsed.data?.deviceName,
      });
      if (res.error) return reply(res.status, { error: res.error });
      notifyAuthChange(res);
      response.setHeader('Set-Cookie', sessionCookieHeader(res.sessionToken, { secure: isHttps }));
      return reply(201, { user: res.user, device: res.device, csrfToken: res.csrfToken });
    }
    // Site invitation («دعوت به کارنما»): public info/redeem mirror the
    // workspace invitation endpoints above (rate-limited, generic
    // errors). Redeem creates an isolated account + personal workspace.
    if (path === '/site/invitations/info' && request.method === 'POST') {
      const rl = allowAuthAttempt('site-invite-info', request, config.inviteRateLimit || 30);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 4096);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      const res = siteInvitationInfo(db, { token: parsed.data?.token || '' });
      return reply(res.status, res.error ? { error: res.error }
        : { siteName: res.siteName, inviterName: res.inviterName, expiresAt: res.expiresAt });
    }
    if (path === '/site/invitations/redeem' && request.method === 'POST') {
      const rl = allowAuthAttempt('site-invite', request, config.inviteRateLimit || 30);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 8192);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      const res = redeemSiteInvitation(db, {
        token: parsed.data?.token,
        displayName: parsed.data?.displayName,
        deviceName: parsed.data?.deviceName,
      });
      if (res.error) return reply(res.status, { error: res.error });
      notifyAuthChange(res);
      response.setHeader('Set-Cookie', sessionCookieHeader(res.sessionToken, { secure: isHttps }));
      return reply(201, { user: res.user, workspace: res.workspace, device: res.device, csrfToken: res.csrfToken });
    }
    if (path === '/workspace/devices/pair/redeem' && request.method === 'POST') {
      const rl = allowAuthAttempt('pair', request, config.pairRateLimit || 100);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 4096);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      // Global attempt budget: failed redemptions count per IP and per
      // account (when the presented code belongs to one); exhausting
      // either locks redemption until the window ends, even for the
      // correct code. The coarse per-IP rate limit above stays as an
      // outer bound on total attempts.
      const pairIp = clientKey(request);
      const pairAccountId = pairingAccountForCode(db, parsed.data?.code);
      const budget = checkPairingBudget(db, {
        ip: pairIp, accountId: pairAccountId,
        limit: config.pairAttemptLimit, windowMs: config.pairAttemptWindowMs,
      });
      if (!budget.ok) {
        response.setHeader('Retry-After', String(budget.retryAfter));
        return reply(429, { error: 'pairing_locked', retryAfter: budget.retryAfter });
      }
      const res = authorizeAndRedeemPairing(db, { code: parsed.data?.code, deviceName: parsed.data?.deviceName });
      if (res.error) {
        recordPairingFailure(db, {
          ip: pairIp, accountId: pairAccountId || res.accountUserId,
          windowMs: config.pairAttemptWindowMs,
        });
        return reply(res.status, { error: res.error });
      }
      clearPairingAttempts(db, { ip: pairIp, accountId: res.userId });
      notifyAuthChange(res);
      response.setHeader('Set-Cookie', sessionCookieHeader(res.sessionToken, { secure: isHttps }));
      return reply(201, { device: res.device, csrfToken: res.csrfToken });
    }
    if (path === '/auth/recover' && request.method === 'POST') {
      // Unauthenticated, rate-limited like invite redeem.
      const rl = allowAuthAttempt('recover', request, config.inviteRateLimit || 30);
      if (!rl.ok) { response.setHeader('Retry-After', String(rl.retryAfter)); return reply(429, { error: 'rate_limited' }); }
      const parsed = await readJsonBody(request, 4096);
      if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
      const res = redeemRecoveryCode(db, { code: parsed.data?.code, deviceName: parsed.data?.deviceName });
      if (res.error) return reply(res.status, { error: res.error });
      notifyAuthChange(res);
      response.setHeader('Set-Cookie', sessionCookieHeader(res.sessionToken, { secure: isHttps }));
      return reply(201, { user: res.user, device: res.device, csrfToken: res.csrfToken });
    }
    // All cookie-authenticated mutations, not just workspace routes.
    const session = authenticateSession(db, request);
    if (session && !verifyCsrf(request, session)) return reply(403, { error: 'csrf_invalid' });
    if (path === '/auth/recovery-code' && request.method === 'POST') {
      const user = authUser(request);
      if (!user || !user.session) return reply(401, { error: 'unauthorized' });
      const res = generateRecoveryCode(db, { userId: user.id });
      if (!res.error) notifyAuthChange(res);
      return reply(res.status, res.error ? { error: res.error } : { recoveryCode: res.recoveryCode });
    }
    if (path.startsWith('/api/v5/notifications/')) {
      const user = authUser(request);
      if (!user || !user.session) return reply(401, {error: 'unauthorized'});
      if (!verifyCsrf(request, user.session)) return reply(403, {error: 'csrf_invalid'});
      const vapid = vapidStatus(config);
      if (path === '/api/v5/notifications/status' && request.method === 'GET') {
        const devices = pushSender.devicesForUser(user.id);
        return reply(200, {
          configured: vapid.configured,
          partial: vapid.partial,
          subscribed: devices.some(d => d.device_id === user.deviceId),
          deviceCount: devices.length,
        });
      }
      if (path === '/api/v5/notifications/key' && request.method === 'GET') {
        // Fail loud: any incomplete VAPID trio is a 503, never a key
        // the browser would subscribe with only to never receive push.
        if (!vapid.configured) return reply(503, {error: 'push_not_configured', missing: vapid.missing});
        return reply(200, {publicKey: config.vapidPublicKey});
      }
      if (path === '/api/v5/notifications/subscription' && request.method === 'POST') {
        const parsed = await readJsonBody(request, 8192);
        if (!parsed.ok) return reply(parsed.status, {error: 'invalid_json'});
        // A subscription is always registered for the session user +
        // device; naming someone else is rejected, never honored.
        if ((parsed.data?.userId && parsed.data.userId !== user.id)
          || (parsed.data?.deviceId && parsed.data.deviceId !== user.deviceId)) {
          return reply(403, {error: 'subscription_owner_mismatch'});
        }
        if (!vapid.configured && !pushImpl) {
          return reply(503, {error: 'push_not_configured', missing: vapid.missing});
        }
        const sub = parsed.data?.subscription;
        if (!validSubscription(sub)) return reply(400, {error: 'invalid_subscription'});
        const id = sha256Hex(sub.endpoint);
        const existing = db.prepare('SELECT user_id FROM push_devices WHERE id = ?').get(id);
        if (existing && existing.user_id !== user.id) return reply(409, {error: 'push_device_in_use'});
        db.prepare('INSERT OR REPLACE INTO push_devices (id, user_id, subscription_json, updated_at, device_id) VALUES (?, ?, ?, ?, ?)')
          .run(id, user.id, JSON.stringify(sub), new Date().toISOString(), user.deviceId || null);
        return reply(200, {ok: true, subscribed: true});
      }
      if (path === '/api/v5/notifications/subscription' && request.method === 'DELETE') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, {error: 'invalid_json'});
        const endpoint = parsed.data?.endpoint;
        if (typeof endpoint === 'string' && endpoint) {
          db.prepare('DELETE FROM push_devices WHERE id = ? AND user_id = ? AND device_id = ?')
            .run(sha256Hex(endpoint), user.id, user.deviceId || null);
        } else {
          db.prepare('DELETE FROM push_devices WHERE user_id = ? AND device_id = ?')
            .run(user.id, user.deviceId || null);
        }
        return reply(200, {ok: true, subscribed: false});
      }
      if (path === '/api/v5/notifications/test' && request.method === 'POST') {
        if (!vapid.configured && !pushImpl) {
          return reply(503, {error: 'push_not_configured', missing: vapid.missing});
        }
        const res = await pushSender.sendToUser(user.id, {
          type: 'v5-test',
          title: 'اعلان آزمایشی کارنما',
          url: '/#view=settings',
        }, {deviceId: user.deviceId || null, options: {TTL: 300}});
        if (!res.devices) return reply(409, {error: 'no_subscription'});
        if (!res.sent) {
          return reply(res.gone === res.devices ? 410 : 502, {
            error: res.gone === res.devices ? 'subscription_gone' : 'push_send_failed',
          });
        }
        return reply(200, {ok: true, sent: res.sent});
      }
      return reply(404, {error: 'not_found'});
    }
    if (path === '/api/v5' || path.startsWith('/api/v5/')) {
      const user = authUser(request);
      if (!user || !user.session) return reply(401, { error: 'unauthorized' });
      if (!verifyCsrf(request, user.session)) return reply(403, { error: 'csrf_invalid' });
      return v5Handler(request, response, { user, reply, url });
    }
    if (path.startsWith('/workspace/')) {
      const user = authUser(request);
      if (!user || !user.session) return reply(401, { error: 'unauthorized' });
      if (!verifyCsrf(request, user.session)) return reply(403, { error: 'csrf_invalid' });
      if (path === '/workspace/logout' && request.method === 'POST') {
        db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE id = ?').run(Date.now(), user.session.sessionId);
        v5Handler.notifyUsers([user.id], {bump: true});
        v5Handler.closeStreams({sessionId: user.session.sessionId});
        response.setHeader('Set-Cookie', clearSessionCookieHeader({ secure: isHttps }));
        return reply(200, { ok: true });
      }
      if (path === '/workspace/invitations/join' && request.method === 'POST') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
        const res = joinWorkspaceInvitation(db, { token: parsed.data?.token || '', userId: user.id });
        if (!res.error) notifyAuthChange(res);
        return reply(res.status, res.error
          ? { error: res.error, workspaceId: res.workspaceId || null, workspaceName: res.workspaceName || null }
          : { ok: true, workspaceId: res.workspaceId, workspaceName: res.workspaceName });
      }
      if (path === '/workspace/invitations' && request.method === 'POST') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
        const res = createInvitation(db, { workspaceId: parsed.data?.workspaceId || user.workspaceId, actorUserId: user.id, expiresInMs: parsed.data?.expiresInMs });
        if (!res.error) notifyAuthChange(res);
        return reply(res.status, res.error ? { error: res.error } : { invitation: res.invitation, token: res.token });
      }
      if (path === '/workspace/invitations' && request.method === 'GET') {
        const res = listInvitations(db, { workspaceId: url.searchParams.get('workspaceId') || '', actorUserId: user.id });
        return reply(res.status, res.error ? { error: res.error } : { invitations: res.invitations });
      }
      const invDel = /^\/workspace\/invitations\/([^/]+)$/.exec(path);
      if (invDel && request.method === 'DELETE') {
        const res = revokeInvitation(db, { actorUserId: user.id, invitationId: decodeURIComponent(invDel[1]) });
        if (!res.error) notifyAuthChange(res);
        return reply(res.status, res.error ? { error: res.error } : { ok: true });
      }
      if (path === '/workspace/devices' && request.method === 'GET') {
        const devices = db.prepare('SELECT id, display_name AS displayName, status, created_at AS createdAt, last_active_at AS lastActiveAt FROM devices WHERE user_id = ? ORDER BY created_at DESC').all(user.id);
        return reply(200, { devices: devices.map(d => ({ ...d, isCurrent: d.id === user.deviceId })) });
      }
      if (path === '/workspace/devices/pair' && request.method === 'POST') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
        const res = createPairingRequest(db, { userId: user.id, authorizingDeviceId: user.deviceId, deviceName: parsed.data?.deviceName });
        return reply(res.status, res.error ? { error: res.error } : { pairing: res.pairing });
      }
      const devDel = /^\/workspace\/devices\/([^/]+)$/.exec(path);
      if (devDel && request.method === 'DELETE') {
        const res = revokeDevice(db, { actorUserId: user.id, workspaceId: user.workspaceId, deviceId: decodeURIComponent(devDel[1]) });
        if (!res.error) {
          notifyAuthChange(res);
          v5Handler.closeStreams({deviceId: res.revokedDeviceId});
        }
        return reply(res.status, res.error ? { error: res.error } : { ok: true });
      }
      if (path === '/workspace/members' && request.method === 'GET') {
        // Per-workspace list: any active member of THAT workspace may read
        // it. (The old no-param form returned the session/personal
        // workspace's members and is gone; workspaceId is required.)
        const workspaceId = url.searchParams.get('workspaceId') || '';
        if (!workspaceId) return reply(400, { error: 'workspace_id_required' });
        const res = listWorkspaceMembers(db, { workspaceId, actorUserId: user.id });
        return reply(res.status, res.error ? { error: res.error } : { members: res.members });
      }
      if (path === '/workspace/members' && request.method === 'DELETE') {
        // Per-workspace removal (owner only, one workspace, sessions kept).
        // The legacy DELETE /workspace/members/:userId below remains the
        // global revoke (all devices/sessions) for backward compatibility.
        const workspaceId = url.searchParams.get('workspaceId') || '';
        const targetUserId = url.searchParams.get('userId') || '';
        if (!workspaceId) return reply(400, { error: 'workspace_id_required' });
        if (!targetUserId) return reply(400, { error: 'user_id_required' });
        const res = removeWorkspaceMember(db, { workspaceId, actorUserId: user.id, targetUserId });
        if (!res.error) {
          notifyAuthChange(res);
          // Removed user's streams end after the version event; if they
          // still hold another membership, EventSource reconnects and
          // re-authenticates against the remaining workspaces.
          v5Handler.closeStreams({userId: res.removedUserId});
        }
        return reply(res.status, res.error ? { error: res.error } : { ok: true });
      }
      const memDel = /^\/workspace\/members\/([^/]+)$/.exec(path);
      if (memDel && request.method === 'DELETE') {
        const res = revokeMember(db, { actorUserId: user.id, workspaceId: user.workspaceId, targetUserId: decodeURIComponent(memDel[1]) });
        if (!res.error) {
          notifyAuthChange(res);
          v5Handler.closeStreams({userId: res.revokedUserId});
        }
        return reply(res.status, res.error ? { error: res.error } : { ok: true });
      }
      return reply(404, { error: 'not_found' });
    }
    if (path.startsWith('/site/')) {
      // Site-owner administration («دعوت به کارنما»): authenticated +
      // CSRF like /workspace/*; auth.js enforces site-owner-only (403
      // site_owner_required for every regular account).
      const user = authUser(request);
      if (!user || !user.session) return reply(401, { error: 'unauthorized' });
      if (!verifyCsrf(request, user.session)) return reply(403, { error: 'csrf_invalid' });
      if (path === '/site/invitations' && request.method === 'POST') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
        const res = createSiteInvitation(db, { actorUserId: user.id });
        if (!res.error) notifyAuthChange(res);
        return reply(res.status, res.error ? { error: res.error } : { invitation: res.invitation, token: res.token });
      }
      if (path === '/site/invitations' && request.method === 'GET') {
        const res = listSiteInvitations(db, { actorUserId: user.id });
        return reply(res.status, res.error ? { error: res.error } : { invitations: res.invitations });
      }
      const siteInvDel = /^\/site\/invitations\/([^/]+)$/.exec(path);
      if (siteInvDel && request.method === 'DELETE') {
        const res = revokeSiteInvitation(db, { actorUserId: user.id, invitationId: decodeURIComponent(siteInvDel[1]) });
        if (!res.error) notifyAuthChange(res);
        return reply(res.status, res.error ? { error: res.error } : { ok: true });
      }
      if (path === '/site/users' && request.method === 'GET') {
        const res = listSiteUsers(db, { actorUserId: user.id });
        return reply(res.status, res.error ? { error: res.error } : { users: res.users });
      }
      if (path === '/site/backup-status' && request.method === 'GET') {
        if (!isSiteOwner(db, user.id)) return reply(403, { error: 'site_owner_required' });
        return reply(200, { backup: backupStatus() });
      }
      const siteUserRecovery = /^\/site\/users\/([^/]+)\/recovery-code$/.exec(path);
      if (siteUserRecovery && request.method === 'POST') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
        const res = issueRecoveryCodeForUser(db, {
          actorUserId: user.id,
          targetUserId: decodeURIComponent(siteUserRecovery[1]),
        });
        if (!res.error) notifyAuthChange(res);
        return reply(res.status, res.error ? { error: res.error }
          : { ok: true, recoveryCode: res.recoveryCode, user: res.user });
      }
      const siteUserToggle = /^\/site\/users\/([^/]+)\/(disable|enable)$/.exec(path);
      if (siteUserToggle && request.method === 'POST') {
        const parsed = await readJsonBody(request, 4096);
        if (!parsed.ok) return reply(parsed.status, { error: parsed.error });
        const res = setSiteUserDisabled(db, {
          actorUserId: user.id,
          targetUserId: decodeURIComponent(siteUserToggle[1]),
          disabled: siteUserToggle[2] === 'disable',
        });
        if (!res.error) {
          notifyAuthChange(res);
          // Disabled account's live streams end now; its sessions are
          // already revoked, so reconnects cannot re-authenticate.
          if (res.disabled) v5Handler.closeStreams({ userId: res.targetUserId });
        }
        return reply(res.status, res.error ? { error: res.error } : { ok: true, user: res.user });
      }
      return reply(404, { error: 'not_found' });
    }
    if (path.startsWith('/calendar/')) {
      const user = authUser(request);
      if (!user) return reply(401,{error:'unauthorized'});
      const parsed = request.method === 'POST' ? await readJsonBody(request,131072) : {ok:true,data:{}};
      if (!parsed.ok) return reply(parsed.status);
      return sendWebResponse(await calendar.handle(path,request.method,user,parsed.data));
    }

    if (path === '/key' && request.method === 'GET') {
      const vapid = vapidStatus(config);
      return vapid.configured
        ? reply(200, {publicKey: config.vapidPublicKey})
        : reply(503, {error: 'push_not_configured', missing: vapid.missing});
    }

    if (path === '/schedule') {
      const cred = /^Bearer ([a-f0-9-]{72})$/.exec(request.headers.authorization || '');
      if (!cred) return reply(401);
      const tokenHash = sha256Hex(cred[1]);
      if (request.method === 'GET') {
        return reply(200, scheduleStatus(db,tokenHash));
      }
      if (request.method === 'DELETE') {
        db.prepare('DELETE FROM personal_reminders WHERE token_hash = ?').run(tokenHash);
        return reply(200);
      }
      if (request.method === 'PUT') {
        const rl = allowAuthAttempt('schedule', request, config.scheduleRateLimit || 120);
        if (!rl.ok) return reply(429, {error: 'rate_limited', retryAfter: rl.retryAfter});
        const parsed = await readJsonBody(request);
        if (!parsed.ok) return reply(parsed.status);
        const {subscription, times} = parsed.data || {};
        if (!validSubscription(subscription) || !Array.isArray(times) || times.length > 256 || !times.every(Number.isSafeInteger)) {
          return reply(400);
        }
        // Bound unauthenticated row creation: expired rows are cleaned
        // opportunistically and total credentials are capped.
        db.prepare('DELETE FROM personal_reminders WHERE expires_at <= ?').run(Date.now());
        const exists = db.prepare('SELECT 1 FROM personal_reminders WHERE token_hash = ?').get(tokenHash);
        if (!exists) {
          const total = db.prepare('SELECT COUNT(*) AS n FROM personal_reminders').get().n;
          if (total >= (config.scheduleMaxRows || 10000)) return reply(429, {error: 'schedule_capacity'});
        }
        saveReminderSchedule(db, tokenHash, subscription, times);
        return reply(200, scheduleStatus(db,tokenHash));
      }
      return reply(405);
    }

    if (path === '/ai/parse-task') {
      if (request.method !== 'POST') return reply(405);
      const user = authUser(request);
      if (!user) return reply(401, {ok: false, error: 'unauthorized'});
      if (!checkAiRateLimit(user.id)) return reply(429, {ok: false, error: 'rate_limited'});
      if (!config.geminiApiKey) return reply(503, {ok: false, error: 'ai_not_configured'});
      const parsed = await readJsonBody(request, 8192);
      if (!parsed.ok) return reply(parsed.status);
      const text = typeof parsed.data?.text === 'string' ? parsed.data.text.trim() : '';
      if (!text || text.length > 800) return reply(400, {ok: false, error: 'invalid_text'});
      const body = parsed.data || {};
      const today = parseValidDate(body.today).value || new Date().toISOString().slice(0, 10);
      const teammates = Array.isArray(body.teammates) ? body.teammates.slice(0,40).map(x => String(x?.displayName || '').slice(0,60)) : [];
      const teams = Array.isArray(body.teams) ? body.teams.slice(0,20).map(x => String(x?.name || '').slice(0,80)) : [];
  const prompt = [
    'متن زیر یک کار یا یادآوری فارسی است (ممکن است از تبدیل گفتار به متن باشد). آن را فقط به JSON معتبر با کلیدهای زیر تبدیل کن:',
    '- "title": عنوان بسیار کوتاه، دقیق و کاربردی به فارسی (۲ تا ۶ کلمه؛ بدون تاریخ، ساعت، نام گیرنده/تیم و بدون کلمات اضافه مثل «باید» یا «یادم بنداز»).',
    '- "note": فقط جزئیات، توضیحات یا نکات تکمیلی که در عنوان جا نشده و بدون تکرار تاریخ، ساعت، نام گیرنده یا خود عنوان. اگر نکتهٔ اضافه‌ای نیست رشتهٔ خالی "" بگذار.',
    '- "date": اگر تاریخ مشخص یا نسبی گفت (امروز، فردا، پس‌فردا، ... نسبت به امروز ' + today + ') فرمت YYYY-MM-DD، وگرنه null.',
    '- "time": اگر ساعت مشخص گفت فرمت HH:MM بیست‌وچهارساعته، وگرنه null.',
    '- "includeSelf": اگر صراحتاً گفت خودم هم هستم/باشم true وگرنه false.',
    'مثال: ورودی «فردا ساعت ۱۴:۳۰ جلسه با عباسی، فایل بودجه آذر و قرارداد هم آورده بشه» -> {"title":"جلسه بررسی بودجه آذر","note":"فایل بودجه آذر و قرارداد آورده شود","date":"...","time":"14:30","includeSelf":false}',
    teammates.length ? `هم‌تیمی‌ها: ${teammates.join('، ')}` : '',
    teams.length ? `تیم‌ها: ${teams.join('، ')}` : '',
    `متن ورودی: ${text}`,
  ].filter(Boolean).join('\n');

      try {
        const gRes = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            signal: AbortSignal.timeout(4500),
            body: JSON.stringify({
              contents: [{role: 'user', parts: [{text: prompt}]}],
              generationConfig: {responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 256},
            }),
          }
        );
        if (!gRes.ok) return reply(502, {ok: false, error: 'ai_upstream_error'});
        const payload = await gRes.json().catch(() => null);
        const rawOut = (payload?.candidates?.[0]?.content?.parts || []).find(p => !p?.thought && typeof p?.text === 'string')?.text || '';
        const out = JSON.parse(rawOut);
        const cleanTitle = typeof out?.title === 'string' ? out.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
        if (!cleanTitle) return reply(502, {ok: false, error: 'ai_invalid_output'});
        const cleanNote = typeof out?.note === 'string' ? out.note.replace(/\s+/g, ' ').trim().slice(0, 1000) : '';
        const cleanDate = parseValidDate(out?.date).value || null;
        const cleanTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(out?.time || '')) ? String(out.time) : null;
        return reply(200, {ok: true, title: cleanTitle, note: cleanNote, date: cleanDate, time: cleanTime, includeSelf: out?.includeSelf === true});
      } catch {
        return reply(502, {ok: false, error: 'ai_unavailable'});
      }
    }

    if (path === '/ai/transcribe-task') {
      if (request.method !== 'POST') return reply(405);
      const user = authUser(request);
      if (!user) return reply(401, {ok: false, error: 'unauthorized'});
      if (!checkAiRateLimit(user.id)) return reply(429, {ok: false, error: 'rate_limited'});
      if (!config.geminiApiKey) return reply(503, {ok: false, error: 'ai_not_configured'});
      const parsed = await readJsonBody(request, MAX_AUDIO_REQUEST_BYTES);
      if (!parsed.ok) return reply(parsed.status, {ok: false, error: parsed.status === 413 ? 'audio_too_large' : 'invalid_json'});
      const body = parsed.data || {};
      const mode = body.mode === undefined ? 'task' : body.mode;
      if (mode !== 'transcript' && mode !== 'task') return reply(400, {ok: false, error: 'invalid_mode'});
      const cleanMime = normalizeAudioMime(body.mimeType);
      if (!cleanMime) return reply(400, {ok: false, error: 'unsupported_audio_mime'});
      const audio = validateAudioBase64(body.audioBase64);
      if (!audio.ok) return reply(audio.status, {ok: false, error: audio.error});
      const today = parseValidDate(body.today).value || new Date().toISOString().slice(0, 10);
      const prompt = mode === 'transcript'
        ? 'صوت پیوست را دقیقاً به متن فارسی پیاده‌سازی کن و فقط JSON معتبر با کلید {"transcript":"..."} برگردان. هیچ متن اضافه‌ای خارج از JSON ننویس.'
        : [
            'صوت پیوست را دقیقاً به متن فارسی پیاده‌سازی کن و یک کار از آن استخراج کن. فقط JSON معتبر با کلیدهای زیر برگردان:',
            '- "transcript": متن کامل پیاده‌سازی‌شده از صوت به فارسی.',
            '- "title": عنوان کوتاه، دقیق و کاربردی به فارسی (۲ تا ۶ کلمه؛ بدون تاریخ و ساعت).',
            '- "note": فقط جزئیات تکمیلی که در عنوان جا نشده، وگرنه "".',
            `- "date": اگر تاریخ مشخص یا نسبی گفته شد (نسبت به امروز ${today}) فرمت YYYY-MM-DD، وگرنه null.`,
            '- "time": اگر ساعت مشخص گفته شد فرمت HH:MM بیست‌وچهارساعته، وگرنه null.',
          ].join('\n');
      try {
        const gRes = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
              contents: [{role: 'user', parts: [{text: prompt}, {inlineData: {mimeType: cleanMime, data: audio.data}}]}],
              generationConfig: {responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 512},
            }),
          }
        );
        if (!gRes.ok) return reply(502, {ok: false, error: 'ai_upstream_error'});
        const payload = await gRes.json().catch(() => null);
        const out = JSON.parse(extractGeminiJsonText(payload));
        const transcript = typeof out?.transcript === 'string' ? out.transcript.replace(/\s+/g, ' ').trim().slice(0, 4000) : '';
        if (mode === 'transcript') {
          if (!transcript) return reply(502, {ok: false, error: 'ai_invalid_output'});
          return reply(200, {ok: true, transcript});
        }
        const cleanTitle = typeof out?.title === 'string' ? out.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
        if (!cleanTitle) return reply(502, {ok: false, error: 'ai_invalid_output'});
        const cleanNote = typeof out?.note === 'string' ? out.note.replace(/\s+/g, ' ').trim().slice(0, 1000) : '';
        const cleanDate = parseValidDate(out?.date).value || null;
        const cleanTime = parseStrictTime(out?.time);
        return reply(200, {ok: true, transcript, title: cleanTitle, note: cleanNote, date: cleanDate, time: cleanTime});
      } catch {
        return reply(502, {ok: false, error: 'ai_unavailable'});
      }
    }

    if (path === '/ai/extract-followups') {
      if (request.method !== 'POST') return reply(405);
      const user = authUser(request);
      if (!user) return reply(401, {ok: false, error: 'unauthorized'});
      if (!checkAiRateLimit(user.id)) return reply(429, {ok: false, error: 'rate_limited'});
      if (!config.geminiApiKey) return reply(503, {ok: false, error: 'ai_not_configured'});
      const parsed = await readJsonBody(request, MAX_AUDIO_REQUEST_BYTES);
      if (!parsed.ok) return reply(parsed.status, {ok: false, error: parsed.status === 413 ? 'audio_too_large' : 'invalid_json'});
      const body = parsed.data || {};
      let sourceTask = null;
      if (body.sourceTaskId !== undefined && body.sourceTaskId !== null && body.sourceTaskId !== '') {
        if (typeof body.sourceTaskId !== 'string' || body.sourceTaskId.length > 200) {
          return reply(400, {ok: false, error: 'invalid_source_task'});
        }
        sourceTask = db.prepare(
          `SELECT t.id, t.workspace_id, t.title
           FROM tasks t
           JOIN workspaces w ON w.id = t.workspace_id
           LEFT JOIN workspace_memberships wm
             ON wm.workspace_id = w.id AND wm.user_id = ? AND wm.status = 'active'
           WHERE t.id = ? AND t.deleted_at IS NULL AND (w.owner_user_id = ? OR wm.user_id IS NOT NULL)`
        ).get(user.id, body.sourceTaskId, user.id);
        if (!sourceTask) return reply(404, {ok: false, error: 'source_task_not_found'});
      }
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length > 8000) return reply(400, {ok: false, error: 'invalid_text'});
      const hasAudioField = (body.audioBase64 !== undefined && body.audioBase64 !== null && body.audioBase64 !== '')
        || (body.mimeType !== undefined && body.mimeType !== null && body.mimeType !== '');
      let cleanMime = null;
      let cleanAudio = null;
      if (hasAudioField) {
        cleanMime = normalizeAudioMime(body.mimeType);
        if (!cleanMime) return reply(400, {ok: false, error: 'unsupported_audio_mime'});
        const audio = validateAudioBase64(body.audioBase64);
        if (!audio.ok) return reply(audio.status, {ok: false, error: audio.error});
        cleanAudio = audio.data;
      }
      if (!text && !cleanAudio) return reply(400, {ok: false, error: 'missing_input'});
      const today = parseValidDate(body.today).value || new Date().toISOString().slice(0, 10);
      const prompt = [
        'از یادداشت یا صوت جلسهٔ زیر، متن پیاده‌سازی‌شده، تصمیم‌ها و کارهای پیرو پیشنهادی را استخراج کن. فقط JSON معتبر با ساختار زیر برگردان:',
        '- "transcript": متن کامل (اگر فقط متن داده شده همان متن را برگردان؛ اگر صوت داده شده آن را دقیق پیاده‌سازی کن).',
        '- "decisions": آرایه‌ای از رشته‌های کوتاه تصمیم‌های گرفته‌شده در جلسه (حداکثر ۲۰ مورد).',
        '- "candidates": آرایه‌ای از کارهای پیرو پیشنهادی (حداکثر ۲۵ مورد)؛ هر مورد شامل:',
        '  - "title": عنوان کوتاه و اجرایی فارسی (حداکثر ۱۲۰ کاراکتر)',
        '  - "note": توضیح تکمیلی یا ""',
        `  - "date": اگر تاریخ مشخص یا نسبی ذکر شده (نسبت به امروز ${today}) فرمت YYYY-MM-DD، وگرنه null (هرگز تاریخ حدس نزن)`,
        '  - "time": اگر ساعت مشخص ذکر شده فرمت HH:MM بیست‌وچهارساعته، وگرنه null (هرگز ساعت حدس نزن)',
        '  - "category": یکی از meetings | execution | followup | break | other',
        sourceTask ? `زمینهٔ کار مبنا: ${String(sourceTask.title || '').slice(0, 120)}` : '',
        text ? `یادداشت ورودی:\n${text}` : '',
      ].filter(Boolean).join('\n');
      const parts = [{text: prompt}];
      if (cleanAudio && cleanMime) parts.push({inlineData: {mimeType: cleanMime, data: cleanAudio}});
      try {
        const gRes = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
              contents: [{role: 'user', parts}],
              generationConfig: {responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 1024},
            }),
          }
        );
        if (!gRes.ok) return reply(502, {ok: false, error: 'ai_upstream_error'});
        const payload = await gRes.json().catch(() => null);
        const out = JSON.parse(extractGeminiJsonText(payload));
        if (!out || typeof out !== 'object' || Array.isArray(out)) {
          return reply(502, {ok: false, error: 'ai_invalid_output'});
        }
        const transcriptRaw = typeof out.transcript === 'string' ? out.transcript.trim() : text;
        const transcript = transcriptRaw.slice(0, 8000);
        const decisions = Array.isArray(out.decisions)
          ? out.decisions
              .filter(d => typeof d === 'string')
              .map(d => d.replace(/\s+/g, ' ').trim().slice(0, 300))
              .filter(Boolean)
              .slice(0, 20)
          : [];
        const candidates = Array.isArray(out.candidates)
          ? out.candidates
              .filter(c => c && typeof c === 'object')
              .map(c => {
                const title = typeof c.title === 'string' ? c.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
                if (!title) return null;
                const note = typeof c.note === 'string' ? c.note.replace(/\s+/g, ' ').trim().slice(0, 1000) : '';
                const date = parseValidDate(c.date).value || null;
                const time = parseStrictTime(c.time);
                const rawCat = typeof c.category === 'string' ? c.category.trim().toLowerCase() : '';
                const category = REPORT_CATEGORY_IDS.has(rawCat) ? rawCat : inferReportCategory(title);
                return {title, note, date, time, category};
              })
              .filter(Boolean)
              .slice(0, 25)
          : [];
        return reply(200, {ok: true, transcript, decisions, candidates});
      } catch {
        return reply(502, {ok: false, error: 'ai_unavailable'});
      }
    }

    if (path === '/ai/daily-report') {
      if (request.method !== 'POST') return reply(405);
      const user = authUser(request);
      if (!user) return reply(401, {ok: false, error: 'unauthorized'});
      if (!checkAiRateLimit(user.id)) return reply(429, {ok: false, error: 'rate_limited'});
      if (!config.geminiApiKey) return reply(503, {ok: false, error: 'ai_not_configured'});
      const parsed = await readJsonBody(request, MAX_AUDIO_REQUEST_BYTES);
      if (!parsed.ok) return reply(parsed.status, {ok: false, error: parsed.status === 413 ? 'audio_too_large' : 'invalid_json'});
      const body = parsed.data || {};
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length > 8000) return reply(400, {ok: false, error: 'invalid_text'});
      const hasAudioField = (body.audioBase64 !== undefined && body.audioBase64 !== null && body.audioBase64 !== '')
        || (body.mimeType !== undefined && body.mimeType !== null && body.mimeType !== '');
      let cleanMime = null;
      let cleanAudio = null;
      if (hasAudioField) {
        cleanMime = normalizeAudioMime(body.mimeType);
        if (!cleanMime) return reply(400, {ok: false, error: 'unsupported_audio_mime'});
        const audio = validateAudioBase64(body.audioBase64);
        if (!audio.ok) return reply(audio.status, {ok: false, error: audio.error});
        cleanAudio = audio.data;
      }
      if (!text && !cleanAudio) return reply(400, {ok: false, error: 'missing_input'});
      const reportDate = parseValidDate(body.date).value || new Date().toISOString().slice(0, 10);
      const prompt = [
        `گزارش روزانهٔ تاریخ ${reportDate} را از متن یا صوت زیر به واحدهای ربع‌ساعته (هر واحد = ۱۵ دقیقه) تفکیک و دسته‌بندی کن. فقط JSON معتبر با ساختار زیر برگردان:`,
        '- "transcript": متن پیاده‌سازی‌شده (حداکثر ۴۰۰۰ کاراکتر؛ اگر فقط متن داده شده همان متن).',
        '- "items": آرایه‌ای از موارد (حداکثر ۶۰ مورد)؛ هر مورد شامل:',
        '  - "title": عنوان کوتاه و واضح فارسی (حداکثر ۱۲۰ کاراکتر)',
        '  - "category": یکی از meetings | execution | followup | break | other',
        '  - "units": عدد صحیح واحد ۱۵دقیقه‌ای بین ۱ تا ۹۶ (مثلاً نیم‌ساعت = ۲، یک‌ساعت = ۴، یک‌ساعت‌ونیم = ۶)',
        text ? `متن ورودی:\n${text}` : '',
      ].filter(Boolean).join('\n');
      const parts = [{text: prompt}];
      if (cleanAudio && cleanMime) parts.push({inlineData: {mimeType: cleanMime, data: cleanAudio}});
      try {
        const gRes = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            signal: AbortSignal.timeout(25000),
            body: JSON.stringify({
              contents: [{role: 'user', parts}],
              generationConfig: {responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 2048},
            }),
          }
        );
        if (!gRes.ok) return reply(502, {ok: false, error: 'ai_upstream_error'});
        const payload = await gRes.json().catch(() => null);
        const out = JSON.parse(extractGeminiJsonText(payload));
        if (!out || typeof out !== 'object' || Array.isArray(out)) {
          return reply(502, {ok: false, error: 'ai_invalid_output'});
        }
        const transcriptRaw = typeof out.transcript === 'string' ? out.transcript.trim() : text;
        const transcript = transcriptRaw.slice(0, 4000);
        const items = Array.isArray(out.items)
          ? out.items
              .filter(it => it && typeof it === 'object')
              .map(it => {
                const title = typeof it.title === 'string' ? it.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
                if (!title) return null;
                const rawCat = typeof it.category === 'string' ? it.category.trim().toLowerCase() : '';
                const category = REPORT_CATEGORY_IDS.has(rawCat) ? rawCat : inferReportCategory(title);
                const uNum = Number(it.units);
                const units = Number.isFinite(uNum) && uNum > 0 ? Math.max(1, Math.min(96, Math.round(uNum))) : 1;
                return {title, category, units};
              })
              .filter(Boolean)
              .slice(0, 60)
          : [];
        return reply(200, {ok: true, transcript, items});
      } catch {
        return reply(502, {ok: false, error: 'ai_unavailable'});
      }
    }

    // Legacy /team/* is disabled by default (wave 2.6): permanent,
    // non-expiring invite codes and bearer tokens must not stay reachable
    // on a V5 deployment. LEGACY_TEAM_ENABLED=true re-opens it for
    // /legacy clients; V5 flows never call these routes (notifications
    // use /api/v5/notifications/*, assignment push is server-internal).
    if (path === '/team' || path.startsWith('/team/')) {
      if (config.legacyTeamEnabled !== true) return reply(403, {error: 'legacy_team_disabled'});
    }

    if (path === '/team/auth' && request.method === 'POST') {
      if (isWorkspaceBootstrapped(db) || config.allowLegacyAuth !== true) return reply(403, { error: 'public_registration_disabled' });
      const parsed = await readJsonBody(request);
      if (!parsed.ok) return reply(parsed.status);
      const body = parsed.data || {};
      const now = new Date().toISOString();
      if (typeof body.recoveryCode === 'string' && body.recoveryCode.trim()) {
        const user = db.prepare('SELECT id, display_name, created_at, disabled_at FROM users WHERE recovery_hash = ?')
          .get(sha256Hex(body.recoveryCode.trim().toUpperCase()));
        if (!user || user.disabled_at) return reply(401, {error: 'invalid_recovery_code'});
        const token = randomBytes(32).toString('hex');
        db.prepare('INSERT INTO user_tokens (token_hash, user_id, label, created_at) VALUES (?, ?, ?, ?)')
          .run(sha256Hex(token), user.id, null, now);
        return reply(200, {user: {id: user.id, displayName: user.display_name, createdAt: user.created_at}, token});
      }
      const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
      if (!displayName || displayName.length > 60) return reply(400, {error: 'invalid_display_name'});
      const userId = randomUUID();
      const raw = randomCode(8);
      const recoveryCode = `KRN-${raw.slice(0, 4)}-${raw.slice(4)}`;
      const token = randomBytes(32).toString('hex');
      db.exec('BEGIN;');
      try {
        db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)')
          .run(userId, displayName, sha256Hex(recoveryCode), now);
        db.prepare('INSERT INTO user_tokens (token_hash, user_id, label, created_at) VALUES (?, ?, ?, ?)')
          .run(sha256Hex(token), userId, null, now);
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      return reply(201, {user: {id: userId, displayName, createdAt: now}, token, recoveryCode});
    }

    if (path === '/team/me' && request.method === 'GET') {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const teams = db.prepare('SELECT t.id, t.name, t.invite_code AS inviteCode, t.created_by AS createdBy, t.created_at AS createdAt FROM team_members m JOIN teams t ON t.id = m.team_id WHERE m.user_id = ? ORDER BY t.created_at').all(user.id);
      const teammates = [];
      for (const team of teams) {
        team.members = db.prepare('SELECT u.id AS userId, u.display_name AS displayName, m.is_lead AS isLead, m.joined_at AS joinedAt FROM team_members m JOIN users u ON u.id = m.user_id WHERE m.team_id = ? ORDER BY m.joined_at').all(team.id).map(m => ({...m, isLead: Boolean(m.isLead)}));
        for (const member of team.members) if (member.userId !== user.id) teammates.push({userId: member.userId, displayName: member.displayName, teamId: team.id, teamName: team.name});
      }
      const teamProjects = db.prepare('SELECT p.id, p.team_id AS teamId, t.name AS teamName, p.name, p.color, p.created_by AS createdBy, p.created_at AS createdAt FROM team_projects p JOIN teams t ON p.team_id=t.id WHERE p.team_id IN (SELECT team_id FROM team_members WHERE user_id = ?)').all(user.id);
      return reply(200, {user: {id: user.id, displayName: user.display_name, createdAt: user.created_at}, teams, teammates, teamProjects});
    }

    const inviteMatch = /^\/team\/invite\/([^/]+)$/.exec(path);
    if (inviteMatch && request.method === 'GET') {
      if (config.allowLegacyAuth !== true || isWorkspaceBootstrapped(db)) {
        if (!authUser(request)) return reply(401, {error: 'unauthorized'});
      }
      let code; try { code = decodeURIComponent(inviteMatch[1]).trim().toUpperCase(); } catch { return reply(400, {error: 'invalid_invite_code'}); }
      const team = db.prepare('SELECT id, name, invite_code AS inviteCode FROM teams WHERE invite_code = ?').get(code);
      if (!team) return reply(404, {error: 'invalid_invite_code'});
      const memberCount = db.prepare('SELECT COUNT(*) AS n FROM team_members WHERE team_id = ?').get(team.id).n;
      return reply(200, {inviteCode: team.inviteCode, teamName: team.name, memberCount});
    }

    if (path === '/team/push') {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      if (request.method === 'POST') {
        const parsed = await readJsonBody(request);
        if (!parsed.ok) return reply(parsed.status);
        const sub = parsed.data?.subscription;
        if (!validSubscription(sub)) return reply(400, {error: 'invalid_subscription'});
        const id = sha256Hex(sub.endpoint);
        const existing = db.prepare('SELECT user_id FROM push_devices WHERE id=?').get(id);
        if(existing && existing.user_id!==user.id) return reply(409,{error:'push_device_in_use'});
        db.prepare('INSERT OR REPLACE INTO push_devices (id, user_id, subscription_json, updated_at, device_id) VALUES (?, ?, ?, ?, ?)')
          .run(id, user.id, JSON.stringify(sub), new Date().toISOString(), user.deviceId || null);
        return reply(200, {ok: true});
      }
      if (request.method === 'DELETE') {
        const parsed = await readJsonBody(request);
        if (!parsed.ok) return reply(parsed.status);
        const endpoint = parsed.data?.endpoint;
        if (user.deviceId) {
          if (typeof endpoint === 'string' && endpoint) db.prepare('DELETE FROM push_devices WHERE id = ? AND user_id = ? AND device_id = ?').run(sha256Hex(endpoint), user.id, user.deviceId);
          else db.prepare('DELETE FROM push_devices WHERE user_id = ? AND device_id = ?').run(user.id, user.deviceId);
        } else if (typeof endpoint === 'string' && endpoint) {
          db.prepare('DELETE FROM push_devices WHERE id = ? AND user_id = ?').run(sha256Hex(endpoint), user.id);
        } else {
          db.prepare('DELETE FROM push_devices WHERE user_id = ?').run(user.id);
        }
        return reply(200, {ok: true});
      }
      return reply(405);
    }

    if (path === '/team/teams' && request.method === 'POST') {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const parsed = await readJsonBody(request);
      if (!parsed.ok) return reply(parsed.status);
      const name = typeof parsed.data?.name === 'string' ? parsed.data.name.trim() : '';
      if (!name || name.length > 60) return reply(400, {error: 'invalid_team_name'});
      const teamId = randomUUID();
      const inviteCode = randomCode(8);
      const now = new Date().toISOString();
      db.exec('BEGIN;');
      try {
        db.prepare('INSERT INTO teams (id, name, created_by, invite_code, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(teamId, name, user.id, inviteCode, now);
        db.prepare('INSERT INTO team_members (team_id, user_id, is_lead, joined_at) VALUES (?, ?, 0, ?)')
          .run(teamId, user.id, now);
        db.exec('COMMIT;');
      } catch (e) { db.exec('ROLLBACK;'); throw e; }
      return reply(201, {team: {id: teamId, name, inviteCode, createdBy: user.id, createdAt: now}});
    }

    if (path === '/team/join' && request.method === 'POST') {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const parsed = await readJsonBody(request);
      if (!parsed.ok) return reply(parsed.status);
      const code = typeof parsed.data?.inviteCode === 'string' ? parsed.data.inviteCode.trim().toUpperCase() : '';
      const team = db.prepare('SELECT id, name, invite_code FROM teams WHERE invite_code = ?').get(code);
      if (!team) return reply(404, {error: 'invalid_invite_code'});
      db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id, is_lead, joined_at) VALUES (?, ?, 0, ?)')
        .run(team.id, user.id, new Date().toISOString());
      return reply(200, {team: {id: team.id, name: team.name, inviteCode: team.invite_code}});
    }

    const teamMemberMatch = /^\/team\/teams\/([^/]+)\/members\/([^/]+)$/.exec(path);
    if (teamMemberMatch && request.method === 'PATCH') {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const teamId = decodeURIComponent(teamMemberMatch[1]);
      const targetUserId = decodeURIComponent(teamMemberMatch[2]);
      const team = db.prepare('SELECT created_by FROM teams WHERE id = ?').get(teamId);
      if (!team) return reply(404, {error: 'not_found'});
      const actor = db.prepare('SELECT is_lead FROM team_members WHERE team_id = ? AND user_id = ?').get(teamId, user.id);
      if (!actor || team.created_by !== user.id) return reply(403, {error: 'forbidden'});
      const parsed = await readJsonBody(request);
      if (!parsed.ok) return reply(parsed.status);
      if (typeof parsed.data?.isLead !== 'boolean') return reply(400, {error: 'invalid_is_lead'});
      const isLead = parsed.data.isLead;
      const result = db.prepare('UPDATE team_members SET is_lead = ? WHERE team_id = ? AND user_id = ?').run(isLead ? 1 : 0, teamId, targetUserId);
      if (!result.changes) return reply(404, {error: 'member_not_found'});
      return reply(200, {member: {teamId, userId: targetUserId, isLead}});
    }

    const teamProjectsMatch = /^\/team\/teams\/([^/]+)\/projects$/.exec(path);
    if (teamProjectsMatch && request.method === 'POST') {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const teamId = decodeURIComponent(teamProjectsMatch[1]);
      const actor = db.prepare('SELECT is_lead FROM team_members WHERE team_id = ? AND user_id = ?').get(teamId, user.id);
      if (!actor || !actor.is_lead) return reply(403, {error: 'forbidden'});
      const parsed = await readJsonBody(request);
      if (!parsed.ok) return reply(parsed.status);
      const name = typeof parsed.data?.name === 'string' ? parsed.data.name.trim() : '';
      const color = /^#[0-9a-fA-F]{6}$/.test(parsed.data?.color || '') ? parsed.data.color : '#b8d5fa';
      if (!name || name.length > 100) return reply(400, {error: 'invalid_project_name'});
      const id = randomUUID();
      const now = new Date().toISOString();
      db.prepare('INSERT INTO team_projects (id, team_id, name, color, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, teamId, name, color, user.id, now);
      return reply(201, {project: {id, teamId, teamName: db.prepare('SELECT name FROM teams WHERE id = ?').get(teamId).name, name, color, createdBy: user.id, createdAt: now}});
    }

    const teamProjectItemMatch = /^\/team\/teams\/([^/]+)\/projects\/([^/]+)$/.exec(path);
    if (teamProjectItemMatch && (request.method === 'PATCH' || request.method === 'DELETE')) {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const teamId = decodeURIComponent(teamProjectItemMatch[1]);
      const projectId = decodeURIComponent(teamProjectItemMatch[2]);
      const actor = db.prepare('SELECT is_lead FROM team_members WHERE team_id = ? AND user_id = ?').get(teamId, user.id);
      if (!actor || !actor.is_lead) return reply(403, {error: 'forbidden'});
      if (!db.prepare('SELECT 1 FROM team_projects WHERE id = ? AND team_id = ?').get(projectId, teamId)) return reply(404, {error: 'not_found'});
      if (request.method === 'DELETE') {
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('UPDATE delegated_tasks SET project_id=NULL, project_name=NULL, project_color=NULL, updated_at=? WHERE team_id=? AND project_id=?').run(new Date().toISOString(), teamId, projectId);
          db.prepare('DELETE FROM team_projects WHERE id = ? AND team_id = ?').run(projectId, teamId);
          db.exec('COMMIT');
        } catch(e) { db.exec('ROLLBACK'); throw e; }
        return reply(200, {ok: true});
      }
      const parsed=await readJsonBody(request);
      if(!parsed.ok) return reply(parsed.status);
      const old=db.prepare('SELECT * FROM team_projects WHERE id=? AND team_id=?').get(projectId,teamId);
      const name=parsed.data?.name===undefined?old.name:typeof parsed.data.name==='string'?parsed.data.name.trim():'';
      const color=parsed.data?.color===undefined?old.color:parsed.data.color;
      if(!name||name.length>100||!/^#[0-9a-fA-F]{6}$/.test(color)) return reply(400,{error:'invalid_project'});
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE team_projects SET name=?,color=? WHERE id=? AND team_id=?').run(name,color,projectId,teamId);
        db.prepare('UPDATE delegated_tasks SET project_name=?,project_color=?,updated_at=? WHERE project_id=? AND team_id=?').run(name,color,new Date().toISOString(),projectId,teamId);
        db.exec('COMMIT');
      } catch(e){db.exec('ROLLBACK');throw e;}
      return reply(200,{ok:true,project:{id:projectId,teamId,name,color}});

    }

    if (path === '/team/delegations' || path.startsWith('/team/delegations/')) {
      const user = authUser(request);
      if (!user) return reply(401, {error: 'unauthorized'});
      const readRows = (field, value) => db.prepare(DELEGATION_SELECT + ' WHERE dt.' + field + ' = ? ORDER BY dt.created_at DESC, dt.rowid ASC').all(value);
      if (path === '/team/delegations' && request.method === 'GET') return reply(200, {
        inbox: readRows('to_user_id', user.id).map(formatDelegation), outbox: readRows('from_user_id', user.id).map(formatDelegation)
      });
      if (path === '/team/delegations' && request.method === 'POST') {
        const parsed = await readJsonBody(request);
        if (!parsed.ok) return reply(parsed.status);
        const body = parsed.data || {};
        const rawKey = request.headers['idempotency-key'] || body.idempotencyKey || '';
        if (typeof rawKey !== 'string' || rawKey.length > 128) return reply(400, {error:'invalid_idempotency_key'});
        const opKey = rawKey.trim();
        const canonical = Object.fromEntries(Object.keys(body).filter(k => k !== 'idempotencyKey').sort().map(k => [k, body[k]]));
        const payloadHash = sha256Hex(JSON.stringify(canonical));
        if (opKey) {
          const existing = db.prepare('SELECT * FROM idempotency_records WHERE user_id=? AND op_key=?').get(user.id, opKey);
          if (existing) return existing.payload_hash === payloadHash ? reply(existing.status_code, JSON.parse(existing.response_json)) : reply(409, {error:'idempotency_conflict'});
        }
        const teamId = typeof body.teamId === 'string' ? body.teamId.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const toTeam = body.toTeam === true;
        const toUserId = typeof body.toUserId === 'string' ? body.toUserId.trim() : '';
        const ids = Array.isArray(body.toUserIds) ? [...new Set(body.toUserIds.map(x => typeof x === 'string' ? x.trim() : ''))] : [];
        if (!teamId || !title || title.length > 500 || [toTeam, Boolean(toUserId), Boolean(ids.length)].filter(Boolean).length !== 1 || ids.includes('') || ids.includes(user.id)) return reply(400, {error:'invalid_delegation'});
        const members = db.prepare('SELECT user_id FROM team_members WHERE team_id=? ORDER BY joined_at').all(teamId).map(m=>m.user_id);
        if (!members.includes(user.id)) return reply(403, {error:'not_team_member'});
        const targets = toTeam ? members.filter(id=>id!==user.id) : ids.length ? ids : [toUserId];
        if (!targets.length) return reply(400,{error:'no_other_members'});
        if (targets.some(id=>!members.includes(id))) return reply(403,{error:'not_team_member'});
        const date = parseValidDate(body.date), time = parseValidTime(body.time), slot = parseValidSlot(body.slot);
        for (const [key, result] of [['date',date],['time',time],['slot',slot]]) if (!result.ok) return reply(400,{error:'invalid_'+key});
        const priority = body.priority ?? 2;
        if (!Number.isSafeInteger(priority) || priority<1 || priority>3) return reply(400,{error:'invalid_priority'});
        const project = resolveTeamProject(db, teamId, body.projectId);
        if (!project.ok) return reply(400,{error:'invalid_project'});
        const batchId = toTeam || targets.length>1 ? randomUUID() : null;
        const now = new Date().toISOString();
        const note = typeof body.note==='string' ? body.note.slice(0,2000) : '';
        let result;
        db.exec('BEGIN IMMEDIATE');
        try {
          const delegations = targets.map(recipient=>{
            const id = randomUUID();
            db.prepare('INSERT INTO delegated_tasks (id,team_id,batch_id,from_user_id,to_user_id,project_id,project_name,project_color,title,note,date,time,slot,priority,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,teamId,batchId,user.id,recipient,project.project?.id||null,project.project?.name||null,project.project?.color||null,title,note,date.value,time.value,slot.value,priority,now,now);
            return formatDelegation(readRows('id',id)[0]);
          });
          result = batchId ? {batchId, delegations, delegation:delegations[0]} : {delegation:delegations[0]};
          if (opKey) db.prepare('INSERT INTO idempotency_records VALUES (?,?,?,?,?,?)').run(user.id,opKey,payloadHash,201,JSON.stringify(result),now);
          db.exec('COMMIT');
        } catch(e) { db.exec('ROLLBACK'); throw e; }
        reply(201,result);
        for (const d of result.delegations || [result.delegation]) notify(d,'delegation',d.toUserId);
        for (const target of targets) calendar.syncUser(target).catch(()=>{});
        return;
      }
      const match = /^\/team\/delegations\/(batch\/)?([^/]+)$/.exec(path);
      if (!match) return reply(404);
      if (!['PATCH','DELETE'].includes(request.method)) return reply(405);
      let id; try { id = decodeURIComponent(match[2]); } catch { return reply(400,{error:'invalid_id'}); }
      const field = match[1] ? 'batch_id' : 'id';
      const rows = readRows(field,id);
      if (!rows.length) return reply(404,{error:'not_found'});
      const sender = rows.every(r=>r.from_user_id===user.id);
      if (!sender && (match[1] || rows[0].to_user_id!==user.id || request.method==='DELETE')) return reply(403,{error:'forbidden'});
      if (request.method==='DELETE') {
        db.prepare('DELETE FROM delegated_tasks WHERE '+field+'=?').run(id);
        reply(200,match[1]?{ok:true,deleted:rows.length}:{ok:true,id});
        for(const row of rows) { const d=formatDelegation(row); notify(d,'delegation-deleted',d.toUserId); }
        for(const target of new Set(rows.map(r=>r.to_user_id))) calendar.syncUser(target).catch(()=>{});
        return;
      }
      const parsed=await readJsonBody(request);
      if (!parsed.ok) return reply(parsed.status);
      const body=parsed.data||{}, now=new Date().toISOString();
      let patch={ok:true,sets:[],binds:[]};
      if (sender) patch=validateSenderPatchFields(db,body,rows[0].team_id);
      else {
        if (RECIPIENT_FORBIDDEN_FIELDS.some(k=>Object.hasOwn(body,k))) return reply(403,{error:'recipient_read_only'});
        if (['rescheduleDate','rescheduleTime','rescheduleNote'].some(k=>body[k]!==undefined)) {
          const d=parseValidDate(body.rescheduleDate), t=parseValidTime(body.rescheduleTime), n=typeof body.rescheduleNote==='string'?body.rescheduleNote.trim().slice(0,500):null;
          if (!d.ok||!t.ok) return reply(400,{error:'invalid_reschedule'});
          if (!d.value&&!t.value&&!n) return reply(400,{error:'empty_reschedule'});
          patch.sets.push('reschedule_date=?','reschedule_time=?','reschedule_note=?','reschedule_at=?');
          patch.binds.push(d.value,t.value,n,now);
        }
      }
      if (!patch.ok) return reply(400,{error:patch.error});
      if (body.status!==undefined) {
        if (!['done','pending'].includes(body.status)) return reply(400,{error:'invalid_status'});
        patch.sets.push('status=?',body.status==='done'?'completed_at=COALESCE(completed_at,?)':'completed_at=NULL');
        patch.binds.push(body.status);
        if (body.status==='done') patch.binds.push(now);
      }
      if (!patch.sets.length) return reply(400,{error:'empty_patch'});
      patch.sets.push('updated_at=?'); patch.binds.push(now,id);
      db.prepare('UPDATE delegated_tasks SET '+patch.sets.join(',')+' WHERE '+field+'=?').run(...patch.binds);
      const updated=readRows(field,id).map(formatDelegation);
      reply(200, match[1]?{batchId:id,delegations:updated}:{delegation:updated[0]});
      for (const d of updated) {
        if(sender) notify(d,'delegation-updated',d.toUserId);
        else if(body.status==='done') notify(d,'delegation-done',d.fromUserId);
        else if(body.rescheduleDate!==undefined||body.rescheduleTime!==undefined||body.rescheduleNote!==undefined) notify(d,'delegation-reschedule',d.fromUserId);
      }
      for(const target of new Set(updated.map(d=>d.toUserId))) calendar.syncUser(target).catch(()=>{});
      return;
    }

    return reply(404);
  };

  // Top-level guard: an unhandled error anywhere above is logged
  // server-side (method + path + stack; never headers, body, or the
  // query string, which can carry tokens, and id-like path segments are
  // redacted) and answered with a generic 500 instead of hanging or
  // leaking internals. The v5 handler keeps its own try/catch and
  // {error:'internal'} shape; this only sees what escapes it.
  return async (request, response) => {
    try {
      await handler(request, response);
    } catch (err) {
      let path = '(unparseable url)';
      try {
        path = new URL(request.url, 'http://localhost').pathname
          .split('/')
          .map(seg => (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(seg) || /^[0-9a-f]{32,}$/i.test(seg) ? ':id' : seg))
          .join('/');
      } catch { /* keep placeholder */ }
      console.error(`[karnama] unhandled error ${request.method || '?'} ${path}`, err);
      if (!response.headersSent) {
        response.writeHead(500, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
        response.end(JSON.stringify({error: 'internal'}));
      } else if (!response.writableEnded) {
        response.end();
      }
    }
  };
}
