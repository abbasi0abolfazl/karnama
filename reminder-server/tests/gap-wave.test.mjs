// Gap-wave: existing-user workspace join, id-based assignment,
// export/import fidelity, trash bin, offline cold start support.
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

test('JOIN-EXISTING: logged-in user joins shared workspace with same account; already-member 409 does not consume; single-use preserved', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const guest = await siteJoin(srv, owner, 'سارا');
    const shared = await createShared(srv, owner);
    const sharedId = shared.id;
    assert.ok(sharedId, JSON.stringify(shared));

    // Guest does not see the shared workspace yet.
    let st = await getState(srv, guest);
    assert.ok(!st.workspaces.some(w => w.id === sharedId));

    const token = await workspaceInvite(srv, owner, sharedId);
    const join = await req(srv.baseUrl, '/workspace/invitations/join', {
      method: 'POST', cookie: guest.cookie, csrfToken: guest.csrf, body: {token},
    });
    assert.equal(join.status, 200, JSON.stringify(join.data));
    assert.equal(join.data.workspaceId, sharedId);

    // Same account now sees the shared workspace; no new user created.
    st = await getState(srv, guest);
    assert.ok(st.workspaces.some(w => w.id === sharedId), 'guest sees shared workspace');
    const users = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
    assert.equal(users, 2, 'no second account');

    // Single-use: same token again (even for another user) is dead.
    const third = await siteJoin(srv, owner, 'علی');
    const reuse = await req(srv.baseUrl, '/workspace/invitations/join', {
      method: 'POST', cookie: third.cookie, csrfToken: third.csrf, body: {token},
    });
    assert.equal(reuse.status, 400);

    // Already-member: fresh invite, guest joins again -> 409, not consumed.
    const token2 = await workspaceInvite(srv, owner, sharedId);
    const again = await req(srv.baseUrl, '/workspace/invitations/join', {
      method: 'POST', cookie: guest.cookie, csrfToken: guest.csrf, body: {token: token2},
    });
    assert.equal(again.status, 409);
    assert.equal(again.data.error, 'already_member');
    // Invite still usable by someone else.
    const thirdJoin = await req(srv.baseUrl, '/workspace/invitations/join', {
      method: 'POST', cookie: third.cookie, csrfToken: third.csrf, body: {token: token2},
    });
    assert.equal(thirdJoin.status, 200, JSON.stringify(thirdJoin.data));

    // Unauthenticated join is refused; logged-out redeem still creates account.
    const token3 = await workspaceInvite(srv, owner, sharedId);
    const anon = await req(srv.baseUrl, '/workspace/invitations/join', {
      method: 'POST', body: {token: token3},
    });
    assert.equal(anon.status, 401);
    const redeem = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST', body: {token: token3, displayName: 'تازه‌وارد', deviceName: 'مرورگر'},
    });
    assert.equal(redeem.status, 201, JSON.stringify(redeem.data));
  } finally {
    await srv.close();
    db.close();
  }
});

test('ID-ASSIGN: same-name members — id picks correctly, legacy name ambiguous warns and never guesses, team by id', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const sara1 = await siteJoin(srv, owner, 'سارا');
    const sara2 = await siteJoin(srv, owner, 'سارا');
    const shared = await createShared(srv, owner);
    for (const u of [sara1, sara2]) {
      const token = await workspaceInvite(srv, owner, shared.id);
      const join = await req(srv.baseUrl, '/workspace/invitations/join', {
        method: 'POST', cookie: u.cookie, csrfToken: u.csrf, body: {token},
      });
      assert.equal(join.status, 200, JSON.stringify(join.data));
    }

    // ID-based sync assignment lands on the intended duplicate.
    let state = await getState(srv, owner);
    state.tasks.push({id: 't-id', title: 'کار با شناسه', ws: shared.id, assigneeId: sara2.id, assigneeName: null});
    let out = await sync(srv, owner, state);
    let task = out.state.tasks.find(t => t.title === 'کار با شناسه');
    assert.equal(task.assigneeId, sara2.id);
    const sara2State = await getState(srv, sara2);
    assert.ok(sara2State.tasks.some(t => t.id === task.id && t.inbox), 'sara2 inbox');
    const sara1State = await getState(srv, sara1);
    assert.ok(!sara1State.tasks.some(t => t.id === task.id && t.inbox), 'sara1 not assignee');

    // Legacy name-only payload with duplicate names: ambiguous warning,
    // assignment falls back to creator, never to a guessed duplicate.
    state = await getState(srv, owner);
    state.tasks.push({id: 't-name', title: 'کار با نام', ws: shared.id, assignee: 'سارا'});
    out = await sync(srv, owner, state);
    task = out.state.tasks.find(t => t.title === 'کار با نام');
    assert.equal(task.assigneeId, owner.id, 'ambiguous name falls back to creator');
    assert.ok((out.warnings || []).some(w => w.type === 'assignee_ambiguous'),
      'ambiguous warning: ' + JSON.stringify(out.warnings));

    // Granular create with ambiguous name is a strict 400.
    const granular = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'دانه‌ای', ws: shared.id, assignee: 'سارا'},
    });
    assert.equal(granular.status, 400, JSON.stringify(granular.data));
    assert.equal(granular.data.error, 'ambiguous_assignee');

    // Team membership by ID keeps both duplicates; ambiguous name drops.
    state = await getState(srv, owner);
    const ws = state.workspaces.find(w => w.id === shared.id);
    ws.teams.push({id: 'team-ids', name: 'تیم شناسه', members: [sara1.id, sara2.id]});
    ws.teams.push({id: 'team-names', name: 'تیم نام', members: ['سارا']});
    out = await sync(srv, owner, state);
    const outWs = out.state.workspaces.find(w => w.id === shared.id);
    const byIds = outWs.teams.find(t => t.name === 'تیم شناسه');
    assert.deepEqual([...byIds.members].sort(), [sara1.id, sara2.id].sort());
    const byNames = outWs.teams.find(t => t.name === 'تیم نام');
    assert.deepEqual(byNames.members, [], 'ambiguous team member dropped');
    assert.ok((out.warnings || []).some(w => w.type === 'team_member_ambiguous'),
      'team ambiguous warning: ' + JSON.stringify(out.warnings));
  } finally {
    await srv.close();
    db.close();
  }
});

test('EXPORT-IMPORT: full-fidelity export, merge into fresh account with id remapping and report', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const fresh = await siteJoin(srv, owner, 'تازه');
    let state = await getState(srv, owner);
    const personal = state.workspaces.find(w => !w.shared);
    state.projects.push({id: 'p-arch', name: 'پروژهٔ آرشیوی', ws: personal.id, color: '#7CC7F2', archived: true});
    state.blocks.push({id: 'b-1', title: 'بلوک تمرکز', ws: personal.id, date: '2026-12-21', start: 540, end: 600, visibility: 'personal', tasks: []});
    state.tasks.push({
      id: 't-1', title: 'کار اصلی', notes: 'یادداشت', ws: personal.id, project: 'p-arch',
      assignee: 'me', due: '2026-12-25', planned: '2026-12-22', privateNote: 'خصوصی من',
      blockId: 'b-1', status: 'in_progress',
    });
    state.subtasks.push({id: 'st-1', taskId: 't-1', title: 'زیرکار یک', done: true, sortOrder: 0});
    state.reports.push({id: 'rp-1', taskId: 't-1', body: 'نیمه انجام شد؛ منتظر پاسخم.'});
    state.habits.push({
      id: 'h-1', name: 'مطالعه', type: 'qty', unit: 'صفحه', target: 10,
      weeklyTarget: 5, weekdays: [0, 1, 2, 3, 4], archived: false,
      entries: [
        {date: '2026-01-05', value: 12},
        {date: '2026-06-15', value: 7},
        {date: '2026-11-19', value: 10},
      ],
      history: [0, 0, 0, 0, 0, 0, 0], value: 0,
    });
    await sync(srv, owner, state);

    const exp = await req(srv.baseUrl, '/api/v5/export', {cookie: owner.cookie});
    assert.equal(exp.status, 200, JSON.stringify(exp.data).slice(0, 200));
    assert.equal(exp.data.format, 'karnama-export');
    const expHabit = exp.data.state.habits.find(h => h.name === 'مطالعه');
    assert.equal(expHabit.entries.length, 3, 'full habit history exported');
    assert.ok(expHabit.entries.some(e => e.date === '2026-01-05'), 'old entry preserved');

    const imp = await req(srv.baseUrl, '/api/v5/import', {
      method: 'POST', cookie: fresh.cookie, csrfToken: fresh.csrf, body: exp.data,
    });
    assert.equal(imp.status, 200, JSON.stringify(imp.data));
    assert.equal(imp.data.report.tasks, 1);
    assert.equal(imp.data.report.subtasks, 1);
    assert.equal(imp.data.report.reports, 1);
    assert.equal(imp.data.report.habitEntries, 3);
    assert.equal(imp.data.report.projects, 1);

    const freshState = await getState(srv, fresh);
    const task = freshState.tasks.find(t => t.title === 'کار اصلی');
    assert.ok(task, 'task imported');
    assert.notEqual(task.id, 't-1', 'id remapped');
    assert.equal(task.status, 'in_progress');
    assert.equal(task.planned, '2026-12-22', 'private plan imported');
    assert.equal(task.privateNote, 'خصوصی من');
    assert.ok(task.blockId, 'block link remapped');
    const proj = freshState.projects.find(p => p.name === 'پروژهٔ آرشیوی');
    assert.ok(proj && proj.archived, 'archived project preserved');
    assert.equal(task.project, proj.id);
    assert.ok(freshState.subtasks.some(s => s.taskId === task.id && s.done));
    assert.ok(freshState.reports.some(r => r.taskId === task.id && r.body.includes('منتظر')));
    const habit = freshState.habits.find(h => h.name === 'مطالعه');
    assert.ok(habit);
    // Full history in DB with exact dates (projection shows trailing 7).
    const rows = db.prepare(
      'SELECT date, value FROM habit_entries WHERE habit_id = ? ORDER BY date ASC').all(habit.id);
    assert.deepEqual(rows.map(r => [r.date, r.value]),
      [['2026-01-05', 12], ['2026-06-15', 7], ['2026-11-19', 10]]);

    // Importing again merges (duplicates) instead of wedging sync.
    const imp2 = await req(srv.baseUrl, '/api/v5/import', {
      method: 'POST', cookie: fresh.cookie, csrfToken: fresh.csrf, body: exp.data,
    });
    assert.equal(imp2.status, 200);
    const after = await getState(srv, fresh);
    assert.equal(after.tasks.filter(t => t.title === 'کار اصلی').length, 2);
    const syncAfter = await sync(srv, fresh, after);
    assert.ok(syncAfter.state, 'sync healthy after import');
  } finally {
    await srv.close();
    db.close();
  }
});

test('TRASH: list/restore/purge with authz and 30-day retention purge', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const other = await siteJoin(srv, owner, 'دیگری');
    let state = await getState(srv, owner);
    const personal = state.workspaces.find(w => !w.shared);
    state.tasks.push({id: 't-del', title: 'کار حذف‌شدنی', ws: personal.id, assignee: 'me'});
    state.habits.push({id: 'h-del', name: 'عادت حذف‌شدنی', type: 'bool', target: 1, history: [0,0,0,0,0,0,0], value: 0});
    state = (await sync(srv, owner, state)).state;
    const task = state.tasks.find(t => t.title === 'کار حذف‌شدنی');
    const habit = state.habits.find(h => h.name === 'عادت حذف‌شدنی');
    // Delete both via sync tombstones.
    const del = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state, deleted: {tasks: [task.id], habits: [habit.id]}},
    });
    assert.equal(del.status, 200, JSON.stringify(del.data));

    const trash = await req(srv.baseUrl, '/api/v5/trash', {cookie: owner.cookie});
    assert.equal(trash.status, 200);
    assert.equal(trash.data.retentionDays, 30);
    assert.ok(trash.data.items.some(i => i.kind === 'tasks' && i.id === task.id));
    assert.ok(trash.data.items.some(i => i.kind === 'habits' && i.id === habit.id));

    // Another user sees none of it and cannot restore it.
    const otherTrash = await req(srv.baseUrl, '/api/v5/trash', {cookie: other.cookie});
    assert.ok(!otherTrash.data.items.some(i => i.id === task.id));
    const steal = await req(srv.baseUrl, '/api/v5/trash/restore', {
      method: 'POST', cookie: other.cookie, csrfToken: other.csrf,
      body: {kind: 'tasks', id: task.id},
    });
    assert.equal(steal.status, 404);

    // Restore task; purge habit permanently.
    const restore = await req(srv.baseUrl, '/api/v5/trash/restore', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {kind: 'tasks', id: task.id},
    });
    assert.equal(restore.status, 200, JSON.stringify(restore.data));
    state = await getState(srv, owner);
    assert.ok(state.tasks.some(t => t.id === task.id), 'task restored');
    const purge = await req(srv.baseUrl, '/api/v5/trash/purge', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {kind: 'habits', id: habit.id},
    });
    assert.equal(purge.status, 200);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM habits WHERE id = ?').get(habit.id).n, 0);

    // Retention: an item deleted >30 days ago is purged on list.
    state.tasks.push({id: 't-old', title: 'قدیمی', ws: personal.id, assignee: 'me'});
    state = (await sync(srv, owner, state)).state;
    const old = state.tasks.find(t => t.title === 'قدیمی');
    await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state, deleted: {tasks: [old.id]}},
    });
    db.prepare('UPDATE tasks SET deleted_at = ? WHERE id = ?')
      .run(Date.now() - 31 * 24 * 60 * 60 * 1000, old.id);
    const trash2 = await req(srv.baseUrl, '/api/v5/trash', {cookie: owner.cookie});
    assert.ok(!trash2.data.items.some(i => i.id === old.id), 'expired item not listed');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE id = ?').get(old.id).n, 0,
      'expired item purged');
  } finally {
    await srv.close();
    db.close();
  }
});

test('TRASH-PURGE-TOMBSTONE: stale sync copy cannot resurrect a purged task', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    let state = await getState(srv, owner);
    const personal = state.workspaces.find(w => !w.shared);
    state.tasks.push({id: 't-purge', title: 'برای همیشه', ws: personal.id, assignee: 'me'});
    state = (await sync(srv, owner, state)).state;
    const staleCopy = JSON.parse(JSON.stringify(state));
    const task = state.tasks.find(t => t.title === 'برای همیشه');
    await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state, deleted: {tasks: [task.id]}},
    });
    const purge = await req(srv.baseUrl, '/api/v5/trash/purge', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {kind: 'tasks', id: task.id},
    });
    assert.equal(purge.status, 200);
    // Stale device syncs its cached copy (still containing the task).
    const res = await sync(srv, owner, staleCopy);
    assert.ok(!res.state.tasks.some(t => t.id === task.id), 'purged task not resurrected');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE id = ?').get(task.id).n, 0);
  } finally {
    await srv.close();
    db.close();
  }
});
