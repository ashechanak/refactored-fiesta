import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const migrations = new URL('../migrations/', import.meta.url);

export function openStore(path = process.env.VEDZORA_DB || 'data/vedzora.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path, { timeout: 5000, enableForeignKeyConstraints: true });
  let savepointId = 0;
  const store = {
    db,
    one: (sql, ...args) => db.prepare(sql).get(...args),
    all: (sql, ...args) => db.prepare(sql).all(...args),
    run: (sql, ...args) => db.prepare(sql).run(...args),
    transaction(operation) {
      if (db.isTransaction) {
        const name = 'nested_' + (++savepointId);
        db.exec('SAVEPOINT ' + name);
        try {
          const result = operation();
          db.exec('RELEASE SAVEPOINT ' + name);
          return result;
        } catch (error) {
          db.exec('ROLLBACK TO SAVEPOINT ' + name);
          db.exec('RELEASE SAVEPOINT ' + name);
          throw error;
        }
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = operation();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY) STRICT;');
  for (const file of readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()) {
    store.transaction(() => {
      if (store.one('SELECT version FROM schema_migrations WHERE version=?', file)) return;
      db.exec(readFileSync(new URL(file, migrations), 'utf8'));
      store.run('INSERT INTO schema_migrations VALUES (?)', file);
    });
  }
  return store;
}
