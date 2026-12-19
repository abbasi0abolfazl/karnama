import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {tehranToday} from '../src/v5.js';

const BOOT_SECRET = 'rc-sync-conflict-secret-32-chars-minimum';
const ORIGIN = 'http://localhost:8080';

function startServer(db) {
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: ORIGIN, WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET}),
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

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrf, headers = {}} = {}) {
  const h = {Origin: ORIGIN, ...headers};
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (cookie) h.Cookie = cookie;
  if (csrf) h['X-CSRF-Token'] = csrf;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {status: res.status, data: await res.json().catch(() => ({})), setCookie: res.headers.get('set-cookie') || ''};
}

async function setupTwoDevices(srv) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {workspaceName: 'RC Sync WS', displayName: 'Owner', deviceName: 'Dev1', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201);
  const dev1 = {cookie: boot.setCookie.split(';')[0], csrf: boot.data.csrfToken, userId: boot.data.user.id, wsId: boot.data.workspace.id};
  const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
    method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf, body: {deviceName: 'Dev2'},
  });
  assert.equal(pair.status, 201);
  const red = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
    method: 'POST', body: {code: pair.data.pairing.code, deviceName: 'Dev2'},
  });
  assert.equal(red.status, 201);
  const dev2 = {cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken, userId: dev1.userId, wsId: dev1.wsId};
  return {dev1, dev2};
}

test('Sync Conflict Scenario A (Different Fields) & Scenario B (Same Field LWW + staleBaseVersion)', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {dev1, dev2} = await setupTwoDevices(srv);
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      body: {title: 'Initial Title', ws: 'personal', due: '2026-12-20', notes: 'Initial Note'},
    });
    assert.equal(created.status, 201);
    const taskId = created.data.task.id;
    const baseV = created.data.version;

    // Scenario A: Device 1 modifies title, Device 2 modifies due via PATCH -> both preserved
    assert.equal((await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
      method: 'PATCH', cookie: dev1.cookie, csrf: dev1.csrf, body: {title: 'Title from Dev1'},
    })).status, 200);
    const dev2Patch = await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
      method: 'PATCH', cookie: dev2.cookie, csrf: dev2.csrf, body: {due: '2026-12-28'},
    });
    assert.equal(dev2Patch.status, 200);
    assert.equal(dev2Patch.data.task.title, 'Title from Dev1');
    assert.equal(dev2Patch.data.task.due, '2026-12-28');
    assert.equal(dev2Patch.data.task.notes, 'Initial Note');

    // Scenario B: Same field modified concurrently via sync with stale baseVersion -> deterministic LWW + staleBaseVersion: true
    const sync1 = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      body: {baseVersion: baseV, state: {tasks: [{id: taskId, title: 'Dev1 Final', ws: 'personal'}]}},
    });
    assert.equal(sync1.status, 200);
    assert.equal(sync1.data.staleBaseVersion, true);
    const sync2 = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: dev2.cookie, csrf: dev2.csrf,
      body: {baseVersion: baseV, state: {tasks: [{id: taskId, title: 'Dev2 Wins LWW', ws: 'personal'}]}},
    });
    assert.equal(sync2.status, 200);
    assert.equal(sync2.data.staleBaseVersion, true);
    assert.equal(sync2.data.state.tasks.find(t => t.id === taskId).title, 'Dev2 Wins LWW');
  } finally {
    await srv.close();
    db.close();
  }
});

test('Sync Conflict Scenario C (Delete vs Update): tombstone wins across tasks, blocks, habits, projects; explicit restore works', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {dev1, dev2} = await setupTwoDevices(srv);
    const seedSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      body: {
        state: {
          projects: [{id: 'p-c', name: 'Proj C', ws: 'personal', color: '#7CC7F2'}],
          tasks: [{id: 't-c', title: 'Task C', ws: 'personal'}],
          blocks: [{id: 'b-c', title: 'Block C', ws: 'personal', date: tehranToday(), start: 600, end: 660}],
          habits: [{id: 'h-c', name: 'Habit C', type: 'count', target: 3}],
        },
      },
    });
    assert.equal(seedSync.status, 200);
    const s = seedSync.data.state;
    const pId = s.projects.find(p => p.name === 'Proj C').id;
    const tId = s.tasks.find(t => t.title === 'Task C').id;
    const bId = s.blocks.find(b => b.title === 'Block C').id;
    const hId = s.habits.find(h => h.name === 'Habit C').id;
    const staleBase = seedSync.data.version;

    // Device 1 deletes all four entities
    const delRes = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      body: {state: {}, deleted: {projects: [pId], tasks: [tId], blocks: [bId], habits: [hId]}},
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.state.tasks.some(t => t.id === tId), false);
    assert.equal(delRes.data.state.blocks.some(b => b.id === bId), false);
    assert.equal(delRes.data.state.habits.some(h => h.id === hId), false);
    assert.equal(delRes.data.state.projects.some(p => p.id === pId), false);

    // Device 2 (stale copy, same owner!) tries to update all four -> tombstone MUST win (no resurrection!)
    const staleUpdate = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: dev2.cookie, csrf: dev2.csrf,
      body: {
        baseVersion: staleBase,
        state: {
          projects: [{id: pId, name: 'Stale Proj C', ws: 'personal'}],
          tasks: [{id: tId, title: 'Stale Task C', ws: 'personal'}],
          blocks: [{id: bId, title: 'Stale Block C', ws: 'personal', date: tehranToday(), start: 600, end: 700}],
          habits: [{id: hId, name: 'Stale Habit C', type: 'count', target: 5}],
        },
      },
    });
    assert.equal(staleUpdate.status, 200);
    assert.equal(staleUpdate.data.staleBaseVersion, true);
    assert.equal(staleUpdate.data.state.tasks.some(t => t.id === tId), false, 'Deleted task must NOT resurrect');
    assert.equal(staleUpdate.data.state.blocks.some(b => b.id === bId), false, 'Deleted block must NOT resurrect');
    assert.equal(staleUpdate.data.state.habits.some(h => h.id === hId), false, 'Deleted habit must NOT resurrect');
    assert.equal(staleUpdate.data.state.projects.some(p => p.id === pId), false, 'Deleted project must NOT resurrect');

    // Explicit intentional Undo (restore: true) by owner succeeds
    const undoRes = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      body: {state: {tasks: [{id: tId, title: 'Restored Task C', ws: 'personal', restore: true}]}},
    });
    assert.equal(undoRes.status, 200);
    assert.equal(undoRes.data.state.tasks.some(t => t.id === tId && t.title === 'Restored Task C'), true);
  } finally {
    await srv.close();
    db.close();
  }
});

test('Sync Conflict Scenario E (Interrupted Response): safe idempotent retries create zero duplicates', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {dev1} = await setupTwoDevices(srv);
    // Granular POST /api/v5/tasks retry with same Idempotency-Key
    const r1 = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      headers: {'Idempotency-Key': 'rc-retry-key-1'},
      body: {title: 'Idempotent Task', ws: 'personal'},
    });
    const r2 = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf,
      headers: {'Idempotency-Key': 'rc-retry-key-1'},
      body: {title: 'Idempotent Task', ws: 'personal'},
    });
    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);
    assert.equal(r1.data.task.id, r2.data.task.id);

    // Sync retry with identical payload -> no duplicate, version unchanged
    const payload = {state: {tasks: [{id: 'client-retry-1', title: 'Sync Retry Task', ws: 'personal'}]}};
    const s1 = await req(srv.baseUrl, '/api/v5/sync', {method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf, body: payload});
    const s2 = await req(srv.baseUrl, '/api/v5/sync', {method: 'POST', cookie: dev1.cookie, csrf: dev1.csrf, body: payload});
    assert.equal(s1.status, 200);
    assert.equal(s2.status, 200);
    assert.equal(s1.data.version, s2.data.version);
    assert.equal(s2.data.state.tasks.filter(t => t.title === 'Sync Retry Task').length, 1);
  } finally {
    await srv.close();
    db.close();
  }
});
