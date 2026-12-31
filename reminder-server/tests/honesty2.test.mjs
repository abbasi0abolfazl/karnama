// Honesty-2 backend: coarse public /ready, own recovery-code status,
// display-name caps, sync delete-rejected warnings, trash member
// version bumps, session activity-write throttling, state/sync rate
// limit, Gemini key in header (not URL).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'test-bootstrap-secret-at-least-32-chars!!';

function startTestServer(db, extraConfig = {}, fetchImpl) {
  const app = createApp({
    db,
    fetchImpl,
    config: loadConfig({
      APP_ORIGIN: 'http://localhost:8080',
      WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
      SSE_HEARTBEAT_MS: '50',
      ...extraConfig,
    }),
  });
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({
      baseUrl: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise(r => server.close(r)),
    }));
  });
}

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrfToken} = {}) {
  const headers = {Origin: 'http://localhost:8080'};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method, headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {
    status: res.status,
    data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || '',
    retryAfter: res.headers.get('retry-after'),
  };
}
const cookieOf = r => r.setCookie.split(';')[0];

async function bootstrap(srv, displayName = 'مالک') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    cookie: cookieOf(boot), csrf: boot.data.csrfToken};
}

async function siteJoin(srv, owner, displayName) {
  const inv = await req(srv.baseUrl, '/site/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const red = await req(srv.baseUrl, '/site/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {id: red.data.user.id, workspaceId: red.data.workspace.id,
    cookie: cookieOf(red), csrf: red.data.csrfToken};
}

async function sharedWithMember(srv, owner, member) {
  const ws = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name: 'فضای مشترک', color: '#B79CFF'},
  });
  assert.ok(ws.status < 300, JSON.stringify(ws.data));
  const sharedId = (ws.data.workspace || ws.data).id;
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {workspaceId: sharedId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const join = await req(srv.baseUrl, '/workspace/invitations/join', {
    method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
    body: {token: inv.data.token},
  });
  assert.equal(join.status, 200, JSON.stringify(join.data));
  return sharedId;
}

async function getState(srv, user) {
  const r = await req(srv.baseUrl, '/api/v5/state', {cookie: user.cookie});
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}
async function sync(srv, user, state, deleted) {
  const r = await req(srv.baseUrl, '/api/v5/sync', {
    method: 'POST', cookie: user.cookie, csrfToken: user.csrf,
    body: deleted ? {state, deleted} : {state},
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}

test('honesty2: hasRecoveryCode on /workspace/status follows generate flow', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    let st = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(st.data.user.hasRecoveryCode, false);
    const gen = await req(srv.baseUrl, '/auth/recovery-code', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(gen.status, 200, JSON.stringify(gen.data));
    assert.ok(gen.data.recoveryCode);
    st = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(st.data.user.hasRecoveryCode, true);
  } finally { await srv.close(); db.close(); }
});

test('honesty2: display-name cap 60 on bootstrap and workspace invite redeem', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const long = 'ن'.repeat(61);
    const bad = await req(srv.baseUrl, '/workspace/bootstrap', {
      method: 'POST',
      body: {displayName: long, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
    });
    assert.equal(bad.status, 400);
    assert.equal(bad.data.error, 'invalid_display_name');
    const owner = await bootstrap(srv, 'ن'.repeat(60));
    const ws = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'مشترک', color: '#B79CFF'},
    });
    const sharedId = (ws.data.workspace || ws.data).id;
    const inv = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {workspaceId: sharedId},
    });
    const badRedeem = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST', body: {token: inv.data.token, displayName: long, deviceName: 'مرورگر'},
    });
    assert.equal(badRedeem.status, 400);
    assert.equal(badRedeem.data.error, 'invalid_display_name');
    // Invite was not consumed by the rejected redeem.
    const ok = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST', body: {token: inv.data.token, displayName: 'عضو تازه', deviceName: 'مرورگر'},
    });
    assert.equal(ok.status, 201, JSON.stringify(ok.data));
  } finally { await srv.close(); db.close(); }
});

test('honesty2: sync refused delete warns, task stays; unknown id stays silent', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const member = await siteJoin(srv, owner, 'عضو');
    const sharedId = await sharedWithMember(srv, owner, member);
    let state = (await getState(srv, owner)).state;
    state.tasks.push({id: 't-owner', title: 'کار مالک', ws: sharedId, assigneeId: member.id});
    state = (await sync(srv, owner, state)).state;
    const task = state.tasks.find(t => t.title === 'کار مالک');
    assert.ok(task);

    const memberState = (await getState(srv, member)).state;
    const out = await sync(srv, member, memberState,
      {tasks: [task.id, 'no-such-task-id']});
    const warnings = (out.warnings || []).filter(w => w.type === 'delete_rejected');
    assert.equal(warnings.length, 1, JSON.stringify(out.warnings));
    assert.match(warnings[0].message, /کار مالک/);
    assert.ok(out.state.tasks.some(t => t.id === task.id), 'task was not deleted');
  } finally { await srv.close(); db.close(); }
});

test('honesty2: trash restore and purge bump shared-workspace members', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const member = await siteJoin(srv, owner, 'عضو');
    const sharedId = await sharedWithMember(srv, owner, member);
    let state = (await getState(srv, owner)).state;
    state.tasks.push({id: 't-restore', title: 'برگرداندنی', ws: sharedId, assignee: 'me'});
    state.tasks.push({id: 't-purge', title: 'پاک‌کردنی', ws: sharedId, assignee: 'me'});
    state = (await sync(srv, owner, state)).state;
    const restoreTask = state.tasks.find(t => t.title === 'برگرداندنی');
    const purgeTask = state.tasks.find(t => t.title === 'پاک‌کردنی');
    await sync(srv, owner, state, {tasks: [restoreTask.id, purgeTask.id]});

    const memberVersion = async () => (await getState(srv, member)).version;
    const beforeRestore = await memberVersion();
    const restore = await req(srv.baseUrl, '/api/v5/trash/restore', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {kind: 'tasks', id: restoreTask.id},
    });
    assert.equal(restore.status, 200, JSON.stringify(restore.data));
    assert.ok(await memberVersion() > beforeRestore, 'member bumped on restore');
    const memberState = (await getState(srv, member)).state;
    assert.ok(memberState.tasks.some(t => t.id === restoreTask.id));

    const beforePurge = await memberVersion();
    const purge = await req(srv.baseUrl, '/api/v5/trash/purge', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {kind: 'tasks', id: purgeTask.id},
    });
    assert.equal(purge.status, 200, JSON.stringify(purge.data));
    assert.ok(await memberVersion() > beforePurge, 'member bumped on purge');
  } finally { await srv.close(); db.close(); }
});

test('honesty2: session activity writes throttled, sliding renewal preserved', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const now = Date.now();
    // Recent activity: a request must not rewrite last_seen/last_active.
    const recent = now - 60_000;
    db.prepare('UPDATE auth_sessions SET last_seen_at = ? WHERE user_id = ?').run(recent, owner.id);
    db.prepare('UPDATE devices SET last_active_at = ? WHERE user_id = ?').run(recent, owner.id);
    let st = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(st.data.authenticated, true);
    assert.equal(db.prepare('SELECT last_seen_at AS v FROM auth_sessions WHERE user_id = ?')
      .get(owner.id).v, recent);
    assert.equal(db.prepare('SELECT last_active_at AS v FROM devices WHERE user_id = ?')
      .get(owner.id).v, recent);
    // Stale activity (>5min): the next request moves both.
    const stale = now - 10 * 60_000;
    db.prepare('UPDATE auth_sessions SET last_seen_at = ? WHERE user_id = ?').run(stale, owner.id);
    db.prepare('UPDATE devices SET last_active_at = ? WHERE user_id = ?').run(stale, owner.id);
    st = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.ok(db.prepare('SELECT last_seen_at AS v FROM auth_sessions WHERE user_id = ?')
      .get(owner.id).v > stale);
    assert.ok(db.prepare('SELECT last_active_at AS v FROM devices WHERE user_id = ?')
      .get(owner.id).v > stale);
    // Sliding renewal: expiry inside half the TTL extends + cookie re-issued.
    db.prepare('UPDATE auth_sessions SET expires_at = ? WHERE user_id = ?')
      .run(now + 24 * 60 * 60 * 1000, owner.id);
    st = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(st.data.authenticated, true);
    assert.ok(db.prepare('SELECT expires_at AS v FROM auth_sessions WHERE user_id = ?')
      .get(owner.id).v > now + 29 * 24 * 60 * 60 * 1000);
    assert.match(st.setCookie, /karnama_session=/);
  } finally { await srv.close(); db.close(); }
});

test('honesty2: state/sync token bucket 429s per user, other users unaffected', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db,
    {SYNC_RATE_CAPACITY: '3', SYNC_RATE_REFILL_PER_SEC: '0.01'});
  try {
    const owner = await bootstrap(srv);
    for (let i = 0; i < 3; i++) {
      const r = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
      assert.equal(r.status, 200, `request ${i}`);
    }
    const limited = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    assert.equal(limited.status, 429);
    assert.equal(limited.data.error, 'rate_limited');
    assert.ok(limited.data.retryAfter >= 1);
    assert.ok(Number(limited.retryAfter) >= 1);
    const limitedSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {state: {}},
    });
    assert.equal(limitedSync.status, 429);
    // A different user has their own bucket.
    const other = await siteJoin(srv, owner, 'دیگری');
    const ok = await req(srv.baseUrl, '/api/v5/state', {cookie: other.cookie});
    assert.equal(ok.status, 200, JSON.stringify(ok.data));
  } finally { await srv.close(); db.close(); }
});

test('honesty2: Gemini key travels in x-goog-api-key header, never the URL', async () => {
  const db = openDatabase(':memory:');
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({url: String(url), headers: opts.headers});
    return {
      ok: true,
      json: async () => ({candidates: [{content: {parts: [
        {text: JSON.stringify({title: 'جلسه', note: '', date: null, time: null, includeSelf: false})},
      ]}}]}),
    };
  };
  const srv = await startTestServer(db, {GEMINI_API_KEY: 'test-gemini-key'}, fetchImpl);
  try {
    const owner = await bootstrap(srv);
    const r = await req(srv.baseUrl, '/ai/parse-task', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {text: 'فردا جلسه دارم'},
    });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(calls.length, 1);
    assert.ok(!calls[0].url.includes('test-gemini-key'), calls[0].url);
    assert.ok(!calls[0].url.includes('key='), calls[0].url);
    assert.equal(calls[0].headers['x-goog-api-key'], 'test-gemini-key');
  } finally { await srv.close(); db.close(); }
});
