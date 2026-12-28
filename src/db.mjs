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
    if (store.one('SELECT version FROM schema_migrations WHERE version=?', file)) continue;
    // SQLite table rebuilds cannot toggle FK enforcement inside a transaction.
    const rebuild = ['026_flexible.sql','027_unnamed_batches.sql'].includes(file);
    if (rebuild) db.exec('PRAGMA foreign_keys=OFF; PRAGMA legacy_alter_table=ON');
    try {
      store.transaction(() => {
        if (store.one('SELECT version FROM schema_migrations WHERE version=?', file)) return;
        const counts = () => ['students','admissions','batches'].map(table=>store.one('SELECT count(*) n FROM '+table).n);
        const before = rebuild && counts();
        if(rebuild && store.one(`SELECT 1 FROM sqlite_schema WHERE tbl_name IN ('students','batches','admissions')
            AND type IN ('trigger','index') AND sql IS NOT NULL LIMIT 1`)){
          throw Error('Review custom schema objects before migrating registration');
        }
        const syllabusMigration = ['029_long_syllabuses.sql','031_syllabus_subjects.sql'].includes(file);
        if (syllabusMigration && store.one("SELECT 1 FROM sqlite_schema WHERE tbl_name='public_syllabuses' AND type IN ('trigger','index') AND sql IS NOT NULL LIMIT 1")) {
          throw Error('Review custom schema objects before migrating syllabuses');
        }
        const syllabusCount = () => store.one('SELECT count(*) n FROM public_syllabuses').n;
        const previousCount = syllabusMigration && syllabusCount();
        db.exec(readFileSync(new URL(file, migrations), 'utf8'));
        if (syllabusMigration && (previousCount !== syllabusCount() || store.one('PRAGMA foreign_key_check') ||
            store.one('PRAGMA integrity_check').integrity_check !== 'ok')) throw Error('Syllabus migration verification failed');
        if (rebuild && (before.join() !== counts().join() || store.one('PRAGMA foreign_key_check') ||
            store.one('PRAGMA integrity_check').integrity_check !== 'ok')) throw Error('Registration migration verification failed');
        store.run('INSERT INTO schema_migrations VALUES (?)', file);
      });
    } finally {
      if (rebuild) db.exec('PRAGMA legacy_alter_table=OFF; PRAGMA foreign_keys=ON');
    }
  }
  return store;
}
