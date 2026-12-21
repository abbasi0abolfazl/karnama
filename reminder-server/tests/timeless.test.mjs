// Timeless tasks: `sooner` flag (migration 015) — sync round-trip,
// stale-client safety, member visibility vs private-plan privacy,
// granular create/patch, export/import.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'test-bootstrap-secret-at-least-32-chars!!';

function startTestServer(db, extraConfig = {}) {
  const app = createApp({
    db,
    config: loadConfig({
      APP_ORIGIN: 'http://localhost:8080',
      WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
      SSE_HEARTBEAT_MS: '50',
      ...extraConfig,
    }),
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
  };
}
const cookieOf = r => r.setCookie.split(';')[0];

async function bootstrap(srv, displayName = 'ابوالفضل') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    cookie: cookieOf(boot), csrf: boot.data.csrfToken, boot,
  };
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
  return {
    id: red.data.user.id, workspaceId: red.data.workspace.id,
    cookie: cookieOf(red), csrf: red.data.csrfToken,
  };
}

async function createShared(srv, owner, name = 'فضای مشترک') {
  const r = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name, color: '#B79CFF'},
  });
  assert.ok(r.status < 300, JSON.stringify(r.data));
  return r.data.workspace || r.data;
}

async function workspaceInvite(srv, owner, workspaceId) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  return inv.data.token;
}

async function getState(srv, user) {
  const r = await req(srv.baseUrl, '/api/v5/state', {cookie: user.cookie});
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data.state;
}
async function sync(srv, user, state) {
  const r = await req(srv.baseUrl, '/api/v5/sync', {
    method: 'POST', cookie: user.cookie, csrfToken: user.csrf, body: {state},
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}


test('SOONER: migration 015 applied; sync round-trip; stale client without the field preserves it', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const cols = db.prepare("PRAGMA table_info(tasks)").all().map(c => c.name);
    assert.ok(cols.includes('sooner'), 'sooner column exists');
    const mig = db.prepare(
      "SELECT version FROM schema_migrations WHERE version LIKE '015%'").get();
    assert.ok(mig, 'migration 015 recorded');

    const owner = await bootstrap(srv);
    let state = await getState(srv, owner);
    const personal = state.workspaces.find(w => !w.shared);
    state.tasks.push({
      id: 't-flag', title: 'بررسی فایل', ws: personal.id,
      assignee: 'me', status: 'open', sooner: true,
    }, {
      id: 't-plain', title: 'کار عادی', ws: personal.id,
      assignee: 'me', status: 'open',
    });
    await sync(srv, owner, state);
    state = await getState(srv, owner);
    assert.equal(state.tasks.find(t => t.title === 'بررسی فایل').sooner, true);
    assert.equal(state.tasks.find(t => t.title === 'کار عادی').sooner, false,
      'default false when never sent');

    // Stale client: same state with the field stripped entirely must
    // not clear the flag.
    const stale = JSON.parse(JSON.stringify(state));
    for (const task of stale.tasks) delete task.sooner;
    await sync(srv, owner, stale);
    state = await getState(srv, owner);
    assert.equal(state.tasks.find(t => t.title === 'بررسی فایل').sooner, true,
      'absence preserves stored flag');

    // Explicit false clears it; non-boolean is rejected.
    const cleared = JSON.parse(JSON.stringify(state));
    cleared.tasks.find(t => t.title === 'بررسی فایل').sooner = false;
    await sync(srv, owner, cleared);
    state = await getState(srv, owner);
    assert.equal(state.tasks.find(t => t.title === 'بررسی فایل').sooner, false);

    const badState = JSON.parse(JSON.stringify(state));
    badState.tasks[0].sooner = 'yes';
    const bad = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: badState},
    });
    assert.equal(bad.status, 400);
    assert.equal(bad.data.error, 'invalid_sooner');
  } finally {
    await srv.close();
    db.close();
  }
});

test('SOONER: shared task flag visible to members; private plan never leaks; assignee may toggle', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const member = await siteJoin(srv, owner, 'سارا');
    const shared = await createShared(srv, owner);
    const token = await workspaceInvite(srv, owner, shared.id);
    const join = await req(srv.baseUrl, '/workspace/invitations/join', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf, body: {token},
    });
    assert.equal(join.status, 200, JSON.stringify(join.data));

    // Owner creates a flagged shared task assigned to the member, with
    // the owner's own private plan attached.
    let state = await getState(srv, owner);
    state.tasks.push({
      id: 't-shared', title: 'کار مشترک', ws: shared.id,
      assigneeId: member.id, assigneeName: null, status: 'open',
      sooner: true, planned: '2026-12-22', privateNote: 'برنامهٔ خصوصی مالک',
    });
    await sync(srv, owner, state);

    const memberState = await getState(srv, member);
    const seen = memberState.tasks.find(t => t.title === 'کار مشترک');
    assert.ok(seen, 'member sees shared task');
    assert.equal(seen.sooner, true, 'flag is a task field, visible to members');
    assert.equal(seen.planned, null, 'owner private plan stays private');
    assert.equal(seen.privateNote, '', 'owner private note stays private');

    // Assignee toggles the flag off via sync (like status).
    const memberCopy = JSON.parse(JSON.stringify(memberState));
    memberCopy.tasks.find(t => t.title === 'کار مشترک').sooner = false;
    await sync(srv, member, memberCopy);
    state = await getState(srv, owner);
    assert.equal(state.tasks.find(t => t.title === 'کار مشترک').sooner, false,
      'assignee toggle landed');
  } finally {
    await srv.close();
    db.close();
  }
});

test('SOONER: granular create/patch carry the flag; export/import preserves it', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const fresh = await siteJoin(srv, owner, 'تازه');
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'بدون زمان ولی مهم', sooner: true},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.task.sooner, true);
    const taskId = created.data.task.id;

    const patched = await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
      method: 'PATCH', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {sooner: false},
    });
    assert.equal(patched.status, 200, JSON.stringify(patched.data));
    assert.equal(patched.data.task.sooner, false);
    const repatched = await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
      method: 'PATCH', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {sooner: true},
    });
    assert.equal(repatched.data.task.sooner, true);

    const exp = await req(srv.baseUrl, '/api/v5/export', {cookie: owner.cookie});
    assert.equal(exp.status, 200);
    assert.equal(
      exp.data.state.tasks.find(t => t.title === 'بدون زمان ولی مهم').sooner, true,
      'export carries flag');
    const imp = await req(srv.baseUrl, '/api/v5/import', {
      method: 'POST', cookie: fresh.cookie, csrfToken: fresh.csrf, body: exp.data,
    });
    assert.equal(imp.status, 200, JSON.stringify(imp.data));
    const freshState = await getState(srv, fresh);
    const imported = freshState.tasks.find(t => t.title === 'بدون زمان ولی مهم');
    assert.ok(imported, 'task imported');
    assert.equal(imported.sooner, true, 'import preserves flag');
    assert.notEqual(imported.id, taskId, 'id remapped');
  } finally {
    await srv.close();
    db.close();
  }
});
