import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIG_DIR = path.resolve(__dirname, '../migrations');
const V5_SRC = path.resolve(__dirname, '../src/v5.js');

function applyAllMigrations(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map(r => r.version));
  const files = fs.readdirSync(MIG_DIR).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (applied.has(f)) continue;
    const sql = fs.readFileSync(path.join(MIG_DIR, f), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(f, new Date().toISOString());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}

test('task-centric cleanup on isolated DB copy deletes zero Tasks and preserves execution fields', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-taskcentric-'));
  const dbPath = path.join(dir, 'test.sqlite');
  const db = new DatabaseSync(dbPath);
  try {
    db.exec('PRAGMA foreign_keys = ON');
    applyAllMigrations(db);
    // Repeated startup idempotent
    applyAllMigrations(db);

    const now = Date.now();
    db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)').run('u1', 'Owner', 'synthetic-hash', now);
    db.prepare('INSERT INTO workspaces (id, name, owner_user_id, created_at) VALUES (?, ?, ?, ?)').run('w1', 'Personal', 'u1', now);
    db.prepare('INSERT INTO tasks (id, workspace_id, creator_id, title, due_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('t1', 'w1', 'u1', 'Canonical Task', '2026-12-28', now, now);
    db.prepare(
      'INSERT INTO time_blocks (id, workspace_id, owner_id, title, date, start_min, end_min, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run('b1', 'w1', 'u1', 'Legacy Block', '2026-12-26', 600, 660, now, now);
    db.prepare(
      'INSERT INTO private_plans (task_id, user_id, planned_date, planned_start_min, planned_end_min, reminder_at, block_id, private_note, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run('t1', 'u1', '2026-12-26', 540, 600, '2026-12-26T08:45:00+03:30', 'b1', 'keep-note', now);

    // Simulate legacy block removal on isolated DB copy: clear link & remove blocks
    db.exec('BEGIN');
    db.prepare('UPDATE private_plans SET block_id = NULL WHERE block_id IS NOT NULL').run();
    db.prepare('DELETE FROM task_block_links').run();
    db.prepare('DELETE FROM time_blocks').run();
    db.exec('COMMIT');

    const tasks = db.prepare('SELECT id, title, due_date FROM tasks WHERE id = ?').all('t1');
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].title, 'Canonical Task');
    const plan = db.prepare('SELECT planned_date, planned_start_min, planned_end_min, reminder_at, block_id, private_note FROM private_plans WHERE task_id = ?').get('t1');
    assert.equal(plan.planned_date, '2026-12-26');
    assert.equal(plan.planned_start_min, 540);
    assert.equal(plan.planned_end_min, 600);
    assert.equal(plan.reminder_at, '2026-12-26T08:45:00+03:30');
    assert.equal(plan.block_id, null);
    assert.equal(plan.private_note, 'keep-note');
    assert.equal(db.prepare('SELECT count(*) AS c FROM time_blocks').get().c, 0);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('v5 server removes temporary historical conversion UI endpoints', () => {
  const src = fs.readFileSync(V5_SRC, 'utf8');
  assert.ok(!src.includes("rest[1] === 'convertible'"), 'GET /api/v5/blocks/convertible removed');
  assert.ok(!src.includes("rest[2] === 'convert'"), 'POST /api/v5/blocks/:id/convert removed');
});
