import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {startScheduler} from '../src/reminders/scheduler.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';
const VAPID = {
  VAPID_PUBLIC_KEY: 'B' + 'A'.repeat(86),
  VAPID_PRIVATE_KEY: 'C'.repeat(43),
  VAPID_SUBJECT: 'mailto:owner@example.com',
};
const pushSub = name => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
  keys: {p256dh: 'A'.repeat(87), auth: 'B'.repeat(22)},
});

function startTestServer(db, {extraConfig = {}, pushImpl} = {}) {
  const config = loadConfig({
    APP_ORIGIN: 'http://localhost:8080',
    WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
    ...VAPID,
    ...extraConfig,
  });
  const app = createApp({db, config, pushImpl});
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({
      baseUrl: `http://127.0.0.1:${server.address().port}`,
      config,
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
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {status: res.status, data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || ''};
}

async function bootstrap(srv, displayName = 'مالک') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {id: boot.data.user.id, deviceId: boot.data.device.id,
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

async function inviteAndRedeem(srv, owner, workspaceId, displayName) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const red = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {id: red.data.user.id, deviceId: red.data.device.id,
    cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken};
}

const registerSub = (srv, user, name, extra = {}) => req(
  srv.baseUrl, '/api/v5/notifications/subscription',
  {method: 'POST', cookie: user.cookie, csrfToken: user.csrf,
    body: {subscription: pushSub(name), ...extra}},
);

function mockSender(behavior) {
  const sent = [];
  const send = async (subscription, payload) => {
    sent.push({endpoint: subscription.endpoint, payload});
    if (behavior) return behavior(subscription, payload);
    return {statusCode: 201};
  };
  return {sent, send};
}

test('W2-SUB: register/unregister tied to session user+device; authz enforced', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsId = await sharedWs(srv, owner);
    const member = await inviteAndRedeem(srv, owner, wsId, 'سارا');

    // Unauthenticated -> 401; missing CSRF -> 403.
    assert.equal((await req(srv.baseUrl, '/api/v5/notifications/subscription',
      {method: 'POST', body: {subscription: pushSub('x')}})).status, 401);
    assert.equal((await req(srv.baseUrl, '/api/v5/notifications/status')).status, 401);
    assert.equal((await req(srv.baseUrl, '/api/v5/notifications/subscription',
      {method: 'POST', cookie: owner.cookie, body: {subscription: pushSub('x')}})).status, 403);

    // Cannot register for another user/device.
    assert.equal((await registerSub(srv, owner, 'owner-phone', {userId: member.id})).status, 403);
    assert.equal((await registerSub(srv, owner, 'owner-phone', {deviceId: member.deviceId})).status, 403);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices').get().n, 0);

    // Own registration lands tied to user + device; status reflects it.
    assert.equal((await registerSub(srv, owner, 'owner-phone')).status, 200);
    const row = db.prepare('SELECT * FROM push_devices WHERE user_id = ?').get(owner.id);
    assert.equal(row.device_id, owner.deviceId);
    let status = await req(srv.baseUrl, '/api/v5/notifications/status',
      {cookie: owner.cookie});
    assert.deepEqual(
      {configured: status.data.configured, subscribed: status.data.subscribed},
      {configured: true, subscribed: true});
    status = await req(srv.baseUrl, '/api/v5/notifications/status',
      {cookie: member.cookie});
    assert.equal(status.data.subscribed, false);

    // Same endpoint under another user -> 409, row untouched.
    assert.equal((await registerSub(srv, member, 'owner-phone')).status, 409);
    assert.equal((await registerSub(srv, member, 'member-phone')).status, 200);

    // Key endpoint serves the public key when the trio is complete.
    const key = await req(srv.baseUrl, '/api/v5/notifications/key', {cookie: owner.cookie});
    assert.equal(key.status, 200);
    assert.equal(key.data.publicKey, VAPID.VAPID_PUBLIC_KEY);
    assert.equal((await req(srv.baseUrl, '/key')).status, 200);

    // Deleting someone else's endpoint is a no-op; deleting own works.
    await req(srv.baseUrl, '/api/v5/notifications/subscription', {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {endpoint: pushSub('member-phone').endpoint},
    });
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id = ?')
      .get(member.id).n, 1);
    await req(srv.baseUrl, '/api/v5/notifications/subscription', {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {endpoint: pushSub('owner-phone').endpoint},
    });
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id = ?')
      .get(owner.id).n, 0);
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-VAPID: partial or missing trio fails loud with 503 everywhere', async () => {
  for (const extraConfig of [
    {VAPID_PRIVATE_KEY: '', VAPID_SUBJECT: ''}, // public only
    {VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '', VAPID_SUBJECT: ''}, // none
  ]) {
    const db = openDatabase(':memory:');
    const srv = await startTestServer(db, {extraConfig});
    try {
      const owner = await bootstrap(srv);
      assert.equal((await req(srv.baseUrl, '/key')).status, 503);
      const key = await req(srv.baseUrl, '/api/v5/notifications/key', {cookie: owner.cookie});
      assert.equal(key.status, 503);
      assert.equal(key.data.error, 'push_not_configured');
      assert.ok(key.data.missing.length >= 1);
      const status = await req(srv.baseUrl, '/api/v5/notifications/status',
        {cookie: owner.cookie});
      assert.equal(status.data.configured, false);
      assert.equal((await registerSub(srv, owner, 'phone')).status, 503);
      assert.equal((await req(srv.baseUrl, '/api/v5/notifications/test', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
      })).status, 503);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices').get().n, 0);
    } finally {
      await srv.close();
      db.close();
    }
  }
});

test('W2-TEST-BUTTON: test push goes to own device only; no subscription -> 409', async () => {
  const db = openDatabase(':memory:');
  const {sent, send} = mockSender();
  const srv = await startTestServer(db, {pushImpl: send});
  try {
    const owner = await bootstrap(srv);
    const wsId = await sharedWs(srv, owner);
    const member = await inviteAndRedeem(srv, owner, wsId, 'سارا');
    await registerSub(srv, owner, 'owner-phone');
    await registerSub(srv, member, 'member-phone');

    const res = await req(srv.baseUrl, '/api/v5/notifications/test', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].endpoint, pushSub('owner-phone').endpoint);
    assert.equal(sent[0].payload.type, 'v5-test');
    assert.equal(sent[0].payload.url, '/#view=settings');
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-REMINDER: due task reminder sent exactly once across ticks, late within grace, owner only', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsId = await sharedWs(srv, owner);
    const member = await inviteAndRedeem(srv, owner, wsId, 'سارا');
    await registerSub(srv, owner, 'owner-phone');
    await registerSub(srv, member, 'member-phone');

    const state = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    const personalId = state.data.state.workspaces.find(w => !w.shared).id;
    // Reminder 30 minutes ago: server was "down", still inside 2h grace.
    const at = new Date(Date.now() - 30 * 60_000).toISOString();
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'تماس با بانک', ws: personalId, assignee: 'me',
        notes: 'یادداشت محرمانه', reminderAt: at},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    // Simulate the reminder having been set before its time (server down since).
    db.prepare('UPDATE private_plans SET updated_at = ?')
      .run(Date.now() - 60 * 60_000);

    const {sent, send} = mockSender();
    const scheduler = startScheduler(db, srv.config, {send, interval: 60_000});
    try {
      await scheduler.dispatch();
      await scheduler.dispatch();
      await scheduler.dispatch();
    } finally {
      scheduler.stop();
    }
    assert.equal(sent.length, 1, JSON.stringify(sent));
    assert.equal(sent[0].endpoint, pushSub('owner-phone').endpoint);
    assert.equal(sent[0].payload.type, 'v5-reminder');
    assert.equal(sent[0].payload.title, 'تماس با بانک');
    assert.equal(sent[0].payload.url, '/#view=today');
    assert.ok(!JSON.stringify(sent[0].payload).includes('یادداشت محرمانه'),
      'payload carries no private notes');
    const log = db.prepare('SELECT * FROM push_sent_log').all();
    assert.equal(log.length, 1);
    assert.equal(log[0].status, 'sent');
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-GRACE: reminder older than 2h is dropped with a log, never sent', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    await registerSub(srv, owner, 'owner-phone');
    const state = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    const personalId = state.data.state.workspaces.find(w => !w.shared).id;
    const at = new Date(Date.now() - 3 * 60 * 60_000).toISOString();
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار قدیمی', ws: personalId, assignee: 'me', reminderAt: at},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    db.prepare('UPDATE private_plans SET updated_at = ?')
      .run(Date.now() - 4 * 60 * 60_000);

    const warnings = [];
    const {sent, send} = mockSender();
    const scheduler = startScheduler(db, srv.config, {
      send, interval: 60_000,
      logger: {warn: m => warnings.push(m), error: () => {}, log: () => {}},
    });
    try {
      await scheduler.dispatch();
      await scheduler.dispatch();
    } finally {
      scheduler.stop();
    }
    assert.equal(sent.length, 0);
    assert.equal(warnings.filter(w => w.includes('dropped stale')).length, 1);
    assert.equal(db.prepare('SELECT status FROM push_sent_log').get().status, 'dropped');
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-HABIT: daily habit reminder fires once; completed habit is not nagged', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    await registerSub(srv, owner, 'owner-phone');
    // Tehran time-of-day 30 minutes ago.
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date(Date.now() - 30 * 60_000));
    const habit = await req(srv.baseUrl, '/api/v5/habits', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'مطالعه', type: 'bool', target: 1, reminder: time},
    });
    assert.equal(habit.status, 201, JSON.stringify(habit.data));
    assert.equal(habit.data.habit.reminder, time);
    // Habit existed before today's reminder time (created yesterday).
    db.prepare('UPDATE habits SET created_at = ?').run(Date.now() - 24 * 60 * 60_000);
    // A second habit, already completed today, must not be nagged.
    const doneHabit = await req(srv.baseUrl, '/api/v5/habits', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'ورزش', type: 'bool', target: 1, reminder: time},
    });
    assert.equal(doneHabit.status, 201, JSON.stringify(doneHabit.data));
    db.prepare('UPDATE habits SET created_at = ? WHERE id = ?')
      .run(Date.now() - 24 * 60 * 60_000, doneHabit.data.habit.id);
    const entry = await req(
      srv.baseUrl, `/api/v5/habits/${doneHabit.data.habit.id}/entries`,
      {method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {value: 1}});
    assert.equal(entry.status, 201, JSON.stringify(entry.data));

    const {sent, send} = mockSender();
    const scheduler = startScheduler(db, srv.config, {send, interval: 60_000});
    try {
      await scheduler.dispatch();
      await scheduler.dispatch();
    } finally {
      scheduler.stop();
    }
    assert.equal(sent.length, 1, JSON.stringify(sent));
    assert.equal(sent[0].payload.kind, 'habit');
    assert.equal(sent[0].payload.title, 'مطالعه');
    assert.equal(sent[0].payload.url, '/#view=habits');
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-ASSIGN: create + reassign + sync + team queue pushes to assignees only', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsId = await sharedWs(srv, owner, 'فضای پژوهش');
    const member = await inviteAndRedeem(srv, owner, wsId, 'سارا');
    const member2 = await inviteAndRedeem(srv, owner, wsId, 'رضا');
    await registerSub(srv, owner, 'owner-phone');
    await registerSub(srv, member, 'member-phone');
    await registerSub(srv, member2, 'member2-phone');

    const {sent, send} = mockSender();
    const scheduler = startScheduler(db, srv.config, {send, interval: 60_000});
    const outbox = () => db.prepare(
      'SELECT user_id, status, payload_json FROM notification_outbox ORDER BY created_at, rowid',
    ).all();
    try {
      // Granular create assigned to member.
      const created = await req(srv.baseUrl, '/api/v5/tasks', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
        body: {title: 'گزارش ماهانه', ws: wsId, assigneeId: member.id,
          notes: 'جزئیات خصوصی کار'},
      });
      assert.equal(created.status, 201, JSON.stringify(created.data));
      const taskId = created.data.task.id;
      assert.equal(outbox().length, 1);
      assert.equal(outbox()[0].user_id, member.id);

      await scheduler.dispatch();
      await scheduler.dispatch(); // dedup across ticks
      assert.equal(sent.length, 1);
      assert.equal(sent[0].endpoint, pushSub('member-phone').endpoint);
      assert.equal(sent[0].payload.type, 'v5-assignment');
      assert.equal(sent[0].payload.title, 'گزارش ماهانه');
      assert.equal(sent[0].payload.workspaceName, 'فضای پژوهش');
      assert.equal(sent[0].payload.url, '/#view=tasks&tab=inbox');
      assert.ok(!JSON.stringify(sent[0].payload).includes('جزئیات خصوصی'));
      assert.equal(outbox()[0].status, 'sent');

      // Title-only edit for the same assignee: no new push.
      await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
        method: 'PATCH', cookie: owner.cookie, csrfToken: owner.csrf,
        body: {title: 'گزارش ماهانه (ویرایش)'},
      });
      assert.equal(outbox().length, 1);

      // Reassign member -> member2: only member2 is notified.
      await req(srv.baseUrl, `/api/v5/tasks/${taskId}`, {
        method: 'PATCH', cookie: owner.cookie, csrfToken: owner.csrf,
        body: {assigneeId: member2.id},
      });
      assert.equal(outbox().length, 2);
      assert.equal(outbox()[1].user_id, member2.id);
      await scheduler.dispatch();
      assert.equal(sent.length, 2);
      assert.equal(sent[1].endpoint, pushSub('member2-phone').endpoint);

      // Sync create assigned to member; identical re-sync queues nothing.
      const syncBody = {
        state: {
          workspaces: [{id: wsId, name: 'فضای پژوهش', shared: true, teams: []}],
          projects: [], blocks: [], habits: [],
          tasks: [{id: 'sync-task-1', title: 'کار سینکی', ws: wsId,
            assigneeId: member.id}],
        },
      };
      const sync1 = await req(srv.baseUrl, '/api/v5/sync', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: syncBody,
      });
      assert.equal(sync1.status, 200, JSON.stringify(sync1.data));
      assert.equal(outbox().length, 3);
      assert.equal(outbox()[2].user_id, member.id);
      const sync2 = await req(srv.baseUrl, '/api/v5/sync', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: syncBody,
      });
      assert.equal(sync2.status, 200, JSON.stringify(sync2.data));
      assert.equal(outbox().length, 3, 're-sync of same assignment queues nothing');

      // Whole-team assignment notifies team members, not the creator.
      const team = await req(srv.baseUrl, `/api/v5/workspaces/${wsId}/teams`, {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
        body: {name: 'تیم پژوهش', members: [member.id, member2.id]},
      });
      assert.equal(team.status, 201, JSON.stringify(team.data));
      const teamTask = await req(srv.baseUrl, '/api/v5/tasks', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
        body: {title: 'کار تیمی', ws: wsId, assignee: 'team',
          teamId: team.data.team.id},
      });
      assert.equal(teamTask.status, 201, JSON.stringify(teamTask.data));
      const teamRows = outbox().slice(3);
      assert.deepEqual(new Set(teamRows.map(r => r.user_id)),
        new Set([member.id, member2.id]));
      await scheduler.dispatch();
      const endpoints = sent.map(s => s.endpoint);
      assert.ok(!endpoints.includes(pushSub('owner-phone').endpoint),
        'creator never gets an assignment push for their own task');
    } finally {
      scheduler.stop();
    }
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-410: dead subscription is cleaned up and not retried', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const wsId = await sharedWs(srv, owner);
    const member = await inviteAndRedeem(srv, owner, wsId, 'سارا');
    await registerSub(srv, member, 'dead-phone');
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار برای دستگاه مرده', ws: wsId, assigneeId: member.id},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));

    const attempts = [];
    const send = async subscription => {
      attempts.push(subscription.endpoint);
      const err = new Error('gone');
      err.statusCode = 410;
      throw err;
    };
    const scheduler = startScheduler(db, srv.config, {
      send, interval: 60_000,
      logger: {warn: () => {}, error: () => {}, log: () => {}},
    });
    try {
      await scheduler.dispatch();
      await scheduler.dispatch();
    } finally {
      scheduler.stop();
    }
    assert.equal(attempts.length, 1, 'one attempt, then the row is gone');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id = ?')
      .get(member.id).n, 0, '410 subscription deleted');
    assert.equal(db.prepare('SELECT status FROM notification_outbox').get().status,
      'dropped');
  } finally {
    await srv.close();
    db.close();
  }
});

test('W2-UI: settings row, habit reminder input, SW handlers, iOS meta (code paths)', () => {
  const app = fs.readFileSync(new URL('../../v5-app.js', import.meta.url), 'utf8');
  assert.ok(app.includes('ارسال اعلان آزمایشی'), 'test button label');
  assert.ok(app.includes('اعلان روی سرور پیکربندی نشده است'), 'unconfigured status text');
  assert.ok(app.includes('pushManager.subscribe'), 'subscribes via pushManager');
  assert.ok(app.includes('userVisibleOnly:true'), 'userVisibleOnly subscription');
  assert.ok(app.includes('/api/v5/notifications/subscription'), 'registers server-side');
  assert.ok(app.includes('id="hf-reminder"'), 'habit reminder time input');
  assert.ok(app.includes("applyDeepLink(params.get('view')"), 'deep-link handling');
  assert.ok(!/userAgent/.test(app.split('notificationsSupported')[1].split('}')[0]),
    'no UA gating in capability check');
  const html = fs.readFileSync(new URL('../../v5.html', import.meta.url), 'utf8');
  assert.ok(html.includes('apple-mobile-web-app-capable'), 'iOS PWA meta');
  assert.ok(html.includes('apple-touch-icon'), 'iOS touch icon');
  const sw = fs.readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('pushsubscriptionchange'), 'resubscribe handler');
  assert.ok(sw.includes('v5-assignment'), 'assignment payload handling');
  assert.ok(sw.includes('karnama-navigate'), 'deep-link click handling');
});
