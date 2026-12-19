// Wave 1 backend: alias precedence, sync wedge tolerance, private
// reminders, default-project anti-resurrection, project CRUD via sync.
// Payloads are frontend-shaped: a projected state object with only the
// short/edited field mutated, stale long twins left in place.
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

test('wave1 aliases: short/edited field wins over stale long twin in whole-state sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, maryam, wsId} = await setupShared(srv);
    const today = tehranToday();
    const seeded = await sync(srv, owner, {
      workspaces: [{
        id: wsId, name: 'فضای مشترک', shared: true,
        teams: [{id: 'team1', name: 'تیم پژوهش', members: [owner.id, sara.id, maryam.id]}],
      }],
      projects: [
        {id: 'proj-a', name: 'پروژه الف', ws: wsId, color: '#111111'},
        {id: 'proj-b', name: 'پروژه ب', ws: wsId, color: '#222222'},
      ],
      tasks: [{
        id: 't1', title: 'کار اصلی', ws: wsId, teamId: 'team1', project: 'proj-a',
        assignee: 'سارا', due: '2027-01-10', planned: today,
      }],
      blocks: [{id: 'b1', title: 'بلوک', ws: wsId, date: today, start: 540, end: 630, project: 'proj-a'}],
      habits: [],
    });
    let state = seeded.state;
    const taskId = state.tasks.find(t => t.title === 'کار اصلی').id;
    const projA = state.projects.find(p => p.name === 'پروژه الف').id;
    const projB = state.projects.find(p => p.name === 'پروژه ب').id;
    const blockId = state.blocks[0].id;
    assert.equal(taskIn(state, taskId).assignmentStatus, 'pending');

    // سارا accepts (her projection: assignee 'me', assignmentStatus edited).
    const saraState = structuredClone(await getState(srv, sara));
    taskIn(saraState, taskId).assignmentStatus = 'accepted';
    const accepted = await sync(srv, sara, saraState);
    assert.equal(taskIn(accepted.state, taskId).assignmentStatus, 'accepted');

    // Complete then reopen: only `done` mutated, `status` twin stale.
    state = structuredClone(await getState(srv, owner));
    taskIn(state, taskId).done = true;
    let out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).done, true);
    assert.equal(taskIn(out.state, taskId).status, 'done');
    // Acceptance survives the creator's whole-state sync.
    assert.equal(taskIn(out.state, taskId).assignmentStatus, 'accepted');

    state = structuredClone(out.state);
    taskIn(state, taskId).done = false; // status twin still 'done'
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).done, false);
    assert.equal(taskIn(out.state, taskId).status, 'open');

    // Reassign سارا -> مریم: only `assignee` mutated; assigneeId and
    // assignmentStatus twins are stale. Status must reset to pending.
    state = structuredClone(out.state);
    taskIn(state, taskId).assignee = 'مریم';
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).assigneeId, maryam.id);
    assert.equal(taskIn(out.state, taskId).assignmentStatus, 'pending');

    // Reassign مریم -> me: assigneeId twin still مریم.
    state = structuredClone(out.state);
    taskIn(state, taskId).assignee = 'me';
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).assigneeId, owner.id);
    assert.equal(taskIn(out.state, taskId).assignmentStatus, 'none');

    // Reassign me -> team: pending again, whole-team assignment.
    state = structuredClone(out.state);
    taskIn(state, taskId).assignee = 'team';
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).assignee, 'team');
    assert.equal(taskIn(out.state, taskId).assigneeId, null);
    assert.equal(taskIn(out.state, taskId).assignmentStatus, 'pending');

    // Project change then clear: only `project` mutated, projectId stale.
    state = structuredClone(out.state);
    taskIn(state, taskId).project = projB;
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).projectId, projB);
    state = structuredClone(out.state);
    taskIn(state, taskId).project = null; // projectId twin still projB
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).projectId, null);
    assert.equal(taskIn(out.state, taskId).project, null);

    // Due clear: only `due` mutated, dueDate twin stale.
    state = structuredClone(out.state);
    taskIn(state, taskId).due = null;
    out = await sync(srv, owner, state);
    assert.equal(taskIn(out.state, taskId).due, null);
    assert.equal(taskIn(out.state, taskId).dueDate, null);

    // Block time edit: only start/end mutated, startMin/endMin stale.
    // Block project clear likewise.
    state = structuredClone(out.state);
    const block = state.blocks.find(b => b.id === blockId);
    block.start = 600;
    block.end = 700;
    block.project = null;
    out = await sync(srv, owner, state);
    const outBlock = out.state.blocks.find(b => b.id === blockId);
    assert.equal(outBlock.start, 600);
    assert.equal(outBlock.end, 700);
    assert.equal(outBlock.startMin, 600);
    assert.equal(outBlock.projectId, null);
    assert.ok(projA); // (referenced above via seed)

    // Team member removal: members edited, memberNames twin stale.
    state = structuredClone(out.state);
    const team = state.workspaces.find(w => w.id === wsId).teams[0];
    team.members = team.members.filter(id => id !== maryam.id);
    out = await sync(srv, owner, state);
    const outTeam = out.state.workspaces.find(w => w.id === wsId).teams[0];
    assert.ok(!outTeam.members.includes(maryam.id));
    assert.ok(!outTeam.memberNames.includes('مریم'));
    assert.ok(outTeam.members.includes(sara.id));

    // Granular API with long fields only keeps working.
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {
        title: 'کار دانه‌ای', workspaceId: wsId, projectId: projA,
        dueDate: '2027-02-01', assigneeId: sara.id, status: 'done',
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.task.projectId, projA);
    assert.equal(created.data.task.due, '2027-02-01');
    assert.equal(created.data.task.assigneeId, sara.id);
    assert.equal(created.data.task.done, true);
    assert.equal(created.data.task.assignmentStatus, 'pending');

    const patched = await req(srv.baseUrl, `/api/v5/tasks/${created.data.task.id}`, {
      method: 'PATCH', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {projectId: null, dueDate: null, assigneeId: maryam.id, done: false, status: 'done'},
    });
    assert.equal(patched.status, 200, JSON.stringify(patched.data));
    assert.equal(patched.data.task.projectId, null);
    assert.equal(patched.data.task.due, null);
    assert.equal(patched.data.task.assigneeId, maryam.id);
    assert.equal(patched.data.task.done, false); // done wins over status
    assert.equal(patched.data.task.assignmentStatus, 'pending');
  } finally {
    await srv.close();
    db.close();
  }
});

test('wave1 wedge: stale references sanitize with warnings, sync still applies', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, maryam, wsId} = await setupShared(srv);
    const seeded = await sync(srv, owner, {
      tasks: [
        {id: 't-revoked', title: 'کار مریم', ws: wsId, assignee: 'مریم'},
        {id: 't-other', title: 'کار دیگر', ws: wsId, assignee: 'سارا'},
      ],
    });
    const revokedTaskId = seeded.state.tasks.find(t => t.title === 'کار مریم').id;
    const otherTaskId = seeded.state.tasks.find(t => t.title === 'کار دیگر').id;
    const staleState = structuredClone(seeded.state);

    // مریم's membership is revoked behind the client's back.
    db.prepare("UPDATE workspace_memberships SET status = 'revoked' WHERE workspace_id = ? AND user_id = ?")
      .run(wsId, maryam.id);

    // The stale whole-state sync (plus a real edit) must succeed: the
    // revoked assignee sanitizes to the creator, the edit applies.
    taskIn(staleState, otherTaskId).title = 'کار دیگر ویرایش‌شده';
    const out = await sync(srv, owner, staleState);
    const sanitized = taskIn(out.state, revokedTaskId);
    assert.equal(sanitized.assigneeId, owner.id);
    assert.equal(sanitized.assignmentStatus, 'none');
    assert.equal(taskIn(out.state, otherTaskId).title, 'کار دیگر ویرایش‌شده');
    const warn1 = out.warnings.find(w => w.type === 'assignee_sanitized');
    assert.ok(warn1, JSON.stringify(out.warnings));
    assert.ok(warn1.message.length > 0);

    // Overlong title/notes/name truncate with warnings; data survives.
    const longTitle = 'ع'.repeat(600);
    const out2 = await sync(srv, owner, {
      projects: [{id: 'proj-long', name: 'ن'.repeat(200), ws: wsId}],
      tasks: [{
        id: 't-long', title: longTitle, notes: 'ی'.repeat(10050),
        ws: wsId, assignee: 'me',
      }],
    });
    const longTask = out2.state.tasks.find(t => t.title.startsWith('ع'));
    assert.equal(longTask.title.length, 500);
    assert.equal(longTask.notes.length, 10000);
    assert.equal(out2.state.projects.find(p => p.ws === wsId).name.length, 120);
    assert.ok(out2.warnings.filter(w => w.type === 'truncated').length >= 3,
      JSON.stringify(out2.warnings));

    // Unknown/deleted team and project references become null + warning.
    const out3 = await sync(srv, owner, {
      tasks: [{
        id: 't-refs', title: 'ارجاع کهنه', ws: wsId, assignee: 'me',
        teamId: 'team-that-is-gone',
        project: '00000000-0000-4000-8000-000000000000',
      }],
    });
    const refsTask = out3.state.tasks.find(t => t.title === 'ارجاع کهنه');
    assert.equal(refsTask.teamId, null);
    assert.equal(refsTask.projectId, null);
    assert.ok(out3.warnings.some(w => w.type === 'team_missing'));
    assert.ok(out3.warnings.some(w => w.type === 'project_missing'));

    // Authorization violations still fail: سارا cannot write into the
    // owner's personal workspace.
    const forbidden = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: sara.cookie, csrfToken: sara.csrf,
      body: {state: {tasks: [{id: 'evil', title: 'نفوذ', ws: owner.workspaceId}]}},
    });
    assert.equal(forbidden.status, 403);
  } finally {
    await srv.close();
    db.close();
  }
});

test('wave1 reminders: stable round-trip, date-only preserved, member isolation', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, wsId} = await setupShared(srv);
    const reminderIso = new Date(Date.now() + 2 * 3_600_000).toISOString();

    // Granular create with a reminder: creator's private plan only.
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار با یادآور', ws: wsId, assigneeId: sara.id, reminder: reminderIso},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const taskId = created.data.task.id;
    assert.equal(created.data.task.reminderAt, reminderIso);
    assert.equal(
      db.prepare('SELECT reminder_at FROM tasks WHERE id = ?').get(taskId).reminder_at, null,
      'shared task row must not carry the creator reminder',
    );

    // Member projection and reminders/due never see the creator reminder.
    const saraState = await getState(srv, sara);
    assert.equal(taskIn(saraState, taskId).reminder, null);
    assert.equal(taskIn(saraState, taskId).reminderAt, null);
    const saraDue = (await req(srv.baseUrl, '/api/v5/reminders/due?window=24h', {cookie: sara.cookie})).data;
    assert.ok(!saraDue.reminders.some(r => r.taskId === taskId));
    const ownerDue = (await req(srv.baseUrl, '/api/v5/reminders/due?window=24h', {cookie: owner.cookie})).data;
    assert.ok(ownerDue.reminders.some(r => r.taskId === taskId));

    // Member whole-state sync does not copy the creator reminder into
    // her plan, and does not disturb the owner's.
    const saraSync = await sync(srv, sara, structuredClone(saraState));
    assert.equal(taskIn(saraSync.state, taskId).reminderAt, null);
    let ownerState = await getState(srv, owner);
    assert.equal(taskIn(ownerState, taskId).reminderAt, reminderIso);

    // Untouched whole-state round-trip: reminder identical, no version bump.
    const versionBefore = ownerState.version;
    const roundTrip = await sync(srv, owner, structuredClone(ownerState));
    assert.equal(taskIn(roundTrip.state, taskId).reminderAt, reminderIso);
    assert.equal(roundTrip.version, versionBefore);

    // Member sets her own reminder; owner's stays untouched.
    const saraEdit = structuredClone(await getState(srv, sara));
    const saraTask = taskIn(saraEdit, taskId);
    saraTask.planned = tehranToday();
    saraTask.reminder = '18:45';
    const saraOut = await sync(srv, sara, saraEdit);
    assert.equal(taskIn(saraOut.state, taskId).reminder, '18:45');
    ownerState = await getState(srv, owner);
    assert.equal(taskIn(ownerState, taskId).reminderAt, reminderIso);

    // Date-only reminder: projected reminder is null, reminderAt is the
    // date; an untouched sync must not clear it. Editing only the time
    // keeps the date.
    const dateSeed = await sync(srv, owner, {
      tasks: [{
        id: 't-date', title: 'یادآور روزانه', ws: 'personal', assignee: 'me',
        planned: '2027-01-15', reminder: '2027-01-15',
      }],
    });
    const dateTask = dateSeed.state.tasks.find(t => t.title === 'یادآور روزانه');
    assert.equal(dateTask.reminder, null);
    assert.equal(dateTask.reminderAt, '2027-01-15');
    const dateRoundTrip = await sync(srv, owner, structuredClone(dateSeed.state));
    assert.equal(taskIn(dateRoundTrip.state, dateTask.id).reminderAt, '2027-01-15');
    const dateEdit = structuredClone(dateRoundTrip.state);
    taskIn(dateEdit, dateTask.id).reminder = '10:30'; // reminderAt twin stale
    const dateOut = await sync(srv, owner, dateEdit);
    assert.equal(taskIn(dateOut.state, dateTask.id).reminderAt, '2027-01-15T10:30:00+03:30');

    // Datetime reminder on a different date than planned: untouched sync
    // keeps it; editing only the time keeps its date, not planned's.
    const dtSeed = await sync(srv, owner, {
      tasks: [{
        id: 't-dt', title: 'یادآور زمان‌دار', ws: 'personal', assignee: 'me',
        planned: '2027-01-20', reminder: '2027-01-18T09:00:00+03:30',
      }],
    });
    const dtTask = dtSeed.state.tasks.find(t => t.title === 'یادآور زمان‌دار');
    assert.equal(dtTask.reminderAt, '2027-01-18T09:00:00+03:30');
    assert.equal(dtTask.reminder, '09:00');
    const dtRoundTrip = await sync(srv, owner, structuredClone(dtSeed.state));
    assert.equal(taskIn(dtRoundTrip.state, dtTask.id).reminderAt, '2027-01-18T09:00:00+03:30');
    const dtEdit = structuredClone(dtRoundTrip.state);
    taskIn(dtEdit, dtTask.id).reminder = '11:15';
    const dtOut = await sync(srv, owner, dtEdit);
    assert.equal(taskIn(dtOut.state, dtTask.id).reminderAt, '2027-01-18T11:15:00+03:30');

    // Clearing: reminder null wins over the stale reminderAt twin.
    const clearEdit = structuredClone(dtOut.state);
    taskIn(clearEdit, dtTask.id).reminder = null;
    const clearOut = await sync(srv, owner, clearEdit);
    assert.equal(taskIn(clearOut.state, dtTask.id).reminderAt, null);
    assert.equal(taskIn(clearOut.state, dtTask.id).reminder, null);
  } finally {
    await srv.close();
    db.close();
  }
});

test('wave1 projects: no defaults, seed anti-resurrection, CRUD via sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const {owner, sara, wsId} = await setupShared(srv);

    // Fresh personal workspace (ensurePersonal via invitee) has zero projects.
    let saraState = await getState(srv, sara);
    const saraPersonal = saraState.workspaces.find(w => !w.shared);
    assert.ok(saraPersonal);
    assert.deepEqual(saraState.projects.filter(p => p.ws === saraPersonal.id), []);

    // Stale seed cache must not recreate default projects, and a task
    // referencing a seed project id gets no project.
    const seedOut = await sync(srv, sara, {
      workspaces: [{id: 'personal', name: 'شخصی', shared: false, teams: []}],
      projects: [
        {id: 'p-uni', name: 'دانشگاه', ws: 'personal', color: '#7CC7F2'},
        {id: 'p-teach', name: 'تدریس', ws: 'personal', color: '#F2C46D'},
        {id: 'p-research', name: 'تحقیق', ws: 'personal', color: '#8FE3C0'},
      ],
      tasks: [{id: 't-seed', title: 'کار بذری', ws: 'personal', assignee: 'me', project: 'p-uni'}],
    });
    assert.deepEqual(seedOut.state.projects.filter(p => p.ws === saraPersonal.id), []);
    assert.equal(seedOut.state.tasks.find(t => t.title === 'کار بذری').projectId, null);
    assert.ok(seedOut.warnings.filter(w => w.type === 'seed_project_skipped').length >= 3,
      JSON.stringify(seedOut.warnings));

    // A user-created project legitimately named دانشگاه (different id) works.
    const created = await sync(srv, sara, {
      projects: [{id: 'my-uni', name: 'دانشگاه', ws: 'personal', color: '#7CC7F2'}],
    });
    const uni = created.state.projects.find(p => p.ws === saraPersonal.id);
    assert.ok(uni && uni.name === 'دانشگاه');

    // Rename round-trips through sync.
    const renameState = structuredClone(created.state);
    renameState.projects.find(p => p.id === uni.id).name = 'دانشگاه تهران';
    const renamed = await sync(srv, sara, renameState);
    assert.equal(renamed.state.projects.find(p => p.id === uni.id).name, 'دانشگاه تهران');

    // Deleting a non-empty project is blocked with a warning; it is kept.
    const withTask = await sync(srv, sara, {
      tasks: [{id: 't-uni', title: 'کار دانشگاهی', ws: 'personal', assignee: 'me', project: uni.id}],
    });
    const uniTask = withTask.state.tasks.find(t => t.title === 'کار دانشگاهی');
    assert.equal(uniTask.projectId, uni.id);
    const blocked = await sync(srv, sara, structuredClone(withTask.state), {projects: [uni.id]});
    assert.ok(blocked.state.projects.some(p => p.id === uni.id));
    assert.ok(blocked.warnings.some(w => w.type === 'project_in_use' && w.id === uni.id),
      JSON.stringify(blocked.warnings));

    // Once the task no longer references it, deletion round-trips.
    const clearState = structuredClone(blocked.state);
    taskIn(clearState, uniTask.id).project = null;
    const deleted = await sync(srv, sara, clearState, {projects: [uni.id]});
    assert.ok(!deleted.state.projects.some(p => p.id === uni.id));

    // Empty shared project create/delete round-trip (deletedProjects alias).
    const sharedProj = await sync(srv, owner, {
      projects: [{id: 'proj-shared-x', name: 'پروژه مشترک موقت', ws: wsId}],
    });
    const sharedProjId = sharedProj.state.projects.find(p => p.name === 'پروژه مشترک موقت').id;
    const delRes = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {}, deletedProjects: [sharedProjId]},
    });
    assert.equal(delRes.status, 200, JSON.stringify(delRes.data));
    assert.ok(!delRes.data.state.projects.some(p => p.id === sharedProjId));
  } finally {
    await srv.close();
    db.close();
  }
});
