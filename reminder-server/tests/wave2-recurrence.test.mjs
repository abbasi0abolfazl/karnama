// Wave 2 part 3 (server round-trip): a recurring task completed on the
// client syncs as done + one spawned next occurrence; re-syncing the same
// payload (retry / second device pull-push) never duplicates it, and the
// spawned occurrence keeps recurrence + shifted private plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'wave2-recurrence-bootstrap-secret-01234';

test('wave2 recurrence: spawned occurrence round-trips once, re-sync does not duplicate', async () => {
  const db = openDatabase(':memory:');
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: 'http://localhost:8080', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, SSE_HEARTBEAT_MS: '50'}),
  });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const req = async (pathName, {method = 'GET', body, cookie, csrfToken} = {}) => {
    const headers = {Origin: 'http://localhost:8080'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    const res = await fetch(`${baseUrl}${pathName}`, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return {status: res.status, data: await res.json().catch(() => ({})),
      setCookie: res.headers.get('set-cookie') || ''};
  };
  try {
    const boot = await req('/workspace/bootstrap', {
      method: 'POST',
      body: {displayName: 'ابوالفضل', deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
    });
    assert.equal(boot.status, 201, JSON.stringify(boot.data));
    const owner = {cookie: boot.setCookie.split(';')[0], csrf: boot.data.csrfToken};
    const sync = async state => {
      const res = await req('/api/v5/sync', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {state},
      });
      assert.equal(res.status, 200, JSON.stringify(res.data));
      return res.data;
    };
    const state0 = (await req('/api/v5/state', {cookie: owner.cookie})).data.state;
    const personalId = state0.workspaces.find(w => !w.shared).id;

    // Client-shaped payload after completing the weekly occurrence:
    // original done, next occurrence open with shifted due/planned.
    const payload = {
      workspaces: state0.workspaces, projects: [], blocks: [], habits: [],
      tasks: [
        {id: 'rec-1', title: 'گزارش هفتگی', ws: personalId, assignee: 'me', done: true,
          due: '2026-12-19', planned: '2026-12-19', reminder: '۹:۰۰', recurrence: 'هفتگی', blockId: null},
        {id: 'rec-2', title: 'گزارش هفتگی', ws: personalId, assignee: 'me', done: false,
          due: '2026-12-26', planned: '2026-12-26', reminder: '۹:۰۰', recurrence: 'هفتگی', blockId: null},
      ],
    };
    const first = await sync(payload);
    const occurrences = first.state.tasks.filter(t => t.title === 'گزارش هفتگی');
    assert.equal(occurrences.length, 2);
    const next = occurrences.find(t => !t.done);
    assert.equal(next.due, '2026-12-26');
    assert.equal(next.planned, '2026-12-26');
    assert.equal(next.recurrence, 'هفتگی');
    assert.ok(next.reminder, 'reminder survives on the spawned occurrence');

    // Exact retry of the same payload: no duplicate, same version.
    const retry = await sync(payload);
    assert.equal(retry.state.tasks.filter(t => t.title === 'گزارش هفتگی').length, 2);
    assert.equal(retry.version, first.version, 'idempotent re-sync');

    // Projected state pushed back (second device): still exactly two.
    const projected = await sync(retry.state);
    assert.equal(projected.state.tasks.filter(t => t.title === 'گزارش هفتگی').length, 2);
    assert.equal(projected.state.tasks.filter(t => t.title === 'گزارش هفتگی' && !t.done).length, 1);
  } finally {
    await new Promise(r => server.close(r));
  }
});
