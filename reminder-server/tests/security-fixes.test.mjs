import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import vm from 'node:vm';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {startScheduler} from '../src/reminders/scheduler.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';

function startTestServer(db, extraConfig = {}) {
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: 'http://localhost:8080', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, ...extraConfig}),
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

async function bootstrap(srv, displayName) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    cookie: boot.setCookie.split(';')[0], csrf: boot.data.csrfToken};
}

async function sharedWs(srv, owner, name = 'فضای مشترک') {
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name, color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  return created.data.workspace.id;
}

async function invite(srv, owner, workspaceId) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  return inv.data;
}

async function redeem(srv, token, displayName) {
  return req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token, displayName, deviceName: 'گوشی'},
  });
}

test('SEC1: owner lists and revokes invitations; redeemed-after-revoke fails; cap enforced', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const wsId = await sharedWs(srv, owner);
    const inv = await invite(srv, owner, wsId);

    const list = await req(srv.baseUrl, `/workspace/invitations?workspaceId=${wsId}`,
      {cookie: owner.cookie});
    assert.equal(list.status, 200, JSON.stringify(list.data));
    assert.equal(list.data.invitations.length, 1);
    assert.equal(list.data.invitations[0].id, inv.invitation.id);
    assert.equal(list.data.invitations[0].status, 'active');
    assert.ok(!('token' in list.data.invitations[0]));
    assert.ok(!('tokenHash' in list.data.invitations[0]) && !('token_hash' in list.data.invitations[0]));

    const del = await req(srv.baseUrl, `/workspace/invitations/${inv.invitation.id}`,
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(del.status, 200, JSON.stringify(del.data));

    const after = await req(srv.baseUrl, `/workspace/invitations?workspaceId=${wsId}`,
      {cookie: owner.cookie});
    assert.equal(after.data.invitations.length, 0);

    const red = await redeem(srv, inv.token, 'دیررسیده');
    assert.equal(red.status, 400);

    // Cap: 20 active invitations max per workspace.
    for (let i = 0; i < 20; i++) await invite(srv, owner, wsId);
    const over = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId: wsId},
    });
    assert.equal(over.status, 429);
  } finally {
    await srv.close();
    db.close();
  }
});

test('SEC2: deterministic id squatting cannot lock victim sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const victim = await bootstrap(srv, 'قربانی');
    // Attacker is a member of own shared workspace; simulate a second
    // account via invitation into a workspace victim does not control is
    // complex, so use direct DB-free path: attacker = invited member.
    const wsId = await sharedWs(srv, victim);
    const inv = await invite(srv, victim, wsId);
    const red = await redeem(srv, inv.token, 'مهاجم');
    assert.equal(red.status, 201);
    const attacker = {id: red.data.user.id, cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken};

    // Victim's future deterministic habit id (scope habit:<victimId>).
    const victimHabitId = `v5:habit:${victim.id}:my-habit`;
    // Attacker tries to squat it via sync in own account.
    const squat = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: attacker.cookie, csrfToken: attacker.csrf,
      body: {state: {habits: [{id: victimHabitId, name: 'اسکوات', type: 'check', target: 1}]}},
    });
    assert.equal(squat.status, 200, JSON.stringify(squat.data));
    // The squatted row must NOT occupy the victim's deterministic id.
    assert.ok(!db.prepare('SELECT id FROM habits WHERE id = ?').get(victimHabitId),
      'attacker must not occupy victim deterministic id');

    // Victim sync with that client id still works.
    const victimSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: victim.cookie, csrfToken: victim.csrf,
      body: {state: {habits: [{id: 'my-habit', name: 'عادت من', type: 'check', target: 1}]}},
    });
    assert.equal(victimSync.status, 200, JSON.stringify(victimSync.data));
    assert.ok(victimSync.data.state.habits.some(h => h.name === 'عادت من'));
  } finally {
    await srv.close();
    db.close();
  }
});

test('SEC3: stale project/team in member sync does not fail whole sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const wsId = await sharedWs(srv, owner);
    // Owner creates project + team via sync.
    const ownerSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {
        workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: [{id: 'team1', name: 'تیم اصلی', members: []}]}],
        projects: [{id: 'proj1', name: 'پروژه اصلی', ws: wsId, color: '#123456'}],
      }},
    });
    assert.equal(ownerSync.status, 200, JSON.stringify(ownerSync.data));
    const project = ownerSync.data.state.projects.find(p => p.ws === wsId);
    const team = ownerSync.data.state.workspaces.find(w => w.id === wsId).teams[0];
    assert.ok(project && team);

    const inv = await invite(srv, owner, wsId);
    const red = await redeem(srv, inv.token, 'عضو');
    assert.equal(red.status, 201);
    const member = {id: red.data.user.id, cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken};

    // Owner renames project and team.
    const rename = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {
        workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: [{id: team.id, name: 'تیم جدید', members: []}]}],
        projects: [{id: project.id, name: 'پروژه جدید', ws: wsId, color: '#123456'}],
      }},
    });
    assert.equal(rename.status, 200, JSON.stringify(rename.data));

    // Member syncs stale copies + a private habit change: must succeed,
    // habit saved, owner names preserved.
    const memberSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
      body: {state: {
        workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: [{id: team.id, name: 'تیم اصلی', members: []}]}],
        projects: [{id: project.id, name: 'پروژه اصلی', ws: wsId, color: '#123456'}],
        habits: [{id: 'h1', name: 'عادت عضو', type: 'check', target: 1}],
      }},
    });
    assert.equal(memberSync.status, 200, JSON.stringify(memberSync.data));
    assert.ok(memberSync.data.state.habits.some(h => h.name === 'عادت عضو'));
    assert.equal(memberSync.data.state.projects.find(p => p.id === project.id).name, 'پروژه جدید');
    assert.equal(
      memberSync.data.state.workspaces.find(w => w.id === wsId).teams[0].name, 'تیم جدید');
  } finally {
    await srv.close();
    db.close();
  }
});

test('SEC4/5: fragment links, immediate URL clear, locked auth dialog, 401 reset (code paths)', () => {
  const app = fs.readFileSync(new URL('../../v5-app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("'/#invite='"), 'invite link uses fragment');
  assert.ok(app.includes("'/#pair='"), 'pair link uses fragment');
  assert.ok(!app.includes("'/?invite='") && !app.includes("'/?pair='"), 'no query-string tokens');
  assert.ok(app.includes('location.hash'), 'landing reads fragment');
  assert.ok(app.includes('landingParams();\napplyLandingView();\napplyRouteFromLocation();\nrender();'), 'landing captured+cleared before route and render');
  // Exercise the real landing function, not only its source pattern.
  const source = app.slice(app.indexOf('function landingParams(){'), app.indexOf('function clearLandingParams(){'));
  for (const [hash, search, expected] of [
    ['#invite=secret-code', '', '/'],
    ['#/pair=secret-code', '', '/'],
    ['#/tasks?pair=secret-code', '', '/'],
    ['#/tasks', '?invite=secret-code', '/'],
    ['#/tasks/9b0995d0-7247-4272-9f4d-0f030e0c9092', '', '/#/tasks/9b0995d0-7247-4272-9f4d-0f030e0c9092'],
    ['#/tasks/v5%3Atask%3Aworkspace%3Aid1234', '', '/#/tasks/v5%3Atask%3Aworkspace%3Aid1234'],
    ['#/calendar?view=week', '', '/#/calendar?view=week'],
  ]) {
    let written;
    vm.runInNewContext(source + '\nlandingParams();', {
      LANDING: null, URLSearchParams, location: {hash, search, pathname: '/'},
      history: {replaceState(_state, _title, url) { written = url; }},
    });
    assert.equal(written, expected, 'token clearing / safe route retention: ' + hash);
  }
  assert.ok(app.includes('authDialogLocked'), 'auth dialog lock exists');
  assert.ok(app.includes('if(authDialogLocked&&!force)return;'), 'close blocked while locked');
  assert.ok(app.includes("resetInMemorySession();\n      setSync('نشست منقضی شده"), 'syncNow 401 resets session');
  assert.ok(app.includes('resetInMemorySession();render();showAuth(true,true)'), 'pullState 401 resets session');
  const sw = fs.readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('url.origin + url.pathname'), 'SW cache key is clean pathname');
  assert.ok(!sw.includes('c.put(e.request'), 'SW does not cache query-bearing request');
});

test('SEC6: PUT /schedule rate-limited; expired cleanup without VAPID', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {SCHEDULE_RATE_LIMIT: '3'});
  try {
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      keys: {p256dh: 'A'.repeat(87), auth: 'B'.repeat(22)},
    };
    const cred = '12345678-1234-1234-1234-12345678901212345678-1234-1234-1234-123456789012';
    let last;
    for (let i = 0; i < 5; i++) {
      last = await req(srv.baseUrl, '/schedule', {
        method: 'PUT',
        headers: {Authorization: `Bearer ${cred}`},
        body: {subscription, times: [Date.now() + 3600_000]},
      });
    }
    assert.equal(last.status, 429, JSON.stringify(last.data));

    // Expired rows cleaned by scheduler dispatch even with no VAPID.
    db.prepare(
      'INSERT INTO personal_reminders (token_hash, subscription_json, schedule_json, expires_at, diagnostic_json) VALUES (?, ?, ?, ?, NULL)'
    ).run('expired-hash', JSON.stringify(subscription), '[]', Date.now() - 1000);
    const scheduler = startScheduler(db, {}, {interval: 60_000});
    await scheduler.dispatch();
    scheduler.stop();
    assert.ok(!db.prepare('SELECT token_hash FROM personal_reminders WHERE token_hash = ?').get('expired-hash'),
      'expired row cleaned without VAPID');
  } finally {
    await srv.close();
    db.close();
  }
});

test('INVITE-INFO: valid/invalid/revoked/expired + rate limit, does not consume', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'ابوالفضل');
    const wsId = await sharedWs(srv, owner, 'تیم محصول');
    const inv = await invite(srv, owner, wsId);
    const info = await req(srv.baseUrl, '/workspace/invitations/info', {
      method: 'POST', body: {token: inv.token},
    });
    assert.equal(info.status, 200, JSON.stringify(info.data));
    assert.equal(info.data.workspaceName, 'تیم محصول');
    assert.equal(info.data.inviterName, 'ابوالفضل');
    assert.ok(info.data.expiresAt > Date.now());
    // Info does not consume: redeem still works afterwards.
    const bad = await req(srv.baseUrl, '/workspace/invitations/info', {
      method: 'POST', body: {token: 'deadbeef'.repeat(6)},
    });
    assert.equal(bad.status, 404);
    // Revoked -> generic 404.
    const inv2 = await invite(srv, owner, wsId);
    const list = await req(srv.baseUrl, `/workspace/invitations?workspaceId=${wsId}`, {
      cookie: owner.cookie, csrfToken: owner.csrf,
    });
    const target = list.data.invitations.find(i => i.id === inv2.invitation.id);
    assert.ok(target);
    assert.equal((await req(srv.baseUrl, `/workspace/invitations/${target.id}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    })).status, 200);
    assert.equal((await req(srv.baseUrl, '/workspace/invitations/info', {
      method: 'POST', body: {token: inv2.token},
    })).status, 404);
    // Expired -> generic 404.
    const inv3 = await invite(srv, owner, wsId);
    db.prepare('UPDATE workspace_invitations SET expires_at = ? WHERE id = ?')
      .run(Date.now() - 1000, inv3.invitation.id);
    assert.equal((await req(srv.baseUrl, '/workspace/invitations/info', {
      method: 'POST', body: {token: inv3.token},
    })).status, 404);
    // Original invitation still redeemable after info calls.
    assert.equal((await redeem(srv, inv.token, 'سارا')).status, 201);
  } finally {
    await srv.close();
    db.close();
  }

  const db2 = openDatabase(':memory:');
  const srv2 = await startTestServer(db2, {INVITE_RATE_LIMIT: '3'});
  try {
    let last;
    for (let i = 0; i < 5; i++) {
      last = await req(srv2.baseUrl, '/workspace/invitations/info', {
        method: 'POST', body: {token: 'x'.repeat(48)},
      });
    }
    assert.equal(last.status, 429);
  } finally {
    await srv2.close();
    db2.close();
  }
});

test('DIRECT-ASSIGN: member assignment with no team; non-member rejected', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const wsId = await sharedWs(srv, owner);
    const inv = await invite(srv, owner, wsId);
    const memberRes = await redeem(srv, inv.token, 'سارا');
    assert.equal(memberRes.status, 201);
    const member = {
      cookie: memberRes.setCookie.split(';')[0],
      csrf: memberRes.data.csrfToken,
    };
    // No teams exist in this workspace; direct assignment must work.
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار مستقیم', ws: wsId, teamId: null, assignee: 'سارا'},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.task.teamId, null);
    assert.equal(created.data.task.assignee, 'سارا');
    // Member sees it in inbox.
    const inbox = await req(srv.baseUrl, '/api/v5/tasks?scope=inbox', {cookie: member.cookie});
    assert.equal(inbox.status, 200);
    assert.ok(inbox.data.tasks.some(t => t.title === 'کار مستقیم'));
    // Non-member assignee name is rejected in a shared workspace.
    const bad = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار بد', ws: wsId, teamId: null, assignee: 'غریبه'},
    });
    assert.equal(bad.status, 400);
    // Whole-team assignment without a team is rejected.
    const badTeam = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار تیمی بد', ws: wsId, teamId: null, assignee: 'team'},
    });
    assert.equal(badTeam.status, 400);
  } finally {
    await srv.close();
    db.close();
  }
});
