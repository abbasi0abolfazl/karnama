import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { openDatabase } from '../src/db/database.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

function startTestServer(db, extraConfig = {}) {
  const app = createApp({
    db,
    config: {
      ...loadConfig({APP_ORIGIN: 'http://localhost:8080', WORKSPACE_BOOTSTRAP_SECRET: 'test-boot-secret-32-characters-minimum'}),
      ...extraConfig,
    },
  });
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise(r => server.close(r)),
      });
    });
  });
}

async function req(baseUrl, path, { method = 'GET', body, cookie, csrfToken, origin = 'http://localhost:8080' } = {}) {
  const headers = { Origin: origin };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

test('Phase 2: owner bootstrap, public registration disable, invite, CSRF, pairing, device & member revocation', async () => {
  const db = openDatabase(':memory:');
  // VAPID trio so push registration can use the V5 notifications route
  // (legacy /team/push is disabled by default since wave 2.6).
  const srv = await startTestServer(db, {
    vapidPublicKey: 'B' + 'A'.repeat(86),
    vapidPrivateKey: 'C'.repeat(43),
    vapidSubject: 'mailto:owner@example.com',
  });
  try {
    assert.equal((await req(srv.baseUrl, '/team/auth', {method:'POST', body:{displayName:'Not invited'}})).status,403);
    // 1. Invalid bootstrap secret rejected
    const badBoot = await req(srv.baseUrl, '/workspace/bootstrap', {
      method: 'POST',
      body: { displayName: 'مالک', bootstrapSecret: 'wrong' },
    });
    assert.equal(badBoot.status, 403);

    // 2. Valid owner bootstrap succeeds and sets HttpOnly cookie
    const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
      method: 'POST',
      body: { displayName: 'مالک', deviceName: 'لپ‌تاپ', bootstrapSecret: 'test-boot-secret-32-characters-minimum' },
    });
    assert.equal(boot.status, 201);
    assert.equal(boot.data.user.role, 'owner');
    assert.ok(boot.setCookie.includes('karnama_session='));
    assert.ok(boot.setCookie.includes('HttpOnly'));
    const ownerCookie = boot.setCookie.split(';')[0];
    const ownerCsrf = boot.data.csrfToken;

    // 3. Second bootstrap is rejected (409)
    const boot2 = await req(srv.baseUrl, '/workspace/bootstrap', {
      method: 'POST',
      body: { displayName: 'مالک دوم', bootstrapSecret: 'test-boot-secret-32-characters-minimum' },
    });
    assert.equal(boot2.status, 409);

    // 4. Legacy public /team/auth is disabled after bootstrap
    const legacyReg = await req(srv.baseUrl, '/team/auth', {
      method: 'POST',
      body: { displayName: 'نفوذی' },
    });
    assert.equal(legacyReg.status, 403);

    // 5. CSRF protection on cookie-authenticated POST
    const noCsrf = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST',
      cookie: ownerCookie,
      body: {},
    });
    assert.equal(noCsrf.status, 403);
    assert.equal(noCsrf.data.error, 'csrf_invalid');

    // Cookie-authenticated existing APIs must enforce CSRF too.
    assert.equal((await req(srv.baseUrl,'/team/teams',{method:'POST',cookie:ownerCookie,body:{name:'No CSRF'}})).status,403);
    assert.equal((await req(srv.baseUrl,'/calendar/google/start',{method:'POST',cookie:ownerCookie,body:{}})).status,403);
    assert.equal((await req(srv.baseUrl,'/ai/parse-task',{method:'POST',cookie:ownerCookie,body:{text:'test'}})).status,403);
    assert.equal((await req(srv.baseUrl,'/workspace/status',{cookie:ownerCookie})).data.csrfToken,ownerCsrf);
    // Legacy /team/* is disabled by default even for a valid session+CSRF.
    const legacyTeam = await req(srv.baseUrl,'/team/teams',{method:'POST',cookie:ownerCookie,csrfToken:ownerCsrf,body:{name:'Team'}});
    assert.equal(legacyTeam.status,403);
    assert.equal(legacyTeam.data.error,'legacy_team_disabled');
    // 6. Bootstrap created only the personal workspace; owner explicitly
    // creates a shared workspace, then invites into it.
    assert.equal(boot.data.workspace.kind, 'personal');
    const sharedWs = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: ownerCookie, csrfToken: ownerCsrf,
      body: { name: 'کارنامه', color: '#B79CFF' },
    });
    assert.equal(sharedWs.status, 201);
    const inv = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST',
      cookie: ownerCookie,
      csrfToken: ownerCsrf,
      body: { workspaceId: sharedWs.data.workspace.id },
    });
    assert.equal(inv.status, 201);
    assert.ok(inv.data.token);

    const redeem = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST',
      body: { token: inv.data.token, displayName: 'عضو اول', deviceName: 'گوشی' },
    });
    assert.equal(redeem.status, 201);
    assert.equal(redeem.data.user.role, 'member');
    const memberCookie = redeem.setCookie.split(';')[0];
    const memberCsrf = redeem.data.csrfToken;
    const memberId = redeem.data.user.id;

    // 7. Invitation replay is rejected
    const replay = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST',
      body: { token: inv.data.token, displayName: 'عضو تکراری' },
    });
    assert.equal(replay.status, 400);

    // 8. Member cannot create invitations or list members (403)
    const memberInv = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST',
      cookie: memberCookie,
      csrfToken: memberCsrf,
      body: { workspaceId: sharedWs.data.workspace.id },
    });
    assert.equal(memberInv.status, 403);

    // 9. Device pairing & replay protection
    const pairReq = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST',
      cookie: memberCookie,
      csrfToken: memberCsrf,
      body: { deviceName: 'تبلت' },
    });
    assert.equal(pairReq.status, 201);
    const pairRedeem = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST',
      body: { code: pairReq.data.pairing.code, deviceName: 'تبلت' },
    });
    assert.equal(pairRedeem.status, 201);
    const tabletCookie = pairRedeem.setCookie.split(';')[0];
    assert.notEqual(tabletCookie,memberCookie);
    assert.equal((await req(srv.baseUrl,'/workspace/status',{cookie:tabletCookie})).data.user.id,memberId);
    assert.equal((await req(srv.baseUrl,'/workspace/status',{cookie:tabletCookie})).data.user.deviceId,pairRedeem.data.device.id);
    assert.equal((await req(srv.baseUrl,'/workspace/status',{cookie:memberCookie})).data.authenticated,true);

    const pairReplay = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST',
      body: { code: pairReq.data.pairing.code, deviceName: 'تبلت' },
    });
    assert.equal(pairReplay.status, 400);

    const pending = await req(srv.baseUrl,'/workspace/devices/pair',{method:'POST',cookie:memberCookie,csrfToken:memberCsrf,body:{}});
    assert.equal(pending.status,201);
    const pushSub = name => ({endpoint:'https://fcm.googleapis.com/fcm/send/'+name, keys:{p256dh:'A'.repeat(87),auth:'B'.repeat(22)}});
    assert.equal((await req(srv.baseUrl,'/api/v5/notifications/subscription',{method:'POST',cookie:memberCookie,csrfToken:memberCsrf,body:{subscription:pushSub('phone')}})).status,200);
    assert.equal((await req(srv.baseUrl,'/api/v5/notifications/subscription',{method:'POST',cookie:tabletCookie,csrfToken:pairRedeem.data.csrfToken,body:{subscription:pushSub('tablet')}})).status,200);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id=?').get(memberId).n,2);
    const phoneDeviceId = redeem.data.device.id;
    assert.equal((await req(srv.baseUrl,'/workspace/devices/'+phoneDeviceId,{method:'DELETE',cookie:ownerCookie,csrfToken:ownerCsrf})).status,200);
    assert.equal((await req(srv.baseUrl,'/workspace/devices/pair/redeem',{method:'POST',body:{code:pending.data.pairing.code}})).status,400);
    assert.equal((await req(srv.baseUrl,'/workspace/status',{cookie:memberCookie})).data.authenticated,false);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE device_id=?').get(phoneDeviceId).n,0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id=?').get(memberId).n,1);
    // 10. Revoking member revokes all sessions & devices while preserving user record
    const revMem = await req(srv.baseUrl, `/workspace/members/${memberId}`, {
      method: 'DELETE',
      cookie: ownerCookie,
      csrfToken: ownerCsrf,
    });
    assert.equal(revMem.status, 200);

    const tabletStatus = await req(srv.baseUrl, '/workspace/status', { cookie: tabletCookie });
    assert.equal(tabletStatus.data.authenticated, false);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id=?').get(memberId).n,0);
    const userRow = db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(memberId);
    assert.equal(userRow.display_name, 'عضو اول');
  } finally {
    await srv.close();
  }
});

test('Phase 2: default configuration fails closed without bootstrap secret', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {bootstrapSecret:''});
  try {
    assert.equal((await req(srv.baseUrl,'/workspace/bootstrap',{method:'POST',body:{displayName:'Not owner'}})).status,503);
    assert.equal((await req(srv.baseUrl,'/workspace/status')).data.authenticated,false);
    assert.equal((await req(srv.baseUrl,'/team/auth',{method:'POST',body:{displayName:'Legacy user'}})).status,403);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n,0);
  } finally { await srv.close(); db.close(); }
});

test('Phase 2: unauthenticated pairing redemption is bounded', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    // Wave 2.6 attempt budget: 10 failed redemptions per IP inside the
    // window, then redemption locks with 429 + Retry-After.
    for (let i=0;i<10;i++) assert.equal((await req(srv.baseUrl,'/workspace/devices/pair/redeem',{method:'POST',body:{code:'0000-0000-0000'}})).status,400);
    const locked = await req(srv.baseUrl,'/workspace/devices/pair/redeem',{method:'POST',body:{code:'0000-0000-0000'}});
    assert.equal(locked.status,429);
    assert.equal(locked.data.error,'pairing_locked');
    assert.ok(Number(locked.data.retryAfter) > 0);
  } finally { await srv.close(); db.close(); }
});

test('Phase 2: existing legacy identity requires an explicit safe migration before bootstrap', async () => {
  const db = openDatabase(':memory:');
  db.prepare('INSERT INTO users (id,display_name,recovery_hash,created_at) VALUES (?,?,?,?)').run('existing-id','Existing user','existing-hash','2026-12-17');
  const srv = await startTestServer(db);
  try {
    const result = await req(srv.baseUrl,'/workspace/bootstrap',{method:'POST',body:{displayName:'Owner',bootstrapSecret:'test-boot-secret-32-characters-minimum'}});
    assert.equal(result.status,409);
    assert.equal(result.data.error,'legacy_migration_required');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n,1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM workspaces').get().n,0);
  } finally {await srv.close();db.close();}
});
