// Honesty wave backend: habit reminder weekdays, task reminder
// follows planned-date change, project/team creatorId projections,
// site-owner recovery-code issue (return path), backup status.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {startScheduler} from '../src/reminders/scheduler.js';

const BOOT_SECRET = 'test-bootstrap-secret-0123456789';
const VAPID = {
  VAPID_PUBLIC_KEY: 'B' + 'A'.repeat(86),
  VAPID_PRIVATE_KEY: 'C'.repeat(43),
  VAPID_SUBJECT: 'mailto:owner@example.com',
};
const pushSub = name => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
  keys: {p256dh: 'A'.repeat(87), auth: 'B'.repeat(22)},
});

function startTestServer(db, extraConfig = {}) {
  const config = loadConfig({
    APP_ORIGIN: 'http://localhost:8080',
    WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
    SSE_HEARTBEAT_MS: '50',
    ...VAPID,
    ...extraConfig,
  });
  const server = http.createServer(createApp({db, config}));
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
const cookieOf = r => r.setCookie.split(';')[0];

async function bootstrap(srv) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName: 'مالک', deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {id: boot.data.user.id, cookie: cookieOf(boot), csrf: boot.data.csrfToken};
}

test('honesty: habit reminder respects selected weekdays', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    await req(srv.baseUrl, '/api/v5/notifications/subscription', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {subscription: pushSub('owner-phone')},
    });
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date(Date.now() - 30 * 60_000));
    // Today in Tehran, Saturday-first index; pick a weekday that is NOT today.
    const tehranToday = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    const todayIdx = (new Date(`${tehranToday}T00:00:00Z`).getUTCDay() + 1) % 7;
    const offDay = (todayIdx + 1) % 7;
    const mk = (name, weekdays) => req(srv.baseUrl, '/api/v5/habits', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name, type: 'bool', target: 1, reminder: time, weekdays},
    });
    const off = await mk('روز خاموش', [offDay]);
    assert.equal(off.status, 201, JSON.stringify(off.data));
    const on = await mk('روز روشن', [todayIdx]);
    assert.equal(on.status, 201, JSON.stringify(on.data));
    db.prepare('UPDATE habits SET created_at = ?').run(Date.now() - 24 * 60 * 60_000);

    const sent = [];
    const scheduler = startScheduler(db, srv.config, {
      interval: 60_000,
      send: async (sub, payload) => { sent.push({endpoint: sub.endpoint, payload}); },
    });
    try { await scheduler.dispatch(); } finally { scheduler.stop(); }
    const habitTitles = sent.filter(s => s.payload.kind === 'habit').map(s => s.payload.title);
    assert.deepEqual(habitTitles, ['روز روشن'],
      'off-weekday habit must not be reminded');
  } finally {
    await srv.close();
    db.close();
  }
});

test('honesty: task reminder follows planned-date change in sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const state = await req(srv.baseUrl, '/api/v5/state',
      {cookie: owner.cookie, csrfToken: owner.csrf});
    const personal = state.data.state.workspaces.find(w => !w.shared);
    const sync = tasks => req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {
        workspaces: state.data.state.workspaces,
        projects: [], blocks: [], habits: [], tasks,
      }},
    });
    const base = {
      id: 'rem-task', title: 'کار یادآوردار', ws: personal.id,
      planned: '2026-12-25', reminder: '09:00',
      reminderAt: '2026-12-25T09:00:00+03:30',
    };
    const s1 = await sync([base]);
    assert.equal(s1.status, 200, JSON.stringify(s1.data));
    let plan = db.prepare('SELECT planned_date, reminder_at FROM private_plans').get();
    assert.equal(plan.reminder_at, '2026-12-25T09:00:00+03:30');

    // Quick-action style move: planned changes, reminder time untouched,
    // stale reminderAt twin still carries the old date.
    const s2 = await sync([{...base, planned: '2027-01-01'}]);
    assert.equal(s2.status, 200, JSON.stringify(s2.data));
    plan = db.prepare('SELECT planned_date, reminder_at FROM private_plans').get();
    assert.equal(plan.planned_date, '2027-01-01');
    assert.equal(plan.reminder_at, '2027-01-01T09:00:00+03:30',
      'reminder must follow the task to its new day');
  } finally {
    await srv.close();
    db.close();
  }
});

test('honesty: project/team projections carry creatorId', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const ws = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'فضای مشترک', color: '#B79CFF'},
    });
    assert.equal(ws.status, 201, JSON.stringify(ws.data));
    const wsId = ws.data.workspace.id;
    const team = await req(srv.baseUrl, `/api/v5/workspaces/${wsId}/teams`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'تیم', members: [owner.id]},
    });
    assert.equal(team.status, 201, JSON.stringify(team.data));
    const sync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {
        workspaces: [{id: wsId, name: 'فضای مشترک', shared: true, teams: []}],
        projects: [{id: 'p1', name: 'پروژه', ws: wsId}],
        blocks: [], habits: [], tasks: [],
      }},
    });
    assert.equal(sync.status, 200, JSON.stringify(sync.data));
    const state = await req(srv.baseUrl, '/api/v5/state',
      {cookie: owner.cookie, csrfToken: owner.csrf});
    const proj = state.data.state.projects.find(p => p.name === 'پروژه');
    assert.equal(proj.creatorId, owner.id);
    const room = state.data.state.workspaces.find(w => w.id === wsId);
    assert.equal(room.teams[0].creatorId, owner.id);
  } finally {
    await srv.close();
    db.close();
  }
});

test('honesty: re-enabled account without recovery code gets owner-issued code', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const inv = await req(srv.baseUrl, '/site/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(inv.status, 201, JSON.stringify(inv.data));
    const join = await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST',
      body: {token: inv.data.token, displayName: 'سارا', deviceName: 'گوشی'},
    });
    assert.equal(join.status, 201, JSON.stringify(join.data));
    const sara = {id: join.data.user.id, cookie: cookieOf(join), csrf: join.data.csrfToken};

    // Sara never made a recovery code; owner sees that, disables, enables.
    let users = await req(srv.baseUrl, '/site/users',
      {cookie: owner.cookie, csrfToken: owner.csrf});
    const row = users.data.users.find(u => u.id === sara.id);
    assert.equal(row.hasRecoveryCode, false);
    // Regular user cannot issue codes.
    const forbidden = await req(srv.baseUrl, `/site/users/${owner.id}/recovery-code`, {
      method: 'POST', cookie: sara.cookie, csrfToken: sara.csrf, body: {},
    });
    assert.equal(forbidden.status, 403);
    const dis = await req(srv.baseUrl, `/site/users/${sara.id}/disable`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(dis.status, 200, JSON.stringify(dis.data));
    // Issuing while disabled is refused.
    const early = await req(srv.baseUrl, `/site/users/${sara.id}/recovery-code`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(early.status, 409);
    const en = await req(srv.baseUrl, `/site/users/${sara.id}/enable`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(en.status, 200, JSON.stringify(en.data));
    // Owner issues; Sara redeems and is back in.
    const issued = await req(srv.baseUrl, `/site/users/${sara.id}/recovery-code`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(issued.status, 200, JSON.stringify(issued.data));
    assert.match(issued.data.recoveryCode, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/);
    const back = await req(srv.baseUrl, '/auth/recover', {
      method: 'POST', body: {code: issued.data.recoveryCode, deviceName: 'گوشی تازه'},
    });
    assert.equal(back.status, 201, JSON.stringify(back.data));
    assert.equal(back.data.user.id, sara.id);
    users = await req(srv.baseUrl, '/site/users',
      {cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(users.data.users.find(u => u.id === sara.id).hasRecoveryCode, true);
  } finally {
    await srv.close();
    db.close();
  }
});

test('honesty: backup status in /ready and site-owner endpoint', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-backup-status-'));
  const statusPath = path.join(dir, 'status.json');
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {BACKUP_STATUS_PATH: statusPath});
  try {
    const owner = await bootstrap(srv);
    // No status file yet: unknown, readiness still ok.
    let ready = await req(srv.baseUrl, '/ready');
    assert.equal(ready.status, 200);
    assert.deepEqual(ready.data.backup, {status: 'unknown'});
    // Fresh success.
    const now = Date.now();
    fs.writeFileSync(statusPath, JSON.stringify(
      {ok: true, lastRunAt: now, lastSuccessAt: now, error: null}));
    ready = await req(srv.baseUrl, '/ready');
    assert.deepEqual(ready.data.backup, {status: 'ok'});
    const site = await req(srv.baseUrl, '/site/backup-status',
      {cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(site.status, 200, JSON.stringify(site.data));
    assert.equal(site.data.backup.lastSuccessAt, now);
    // Failed + stale is visible, readiness unaffected.
    const old = now - 72 * 60 * 60 * 1000;
    fs.writeFileSync(statusPath, JSON.stringify(
      {ok: false, lastRunAt: now, lastSuccessAt: old, error: 'backup failed (exit 1)'}));
    ready = await req(srv.baseUrl, '/ready');
    assert.equal(ready.status, 200);
    // Public /ready is coarse only: no error text, no timestamps.
    assert.deepEqual(ready.data.backup, {status: 'stale'});
    const site2 = await req(srv.baseUrl, '/site/backup-status',
      {cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(site2.data.backup.ok, false);
    assert.equal(site2.data.backup.stale, true);
    assert.match(site2.data.backup.error, /backup failed/);
  } finally {
    await srv.close();
    db.close();
    fs.rmSync(dir, {recursive: true, force: true});
  }
});
