import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openDatabase(dbPath, migrationsDir = path.resolve(import.meta.dirname, '../../migrations')) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);');

  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  const check = db.prepare('SELECT 1 FROM schema_migrations WHERE version = ?');
  const record = db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)');

  for (const file of files) {
    if (check.get(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    // A migration that rebuilds a table referenced by foreign keys (the
    // SQLite 12-step procedure, e.g. widening a CHECK constraint) opts in
    // with this marker: enforcement is disabled around the transaction —
    // PRAGMA foreign_keys is a no-op inside one — and the rebuilt schema
    // must pass foreign_key_check before the migration commits.
    const fkOff = sql.includes('-- karnama:foreign-keys-off');
    if (fkOff) db.exec('PRAGMA foreign_keys = OFF;');
    try {
      db.exec('BEGIN;');
      try {
        db.exec(sql);
        if (fkOff) {
          const violations = db.prepare('PRAGMA foreign_key_check').all();
          if (violations.length) {
            throw new Error(`migration ${file}: foreign_key_check failed (${violations.length} violations)`);
          }
        }
        record.run(file, new Date().toISOString());
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    } finally {
      if (fkOff) db.exec('PRAGMA foreign_keys = ON;');
    }
  }
  return db;
}
