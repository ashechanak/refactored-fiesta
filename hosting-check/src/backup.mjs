import { backup, DatabaseSync } from 'node:sqlite';
import { closeSync, existsSync, mkdirSync, openSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export async function copyDatabase(from, to, { restore = false } = {}) {
  const source = resolve(from);
  const destination = resolve(to);
  if (source === destination || !existsSync(source)) throw new Error('Choose an existing source and a different destination.');
  mkdirSync(dirname(destination), { recursive: true });
  const input = new DatabaseSync(source, { readOnly: true });
  let reserved = false;
  try {
    if (input.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok'
      || input.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Database integrity check failed.');
    if (!input.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get()) throw new Error('Unknown database format.');
    closeSync(openSync(destination, 'wx', 0o600));
    reserved = true;
    await backup(input, destination);
    if (restore) {
      const copy = new DatabaseSync(destination);
      try { copy.exec('DELETE FROM auth_sessions'); } finally { copy.close(); }
    }
  } catch (error) {
    if (reserved) unlinkSync(destination);
    throw error;
  } finally { input.close(); }
}
