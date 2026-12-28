import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';

// The established production instance must not silently bootstrap a blank volume.
// Read only. Neither student identities nor record counts belong in deployment logs.
export function verifyRecovery(database, folder) {
  const latest = readdirSync(folder).filter(n=>/^vedzora-\d{4}-\d\d-\d\d\.sqlite$/.test(n)).sort().at(-1);
  if (!latest) throw new Error('No daily SQLite recovery point found. Check the volume before deploying.');
  for (const path of [join(folder,latest), database]) {
    const db = new DatabaseSync(path, { readOnly:true, timeout:5000 });
    try {
      if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok'
        || db.prepare('PRAGMA foreign_key_check').get()
        || !db.prepare("SELECT 1 FROM users WHERE role='owner' AND active=1 LIMIT 1").get()) {
        throw new Error('Check the database and recovery point before continuing.');
      }
    } finally { db.close(); }
  }
  return latest;
}
