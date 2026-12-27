// Wave 2 part 5: Google Calendar honesty + APP_ORIGIN robustness.
// V5 blocks sync one-way to a dedicated calendar (fake Google API):
// connect creates events, re-sync/reconnect creates no duplicates,
// edits patch, deletions propagate. Malformed APP_ORIGIN never crashes
// startup and disables calendar with a clear configError.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig, normalizeAppOrigin} from '../src/config.js';
import {v5BlockRecurrenceRule} from '../src/calendar.js';

const BOOT_SECRET = 'wave2-gcal-bootstrap-secret-0123456789';
const GOOGLE_ENV = {
  GOOGLE_CLIENT_ID: 'synthetic-id',
  GOOGLE_CLIENT_SECRET: 'synthetic-secret',
  GOOGLE_STATE_SECRET: 's'.repeat(32),
  CALENDAR_ENCRYPTION_KEY: 'e'.repeat(32),
};

function fakeGoogle() {
  const events = new Map();
  const calls = [];
  let calSeq = 0;
  const fetchImpl = async (url, opts = {}) => {
    const method = opts.method || 'GET';
    calls.push({url: String(url), method});
    const respond = (data, status = 200) => Response.json(data, {status});
    if (String(url).includes('oauth2.googleapis.com/token')) {
      return respond({access_token: 'synthetic-access', refresh_token: 'synthetic-refresh', expires_in: 3600});
    }
    if (String(url).includes('oauth2/v3/userinfo')) return respond({email: 'owner@example.test'});
    if (String(url).endsWith('/calendars') && method === 'POST') {
      calSeq += 1;
      return respond({id: `cal-${calSeq}`});
    }
    if (String(url).includes('/events')) {
      const body = opts.body ? JSON.parse(opts.body) : {};
      if (method === 'POST') {
        if (events.has(body.id)) return respond({}, 409);
        events.set(body.id, body);
        return respond({id: body.id});
      }
      const id = decodeURIComponent(String(url).split('/').at(-1));
      if (method === 'PATCH') {
        if (!events.has(id)) return respond({}, 404);
        events.set(id, {...events.get(id), ...body});
        return respond({id});
      }
      if (method === 'DELETE') {
        if (!events.delete(id)) return respond({}, 404);
        return respond({});
      }
    }
    if (String(url).endsWith('/revoke')) return respond({});
    throw new Error('Unexpected provider request: ' + url);
  };
  return {events, calls, fetchImpl, calCount: () => calSeq};
}

async function startServer(t, config, fetchImpl) {
  const db = openDatabase(':memory:');
  const app = createApp({db, config, fetchImpl});
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(async () => { await new Promise(r => server.close(r)); db.close(); });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const req = async (pathName, {method = 'GET', body, cookie, csrfToken, origin} = {}) => {
    const headers = {};
    if (origin !== null) headers.Origin = origin ?? config.appOrigin;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    const res = await fetch(`${baseUrl}${pathName}`, {
      method, headers, redirect: 'manual',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return {status: res.status, data: await res.json().catch(() => ({})),
      setCookie: res.headers.get('set-cookie') || '',
      location: res.headers.get('location')};
  };
  const bootstrap = async () => {
    const boot = await req('/workspace/bootstrap', {
      method: 'POST',
      body: {displayName: 'ابوالفضل', deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
    });
    assert.equal(boot.status, 201, JSON.stringify(boot.data));
    return {id: boot.data.user.id, cookie: boot.setCookie.split(';')[0],
      csrf: boot.data.csrfToken, setCookie: boot.setCookie};
  };
  return {db, req, bootstrap};
}

test('wave2 gcal: APP_ORIGIN normalization (valid, trailing slash, malformed)', () => {
  assert.deepEqual(normalizeAppOrigin('https://karnama.example.com'),
    {origin: 'https://karnama.example.com', valid: true});
  assert.deepEqual(normalizeAppOrigin('https://karnama.example.com/'),
    {origin: 'https://karnama.example.com', valid: true});
  assert.deepEqual(normalizeAppOrigin('  http://127.0.0.1:8080///  '),
    {origin: 'http://127.0.0.1:8080', valid: true});
  assert.equal(normalizeAppOrigin('not a url').valid, false);
  assert.equal(normalizeAppOrigin('karnama.example.com').valid, false);
  assert.equal(normalizeAppOrigin('https://karnama.example.com/path').valid, false);
  assert.equal(normalizeAppOrigin('ftp://karnama.example.com').valid, false);
  assert.equal(normalizeAppOrigin('').valid, false);

  const trailing = loadConfig({APP_ORIGIN: 'https://karnama.example.com/'});
  assert.equal(trailing.appOrigin, 'https://karnama.example.com');
  assert.equal(trailing.appOriginValid, true);
  const malformed = loadConfig({APP_ORIGIN: '::bad origin::'});
  assert.equal(malformed.appOriginValid, false);
});

test('wave2 gcal: malformed APP_ORIGIN does not crash; calendar disabled with clear error', async t => {
  const config = loadConfig({
    APP_ORIGIN: '::bad origin::', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, ...GOOGLE_ENV,
  });
  assert.equal(config.appOriginValid, false);
  const google = fakeGoogle();
  const {req, bootstrap} = await startServer(t, config, google.fetchImpl);
  const health = await req('/health', {origin: null});
  assert.equal(health.status, 200, 'server starts despite malformed APP_ORIGIN');
  const owner = await bootstrap();
  const status = await req('/calendar/status', {cookie: owner.cookie});
  assert.equal(status.status, 200);
  assert.equal(status.data.configured, false);
  assert.equal(status.data.configError, 'app_origin_invalid');
  assert.equal(status.data.connected, false);
  const start = await req('/calendar/google/start', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
  });
  assert.equal(start.status, 503);
  assert.equal(start.data.configError, 'app_origin_invalid');
  const callback = await req('/calendar/google/callback?code=x&state=y', {origin: null});
  assert.equal(callback.status, 503, 'callback answers clearly instead of crashing');
});

test('wave2 gcal: missing Google config is an honest disabled state', async t => {
  const config = loadConfig({
    APP_ORIGIN: 'https://karnama.example.com', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
  });
  const {req, bootstrap} = await startServer(t, config, fakeGoogle().fetchImpl);
  const owner = await bootstrap();
  // Valid https origin keeps Secure session cookies.
  assert.match(owner.setCookie, /Secure/);
  const status = await req('/calendar/status', {cookie: owner.cookie});
  assert.equal(status.data.configured, false);
  assert.equal(status.data.configError, 'google_config_missing');
  assert.equal(status.data.connected, false);
});

test('wave2 gcal: v5 recurrence maps to RRULE', () => {
  assert.equal(v5BlockRecurrenceRule({recurrence: 'روزانه'}), 'RRULE:FREQ=DAILY');
  assert.equal(v5BlockRecurrenceRule({recurrence: 'هفتگی'}), 'RRULE:FREQ=WEEKLY');
  assert.equal(v5BlockRecurrenceRule({recurrence: 'سفارشی', weekdays_json: '[0,2]'}),
    'RRULE:FREQ=WEEKLY;BYDAY=SA,MO');
  assert.equal(v5BlockRecurrenceRule({recurrence: ''}), null);
  assert.equal(v5BlockRecurrenceRule({recurrence: 'سفارشی', weekdays_json: '[]'}), null);
});

test('wave2 gcal: own v5 blocks sync one-way; edit patches, delete propagates, reconnect has no duplicates', async t => {
  const config = loadConfig({
    APP_ORIGIN: 'https://karnama.example.com/', // trailing slash normalized
    WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, ...GOOGLE_ENV,
  });
  assert.equal(config.appOrigin, 'https://karnama.example.com');
  const google = fakeGoogle();
  const {db, req, bootstrap} = await startServer(t, config, google.fetchImpl);
  const owner = await bootstrap();
  const sync = async (state, deleted) => {
    const res = await req('/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: deleted ? {state, deleted} : {state},
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    return res.data.state;
  };
  const state0 = (await req('/api/v5/state', {cookie: owner.cookie})).data.state;
  const personalId = state0.workspaces.find(w => !w.shared).id;
  let state = await sync({
    workspaces: [], projects: [], tasks: [], habits: [],
    blocks: [
      {id: 'gb1', title: 'کار متمرکز', ws: personalId, date: '2027-01-10', start: 540, end: 660,
        visibility: 'personal', recurrence: 'روزانه', weekdays: [], tasks: []},
      {id: 'gb2', title: 'جلسه', ws: personalId, date: '2027-01-11', start: 600, end: 660,
        visibility: 'personal', recurrence: '', weekdays: [], tasks: []},
    ],
  });
  // Another user's block in the DB must never be sent to the owner's Google.
  const ownerRow = db.prepare('SELECT * FROM users WHERE id = ?').get(owner.id);
  const cols = Object.keys(ownerRow);
  db.prepare(`INSERT INTO users (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
    .run(...cols.map(c => c === 'id' ? 'other-user'
      : c === 'display_name' ? 'دیگری'
      // Cloning the owner must not clone site ownership / recovery code
      // (both unique since migrations 007/013).
      : c === 'is_site_owner' ? 0
      : c === 'recovery_code_hash' ? null
      : ownerRow[c]));
  db.prepare(`INSERT INTO time_blocks (id, workspace_id, owner_id, title, date, start_min, end_min,
      recurrence, visibility, created_at, updated_at)
    VALUES ('other-block', ?, 'other-user', 'بلوک دیگری', '2027-01-10', 540, 600, NULL, 'personal', 0, 0)`)
    .run(personalId);

  const status0 = await req('/calendar/status', {cookie: owner.cookie});
  assert.equal(status0.data.configured, true);
  assert.equal(status0.data.connected, false);

  const connect = async () => {
    const start = await req('/calendar/google/start', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {returnUrl: 'https://karnama.example.com/#view=settings', timeZone: 'Asia/Tehran'},
    });
    assert.equal(start.status, 200, JSON.stringify(start.data));
    const u = new URL(start.data.authUrl);
    assert.equal(u.searchParams.get('redirect_uri'),
      'https://karnama.example.com/calendar/google/callback');
    const cb = await req('/calendar/google/callback?code=fake&state='
      + encodeURIComponent(u.searchParams.get('state')), {origin: null});
    assert.equal(cb.status, 302);
    assert.equal(new URL(cb.location).searchParams.get('gcal'), 'connected');
  };
  await connect();

  // Automatic onSync and explicit sync share the documented per-user lock.
  // Wait for that lock, then require successful reconciliation; never treat
  // a 409 (or other error) as proof that the external event was updated.
  const syncCalendar = async () => {
    const until = Date.now() + 3000;
    for (;;) {
      const result = await req('/calendar/sync-v5', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
      });
      if (result.status !== 409 || result.data.error !== 'calendar_sync_in_progress' || Date.now() >= until) {
        assert.equal(result.status, 200, JSON.stringify(result.data));
        return result;
      }
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  };

  const titles = () => [...google.events.values()].map(e => e.summary).sort();
  assert.deepEqual(titles(), ['جلسه', 'کار متمرکز'], 'only own blocks synced on connect');
  const daily = [...google.events.values()].find(e => e.summary === 'کار متمرکز');
  assert.deepEqual(daily.recurrence, ['RRULE:FREQ=DAILY']);
  assert.equal(daily.start.dateTime, '2027-01-10T09:00:00');
  assert.equal(daily.end.dateTime, '2027-01-10T11:00:00');
  const status1 = await req('/calendar/status', {cookie: owner.cookie});
  assert.equal(status1.data.connected, true);
  assert.equal(status1.data.email, 'owner@example.test');
  assert.ok(status1.data.lastSyncAt);

  // Manual re-sync: unchanged payloads create nothing new.
  const insertsBefore = google.calls.filter(c => c.method === 'POST' && c.url.includes('/events')).length;
  const syncV5 = await req('/calendar/sync-v5', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
  });
  assert.equal(syncV5.status, 200, JSON.stringify(syncV5.data));
  assert.equal(google.events.size, 2);
  assert.equal(
    google.calls.filter(c => c.method === 'POST' && c.url.includes('/events')).length,
    insertsBefore, 'no duplicate inserts on re-sync');

  // Edit a block title via state sync (also fires the onSync hook), then
  // sync-v5: the mapped event is patched, not duplicated.
  const gb2 = state.blocks.find(b => b.title === 'جلسه');
  state = await sync({
    ...state,
    blocks: state.blocks.map(b => b.id === gb2.id ? {...b, title: 'جلسهٔ مهم'} : b),
  });
  await syncCalendar();
  assert.deepEqual(titles(), ['جلسهٔ مهم', 'کار متمرکز']);
  assert.equal(google.events.size, 2);

  // Delete the daily block: deletion propagates to Google.
  const gb1 = state.blocks.find(b => b.title === 'کار متمرکز');
  state = await sync(state, {blocks: [gb1.id]});
  await syncCalendar();
  assert.deepEqual(titles(), ['جلسهٔ مهم'], 'deleted block event removed from Google');

  // Reconnect the same Google account: same dedicated calendar, no dupes.
  await connect();
  assert.equal(google.calCount(), 1, 'reconnect reuses the dedicated calendar');
  assert.equal(google.events.size, 1);
  assert.deepEqual(titles(), ['جلسهٔ مهم']);

  // Disconnect revokes and clears the local connection/map.
  const disc = await req('/calendar/connection', {
    method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
  });
  assert.equal(disc.status, 200);
  const status2 = await req('/calendar/status', {cookie: owner.cookie});
  assert.equal(status2.data.connected, false);
});
