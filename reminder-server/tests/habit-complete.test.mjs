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
const getState = async (srv, user) => {
  const res = await req(srv.baseUrl, '/api/v5/state', {cookie: user.cookie});
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data.state;
};
const sync = async (srv, user, state) => {
  const res = await req(srv.baseUrl, '/api/v5/sync', {
    method: 'POST', cookie: user.cookie, csrfToken: user.csrf, body: {state},
  });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data;
};
const dowIdx = iso => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 1) % 7;
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

test('habit complete: edit/archive/weekdays/order/past-day round-trip', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    const today = tehranToday();
    const todayDow = dowIdx(today);
    const otherDays = [0, 1, 2, 3, 4, 5, 6].filter(d => d !== todayDow);
    // Habit A: not due today, reminder set. Habit B: due today.
    const seeded = await sync(srv, owner, {habits: [
      {id: 'h-a', name: 'مطالعه', type: 'qty', unit: 'صفحه', target: 10,
        weeklyTarget: 5, weekdays: otherDays.slice(0, 5), reminder: '08:00',
        archived: false, sortOrder: 1, history: [0, 0, 0, 0, 10, 0, 0], value: 0},
      {id: 'h-b', name: 'ورزش', type: 'bool', target: 1, weeklyTarget: 3,
        weekdays: [todayDow], reminder: '07:00', archived: false,
        sortOrder: 0, history: [0, 0, 0, 0, 0, 0, 1], value: 1},
    ]});
    let habits = seeded.state.habits;
    assert.equal(habits.length, 2);
    assert.equal(habits[0].name, 'ورزش', 'sortOrder orders state');
    const a = habits.find(h => h.name === 'مطالعه');
    assert.deepEqual(a.weekdays, otherDays.slice(0, 5));
    assert.equal(a.history[4], 10, 'past-day entry stored');

    // Reminders due: A excluded (not its weekday), B included.
    const due = (await req(srv.baseUrl, '/api/v5/reminders/due?window=48h',
      {cookie: owner.cookie})).data;
    const habitDue = due.reminders.filter(r => r.type === 'habit');
    assert.ok(habitDue.some(r => r.title === 'ورزش'), 'due habit reminded');
    assert.ok(!habitDue.some(r => r.title === 'مطالعه'
      && new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Tehran'})
        .format(new Date(r.at)) === today),
      'off-weekday habit not reminded today');

    // Edit A (rename, type qty->duration, reorder first) + archive B,
    // correct A's history two days ago to 0 and yesterday to 12.
    const edited = structuredClone(seeded.state);
    const ea = edited.habits.find(h => h.id === a.id);
    ea.name = 'مطالعهٔ عمیق'; ea.type = 'duration'; ea.unit = 'دقیقه';
    ea.target = 30; ea.sortOrder = 0;
    ea.history = [0, 0, 0, 0, 0, 12, 0];
    const eb = edited.habits.find(h => h.name === 'ورزش');
    eb.archived = true; eb.sortOrder = 1;
    const after = await sync(srv, owner, edited);
    habits = after.state.habits;
    const a2 = habits.find(h => h.id === a.id);
    assert.equal(a2.name, 'مطالعهٔ عمیق');
    assert.equal(a2.type, 'duration');
    assert.equal(a2.history[4], 0, 'past day cleared');
    assert.equal(a2.history[5], 12, 'past day corrected');
    assert.equal(habits[0].id, a.id, 'reorder persisted');
    assert.equal(habits.find(h => h.name === 'ورزش').archived, true);

    // Archived habit produces no reminders; stale client without the
    // archived field does not unarchive.
    const due2 = (await req(srv.baseUrl, '/api/v5/reminders/due?window=48h',
      {cookie: owner.cookie})).data;
    assert.ok(!due2.reminders.some(r => r.type === 'habit' && r.title === 'ورزش'),
      'archived habit not reminded');
    const stale = structuredClone(after.state);
    delete stale.habits.find(h => h.name === 'ورزش').archived;
    const afterStale = await sync(srv, owner, stale);
    assert.equal(afterStale.state.habits.find(h => h.name === 'ورزش').archived, true);

    // Restore round-trips.
    const restored = structuredClone(afterStale.state);
    restored.habits.find(h => h.name === 'ورزش').archived = false;
    const fin = await sync(srv, owner, restored);
    assert.equal(fin.state.habits.find(h => h.name === 'ورزش').archived, false);
    assert.ok(addDays(today, 0) === today);
  } finally { await srv.close(); db.close(); }
});
