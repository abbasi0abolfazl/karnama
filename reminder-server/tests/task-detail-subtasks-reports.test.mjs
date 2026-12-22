// Part A: task detail — subtasks, progress reports, in_progress status.
// Whole-state sync + projection authz/privacy, stale-client tolerance,
// tombstones, and the 012 migration upgrade path on a populated DB.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'local-test-bootstrap-secret-0123456789abcdef';

function startTestServer(db) {
  const app = createApp({
    db,
    config: loadConfig({
      APP_ORIGIN: 'http://localhost:8080',
      WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
      SSE_HEARTBEAT_MS: '50',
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
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {
    status: res.status,
    data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || '',
  };
}
const cookieOf = r => r.setCookie.split(';')[0];

async function bootstrapOwner(srv, displayName = 'ابوالفضل') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    cookie: cookieOf(boot), csrf: boot.data.csrfToken,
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
  return {id: redeem.data.user.id, cookie: cookieOf(redeem), csrf: redeem.data.csrfToken};
}
async function getState(srv, user) {
  const r = await req(srv.baseUrl, '/api/v5/state', {cookie: user.cookie});
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data.state;
}
async function sync(srv, user, state, deleted) {
  const r = await req(srv.baseUrl, '/api/v5/sync', {
    method: 'POST', cookie: user.cookie, csrfToken: user.csrf,
    body: {state, ...(deleted ? {deleted} : {})},
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}

test('012 migration: populated pre-012 DB upgrades, children survive, in_progress allowed', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-012-'));
  const oldMigrations = path.join(dir, 'migrations');
  fs.mkdirSync(oldMigrations);
  const srcDir = path.resolve(import.meta.dirname, '../migrations');
  for (const f of fs.readdirSync(srcDir).filter(f => f.endsWith('.sql') && f < '012')) {
    fs.copyFileSync(path.join(srcDir, f), path.join(oldMigrations, f));
  }
  const dbPath = path.join(dir, 'karnama.db');
  // Populate the pre-012 schema directly: in production the migration
  // runs at openDatabase() before the new code serves anything.
  let db = openDatabase(dbPath, oldMigrations);
  const owner = {id: 'user-old'};
  const taskId = 'task-old';
  const now = Date.now();
  db.prepare(`INSERT INTO users (id, display_name, recovery_hash, created_at)
    VALUES (?, 'ابوالفضل', 'x', ?)`).run(owner.id, new Date(now).toISOString());
  db.prepare(`INSERT INTO workspaces
    (id, name, owner_user_id, bootstrap_completed, created_at, kind, color)
    VALUES ('ws-old', 'شخصی', ?, 0, ?, 'personal', '#C6F16D')`).run(owner.id, now);
  db.prepare(`INSERT INTO tasks
    (id, workspace_id, title, notes, creator_id, status, assignment_status,
     created_at, updated_at)
    VALUES (?, 'ws-old', 'کار قدیمی', '', ?, 'open', 'none', ?, ?)`)
    .run(taskId, owner.id, now, now);
  db.prepare(`INSERT INTO private_plans
    (task_id, user_id, planned_date, private_note, updated_at)
    VALUES (?, ?, '2026-12-20', 'یادداشت قبل از مهاجرت', ?)`).run(taskId, owner.id, now);
  db.prepare(`INSERT INTO task_history (id, task_id, actor_id, event, created_at)
    VALUES ('hist-old', ?, ?, 'created', ?)`).run(taskId, owner.id, now);
  db.close();

  db = openDatabase(dbPath); // full migrations, incl. 012
  try {
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    assert.equal(task.title, 'کار قدیمی');
    assert.equal(task.status, 'open');
    const plan = db.prepare('SELECT * FROM private_plans WHERE task_id = ?').get(taskId);
    assert.equal(plan.private_note, 'یادداشت قبل از مهاجرت', 'private plan survived rebuild');
    assert.ok(db.prepare(
      "SELECT 1 AS x FROM task_history WHERE task_id = ? AND event = 'created'").get(taskId),
    'history survived rebuild');
    db.prepare("UPDATE tasks SET status = 'in_progress' WHERE id = ?").run(taskId);
    assert.equal(db.prepare('SELECT status FROM tasks WHERE id = ?').get(taskId).status,
      'in_progress');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    assert.throws(
      () => db.prepare(
        `INSERT INTO subtasks (id, task_id, title, created_by, created_at, updated_at)
         VALUES ('s-x', 'no-such-task', 'x', ?, 1, 1)`).run(owner.id),
      /FOREIGN KEY/, 'FK enforcement restored after migration');
  } finally {
    db.close();
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('subtasks + reports: CRUD, authz, privacy, progress, tombstones, stale payloads', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    const createdWs = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'تیم فنی', color: '#B79CFF'},
    });
    assert.equal(createdWs.status, 201, JSON.stringify(createdWs.data));
    const sharedWsId = createdWs.data.workspace.id;
    const assignee = await inviteMember(srv, owner, sharedWsId, 'سارا');
    const plainMember = await inviteMember(srv, owner, sharedWsId, 'رضا');

    // Owner creates a shared task (assigned to سارا) and a private task,
    // each with subtasks and a report, in one whole-state sync. The
    // subtask/report entries reference the client task ids.
    let state = await getState(srv, owner);
    state.tasks.push(
      {
        id: 't-shared', title: 'آماده‌سازی ارائهٔ دفاع', ws: sharedWsId,
        assignee: 'سارا', due: '2026-12-24', notes: 'اسلایدها آماده شود.',
        planned: '2026-12-20', privateNote: 'یادداشت خصوصی مالک',
      },
      {
        id: 't-private', title: 'کار کاملاً شخصی', ws: owner.workspaceId,
        assignee: 'me', privateNote: 'راز شخصی',
      },
    );
    state.subtasks = [
      {id: 'st-1', taskId: 't-shared', title: 'جمع‌آوری نمودارها', done: true, sortOrder: 0},
      {id: 'st-2', taskId: 't-shared', title: 'تمرین ارائه', done: false, sortOrder: 1},
      {id: 'st-3', taskId: 't-private', title: 'زیرکار خصوصی', done: false, sortOrder: 0},
    ];
    state.reports = [
      {id: 'rp-1', taskId: 't-shared', body: 'نمودارها تمام شد.', createdAt: Date.now() - 60_000},
      {id: 'rp-2', taskId: 't-private', body: 'گزارش خصوصی مالک'},
    ];
    let out = await sync(srv, owner, state);
    const shared = out.state.tasks.find(t => t.title === 'آماده‌سازی ارائهٔ دفاع');
    const priv = out.state.tasks.find(t => t.title === 'کار کاملاً شخصی');
    assert.ok(shared && priv);
    assert.deepEqual(shared.subtaskProgress, {done: 1, total: 2});
    assert.equal(shared.lastReport.body, 'نمودارها تمام شد.');
    assert.equal(shared.lastReport.authorId, owner.id);
    assert.equal(out.state.subtasks.length, 3);
    assert.equal(out.state.reports.length, 2);
    assert.ok(out.state.taskHistory.some(
      h => h.taskId === shared.id && h.event === 'subtask_added'));
    assert.ok(out.state.taskHistory.some(
      h => h.taskId === shared.id && h.event === 'subtask_done'));

    // Assignee sees shared subtasks/reports + progress, never the
    // private task, its subtasks/reports, or the owner's private plan.
    const assigneeState = await getState(srv, assignee);
    const sharedForAssignee = assigneeState.tasks.find(t => t.id === shared.id);
    assert.deepEqual(sharedForAssignee.subtaskProgress, {done: 1, total: 2});
    assert.equal(sharedForAssignee.lastReport.body, 'نمودارها تمام شد.');
    assert.equal(sharedForAssignee.privateNote, '', 'owner private note never projected');
    assert.equal(sharedForAssignee.planned, null, 'owner planned date never projected');
    assert.ok(!assigneeState.tasks.some(t => t.id === priv.id));
    assert.ok(!assigneeState.subtasks.some(s => s.taskId === priv.id));
    assert.ok(!assigneeState.reports.some(r => r.taskId === priv.id));
    assert.ok(!JSON.stringify(assigneeState).includes('راز شخصی'));
    assert.ok(!JSON.stringify(assigneeState).includes('گزارش خصوصی مالک'));
    assert.ok(!JSON.stringify(assigneeState).includes('یادداشت خصوصی مالک'));

    // Single-task GET carries the detail collections; private task 404s.
    const detail = await req(srv.baseUrl, `/api/v5/tasks/${shared.id}`, {cookie: assignee.cookie});
    assert.equal(detail.status, 200);
    assert.equal(detail.data.subtasks.length, 2);
    assert.equal(detail.data.reports.length, 1);
    assert.ok(detail.data.taskHistory.length >= 2);
    assert.equal(
      (await req(srv.baseUrl, `/api/v5/tasks/${priv.id}`, {cookie: assignee.cookie})).status, 404);

    // Reports queue no push notifications.
    const outboxCount = () => db.prepare(
      'SELECT COUNT(*) AS n FROM notification_outbox').get().n;
    const outboxBefore = outboxCount();

    // Assignee (editor) completes a subtask and adds a report.
    state = await getState(srv, assignee);
    state.subtasks.find(s => s.title === 'تمرین ارائه').done = true;
    state.reports.push({id: 'rp-3', taskId: shared.id, body: 'تمرین انجام شد؛ منتظر استادم.'});
    out = await sync(srv, assignee, state);
    assert.deepEqual(
      out.state.tasks.find(t => t.id === shared.id).subtaskProgress, {done: 2, total: 2});
    assert.equal(out.state.tasks.find(t => t.id === shared.id).lastReport.body,
      'تمرین انجام شد؛ منتظر استادم.');
    assert.equal(outboxCount(), outboxBefore, 'report sync queued no push');

    // Plain member sees shared detail, can report, but cannot edit or
    // create subtasks, delete others' reports, or impersonate an author.
    state = await getState(srv, plainMember);
    assert.equal(state.subtasks.filter(s => s.taskId === shared.id).length, 2);
    state.subtasks.find(s => s.title === 'تمرین ارائه').done = false;
    state.subtasks.push({id: 'st-evil', taskId: shared.id, title: 'زیرکار رضا', done: false});
    state.subtasks.push({id: 'st-evil2', taskId: priv.id, title: 'نفوذ', done: false});
    state.reports.push({id: 'rp-4', taskId: shared.id, body: 'گزارش رضا'});
    state.reports.push({
      id: 'rp-evil', taskId: shared.id, body: 'جعل نویسنده', authorId: owner.id,
    });
    const ownerReportId = state.reports.find(r => r.body === 'نمودارها تمام شد.').id;
    out = await sync(srv, plainMember, state, {reports: [ownerReportId]});
    const afterPlain = out.state;
    assert.equal(afterPlain.subtasks.find(s => s.title === 'تمرین ارائه').done, true,
      'plain member subtask edit ignored');
    assert.ok(!afterPlain.subtasks.some(s => s.title === 'زیرکار رضا'),
      'plain member subtask create ignored');
    assert.ok(out.warnings.some(w => w.type === 'subtask_read_only'));
    assert.ok(afterPlain.reports.some(r => r.body === 'گزارش رضا'),
      'plain member may report on a shared task');
    assert.ok(!afterPlain.reports.some(r => r.body === 'جعل نویسنده'),
      'impersonated report not created');
    assert.ok(afterPlain.reports.some(r => r.id === ownerReportId),
      'cannot delete another author\'s report');
    const ownerNow = await getState(srv, owner);
    assert.ok(!ownerNow.subtasks.some(s => s.title === 'نفوذ'),
      'subtask on inaccessible private task not created');

    // Plain member deletes own report; a stale copy cannot resurrect it.
    const ownReport = afterPlain.reports.find(r => r.body === 'گزارش رضا');
    state = await getState(srv, plainMember);
    out = await sync(srv, plainMember, state, {reports: [ownReport.id]});
    assert.ok(!out.state.reports.some(r => r.id === ownReport.id));
    state = await getState(srv, plainMember);
    state.reports.push(ownReport); // stale copy of the deleted report
    out = await sync(srv, plainMember, state);
    assert.ok(!out.state.reports.some(r => r.id === ownReport.id),
      'deleted report does not resurrect from stale sync');

    // Stale client payload without subtasks/reports keys: rows untouched.
    state = await getState(srv, owner);
    const subtaskCount = state.subtasks.length;
    const reportCount = state.reports.length;
    delete state.subtasks;
    delete state.reports;
    delete state.taskHistory;
    out = await sync(srv, owner, state);
    assert.equal(out.state.subtasks.length, subtaskCount);
    assert.equal(out.state.reports.length, reportCount);

    // Subtask delete by assignee + tombstone vs stale copy + restore.
    state = await getState(srv, assignee);
    const doomed = state.subtasks.find(s => s.title === 'جمع‌آوری نمودارها');
    out = await sync(srv, assignee, state, {subtasks: [doomed.id]});
    assert.ok(!out.state.subtasks.some(s => s.id === doomed.id));
    assert.deepEqual(
      out.state.tasks.find(t => t.id === shared.id).subtaskProgress, {done: 1, total: 1});
    state = await getState(srv, owner);
    state.subtasks.push(doomed); // stale copy, no restore flag
    out = await sync(srv, owner, state);
    assert.ok(!out.state.subtasks.some(s => s.id === doomed.id),
      'deleted subtask does not resurrect from stale sync');
    state = await getState(srv, owner);
    state.subtasks.push({...doomed, restore: true});
    out = await sync(srv, owner, state);
    assert.ok(out.state.subtasks.some(s => s.id === doomed.id),
      'creator restore brings the subtask back');

    // Rename + reorder round-trip by the creator.
    state = await getState(srv, owner);
    const subs = state.subtasks.filter(s => s.taskId === shared.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    subs[0].title = 'نمودارهای نهایی';
    subs[0].sortOrder = 5;
    subs[1].sortOrder = 4;
    out = await sync(srv, owner, state);
    const reordered = out.state.subtasks.filter(s => s.taskId === shared.id);
    assert.equal(reordered[0].title, 'تمرین ارائه');
    assert.equal(reordered[1].title, 'نمودارهای نهایی');
  } finally {
    await srv.close();
    db.close();
  }
});

test('status transitions: in_progress via PATCH/sync, stale done-only compat', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    let state = await getState(srv, owner);
    state.tasks.push({id: 't-1', title: 'کار وضعیت', ws: owner.workspaceId, assignee: 'me'});
    let out = await sync(srv, owner, state);
    const task = out.state.tasks.find(t => t.title === 'کار وضعیت');
    assert.equal(task.status, 'open');
    assert.equal(task.done, false);

    const patch = (body) => req(srv.baseUrl, `/api/v5/tasks/${task.id}`, {
      method: 'PATCH', cookie: owner.cookie, csrfToken: owner.csrf, body,
    });
    let r = await patch({status: 'in_progress'});
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.task.status, 'in_progress');
    assert.equal(r.data.task.done, false);
    r = await patch({status: 'bogus'});
    assert.equal(r.status, 400);

    // Stale client: whole-state sync carrying only done=false must not
    // clear in_progress.
    state = await getState(srv, owner);
    const entry = state.tasks.find(t => t.id === task.id);
    delete entry.status;
    entry.done = false;
    out = await sync(srv, owner, state);
    assert.equal(out.state.tasks.find(t => t.id === task.id).status, 'in_progress');

    // Current client pair closes, then reopens to open.
    state = await getState(srv, owner);
    Object.assign(state.tasks.find(t => t.id === task.id), {status: 'done', done: true});
    out = await sync(srv, owner, state);
    assert.equal(out.state.tasks.find(t => t.id === task.id).status, 'done');
    assert.equal(out.state.tasks.find(t => t.id === task.id).done, true);
    state = await getState(srv, owner);
    Object.assign(state.tasks.find(t => t.id === task.id), {status: 'open', done: false});
    out = await sync(srv, owner, state);
    assert.equal(out.state.tasks.find(t => t.id === task.id).status, 'open');

    // Invalid status in sync: warning + previous value kept, sync succeeds.
    state = await getState(srv, owner);
    state.tasks.find(t => t.id === task.id).status = 'bogus';
    out = await sync(srv, owner, state);
    assert.equal(out.state.tasks.find(t => t.id === task.id).status, 'open');
    assert.ok(out.warnings.some(w => w.type === 'invalid_status'));

    // History recorded each transition kind.
    const events = db.prepare(
      'SELECT event, detail FROM task_history WHERE task_id = ? ORDER BY created_at, rowid',
    ).all(task.id).map(h => `${h.event}:${h.detail ?? ''}`);
    assert.ok(events.includes('status:in_progress'), JSON.stringify(events));
    assert.ok(events.includes('completed:'), JSON.stringify(events));
    assert.ok(events.includes('reopened:'), JSON.stringify(events));
  } finally {
    await srv.close();
    db.close();
  }
});

test('workspace management reports blockers, preserves data and distinguishes base workspaces', async () => {
  const db=openDatabase(':memory:');
  const srv=await startTestServer(db);
  try {
    const owner=await bootstrapOwner(srv);
    const reqAs=(user,url,method='GET',body)=>req(srv.baseUrl,url,{method,body,cookie:user.cookie,csrfToken:user.csrf});
    const result=await reqAs(owner,'/api/v5/workspaces','POST',{name:'فضای بررسی',color:'#B79CFF'});
    assert.equal(result.status,201);
    const id=result.data.workspace.id, url='/api/v5/workspaces/'+id;
    assert.deepEqual((await reqAs(owner,url)).data,{protectedReason:null,blockers:[]});
    const patch=await reqAs(owner,url,'PATCH',{name:'تیم محصول',color:'#7CC7F2'});
    assert.equal(patch.status,200);assert.equal(patch.data.workspace.name,'تیم محصول');
    assert.equal(patch.data.workspace.color,'#7CC7F2');
    assert.equal((await reqAs(owner,url,'PATCH',{name:'تیم محصول',color:'#7CC7F2'})).data.version,patch.data.version);
    assert.equal((await reqAs(owner,'/api/v5/workspaces/'+owner.workspaceId)).data.protectedReason,'personal');
    const base=(await reqAs(owner,'/api/v5/workspaces','POST',{name:'فضای پایهٔ قدیمی'})).data.workspace.id;
    db.prepare('UPDATE workspaces SET bootstrap_completed = 1 WHERE id = ?').run(base);
    assert.equal((await reqAs(owner,'/api/v5/workspaces/'+base)).data.protectedReason,'base');
    assert.equal((await reqAs(owner,'/api/v5/workspaces/'+base,'DELETE')).status,409);
    const member=await inviteMember(srv,owner,id,'عضو آزمایشی');
    assert.equal((await reqAs(member,url,'PATCH',{name:'نام عضو'})).status,403);
    assert.equal((await reqAs(member,url)).status,403);
    const task=await reqAs(owner,'/api/v5/tasks','POST',{title:'کار محفوظ',ws:id});
    assert.equal(task.status,201);
    assert.deepEqual((await reqAs(owner,url)).data.blockers,['tasks','members']);
    assert.equal((await reqAs(owner,url,'DELETE')).status,409);
    assert.equal((await reqAs(owner,'/api/v5/tasks/'+task.data.task.id)).data.task.title,'کار محفوظ');
    const empty=(await reqAs(owner,'/api/v5/workspaces','POST',{name:'فضای خالی'})).data.workspace.id;
    assert.equal((await reqAs(owner,'/api/v5/workspaces/'+empty,'DELETE')).status,200);
    assert.ok((await getState(srv,owner)).workspaces.some(w=>w.id===id&&w.name==='تیم محصول'));
  } finally {await srv.close();db.close();}
});
test('task edit history records real changes on PATCH and sync, excludes private details and respects workspace moves',async()=>{
  const db=openDatabase(':memory:');
  const srv=await startTestServer(db);
  try{
    const owner=await bootstrapOwner(srv);
    const reqAs=(user,url,method='GET',body)=>req(srv.baseUrl,url,{method,body,cookie:user.cookie,csrfToken:user.csrf});
    async function room(name){return (await reqAs(owner,'/api/v5/workspaces','POST',{name})).data.workspace.id;}
    const original=await room('فضای اول'), later=await room('فضای دوم');
    const member=await inviteMember(srv,owner,original,'عضو اول');
    const newMember=await inviteMember(srv,owner,later,'عضو دوم');
    const created=await reqAs(owner,'/api/v5/tasks','POST',{ws:original,title:'عنوان اصلی',notes:'متن قبلی'});
    assert.equal(created.status,201);
    const id=created.data.task.id,url='/api/v5/tasks/'+id;
    const read=async user=>(await reqAs(user,url)).data.taskHistory;
    assert.equal((await reqAs(owner,url,'PATCH',{title:'عنوان دوم',due:'2027-01-28',notes:'توضیحات تازه',privateNote:'یادداشت خصوصی'})).status,200);
    assert.equal((await reqAs(owner,url,'PATCH',{title:'عنوان دوم',due:'2027-01-28',notes:'توضیحات تازه',privateNote:'یادداشت خصوصی'})).status,200);
    const own=await read(owner);
    assert.equal(own.filter(x=>x.event==='edited').length,1);
    assert.equal(own.filter(x=>x.event==='private_edited').length,1);
    const ownEdit=own.find(x=>x.event==='edited');
    assert.equal(ownEdit.actorId,owner.id);assert.ok(ownEdit.createdAt>0);
    assert.ok(JSON.parse(ownEdit.detail).changes.some(x=>x.field==='title'&&x.before==='عنوان اصلی'&&x.after==='عنوان دوم'));
    const shared=await read(member);
    assert.ok(shared.some(x=>x.event==='edited'));assert.ok(!shared.some(x=>x.event==='private_edited'));
    assert.ok(!JSON.stringify(shared).includes('یادداشت خصوصی'));
    let state=await getState(srv,owner);
    state.tasks.find(x=>x.id===id).title='عنوان همگام‌شده';
    const synced=await sync(srv,owner,state);
    assert.equal(synced.state.taskHistory.filter(x=>x.event==='edited'&&x.taskId===id).length,2);
    const moved=await reqAs(owner,url,'PATCH',{ws:later,title:'کار تازه در فضای دیگر',notes:''});
    assert.equal(moved.status,200);
    const after=await read(newMember);
    assert.equal(after.filter(x=>x.event==='edited').length,1);
    assert.deepEqual(JSON.parse(after.find(x=>x.event==='edited').detail).changes,[{field:'workspace'}]);
    assert.ok(!JSON.stringify(after).includes('توضیحات تازه'));
    assert.equal((await reqAs(member,url)).status,404);
  }finally{await srv.close();db.close();}
});
