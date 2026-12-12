import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { PROJECT_ROOT } from '../config.js';

export function migrate(db: DatabaseSync, directory = path.join(PROJECT_ROOT, 'db/migrations')): number {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL
  ) STRICT;`);
  let count = 0;
  for (const filename of readdirSync(directory).filter(name => /^\d+.*\.sql$/.test(name)).sort()) {
    const sql = readFileSync(path.join(directory, filename), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = db.prepare('SELECT checksum FROM schema_migrations WHERE filename = ?').get(filename);
      if (existing && existing.checksum !== checksum) throw new Error(`Migration ${filename} đã thay đổi sau khi áp dụng. Hãy tạo migration mới.`);
      if (!existing) {
        db.exec(sql);
        db.prepare('INSERT INTO schema_migrations VALUES (?, ?, ?)').run(filename, checksum, Date.now());
        count++;
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return count;
}
