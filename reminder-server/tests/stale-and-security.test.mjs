import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';
const ORIGIN = 'http://localhost:8080';
// Stale detection compares entity updated_at against the baseVersion
// timestamp at millisecond resolution; separate the steps so the
// server-side modification is strictly after the base version.
const tick = () => new Promise(r => setTimeout(r, 5));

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

async function bootstrap(srv, displayName = 'مالک') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    deviceId: boot.data.device.id,
    cookie: boot.setCookie.split(';')[0], csrf: boot.data.csrfToken,
  };
}

async function sharedWs(srv, owner, name = 'فضای مشترک') {
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrf: owner.csrf,
    body: {name, color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  return created.data.workspace.id;
}

async function inviteAndRedeem(srv, owner, workspaceId, displayName) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrf: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const red = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {
    id: red.data.user.id, deviceId: red.data.device.id,
    cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken,
  };
}

async function pairDevice(srv, user, deviceName = 'تبلت') {
  const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
    method: 'POST', cookie: user.cookie, csrf: user.csrf, body: {deviceName},
  });
  assert.equal(pair.status, 201, JSON.stringify(pair.data));
  const red = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
    method: 'POST', body: {code: pair.data.pairing.code, deviceName},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {
    id: user.id, deviceId: red.data.device.id,
    cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken,
  };
}

const sync = (srv, user, body) => req(srv.baseUrl, '/api/v5/sync', {
  method: 'POST', cookie: user.cookie, csrf: user.csrf, body,
});

// --- Item 3: stale-overwrite protection ------------------------------------

test('STALE: stale sync overwriting a newer server change warns with summary; fresh sync does not', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const owner = await bootstrap(srv);
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrf: owner.csrf,
      body: {title: 'عنوان اول', ws: 'personal'},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const taskId = created.data.task.id;
    const baseVersion = created.data.version;

    // Another device edits the task on the server after baseVersion.
    await tick();
    const patch = await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
      method: 'PATCH', cookie: owner.cookie, csrf: owner.csrf,
      body: {title: 'عنوان تازه‌تر'},
    });
    assert.equal(patch.status, 200, JSON.stringify(patch.data));

    // The stale device syncs its old copy over the newer title.
    const stale = await sync(srv, owner, {
      baseVersion,
      state: {tasks: [{id: taskId, title: 'عنوان کهنهٔ دستگاه', ws: 'personal'}]},
    });
    assert.equal(stale.status, 200, JSON.stringify(stale.data));
    assert.equal(stale.data.staleBaseVersion, true);
    // Accept-but-warn: last-write-wins still applied, state adopted.
    assert.equal(stale.data.state.tasks.find(t => t.id === taskId).title, 'عنوان کهنهٔ دستگاه');
    assert.ok(stale.data.staleWarning, 'staleWarning present');
    assert.equal(stale.data.staleWarning.type, 'stale_overwrite');
    assert.equal(stale.data.staleWarning.baseVersion, baseVersion);
    assert.equal(stale.data.staleWarning.overwrittenCount, 1);
    assert.deepEqual(stale.data.staleWarning.overwritten,
      [{type: 'task', id: taskId, title: 'عنوان تازه‌تر'}]);
    assert.match(stale.data.staleWarning.message, /نسخهٔ کهنهٔ این دستگاه روی تغییرات تازه‌تر بازنویسی شد/);
    assert.ok(stale.data.warnings.some(w => w.type === 'stale_overwrite'),
      'warnings entry for older clients');

    // Fresh sync (current baseVersion) editing the same task: no warning.
    const fresh = await sync(srv, owner, {
      baseVersion: stale.data.version,
      state: {tasks: [{id: taskId, title: 'ویرایش تازه', ws: 'personal'}]},
    });
    assert.equal(fresh.status, 200, JSON.stringify(fresh.data));
    assert.equal(fresh.data.staleBaseVersion, false);
    assert.equal(fresh.data.staleWarning, null);
    assert.ok(!fresh.data.warnings.some(w => w.type === 'stale_overwrite'));
  } finally {
    await srv.close();
    db.close();
  }
});

test('STALE: stale base but untouched entity edited offline does not warn', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const owner = await bootstrap(srv);
    const a = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrf: owner.csrf,
      body: {title: 'کار الف', ws: 'personal'},
    });
    assert.equal(a.status, 201);
    const baseVersion = a.data.version;
    // Unrelated server change makes the base stale; task A is untouched.
    await tick();
    const b = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrf: owner.csrf,
      body: {title: 'کار ب', ws: 'personal'},
    });
    assert.equal(b.status, 201);

    const res = await sync(srv, owner, {
      baseVersion,
      state: {tasks: [{id: a.data.task.id, title: 'کار الف — ویرایش آفلاین', ws: 'personal'}]},
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal(res.data.staleBaseVersion, true);
    assert.equal(res.data.staleWarning, null, 'no entity modified after base was overwritten');
    assert.equal(
      res.data.state.tasks.find(t => t.id === a.data.task.id).title,
      'کار الف — ویرایش آفلاین');
    // Absence never deletes: task B survives the stale payload.
    assert.ok(res.data.state.tasks.some(t => t.id === b.data.task.id));
  } finally {
    await srv.close();
    db.close();
  }
});

test('STALE: stale sync deleting an entity modified after base warns', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const owner = await bootstrap(srv);
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrf: owner.csrf,
      body: {title: 'کار حذف‌شونده', ws: 'personal'},
    });
    assert.equal(created.status, 201);
    const taskId = created.data.task.id;
    await tick();
    assert.equal((await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
      method: 'PATCH', cookie: owner.cookie, csrf: owner.csrf, body: {notes: 'یادداشت تازه'},
    })).status, 200);

    const res = await sync(srv, owner, {
      baseVersion: created.data.version,
      state: {tasks: []},
      deleted: {tasks: [taskId]},
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal(res.data.staleWarning?.overwrittenCount, 1);
    assert.deepEqual(res.data.staleWarning.overwritten,
      [{type: 'task', id: taskId, title: 'کار حذف‌شونده'}]);
  } finally {
    await srv.close();
    db.close();
  }
});

// --- Item 4a: revokeDevice authorization ------------------------------------

test('SECURITY: device revoke only by self or owner of a shared workspace', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsA = await sharedWs(srv, owner, 'فضای الف');
    const wsB = await sharedWs(srv, owner, 'فضای ب');
    const member = await inviteAndRedeem(srv, owner, wsA, 'عضو');
    const memberTablet = await pairDevice(srv, member);
    const peer = await inviteAndRedeem(srv, owner, wsA, 'هم‌فضا');
    const stranger = await inviteAndRedeem(srv, owner, wsB, 'غریبه');
    // Stranger is an owner (of wsB) — the old session-role check let any
    // owner revoke any device by UUID. Knowing the UUID must not suffice.
    db.prepare("UPDATE workspace_memberships SET role = 'owner' WHERE workspace_id = ? AND user_id = ?")
      .run(wsB, stranger.id);
    assert.equal(
      (await req(srv.baseUrl, '/workspace/status', {cookie: stranger.cookie})).data.user.role,
      'owner');

    const revoke = (actor, deviceId) => req(srv.baseUrl, `/workspace/devices/${deviceId}`, {
      method: 'DELETE', cookie: actor.cookie, csrf: actor.csrf,
    });
    const deviceStatus = id => db.prepare('SELECT status FROM devices WHERE id = ?').get(id).status;

    // Non-owner member of the same workspace: forbidden.
    assert.equal((await revoke(peer, member.deviceId)).status, 403);
    assert.equal(deviceStatus(member.deviceId), 'active');
    // Owner of a different workspace (stranger with the UUID): forbidden.
    assert.equal((await revoke(stranger, member.deviceId)).status, 403);
    assert.equal(deviceStatus(member.deviceId), 'active');
    // Owner of the shared workspace the member belongs to: allowed.
    assert.equal((await revoke(owner, member.deviceId)).status, 200);
    assert.equal(deviceStatus(member.deviceId), 'revoked');
    // Self-revoke from the settings device list: allowed.
    assert.equal((await revoke(memberTablet, memberTablet.deviceId)).status, 200);
    assert.equal(deviceStatus(memberTablet.deviceId), 'revoked');
  } finally {
    await srv.close();
    db.close();
  }
});

// --- Item 4b: recovery code invalidation ------------------------------------

test('SECURITY: recovery code survives removal while another workspace remains, dies with the last', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsA = await sharedWs(srv, owner, 'فضای الف');
    const wsB = await sharedWs(srv, owner, 'فضای ب');
    const member = await inviteAndRedeem(srv, owner, wsA, 'عضو');
    // No API joins an existing user to a second workspace; seed the row.
    db.prepare(
      "INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, 'member', 'active', ?)"
    ).run(wsB, member.id, Date.now());

    const gen = await req(srv.baseUrl, '/auth/recovery-code', {
      method: 'POST', cookie: member.cookie, csrf: member.csrf, body: {},
    });
    assert.equal(gen.status, 200, JSON.stringify(gen.data));
    const code = gen.data.recoveryCode;
    const hashOf = () => db.prepare('SELECT recovery_code_hash FROM users WHERE id = ?')
      .get(member.id).recovery_code_hash;
    const remove = wsId => req(srv.baseUrl, `/workspace/members?workspaceId=${wsId}&userId=${member.id}`, {
      method: 'DELETE', cookie: owner.cookie, csrf: owner.csrf,
    });

    // Removed from A, still member of B: code kept and still redeems.
    assert.equal((await remove(wsA)).status, 200);
    assert.ok(hashOf(), 'hash kept while a membership remains');
    const rec1 = await req(srv.baseUrl, '/auth/recover', {method: 'POST', body: {code}});
    assert.equal(rec1.status, 201, JSON.stringify(rec1.data));

    // Removed from B too — last membership gone: code invalidated.
    assert.equal((await remove(wsB)).status, 200);
    assert.equal(hashOf(), null);
    const rec2 = await req(srv.baseUrl, '/auth/recover', {method: 'POST', body: {code}});
    assert.equal(rec2.status, 400);
    assert.deepEqual(rec2.data, {error: 'invalid_recovery_code'});
  } finally {
    await srv.close();
    db.close();
  }
});

test('SECURITY: legacy global revoke invalidates recovery code only when no membership remains', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsA = await sharedWs(srv, owner, 'فضای الف');
    const wsB = await sharedWs(srv, owner, 'فضای ب');

    // Member of A only: global revoke removes the last membership and
    // kills every device/session; the recovery code dies with it.
    const only = await inviteAndRedeem(srv, owner, wsA, 'عضو تنها');
    const genOnly = await req(srv.baseUrl, '/auth/recovery-code', {
      method: 'POST', cookie: only.cookie, csrf: only.csrf, body: {},
    });
    assert.equal(genOnly.status, 200);
    assert.equal((await req(srv.baseUrl, `/workspace/members/${only.id}`, {
      method: 'DELETE', cookie: owner.cookie, csrf: owner.csrf,
    })).status, 200);
    assert.equal(
      db.prepare('SELECT recovery_code_hash FROM users WHERE id = ?').get(only.id).recovery_code_hash,
      null);
    assert.equal((await req(srv.baseUrl, '/auth/recover', {
      method: 'POST', body: {code: genOnly.data.recoveryCode},
    })).status, 400);

    // Member of A and B: global revoke kills devices/sessions and the A
    // membership, but B remains — the code is their way back in and
    // must keep working.
    const both = await inviteAndRedeem(srv, owner, wsA, 'عضو دو فضا');
    db.prepare(
      "INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, 'member', 'active', ?)"
    ).run(wsB, both.id, Date.now());
    const genBoth = await req(srv.baseUrl, '/auth/recovery-code', {
      method: 'POST', cookie: both.cookie, csrf: both.csrf, body: {},
    });
    assert.equal(genBoth.status, 200);
    assert.equal((await req(srv.baseUrl, `/workspace/members/${both.id}`, {
      method: 'DELETE', cookie: owner.cookie, csrf: owner.csrf,
    })).status, 200);
    assert.equal(
      (await req(srv.baseUrl, '/workspace/status', {cookie: both.cookie})).data.authenticated,
      false, 'all sessions revoked');
    const rec = await req(srv.baseUrl, '/auth/recover', {
      method: 'POST', body: {code: genBoth.data.recoveryCode},
    });
    assert.equal(rec.status, 201, JSON.stringify(rec.data));
    assert.equal(rec.data.user.id, both.id);
  } finally {
    await srv.close();
    db.close();
  }
});

// --- Item 4c: unhandled errors ----------------------------------------------

test('SECURITY: unhandled route error logs method/path/stack and returns generic 500', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args.map(a => (a instanceof Error ? a.stack : String(a))).join(' '));
  try {
    // Break the schema under the running app so the route throws.
    db.exec('DROP TABLE workspaces');
    const res = await req(srv.baseUrl, '/workspace/status?token=supersecretvalue', {
      cookie: 'karnama_session=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    });
    assert.equal(res.status, 500);
    assert.deepEqual(res.data, {error: 'internal'});
    assert.equal(logged.length, 1, JSON.stringify(logged));
    assert.match(logged[0], /GET \/workspace\/status/);
    assert.match(logged[0], /Error/);
    assert.ok(!logged[0].includes('supersecretvalue'), 'query string not logged');
    assert.ok(!logged[0].includes('0123456789abcdef'), 'session cookie not logged');
  } finally {
    console.error = originalError;
    await srv.close();
    db.close();
  }
});

test('Strict sync base guard rejects stale snapshot before any mutation', async () => {
  const db=openDatabase(':memory:'); const srv=await startServer(db);
  try {
    const owner=await bootstrap(srv);
    const initial=await req(srv.baseUrl,'/api/v5/state',{cookie:owner.cookie});
    assert.equal(initial.status,200);
    const create=await req(srv.baseUrl,'/api/v5/tasks',{method:'POST',cookie:owner.cookie,csrf:owner.csrf,body:{title:'server-only',workspaceId:owner.workspaceId}});
    assert.equal(create.status,201);
    const stale=await sync(srv,owner,{baseVersion:initial.data.version,requireBaseVersion:true,state:{tasks:[{id:'stale-offline-id',title:'offline edit',ws:owner.workspaceId}]}});
    assert.equal(stale.status,409);
    assert.equal(stale.data.error,'sync_base_conflict');
    const after=await req(srv.baseUrl,'/api/v5/state',{cookie:owner.cookie});
    assert.equal(after.data.state.tasks.filter(t=>t.title==='server-only').length,1);
    assert.equal(after.data.state.tasks.filter(t=>t.title==='offline edit').length,0);
    const fresh=await sync(srv,owner,{baseVersion:after.data.version,requireBaseVersion:true,state:{tasks:[{id:'stale-offline-id',title:'offline edit',ws:owner.workspaceId}]}});
    assert.equal(fresh.status,200);
    assert.equal(fresh.data.state.tasks.filter(t=>t.title==='offline edit').length,1);
    assert.equal(fresh.data.state.tasks.filter(t=>t.title==='server-only').length,1);
  } finally {await srv.close();db.close();}
});

test('MOVE: legacy scoped task keeps identity, private plan, provenance and fences stale writes', async () => {
  const db=openDatabase(':memory:');
  const srv=await startServer(db);
  try {
    const owner=await bootstrap(srv);
    const target=await sharedWs(srv,owner,'مقصد');
    const unrelated=await sharedWs(srv,owner,'دیگر');
    const outsider=await inviteAndRedeem(srv,owner,unrelated,'عضو دیگر');
    const initial=await sync(srv,owner,{tasks:[
      {id:'legacy-parent',ws:owner.workspaceId,title:'مبنا',planned:'2026-12-27',plannedStartMin:600,plannedEndMin:660},
      {id:'legacy-child',ws:owner.workspaceId,title:'پیرو',sourceTaskId:'legacy-parent'}
    ]});
    assert.equal(initial.status,200);
    const p=initial.data.state.tasks.find(t=>t.title==='مبنا');
    const c=initial.data.state.tasks.find(t=>t.title==='پیرو');
    assert.ok(p.id.startsWith('v5:task:')); assert.equal(c.sourceTaskId,p.id);
    const move=await sync(srv,owner,{baseVersion:initial.data.version,requireBaseVersion:true,tasks:[
      {id:p.id,ws:target,project:null},{id:c.id,ws:target,project:null,sourceTaskId:p.id}
    ]});
    assert.equal(move.status,200,JSON.stringify(move.data));
    assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,2);
    const moved=move.data.state.tasks.find(t=>t.id===p.id);
    assert.equal(moved.ws,target);
    assert.equal(moved.planned,'2026-12-27');
    assert.equal(moved.plannedStartMin,600);
    assert.equal(move.data.state.tasks.find(t=>t.id===c.id).sourceTaskId,p.id);
    const stale=await sync(srv,owner,{baseVersion:initial.data.version,tasks:[{id:p.id,ws:owner.workspaceId,title:'کهنه'}]});
    assert.equal(stale.status,409);
    const edit=await sync(srv,owner,{baseVersion:move.data.version,tasks:[{id:p.id,ws:target,title:'ویرایش بعد از انتقال'}]});
    assert.equal(edit.status,200,JSON.stringify(edit.data));
    assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,2);
    assert.equal(db.prepare('SELECT workspace_id FROM tasks WHERE id=?').get(p.id).workspace_id,target);
    const outsiderState=await req(srv.baseUrl,'/api/v5/state',{cookie:outsider.cookie});
    const attempt=await sync(srv,outsider,{baseVersion:outsiderState.data.version,tasks:[{id:p.id,ws:unrelated,title:'تلاش غیرمجاز'}]});
    assert.equal(attempt.status,200);
    assert.equal(db.prepare('SELECT title FROM tasks WHERE id=?').get(p.id).title,'ویرایش بعد از انتقال');
    assert.equal(db.prepare('SELECT workspace_id FROM tasks WHERE id=?').get(p.id).workspace_id,target);
  } finally {await srv.close();db.close();}
});
