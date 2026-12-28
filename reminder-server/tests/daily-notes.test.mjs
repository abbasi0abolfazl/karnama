import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {bootstrapOwner, createSiteInvitation, redeemSiteInvitation} from '../src/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, '../migrations');

function makeServer(dbPath = ':memory:') {
  const db = openDatabase(dbPath);
  const config = loadConfig({APP_ORIGIN: 'http://127.0.0.1'});
  const app = createApp({db, config});
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const secret = 'm20-secret-012345678901234567890123';
      const owner = bootstrapOwner(db, {displayName: 'Alice', deviceName: 'Desktop', bootstrapSecret: secret, providedSecret: secret});
      const inv = createSiteInvitation(db, {actorUserId: owner.user.id});
      const bob = redeemSiteInvitation(db, {token: inv.token, displayName: 'Bob', deviceName: 'Phone'});
      const hdr = acct => ({
        'Content-Type': 'application/json',
        Origin: 'http://127.0.0.1',
        Authorization: `Bearer ${acct.sessionToken}`,
        'X-CSRF-Token': acct.csrfToken,
      });
      const req = async (method, urlPath, body, acct = owner) => {
        const res = await fetch(base + urlPath, {
          method,
          headers: acct ? hdr(acct) : {'Content-Type': 'application/json'},
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        return {status: res.status, data: await res.json().catch(() => null)};
      };
      resolve({db, owner, bob, req, close: () => new Promise(r => server.close(r))});
    });
  });
}

test('Migration 020: upgrades v19 DB cleanly with zero data loss and is idempotent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-m020-'));
  const v19Dir = path.join(tmpDir, 'm19');
  fs.mkdirSync(v19Dir);
  for (const f of fs.readdirSync(MIGRATIONS_DIR).filter(x => x.endsWith('.sql') && x < '020_')) {
    fs.copyFileSync(path.join(MIGRATIONS_DIR, f), path.join(v19Dir, f));
  }
  const dbPath = path.join(tmpDir, 'karnama.sqlite');

  // Create v19 DB and seed realistic user/workspace/project/task
  const db19 = openDatabase(dbPath, v19Dir);
  const acct = bootstrapOwner(db19, {
    displayName: 'Seed User',
    deviceName: 'Seed',
    bootstrapSecret: 'seed-secret-012345678901234567890123',
    providedSecret: 'seed-secret-012345678901234567890123',
  });
  const taskId = randomUUID();
  const nowIso = new Date().toISOString();
  db19.prepare('INSERT INTO tasks (id, workspace_id, title, creator_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(taskId, acct.workspace.id, 'Pre-migration task', acct.user.id, nowIso, nowIso);
  db19.close();

  // Upgrade to v20
  const db20 = openDatabase(dbPath, MIGRATIONS_DIR);
  assert.equal(db20.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(db20.prepare('PRAGMA foreign_key_check').all().length, 0);
  assert.equal(db20.prepare('SELECT title FROM tasks WHERE id = ?').get(taskId).title, 'Pre-migration task');
  assert.ok(db20.prepare('SELECT 1 FROM schema_migrations WHERE version = ?').get('020_daily_notes.sql'));
  db20.close();

  // Idempotent reopen
  const db20b = openDatabase(dbPath, MIGRATIONS_DIR);
  assert.equal(db20b.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(db20b.prepare('SELECT COUNT(*) AS c FROM tasks').get().c, 1);
  db20b.close();

  fs.rmSync(tmpDir, {recursive: true, force: true});
});

test('Daily Notes API: auth 401, validation 400, CRUD, idempotency, workspace authz, cross-user isolation', async () => {
  const env = await makeServer();
  try {
    // 401 unauthenticated
    assert.equal((await env.req('GET', '/api/v5/daily-notes', undefined, null)).status, 401);
    assert.equal((await env.req('POST', '/api/v5/daily-notes', {noteDate: '2026-12-27', entryTime: '09:30', content: 'hi'}, null)).status, 401);

    // 400 validation
    assert.equal((await env.req('POST', '/api/v5/daily-notes', {noteDate: 'bad-date', entryTime: '09:30', content: 'hi'})).status, 400);
    assert.equal((await env.req('POST', '/api/v5/daily-notes', {noteDate: '2026-12-27', entryTime: '25:00', content: 'hi'})).status, 400);
    assert.equal((await env.req('POST', '/api/v5/daily-notes', {noteDate: '2026-12-27', entryTime: '09:30', content: '   '})).status, 400);

    // 403 unauthorized workspace belonging to Bob
    assert.equal((await env.req('POST', '/api/v5/daily-notes', {
      noteDate: '2026-12-27', entryTime: '09:30', content: 'bad ws', workspaceId: env.bob.workspace.id,
    })).status, 403);

    // Valid create with client UUID + idempotent retry
    const clientId = randomUUID();
    const c1 = await env.req('POST', '/api/v5/daily-notes', {
      id: clientId, noteDate: '2026-12-27', entryTime: '09:30', content: 'تصمیم اول جلسه',
      workspaceId: env.owner.workspace.id, isImportant: true,
    });
    assert.equal(c1.status, 201);
    assert.equal(c1.data.entry.id, clientId);
    assert.equal(c1.data.entry.isImportant, true);

    const c2 = await env.req('POST', '/api/v5/daily-notes', {
      id: clientId, noteDate: '2026-12-27', entryTime: '09:30', content: 'تصمیم اول جلسه',
    });
    assert.equal(c2.status, 201);
    assert.equal(c2.data.entry.id, clientId);

    // Version & state projection
    const st = await env.req('GET', '/api/v5/state');
    assert.equal(st.status, 200);
    assert.equal(st.data.dailyNotes.length, 1);

    // Cross-user isolation: Bob sees 0 entries and gets 404 on PATCH/DELETE
    const bobList = await env.req('GET', '/api/v5/daily-notes', undefined, env.bob);
    assert.equal(bobList.status, 200);
    assert.equal(bobList.data.entries.length, 0);
    assert.equal((await env.req('PATCH', `/api/v5/daily-notes/${clientId}`, {content: 'hijack'}, env.bob)).status, 404);
    assert.equal((await env.req('DELETE', `/api/v5/daily-notes/${clientId}`, undefined, env.bob)).status, 404);

    // Owner PATCH & date filter
    const p1 = await env.req('PATCH', `/api/v5/daily-notes/${clientId}`, {content: 'تصمیم ویرایش‌شده', isImportant: false});
    assert.equal(p1.status, 200);
    assert.equal(p1.data.entry.content, 'تصمیم ویرایش‌شده');
    assert.equal(p1.data.entry.isImportant, false);

    const byDate = await env.req('GET', '/api/v5/daily-notes?date=2026-12-27');
    assert.equal(byDate.status, 200);
    assert.equal(byDate.data.entries.length, 1);
    const otherDate = await env.req('GET', '/api/v5/daily-notes?date=2026-12-26');
    assert.equal(otherDate.data.entries.length, 0);

    // Owner DELETE (soft tombstone)
    const del = await env.req('DELETE', `/api/v5/daily-notes/${clientId}`);
    assert.equal(del.status, 200);
    assert.equal((await env.req('GET', '/api/v5/daily-notes')).data.entries.length, 0);
  } finally {
    await env.close();
  }
});
