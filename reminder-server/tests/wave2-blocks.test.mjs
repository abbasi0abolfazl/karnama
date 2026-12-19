// Wave 2 part 2: shared blocks truly shared, creator-only edit/delete,
// task<->block unlink/switch persistence (task.blockId authoritative).
// Payloads are frontend-shaped whole-state syncs.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'wave2-blocks-bootstrap-secret-0123456789';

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

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrfToken} = {}) {
  const headers = {Origin: 'http://localhost:8080'};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {status: res.status, data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || ''};
}
const cookieOf = r => r.setCookie.split(';')[0];

async function setupShared(srv) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName: 'ابوالفضل', deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  const owner = {id: boot.data.user.id, cookie: cookieOf(boot), csrf: boot.data.csrfToken};
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name: 'فضای مشترک', color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const wsId = created.data.workspace.id;
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId: wsId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const redeem = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName: 'سارا', deviceName: 'گوشی'},
  });
  assert.equal(redeem.status, 201, JSON.stringify(redeem.data));
  const sara = {id: redeem.data.user.id, cookie: cookieOf(redeem), csrf: redeem.data.csrfToken};
  return {owner, sara, wsId};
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
  return res.data.state;
};
const blockIn = (state, title) => state.blocks.find(b => b.title === title);
const taskIn = (state, title) => state.tasks.find(t => t.title === title);

test('wave2 blocks: shared block visible to member, personal block in same workspace is not', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, wsId} = await setupShared(srv);
    const ownerState = await sync(srv, owner, {
      workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: []}],
      projects: [], tasks: [], habits: [],
      blocks: [
        {id: 'blk-shared', title: 'جلسهٔ تیم', ws: wsId, date: '2027-01-10', start: 540, end: 600,
          visibility: 'shared', recurrence: '', weekdays: [], tasks: []},
        {id: 'blk-personal', title: 'کار عمیق من', ws: wsId, date: '2027-01-10', start: 660, end: 720,
          visibility: 'personal', recurrence: '', weekdays: [], tasks: []},
        {id: 'blk-default', title: 'بدون دید مشخص', ws: wsId, date: '2027-01-11', start: 540, end: 600,
          recurrence: '', weekdays: [], tasks: []},
      ],
    });
    assert.equal(blockIn(ownerState, 'جلسهٔ تیم').visibility, 'shared');
    assert.equal(blockIn(ownerState, 'جلسهٔ تیم').ownerId, owner.id);

    const saraState = await getState(srv, sara);
    assert.ok(blockIn(saraState, 'جلسهٔ تیم'), 'member sees the shared block');
    assert.equal(blockIn(saraState, 'کار عمیق من'), undefined, 'member must not see personal block');
    assert.equal(blockIn(saraState, 'بدون دید مشخص'), undefined,
      'no visibility in payload still defaults to personal');

    // Making it personal again hides it from the member; shared again shows it.
    const shared = blockIn(ownerState, 'جلسهٔ تیم');
    await sync(srv, owner, {...ownerState, blocks: ownerState.blocks.map(b =>
      b.id === shared.id ? {...b, visibility: 'personal'} : b)});
    assert.equal(blockIn(await getState(srv, sara), 'جلسهٔ تیم'), undefined);
  } finally {
    await srv.close();
  }
});

test('wave2 blocks: non-creator edit and delete of a shared block are ignored', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, wsId} = await setupShared(srv);
    await sync(srv, owner, {
      workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: []}],
      projects: [], tasks: [], habits: [],
      blocks: [{id: 'blk1', title: 'جلسهٔ تیم', ws: wsId, date: '2027-01-10', start: 540, end: 600,
        visibility: 'shared', recurrence: '', weekdays: [], tasks: []}],
    });
    const saraState = await getState(srv, sara);
    const shared = blockIn(saraState, 'جلسهٔ تیم');
    assert.ok(shared);
    // Member syncs back with a mutated copy and a deletion request.
    const after = await sync(srv, sara, {
      ...saraState,
      blocks: saraState.blocks.map(b => b.id === shared.id
        ? {...b, title: 'عنوان دست‌کاری‌شده', start: 60, end: 120, visibility: 'personal'} : b),
    }, {blocks: [shared.id]});
    const stillThere = blockIn(after, 'جلسهٔ تیم');
    assert.ok(stillThere, 'shared block survives member delete attempt');
    assert.equal(stillThere.start, 540);
    assert.equal(stillThere.visibility, 'shared');
    const ownerState = await getState(srv, owner);
    assert.equal(blockIn(ownerState, 'جلسهٔ تیم').start, 540);
    assert.equal(blockIn(ownerState, 'عنوان دست‌کاری‌شده'), undefined);
  } finally {
    await srv.close();
  }
});

test('wave2 blocks: unlink and switch via task.blockId survive stale block.tasks', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, wsId} = await setupShared(srv);
    const personalId = (await getState(srv, owner)).workspaces.find(w => !w.shared).id;
    let state = await sync(srv, owner, {
      workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: []}],
      projects: [], habits: [],
      tasks: [{id: 't1', title: 'کار مرتبط', ws: personalId, assignee: 'me',
        due: '2027-01-10', planned: '2027-01-10', blockId: 'blk-a'}],
      blocks: [
        {id: 'blk-a', title: 'بلوک الف', ws: personalId, date: '2027-01-10', start: 540, end: 600,
          visibility: 'personal', recurrence: '', weekdays: [], tasks: ['t1']},
        {id: 'blk-b', title: 'بلوک ب', ws: personalId, date: '2027-01-10', start: 660, end: 720,
          visibility: 'personal', recurrence: '', weekdays: [], tasks: []},
      ],
    });
    const task = taskIn(state, 'کار مرتبط');
    const blkA = blockIn(state, 'بلوک الف');
    const blkB = blockIn(state, 'بلوک ب');
    assert.equal(task.blockId, blkA.id);
    assert.deepEqual(blkA.tasks, [task.id]);

    // Switch to B from the task form while block A's stale task list still
    // names the task (the pre-fix payload shape).
    state = await sync(srv, owner, {
      ...state,
      tasks: state.tasks.map(t => ({...t, blockId: blkB.id})),
    });
    assert.equal(taskIn(state, 'کار مرتبط').blockId, blkB.id, 'switch persists');
    assert.deepEqual(blockIn(state, 'بلوک الف').tasks, [], 'old block no longer lists the task');
    assert.deepEqual(blockIn(state, 'بلوک ب').tasks, [task.id]);

    // Unlink from the task form with both blocks' stale lists intact.
    state = await sync(srv, owner, {
      ...state,
      tasks: state.tasks.map(t => ({...t, blockId: null})),
      blocks: state.blocks.map(b => b.id === blkB.id ? {...b, tasks: [task.id]} : b),
    });
    assert.equal(taskIn(state, 'کار مرتبط').blockId, null, 'unlink persists');
    assert.deepEqual(blockIn(state, 'بلوک ب').tasks, []);

    // Re-link via block.tasks only (task entry carries no blockId key):
    // the block form checkbox path.
    const noBlockIdTasks = state.tasks.map(t => {
      const copy = {...t};
      delete copy.blockId;
      return copy;
    });
    state = await sync(srv, owner, {
      ...state,
      tasks: noBlockIdTasks,
      blocks: state.blocks.map(b => b.id === blkA.id ? {...b, tasks: [task.id]} : b),
    });
    assert.equal(taskIn(state, 'کار مرتبط').blockId, blkA.id, 'block.tasks links when task is silent');

    // Unlink via block.tasks removal only (task entry still silent).
    state = await sync(srv, owner, {
      ...state,
      tasks: state.tasks.map(t => {
        const copy = {...t};
        delete copy.blockId;
        return copy;
      }),
      blocks: state.blocks.map(b => ({...b, tasks: []})),
    });
    assert.equal(taskIn(state, 'کار مرتبط').blockId, null, 'block.tasks removal unlinks');
    assert.deepEqual(blockIn(state, 'بلوک الف').tasks, []);
  } finally {
    await srv.close();
  }
});

test('wave2 blocks: member private link to a shared block survives owner sync and stays private', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, wsId} = await setupShared(srv);
    let ownerState = await sync(srv, owner, {
      workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: []}],
      projects: [], habits: [],
      tasks: [{id: 't1', title: 'کار مشترک', ws: wsId, assignee: 'سارا', due: '2027-01-10'}],
      blocks: [{id: 'blk1', title: 'جلسهٔ تیم', ws: wsId, date: '2027-01-10', start: 540, end: 600,
        visibility: 'shared', recurrence: '', weekdays: [], tasks: []}],
    });
    const shared = blockIn(ownerState, 'جلسهٔ تیم');
    const task = taskIn(ownerState, 'کار مشترک');

    // Sara privately plans the shared task into the shared block.
    const saraState = await getState(srv, sara);
    const saraAfter = await sync(srv, sara, {
      ...saraState,
      tasks: saraState.tasks.map(t => t.id === task.id ? {...t, blockId: shared.id, planned: '2027-01-10'} : t),
    });
    assert.equal(taskIn(saraAfter, 'کار مشترک').blockId, shared.id);
    assert.deepEqual(blockIn(saraAfter, 'جلسهٔ تیم').tasks, [task.id]);

    // Owner syncs the whole state back (their block.tasks is empty): the
    // member's private plan must not be unlinked or revealed.
    ownerState = await getState(srv, owner);
    assert.deepEqual(blockIn(ownerState, 'جلسهٔ تیم').tasks, [],
      "owner does not see the member's private link");
    ownerState = await sync(srv, owner, ownerState);
    const saraFinal = await getState(srv, sara);
    assert.equal(taskIn(saraFinal, 'کار مشترک').blockId, shared.id,
      "owner sync does not unlink the member's private plan");
  } finally {
    await srv.close();
  }
});

test('wave2 calendar: due and planned are preserved separately through sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner} = await setupShared(srv);
    const personalId = (await getState(srv, owner)).workspaces.find(w => !w.shared).id;
    let state = await sync(srv, owner, {
      workspaces: [], projects: [], blocks: [], habits: [],
      tasks: [{id: 'dp1', title: 'کار شخصی', ws: personalId, assignee: 'me',
        due: '2027-01-15', planned: '2027-01-13', blockId: null}],
    });
    let task = taskIn(state, 'کار شخصی');
    assert.equal(task.due, '2027-01-15');
    assert.equal(task.planned, '2027-01-13');

    // Title-only edit, client-shaped: same due/planned, new title.
    state = await sync(srv, owner, {
      ...state,
      tasks: state.tasks.map(t => ({...t, title: 'کار شخصی ویرایش‌شده'})),
    });
    task = taskIn(state, 'کار شخصی ویرایش‌شده');
    assert.equal(task.due, '2027-01-15', 'due not overwritten with planned');
    assert.equal(task.planned, '2027-01-13', 'planned preserved');

    // Clearing planned keeps due; clearing due keeps planned.
    state = await sync(srv, owner, {
      ...state, tasks: state.tasks.map(t => ({...t, planned: null})),
    });
    task = taskIn(state, 'کار شخصی ویرایش‌شده');
    assert.equal(task.due, '2027-01-15');
    assert.equal(task.planned, null);
    state = await sync(srv, owner, {
      ...state, tasks: state.tasks.map(t => ({...t, due: null, planned: '2027-01-13'})),
    });
    task = taskIn(state, 'کار شخصی ویرایش‌شده');
    assert.equal(task.due, null);
    assert.equal(task.planned, '2027-01-13');
  } finally {
    await srv.close();
  }
});
