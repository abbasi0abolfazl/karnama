// Phase 2: Unified Task Flow, Private Execution Range, Follow-up Provenance & Brand tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'phase2-tf-secret-0123456789abcdef';

function makeHarness(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-p2-tf-'));
  const dbPath = path.join(dir, 'test.sqlite');
  const db = openDatabase(dbPath);
  const app = createApp({
    db,
    config: loadConfig({
      APP_ORIGIN: 'http://localhost:8080',
      WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
      SSE_HEARTBEAT_MS: '50',
    }),
  });
  const server = http.createServer(app);
  let baseUrl = '';
  async function start() {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  }
  t.after(async () => {
    await new Promise(r => server.close(r));
    db.close();
    fs.rmSync(dir, {recursive: true, force: true});
  });
  async function req(p, {method = 'GET', body, cookie = '', csrf = ''} = {}) {
    const headers = {Origin: 'http://localhost:8080'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    if (csrf) headers['X-CSRF-Token'] = csrf;
    const r = await fetch(baseUrl + p, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    const data = await r.json().catch(() => ({}));
    return {status: r.status, data, cookie: setCookie.map(c => c.split(';')[0]).join('; ') || cookie};
  }
  return {db, start, req};
}

test('Phase 2: private execution range, 24h times, privacy isolation, follow-ups & brand', async (t) => {
  const h = makeHarness(t);
  await h.start();

  // Bootstrap owner A
  const st0 = await h.req('/workspace/status');
  const boot = await h.req('/workspace/bootstrap', {
    method: 'POST',
    cookie: st0.cookie,
    body: {
      displayName: 'مالک الف',
      deviceName: 'TestA',
      bootstrapSecret: BOOT_SECRET,
    },
  });
  assert.equal(boot.status, 201);
  const cookieA = boot.cookie;
  const stA = await h.req('/workspace/status', {cookie: cookieA});
  const csrfA = stA.data.csrfToken;

  // Verify DB integrity + migration 016 columns & index
  const ic = h.db.prepare('PRAGMA integrity_check').all();
  assert.equal(ic[0].integrity_check, 'ok');
  const fk = h.db.prepare('PRAGMA foreign_key_check').all();
  assert.equal(fk.length, 0);
  const ppCols = h.db.prepare('PRAGMA table_info(private_plans)').all().map(c => c.name);
  assert.ok(ppCols.includes('planned_end_date'));
  assert.ok(ppCols.includes('planned_start_min'));
  assert.ok(ppCols.includes('planned_end_min'));
  const tCols = h.db.prepare('PRAGMA table_info(tasks)').all().map(c => c.name);
  assert.ok(tCols.includes('source_task_id'));

  // Create shared workspace + invite user B via site invite + workspace join
  const wsRes = await h.req('/api/v5/workspaces', {
    method: 'POST',
    cookie: cookieA,
    csrf: csrfA,
    body: {name: 'تیم فاز۲', color: '#B79CFF'},
  });
  assert.equal(wsRes.status, 201);
  const sharedWsId = wsRes.data.workspace.id;

  const siteInv = await h.req('/site/invitations', {
    method: 'POST',
    cookie: cookieA,
    csrf: csrfA,
    body: {},
  });
  assert.equal(siteInv.status, 201);
  const red = await h.req('/site/invitations/redeem', {
    method: 'POST',
    body: {token: siteInv.data.token, displayName: 'عضو ب', deviceName: 'TestB'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  const cookieB = red.cookie;
  const stB = await h.req('/workspace/status', {cookie: cookieB});
  const csrfB = stB.data.csrfToken;

  const wsInv = await h.req('/workspace/invitations', {
    method: 'POST',
    cookie: cookieA,
    csrf: csrfA,
    body: {workspaceId: sharedWsId},
  });
  assert.equal(wsInv.status, 201, JSON.stringify(wsInv.data));
  const joinB = await h.req('/workspace/invitations/join', {
    method: 'POST',
    cookie: cookieB,
    csrf: csrfB,
    body: {token: wsInv.data.token || wsInv.data.invitation?.token},
  });
  assert.equal(joinB.status, 200);

  // Owner A syncs: completed source task + TWO follow-ups (child BEFORE parent in same batch!)
  // plus private execution range & 24h times on a shared task.
  const srcId = 'p2-src-meeting-1';
  const child1Id = 'p2-child-1';
  const child2Id = 'p2-child-2';
  const syncA = await h.req('/api/v5/sync', {
    method: 'POST',
    cookie: cookieA,
    csrf: csrfA,
    body: {
      baseVersion: 0,
      state: {
        tasks: [
          {
            id: child1Id,
            title: 'ارسال صورت‌جلسه',
            ws: sharedWsId,
            status: 'open',
            done: false,
            sourceTaskId: srcId,
          },
          {
            id: child2Id,
            title: 'پیگیری تصمیم دوم',
            ws: sharedWsId,
            status: 'open',
            done: false,
            sourceTaskId: srcId,
          },
          {
            id: srcId,
            title: 'جلسه برنامه‌ریزی',
            ws: sharedWsId,
            status: 'done',
            done: true,
            planned: '2026-12-24',
            plannedEnd: '2026-12-25',
            plannedStartMin: 1320,
            plannedEndMin: 120,
          },
        ],
      },
    },
  });
  assert.equal(syncA.status, 200, JSON.stringify(syncA.data));
  const srcTaskA = syncA.data.state.tasks.find(x => x.title === 'جلسه برنامه‌ریزی');
  const ch1A = syncA.data.state.tasks.find(x => x.title === 'ارسال صورت‌جلسه');
  const ch2A = syncA.data.state.tasks.find(x => x.title === 'پیگیری تصمیم دوم');
  assert.ok(srcTaskA && ch1A && ch2A);
  assert.equal(srcTaskA.planned, '2026-12-24');
  assert.equal(srcTaskA.plannedEnd, '2026-12-25');
  assert.equal(srcTaskA.plannedStartMin, 1320);
  assert.equal(srcTaskA.plannedEndMin, 120);
  assert.equal(ch1A.sourceTaskId, srcTaskA.id);
  assert.equal(ch2A.sourceTaskId, srcTaskA.id);

  // User B in the same shared workspace sees shared provenance BUT NEVER sees A's private plan/times!
  const stateB = await h.req('/api/v5/state', {cookie: cookieB});
  assert.equal(stateB.status, 200);
  const srcTaskB = stateB.data.state.tasks.find(x => x.id === srcTaskA.id);
  assert.ok(srcTaskB);
  assert.equal(srcTaskB.planned, null);
  assert.equal(srcTaskB.plannedEnd, null);
  assert.equal(srcTaskB.plannedStartMin, null);
  assert.equal(srcTaskB.plannedEndMin, null);

  // Soft-deleting source task must NOT delete follow-up children!
  const delSrc = await h.req('/api/v5/sync', {
    method: 'POST',
    cookie: cookieA,
    csrf: csrfA,
    body: {
      baseVersion: syncA.data.version,
      state: {tasks: []},
      deleted: {tasks: [srcTaskA.id]},
    },
  });
  assert.equal(delSrc.status, 200);
  const remainingChildren = h.db
    .prepare('SELECT COUNT(*) AS c FROM tasks WHERE id IN (?, ?) AND deleted_at IS NULL')
    .get(ch1A.id, ch2A.id);
  assert.equal(remainingChildren.c, 2);

  // Brand standardization assertions
  const manifest = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../manifest.json'), 'utf8'));
  assert.equal(manifest.name, 'کارنما');
  assert.equal(manifest.short_name, 'کارنما');
  const v5html = fs.readFileSync(path.resolve(import.meta.dirname, '../../v5.html'), 'utf8');
  assert.match(v5html, /<title>کارنما<\/title>/);
  assert.match(v5html, /apple-mobile-web-app-title" content="کارنما"/);
});
