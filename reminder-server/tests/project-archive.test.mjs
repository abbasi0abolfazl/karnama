// Project archiving: archived flag round-trips through whole-state sync,
// a stale client without the field never unarchives, archived projects'
// tasks stay projected with their label, and reusing an archived
// project's name creates a fresh active project.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {tehranToday} from '../src/v5.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';

function startTestServer(db) {
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: 'http://localhost:8080', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, SSE_HEARTBEAT_MS: '50'}),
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
  const finalHeaders = {Origin: 'http://localhost:8080', ...headers};
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (cookie) finalHeaders.Cookie = cookie;
  if (csrfToken) finalHeaders['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {status: res.status, data: await res.json().catch(() => ({})), setCookie: res.headers.get('set-cookie') || ''};
}

async function bootstrapOwner(srv) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName: 'ابوالفضل', deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id,
    workspaceId: boot.data.workspace.id,
    cookie: boot.setCookie.split(';')[0],
    csrf: boot.data.csrfToken,
  };
}

async function inviteMember(srv, owner, workspaceId, displayName) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const redeem = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(redeem.status, 201, JSON.stringify(redeem.data));
  return {
    id: redeem.data.user.id,
    cookie: redeem.setCookie.split(';')[0],
    csrf: redeem.data.csrfToken,
  };
}

// Owner + shared workspace + سارا + مریم.
async function setupShared(srv) {
  const owner = await bootstrapOwner(srv);
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name: 'فضای مشترک', color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const wsId = created.data.workspace.id;
  const sara = await inviteMember(srv, owner, wsId, 'سارا');
  const maryam = await inviteMember(srv, owner, wsId, 'مریم');
  return {owner, sara, maryam, wsId};
}

const getState = async (srv, user) => {
  const res = await req(srv.baseUrl, '/api/v5/state', {cookie: user.cookie});
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data.state;
};
const sync = async (srv, user, state, deleted) => {
  const res = await req(srv.baseUrl, '/api/v5/sync', {
    method: 'POST', cookie: user.cookie, csrfToken: user.csrf,
    body: deleted ? {state, deleted} : {state},
  });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data;
};
const taskIn = (state, id) => state.tasks.find(t => t.id === id);


test('project archive: sync round-trip, stale client, tasks stay visible', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, wsId} = await setupShared(srv);
    const today = tehranToday();
    const seeded = await sync(srv, owner, {
      projects: [{id: 'proj-thesis', name: 'پایان‌نامه', ws: wsId, color: '#7CC7F2', archived: false}],
      tasks: [{id: 't-open', title: 'کار باز پایان‌نامه', ws: wsId, assignee: 'me',
        project: 'proj-thesis', planned: today, due: today}],
    });
    const projId = seeded.state.projects.find(p => p.name === 'پایان‌نامه').id;
    const taskId = seeded.state.tasks.find(t => t.title === 'کار باز پایان‌نامه').id;
    assert.equal(seeded.state.projects.find(p => p.id === projId).archived, false);

    // Archive with an open task: allowed, flag persists, task untouched.
    const archState = structuredClone(seeded.state);
    archState.projects.find(p => p.id === projId).archived = true;
    const archived = await sync(srv, owner, archState);
    assert.equal(archived.state.projects.find(p => p.id === projId).archived, true);
    const keptTask = taskIn(archived.state, taskId);
    assert.ok(keptTask && !keptTask.done, 'open task of archived project stays');
    assert.equal(keptTask.projectId, projId, 'task keeps its project label');
    assert.equal(keptTask.projectName, 'پایان‌نامه');

    // The other member sees the archived flag (applies workspace-wide)
    // and still sees the task.
    const saraState = await getState(srv, sara);
    assert.equal(saraState.projects.find(p => p.id === projId).archived, true);
    assert.ok(taskIn(saraState, taskId));

    // Stale client whose project copy has no `archived` field at all
    // must not unarchive it.
    const stale = structuredClone(archived.state);
    delete stale.projects.find(p => p.id === projId).archived;
    const afterStale = await sync(srv, owner, stale);
    assert.equal(afterStale.state.projects.find(p => p.id === projId).archived, true);

    // A non-creator member syncing a pre-archive copy (archived:false)
    // cannot unarchive either (same permission as project edit).
    const memberStale = structuredClone(saraState);
    memberStale.projects.find(p => p.id === projId).archived = false;
    const afterMember = await sync(srv, sara, memberStale);
    assert.equal(afterMember.state.projects.find(p => p.id === projId).archived, true);

    // Unarchive round-trips.
    void afterMember;
    const ownerState = structuredClone(await getState(srv, owner));
    ownerState.projects.find(p => p.id === projId).archived = false;
    const unarchived = await sync(srv, owner, ownerState);
    assert.equal(unarchived.state.projects.find(p => p.id === projId).archived, false);
  } finally {
    await srv.close();
    db.close();
  }
});

test('project archive: reusing an archived name creates a fresh active project', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, wsId} = await setupShared(srv);
    const seeded = await sync(srv, owner, {
      projects: [{id: 'proj-old', name: 'تحقیق', ws: wsId, archived: true}],
    });
    const oldId = seeded.state.projects.find(p => p.name === 'تحقیق').id;
    assert.equal(seeded.state.projects.find(p => p.id === oldId).archived, true);

    // New active project with the same name (new client id) must not
    // merge into the archived one.
    const created = await sync(srv, owner, {
      projects: [{id: 'proj-new', name: 'تحقیق', ws: wsId, archived: false}],
    });
    const sameName = created.state.projects.filter(p => p.name === 'تحقیق');
    assert.equal(sameName.length, 2, JSON.stringify(sameName));
    assert.equal(sameName.find(p => p.id === oldId).archived, true);
    assert.equal(sameName.find(p => p.id !== oldId).archived, false);

    // Deleting the archived (empty) project still works; the active
    // namesake is untouched.
    const deleted = await sync(srv, owner, structuredClone(created.state), {projects: [oldId]});
    const remaining = deleted.state.projects.filter(p => p.name === 'تحقیق');
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].archived, false);
  } finally {
    await srv.close();
    db.close();
  }
});
