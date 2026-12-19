// Wave 2 part 6 — security/infra leftovers:
//  1. legacy /team/* disabled by default
//  2. SSE close/notify on auth & membership changes
//  3. pairing-code entropy, invalidation, attempt budget
//  4. nginx cache/body rules (config assertions)
//  5. deleted-workspace resurrection guard
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';
const ORIGIN = 'http://localhost:8080';

function startTestServer(db, extraEnv = {}, extraConfig = {}) {
  const app = createApp({
    db,
    config: {
      ...loadConfig({APP_ORIGIN: ORIGIN, WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, ...extraEnv}),
      ...extraConfig,
    },
  });
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise(r => server.close(r)),
      });
    });
  });
}

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrfToken, headers = {}} = {}) {
  const finalHeaders = {Origin: ORIGIN, ...headers};
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (cookie) finalHeaders.Cookie = cookie;
  if (csrfToken) finalHeaders['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {
    status: res.status,
    data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || '',
    headers: res.headers,
  };
}

async function bootstrap(srv, displayName = 'مالک') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id,
    workspaceId: boot.data.workspace.id,
    cookie: boot.setCookie.split(';')[0],
    csrf: boot.data.csrfToken,
  };
}

async function sharedWs(srv, owner, name = 'فضای مشترک') {
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name, color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  return created.data.workspace.id;
}

async function inviteAndRedeem(srv, owner, workspaceId, displayName) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const red = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {id: red.data.user.id, cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken};
}

// --- 1. Legacy /team/* ------------------------------------------------------

test('W2.6-LEGACY: config flag parsing (default off, true/1 on)', () => {
  assert.equal(loadConfig({}).legacyTeamEnabled, false);
  assert.equal(loadConfig({LEGACY_TEAM_ENABLED: 'false'}).legacyTeamEnabled, false);
  assert.equal(loadConfig({LEGACY_TEAM_ENABLED: 'true'}).legacyTeamEnabled, true);
  assert.equal(loadConfig({LEGACY_TEAM_ENABLED: '1'}).legacyTeamEnabled, true);
  assert.equal(loadConfig({}).allowLegacyAuth, false);
  assert.equal(loadConfig({LEGACY_TEAM_ENABLED: 'true'}).allowLegacyAuth, true);
});

test('W2.6-LEGACY: every /team/* route is 403 by default; V5 unaffected', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const routes = [
      ['POST', '/team/auth', {displayName: 'نفوذی'}],
      ['GET', '/team/me', undefined],
      ['POST', '/team/teams', {name: 'تیم'}],
      ['POST', '/team/join', {inviteCode: 'ABCD1234'}],
      ['POST', '/team/push', {subscription: {}}],
      ['DELETE', '/team/push', {}],
      ['GET', '/team/delegations', undefined],
      ['POST', '/team/delegations', {teamId: 'x', toUserId: 'y', title: 'کار'}],
      ['PATCH', '/team/delegations/abc', {status: 'done'}],
      ['DELETE', '/team/delegations/abc', undefined],
      ['GET', '/team/invite/ABCD1234', undefined],
      ['PATCH', '/team/teams/t1/members/u1', {isLead: true}],
      ['POST', '/team/teams/t1/projects', {name: 'پروژه'}],
      ['PATCH', '/team/teams/t1/projects/p1', {name: 'پروژه'}],
      ['DELETE', '/team/teams/t1/projects/p1', undefined],
      ['GET', '/team/anything-else', undefined],
    ];
    for (const [method, route, body] of routes) {
      // Unauthenticated and authenticated-with-CSRF alike.
      const anon = await req(srv.baseUrl, route, {method, body});
      assert.equal(anon.status, 403, `${method} ${route} anon`);
      assert.equal(anon.data.error, 'legacy_team_disabled', `${method} ${route} anon`);
      const authed = await req(srv.baseUrl, route, {
        method, body, cookie: owner.cookie, csrfToken: owner.csrf,
      });
      assert.equal(authed.status, 403, `${method} ${route} authed`);
      assert.equal(authed.data.error, 'legacy_team_disabled', `${method} ${route} authed`);
    }
    // Legacy bearer tokens are not accepted anywhere either.
    const bearer = await req(srv.baseUrl, '/ai/parse-task', {
      method: 'POST', body: {text: 'فردا جلسه'},
      headers: {Authorization: `Bearer ${'a'.repeat(64)}`},
    });
    assert.equal(bearer.status, 401);
    // V5 flows keep working: state, sync, workspace create, notifications.
    assert.equal((await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).status, 200);
    const wsId = await sharedWs(srv, owner);
    assert.ok(wsId);
    assert.equal((await req(srv.baseUrl, '/api/v5/notifications/status',
      {cookie: owner.cookie})).status, 200);
    const sync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {workspaces: [], projects: [], tasks: [], blocks: [], habits: [], teams: []}},
    });
    assert.equal(sync.status, 200, JSON.stringify(sync.data));
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2.6-LEGACY: LEGACY_TEAM_ENABLED=true re-opens the old surface', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {LEGACY_TEAM_ENABLED: 'true'});
  try {
    const reg = await req(srv.baseUrl, '/team/auth', {
      method: 'POST', body: {displayName: 'کاربر قدیمی'},
    });
    assert.equal(reg.status, 201, JSON.stringify(reg.data));
    const me = await req(srv.baseUrl, '/team/me', {
      headers: {Authorization: `Bearer ${reg.data.token}`},
    });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.displayName, 'کاربر قدیمی');
  } finally {
    await srv.close();
    db.close();
  }
});

// --- 2. SSE close/notify on auth & membership changes -----------------------

async function openEvents(srv, cookie) {
  const ac = new AbortController();
  const res = await fetch(`${srv.baseUrl}/api/v5/events`, {
    headers: {Cookie: cookie, Origin: ORIGIN},
    signal: ac.signal,
  });
  assert.equal(res.status, 200);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const stream = {buf: '', ended: false, ac};
  stream.pump = (async () => {
    try {
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        stream.buf += decoder.decode(value, {stream: true});
      }
    } catch { /* aborted by test cleanup */ }
    stream.ended = true;
  })();
  stream.versions = () => [...stream.buf.matchAll(/event: version\ndata: \{"version":(\d+)\}/g)]
    .map(m => Number(m[1]));
  stream.waitFor = async (pred, label) => {
    const deadline = Date.now() + 5000;
    while (!pred(stream) && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 10));
    }
    assert.ok(pred(stream), `${label}; buf tail: ${stream.buf.slice(-200)}`);
  };
  await stream.waitFor(s => s.versions().length >= 1, 'initial version event');
  stream.initialVersion = stream.versions()[0];
  return stream;
}

const versionOf = (db, userId) => db.prepare(
  'SELECT version FROM v5_sync_state WHERE user_id = ?').get(userId)?.version ?? 0;

test('W2.6-SSE: device revoke ends that device stream, notifies the user', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  let ownerStream; let tabletStream;
  try {
    const owner = await bootstrap(srv);
    const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'تبلت'},
    });
    assert.equal(pair.status, 201, JSON.stringify(pair.data));
    const redeemed = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: pair.data.pairing.code, deviceName: 'تبلت'},
    });
    assert.equal(redeemed.status, 201, JSON.stringify(redeemed.data));
    const tabletCookie = redeemed.setCookie.split(';')[0];
    const tabletDeviceId = redeemed.data.device.id;

    ownerStream = await openEvents(srv, owner.cookie);
    tabletStream = await openEvents(srv, tabletCookie);
    const versionBefore = versionOf(db, owner.id);

    const revoke = await req(srv.baseUrl, `/workspace/devices/${tabletDeviceId}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    assert.equal(revoke.status, 200, JSON.stringify(revoke.data));

    // Revoked device: final version event, then the stream ends.
    await tabletStream.waitFor(s => s.ended, 'revoked device stream ends');
    assert.ok(tabletStream.versions().some(v => v > tabletStream.initialVersion),
      'revoked device got the version bump before close');
    // Owner's own stream stays open and is notified live.
    await ownerStream.waitFor(
      s => s.versions().some(v => v > s.initialVersion), 'owner notified of device revoke');
    assert.equal(ownerStream.ended, false);
    assert.ok(versionOf(db, owner.id) > versionBefore, 'sync version bumped');
    // Revoked session no longer authenticates (reconnect would 401).
    assert.equal((await req(srv.baseUrl, '/workspace/status', {cookie: tabletCookie}))
      .data.authenticated, false);
  } finally {
    ownerStream?.ac.abort(); tabletStream?.ac.abort();
    await srv.close();
    db.close();
  }
});

test('W2.6-SSE: member removal notifies remaining members + removed user, ends removed stream', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  let ownerStream; let memberStream;
  try {
    const owner = await bootstrap(srv);
    const wsA = await sharedWs(srv, owner, 'فضای الف');
    const wsB = await sharedWs(srv, owner, 'فضای ب');
    const member = await inviteAndRedeem(srv, owner, wsA, 'عضو');
    // Member also belongs to B, so removal from A must not kill the account.
    const invB = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId: wsB},
    });
    db.prepare(
      "INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, 'member', 'active', ?)"
    ).run(wsB, member.id, Date.now());
    assert.equal(invB.status, 201);

    ownerStream = await openEvents(srv, owner.cookie);
    memberStream = await openEvents(srv, member.cookie);
    const ownerVersionBefore = versionOf(db, owner.id);
    const memberVersionBefore = versionOf(db, member.id);

    const remove = await req(srv.baseUrl,
      `/workspace/members?workspaceId=${wsA}&userId=${member.id}`,
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(remove.status, 200, JSON.stringify(remove.data));

    await ownerStream.waitFor(
      s => s.versions().some(v => v > s.initialVersion), 'remaining member notified live');
    assert.equal(ownerStream.ended, false);
    await memberStream.waitFor(s => s.ended, 'removed user stream ends');
    assert.ok(memberStream.versions().some(v => v > memberStream.initialVersion),
      'removed user got the version bump before close');
    assert.ok(versionOf(db, owner.id) > ownerVersionBefore);
    assert.ok(versionOf(db, member.id) > memberVersionBefore);
    // Sessions kept: member still authenticates via workspace B and can
    // reconnect the stream (EventSource does this automatically).
    assert.equal((await req(srv.baseUrl, '/workspace/status', {cookie: member.cookie}))
      .data.authenticated, true);
    const state = await req(srv.baseUrl, '/api/v5/state', {cookie: member.cookie});
    const visible = state.data.state.workspaces.map(w => w.id);
    assert.ok(!visible.includes(wsA) && visible.includes(wsB));
  } finally {
    ownerStream?.ac.abort(); memberStream?.ac.abort();
    await srv.close();
    db.close();
  }
});

test('W2.6-SSE: logout closes only that session stream; invite create/redeem notify live', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  let mainStream; let secondStream;
  try {
    const owner = await bootstrap(srv);
    const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'گوشی'},
    });
    const redeemed = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: pair.data.pairing.code, deviceName: 'گوشی'},
    });
    assert.equal(redeemed.status, 201, JSON.stringify(redeemed.data));
    const secondCookie = redeemed.setCookie.split(';')[0];

    mainStream = await openEvents(srv, owner.cookie);
    secondStream = await openEvents(srv, secondCookie);

    // Invite creation notifies members live.
    const wsId = await sharedWs(srv, owner);
    const inv = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId: wsId},
    });
    assert.equal(inv.status, 201, JSON.stringify(inv.data));
    await mainStream.waitFor(
      s => s.versions().length >= 2, 'invite creation pushed a version event');
    const afterInvite = Math.max(...mainStream.versions());

    // Invite redemption (new member joins) notifies existing members live.
    const join = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST', body: {token: inv.data.token, displayName: 'عضو تازه', deviceName: 'گوشی'},
    });
    assert.equal(join.status, 201, JSON.stringify(join.data));
    await mainStream.waitFor(
      s => s.versions().some(v => v > afterInvite), 'invite redemption pushed a version event');

    // Logout on the second device ends only its stream.
    const logout = await req(srv.baseUrl, '/workspace/logout', {
      method: 'POST', cookie: secondCookie, csrfToken: redeemed.data.csrfToken, body: {},
    });
    assert.equal(logout.status, 200, JSON.stringify(logout.data));
    await secondStream.waitFor(s => s.ended, 'logged-out session stream ends');
    assert.equal(mainStream.ended, false, 'other session stream untouched');
    assert.equal((await req(srv.baseUrl, '/workspace/status', {cookie: secondCookie}))
      .data.authenticated, false);
    assert.equal((await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie}))
      .data.authenticated, true);
  } finally {
    mainStream?.ac.abort(); secondStream?.ac.abort();
    await srv.close();
    db.close();
  }
});

// --- 3. Pairing codes --------------------------------------------------------

test('W2.6-PAIR: 60-bit grouped format, hashed at rest, forgiving input', async () => {
  const {hashToken, normalizePairingCode, PAIRING_CODE_LENGTH} =
    await import('../src/auth.js');
  assert.equal(PAIRING_CODE_LENGTH, 12);
  assert.ok(PAIRING_CODE_LENGTH * 5 >= 50, 'at least 50 bits of entropy');
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'تبلت'},
    });
    assert.equal(pair.status, 201, JSON.stringify(pair.data));
    const code = pair.data.pairing.code;
    assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/);
    const row = db.prepare('SELECT code_hash FROM device_pairing_requests').get();
    assert.equal(row.code_hash, hashToken(normalizePairingCode(code)));
    assert.ok(!row.code_hash.includes(code.replaceAll('-', '')));
    // Lowercase, ungrouped, spaced input redeems fine.
    const messy = ` ${code.replaceAll('-', '').toLowerCase()} `;
    const redeemed = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: messy, deviceName: 'تبلت'},
    });
    assert.equal(redeemed.status, 201, JSON.stringify(redeemed.data));

    // Crockford lookalikes: O typed for 0, I/L for 1.
    const deviceId = db.prepare('SELECT id FROM devices WHERE user_id = ? LIMIT 1').get(owner.id).id;
    db.prepare(
      `INSERT INTO device_pairing_requests
       (id, user_id, code_hash, device_name, expires_at, created_at, authorized_at, authorized_device_id)
       VALUES ('pair-lookalike', ?, ?, 'x', ?, ?, ?, ?)`
    ).run(owner.id, hashToken('000011112222'), Date.now() + 60_000, Date.now(), Date.now(), deviceId);
    const lookalike = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: 'OOOO-IIII-2222', deviceName: 'x'},
    });
    assert.equal(lookalike.status, 201, JSON.stringify(lookalike.data));
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2.6-PAIR: issuing a new code invalidates previous unused codes', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const issue = async () => {
      const res = await req(srv.baseUrl, '/workspace/devices/pair', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'x'},
      });
      assert.equal(res.status, 201, JSON.stringify(res.data));
      return res.data.pairing.code;
    };
    const first = await issue();
    const second = await issue();
    assert.notEqual(first, second);
    assert.equal(db.prepare(
      'SELECT COUNT(*) AS n FROM device_pairing_requests WHERE user_id = ? AND redeemed_at IS NULL'
    ).get(owner.id).n, 1, 'exactly one live code per account');
    const oldRedeem = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: first, deviceName: 'x'},
    });
    assert.equal(oldRedeem.status, 400, 'old code is dead');
    const newRedeem = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: second, deviceName: 'x'},
    });
    assert.equal(newRedeem.status, 201, JSON.stringify(newRedeem.data));
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2.6-PAIR: per-IP budget locks redemption (even correct code) with Retry-After', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {PAIR_ATTEMPT_LIMIT: '3'});
  try {
    const owner = await bootstrap(srv);
    const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'x'},
    });
    const code = pair.data.pairing.code;
    for (let i = 0; i < 3; i++) {
      const wrong = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
        method: 'POST', body: {code: 'ZZZZ-ZZZZ-ZZZZ', deviceName: 'x'},
      });
      assert.equal(wrong.status, 400);
    }
    const locked = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code, deviceName: 'x'},
    });
    assert.equal(locked.status, 429, 'correct code is also locked out');
    assert.equal(locked.data.error, 'pairing_locked');
    assert.ok(Number(locked.headers.get('retry-after')) > 0, 'Retry-After header set');
    assert.ok(Number(locked.data.retryAfter) > 0);
    // Budget is persisted, not in-memory only.
    assert.ok(db.prepare(
      "SELECT failures FROM pairing_attempts WHERE bucket LIKE 'ip:%'").get().failures >= 3);
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2.6-PAIR: per-account budget attribution + window expiry + success clears', async () => {
  const {checkPairingBudget, recordPairingFailure, clearPairingAttempts} =
    await import('../src/auth.js');
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {PAIR_ATTEMPT_LIMIT: '3'});
  try {
    const owner = await bootstrap(srv);
    // Expired code presented repeatedly attributes failures to the account.
    const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'x'},
    });
    const code = pair.data.pairing.code;
    db.prepare('UPDATE device_pairing_requests SET expires_at = ?').run(Date.now() - 1000);
    for (let i = 0; i < 3; i++) {
      assert.equal((await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
        method: 'POST', body: {code, deviceName: 'x'},
      })).status, 400);
    }
    const accountBucket = db.prepare(
      'SELECT failures FROM pairing_attempts WHERE bucket = ?').get(`account:${owner.id}`);
    assert.equal(accountBucket.failures, 3, 'failures attributed to the account');
    assert.equal(checkPairingBudget(db, {accountId: owner.id, limit: 3}).ok, false);
    // Window expiry unlocks; issuing a fresh code also clears the account.
    assert.equal(checkPairingBudget(db, {
      accountId: owner.id, limit: 3, windowMs: 900_000, now: Date.now() + 900_001,
    }).ok, true);
    const fresh = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {deviceName: 'x'},
    });
    assert.equal(fresh.status, 201);
    assert.equal(db.prepare(
      'SELECT COUNT(*) AS n FROM pairing_attempts WHERE bucket = ?').get(`account:${owner.id}`).n,
    0, 'owner issuing a new code clears the account budget');
    // Unit-level: record/clear round-trip.
    recordPairingFailure(db, {ip: '203.0.113.9', accountId: 'u-x'});
    assert.equal(checkPairingBudget(db, {ip: '203.0.113.9', limit: 1}).ok, false);
    clearPairingAttempts(db, {ip: '203.0.113.9', accountId: 'u-x'});
    assert.equal(checkPairingBudget(db, {ip: '203.0.113.9', limit: 1}).ok, true);
  } finally {
    await srv.close();
    db.close();
  }
});

// --- 4. nginx cache/body rules ------------------------------------------------

test('W2.6-NGINX: no-cache app shell, long cache only static, 4m body, SSE preserved', () => {
  const conf = fs.readFileSync(
    path.resolve(import.meta.dirname, '../../deploy/nginx.conf'), 'utf8');
  assert.match(conf, /client_max_body_size 4m;/);
  // App shell + code + worker revalidate (expires -1 => Cache-Control: no-cache).
  assert.match(conf, /location = \/ \{ expires -1; try_files \/v5\.html =404; \}/);
  assert.match(conf, /location = \/legacy \{ expires -1; try_files \/index\.html =404; \}/);
  assert.match(conf, /location ~\* \\\.\(\?:html\|css\|json\)\$ \{ expires -1;/,
    'v5.html/index.html/manifest.json no-cache');
  assert.match(conf, /location ~\* \\\.js\$ \{ expires -1;/,
    'v5-app.js/sw.js/core.js no-cache');
  // Long cache only for truly static assets; exact /qr.js beats the .js regex.
  assert.match(conf, /location = \/qr\.js \{ expires 7d;/);
  assert.match(conf, /location ~\* \\\.\(\?:png\|ico\|svg\|webp\)\$ \{ expires 30d;/);
  assert.ok(!/expires (?:[1-9]\d*d|1y|max)/.test(
    conf.replace(/location = \/qr\.js \{ expires 7d;[^}]*\}/, '')
      .replace(/location ~\* \\\.\(\?:png\|ico\|svg\|webp\)\$ \{ expires 30d;[^}]*\}/, '')),
  'no other long-cache locations');
  // SSE location preserved verbatim in behaviour.
  const sse = /location = \/api\/v5\/events \{([^}]*)\}/.exec(conf)[1];
  assert.match(sse, /proxy_buffering off;/);
  assert.match(sse, /proxy_cache off;/);
  assert.match(sse, /proxy_read_timeout 3600s;/);
  assert.match(sse, /chunked_transfer_encoding on;/);
  // Backend body cap matches nginx so neither layer 413s first.
  const v5 = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/v5.js'), 'utf8');
  assert.match(v5, /MAX_BODY_BYTES = 4 \* 1_048_576/);
});

test('W2.6-NGINX: sync payload above the old 1 MiB cap is accepted', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const tasks = Array.from({length: 150}, (_, i) => ({
      id: `big-${i}`, title: `کار ${i}`, ws: 'personal', assignee: 'me',
      notes: 'ی'.repeat(9000),
    }));
    const payload = JSON.stringify({
      state: {workspaces: [], projects: [], tasks, blocks: [], habits: [], teams: []},
    });
    assert.ok(Buffer.byteLength(payload) > 1_048_576, 'payload exceeds old cap');
    const res = await fetch(`${srv.baseUrl}/api/v5/sync`, {
      method: 'POST',
      headers: {
        Origin: ORIGIN, 'Content-Type': 'application/json',
        Cookie: owner.cookie, 'X-CSRF-Token': owner.csrf,
      },
      body: payload,
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.state.tasks.length, 150);
  } finally {
    await srv.close();
    db.close();
  }
});

// --- 5. Deleted-workspace resurrection ----------------------------------------

test('W2.6-WS-DELETE: dirty-at-delete stale sync cannot resurrect the workspace', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsId = await sharedWs(srv, owner, 'فضای موقت');
    const del = await req(srv.baseUrl, `/api/v5/workspaces/${wsId}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    assert.equal(del.status, 200, JSON.stringify(del.data));
    assert.ok(db.prepare('SELECT 1 FROM deleted_workspaces WHERE id = ?').get(wsId),
      'tombstone recorded');

    // Stale client that was dirty at delete time syncs its cached copy,
    // including dependents created against the deleted workspace.
    const staleState = {
      workspaces: [{
        id: wsId, name: 'فضای موقت', color: '#B79CFF', shared: true,
        members: [], teams: [{id: 'team-stale', name: 'تیم کهنه', members: []}],
      }],
      projects: [{id: 'proj-stale', name: 'پروژه کهنه', ws: wsId}],
      tasks: [{id: 'task-stale', title: 'کار کهنه', ws: wsId, assignee: 'me'}],
      blocks: [{id: 'block-stale', title: 'بلوک کهنه', ws: wsId, date: '2026-12-20', start: 540, end: 600}],
      habits: [],
      teams: [{id: 'team-stale-2', name: 'تیم کهنه ۲', ws: wsId, members: []}],
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const sync = await req(srv.baseUrl, '/api/v5/sync', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
        body: {state: staleState},
      });
      assert.equal(sync.status, 200, `stale sync tolerated, not wedged: ${JSON.stringify(sync.data)}`);
      assert.ok(sync.data.warnings?.some(w => w.type === 'workspace_deleted'),
        'visible warning about the deleted workspace');
      assert.ok(!sync.data.state.workspaces.some(w => w.id === wsId),
        'workspace stays deleted');
      assert.ok(!sync.data.state.tasks.some(t => t.title === 'کار کهنه'));
      assert.ok(!sync.data.state.projects.some(p => p.name === 'پروژه کهنه'));
      assert.ok(!sync.data.state.blocks.some(b => b.title === 'بلوک کهنه'));
    }
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM workspaces WHERE id = ?').get(wsId).n, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE workspace_id = ?').get(wsId).n, 0);

    // Explicit re-creation with the same id is refused; a fresh workspace
    // (new id) still works.
    const recreate = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {id: wsId, name: 'فضای موقت', color: '#B79CFF'},
    });
    assert.equal(recreate.status, 409);
    assert.equal(recreate.data.error, 'workspace_deleted');
    const freshId = await sharedWs(srv, owner, 'فضای تازه');
    assert.notEqual(freshId, wsId);
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2.6-WS-DELETE: client clears the real per-user dirty key on create/delete', () => {
  const app = fs.readFileSync(
    path.resolve(import.meta.dirname, '../../v5-app.js'), 'utf8');
  assert.match(app, /function clearDirty\(\)\{\s*lsDel\(CURRENT_USER\?\.id,'dirty'\);/);
  assert.ok((app.match(/clearDirty\(\);/g) || []).length >= 2,
    'workspace create and delete both clear dirty');
  // The legacy unscoped key is only removed inside clearDirty, never
  // mistaken for the real per-user flag elsewhere.
  assert.equal((app.match(/removeItem\('karnama-v5-dirty'\)/g) || []).length, 1);
});
