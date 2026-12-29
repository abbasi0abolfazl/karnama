import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {bootstrapOwner} from '../src/auth.js';
import {createV5Handler} from '../src/v5.js';
import {createKarnamaMcpServer, ALL_SCOPES} from '../src/mcp-tools.js';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../migrations');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-v153-'));
}

function makeServer(dbPath = ':memory:') {
  const db = openDatabase(dbPath);
  const config = loadConfig({APP_ORIGIN: 'http://127.0.0.1'});
  const app = createApp({db, config});
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const secret = 'v153-secret-012345678901234567890123';
      const owner = bootstrapOwner(db, {displayName: 'Owner', deviceName: 'Desktop', bootstrapSecret: secret, providedSecret: secret});
      const req = async (method, urlPath, body) => {
        const res = await fetch(base + urlPath, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://127.0.0.1',
            Authorization: `Bearer ${owner.sessionToken}`,
            'X-CSRF-Token': owner.csrfToken,
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        return {status: res.status, data: await res.json().catch(() => null)};
      };
      resolve({db, owner, req, close: () => new Promise(r => server.close(r))});
    });
  });
}

test('migration 021: upgrades v20 DB preserving row counts, FKs, integrity, and is idempotent', () => {
  const dir = makeTempDir();
  const dbPath = path.join(dir, 'v20.sqlite');
  const v20Dir = path.join(dir, 'migs-v20');
  fs.mkdirSync(v20Dir);
  for (const f of fs.readdirSync(MIGRATIONS_DIR).filter(x => x.endsWith('.sql') && x < '021_').sort()) {
    fs.copyFileSync(path.join(MIGRATIONS_DIR, f), path.join(v20Dir, f));
  }

  const db20 = openDatabase(dbPath, v20Dir);
  const nowStr = new Date().toISOString();
  const now = Date.now();
  db20.prepare("INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES ('u1', 'Owner', 'h1', ?)").run(nowStr);
  db20.prepare("INSERT INTO workspaces (id, name, kind, owner_user_id, created_at) VALUES ('w1', 'Personal', 'personal', 'u1', ?)").run(now);
  db20.prepare("INSERT INTO tasks (id, workspace_id, title, creator_id, status, created_at, updated_at) VALUES ('t1', 'w1', 'Keep me', 'u1', 'open', ?, ?)").run(now, now);
  db20.prepare("INSERT INTO subtasks (id, task_id, title, created_by, created_at, updated_at) VALUES ('s1', 't1', 'Sub 1', 'u1', ?, ?)").run(now, now);
  db20.prepare("INSERT INTO task_reports (id, task_id, author_id, body, created_at) VALUES ('r1', 't1', 'u1', 'Report 1', ?)").run(now);
  db20.prepare("INSERT INTO daily_note_entries (id, user_id, note_date, entry_time, content, linked_task_id, created_at, updated_at) VALUES ('n1', 'u1', '2026-12-29', '10:00', 'Linked', 't1', ?, ?)").run(now, now);
  db20.close();

  const db21 = openDatabase(dbPath, MIGRATIONS_DIR);
  assert.equal(db21.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(db21.prepare('PRAGMA foreign_key_check').all().length, 0);
  assert.equal(db21.prepare('SELECT count(*) AS c FROM tasks').get().c, 1);
  assert.equal(db21.prepare('SELECT count(*) AS c FROM subtasks').get().c, 1);
  assert.equal(db21.prepare('SELECT count(*) AS c FROM task_reports').get().c, 1);
  assert.equal(db21.prepare('SELECT count(*) AS c FROM daily_note_entries').get().c, 1);

  db21.prepare("UPDATE tasks SET status = 'canceled', cancel_reason = 'test', canceled_at = ? WHERE id = 't1'").run(now);
  const row = db21.prepare("SELECT status, cancel_reason, canceled_at FROM tasks WHERE id = 't1'").get();
  assert.equal(row.status, 'canceled');
  assert.equal(row.cancel_reason, 'test');
  assert.equal(row.canceled_at, now);
  db21.close();

  const db21b = openDatabase(dbPath, MIGRATIONS_DIR);
  assert.equal(db21b.prepare("SELECT status FROM tasks WHERE id = 't1'").get().status, 'canceled');
  db21b.close();
  fs.rmSync(dir, {recursive: true, force: true});
});

test('v5 backend: cancel, legacy done:false protection, reason sanitization, reopen, and history', async () => {
  const srv = await makeServer();
  try {
    const created = await srv.req('POST', '/api/v5/tasks', {title: 'Cancelable Task', status: 'open', ws: 'personal'});
    assert.equal(created.status, 201);
    const tid = created.data.task.id;

    const longReason = '   ' + 'ر'.repeat(350) + '   ';
    const canceled = await srv.req('PATCH', `/api/v5/tasks/${tid}`, {
      status: 'canceled',
      cancelReason: longReason,
    });
    assert.equal(canceled.status, 200);
    assert.equal(canceled.data.task.status, 'canceled');
    assert.equal(canceled.data.task.done, false);
    assert.equal(canceled.data.task.cancelReason.length, 300);
    assert.ok(canceled.data.task.canceledAt > 0);

    // Legacy client sends only done:false — must NOT clear canceled!
    const legacy = await srv.req('PATCH', `/api/v5/tasks/${tid}`, {done: false});
    assert.equal(legacy.status, 200);
    assert.equal(legacy.data.task.status, 'canceled');
    assert.equal(legacy.data.task.done, false);

    // Check task_history logged canceled status with reason
    const hist = srv.db.prepare("SELECT event, detail FROM task_history WHERE task_id = ? AND event = 'status'").all(tid);
    assert.ok(hist.some(h => typeof h.detail === 'string' && h.detail.startsWith('canceled:')));

    // Reopen clears canceledAt and cancelReason
    const reopened = await srv.req('PATCH', `/api/v5/tasks/${tid}`, {status: 'open'});
    assert.equal(reopened.status, 200);
    assert.equal(reopened.data.task.status, 'open');
    assert.equal(reopened.data.task.done, false);
    assert.equal(reopened.data.task.cancelReason, null);
    assert.equal(reopened.data.task.canceledAt, null);

    const reHist = srv.db.prepare("SELECT event FROM task_history WHERE task_id = ? AND event = 'reopened'").all(tid);
    assert.equal(reHist.length, 1);
  } finally {
    await srv.close();
    srv.db.close();
  }
});

test('mcp v0.2.0: 15 tools, 0 delete tools, update_task supports canceled with cancelReason validation', async () => {
  const db = openDatabase(':memory:');
  const secret = 'mcp-secret-0123456789012345678901234';
  const owner = bootstrapOwner(db, {displayName: 'MCP User', deviceName: 'MCP', bootstrapSecret: secret, providedSecret: secret});
  const handler = createV5Handler({db});

  const server = createKarnamaMcpServer(handler.mcpDomain, owner.user, ALL_SCOPES);

  const tools = Object.keys(server._registeredTools || {});
  assert.equal(tools.length, 15, `expected 15 tools, got ${tools.length}: ${tools.join(', ')}`);
  assert.equal(tools.filter(t => /delete|remove|purge|destroy/i.test(t)).length, 0);

  const wsList = await server._registeredTools.list_workspaces.handler({offset: 0, limit: 30});
  const wsId = wsList.structuredContent.items[0].id;
  const cRes = await server._registeredTools.create_task.handler({
    title: 'MCP Cancelable',
    workspaceId: wsId,
    idempotencyKey: 'idem-mcp-cancel-1',
  });
  assert.ok(!cRes.isError, cRes.content?.[0]?.text);
  const tid = cRes.structuredContent.task.id;

  const badRes = await server._registeredTools.update_task.handler({
    taskId: tid,
    status: 'in_progress',
    cancelReason: 'not allowed here',
  });
  assert.equal(badRes.isError, true);
  assert.equal(JSON.parse(badRes.content[0].text).error, 'invalid_cancel_reason');

  const okRes = await server._registeredTools.update_task.handler({
    taskId: tid,
    status: 'canceled',
    cancelReason: 'اولویت تغییر کرد',
  });
  assert.ok(!okRes.isError, okRes.content?.[0]?.text);
  assert.equal(okRes.structuredContent.task.status, 'canceled');
  assert.equal(okRes.structuredContent.task.done, false);
  assert.equal(okRes.structuredContent.task.cancelReason, 'اولویت تغییر کرد');

  const listRes = await server._registeredTools.list_tasks.handler({status: 'canceled', offset: 0, limit: 30});
  assert.equal(listRes.structuredContent.items.length, 1);
  assert.equal(listRes.structuredContent.items[0].id, tid);

  db.close();
});
