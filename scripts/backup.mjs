import { copyDatabase } from '../src/backup.mjs';
const [action, from, to] = process.argv.slice(2);
try {
  if (!['backup', 'restore'].includes(action) || !from || !to) throw new Error('Usage: node scripts/backup.mjs backup|restore SOURCE NEW_DESTINATION');
  await copyDatabase(from, to, { restore: action === 'restore' });
  console.log(`Completed ${action} to ${to}.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
