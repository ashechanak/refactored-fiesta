import { chownSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { copyDatabase } from '../src/backup.mjs';
import { openStore } from '../src/db.mjs';
import { createInstitute, demoPassword } from '../src/seed.mjs';
import { validateProduction } from '../src/operations.mjs';
import { startServer } from '../server.mjs';
import { verifyRecovery } from '../src/recovery-check.mjs';
import { recoverOwner } from '../src/auth.mjs';

export function railwayConfig(env) {
  const mount = env.RAILWAY_VOLUME_MOUNT_PATH;
  if (!mount || !isAbsolute(mount) || !statSync(mount).isDirectory()) throw new Error('Attach a persistent Railway volume to the academy service.');
  const origin = env.VEDZORA_ORIGIN || (env.RAILWAY_PUBLIC_DOMAIN && 'https://' + env.RAILWAY_PUBLIC_DOMAIN);
  if (!origin || new URL(origin).protocol !== 'https:' || new URL(origin).origin !== origin) throw new Error('Generate the HTTPS service domain or set VEDZORA_ORIGIN.');
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid service port.');
  const directory = join(mount,'academy');
  return { VEDZORA_DB:join(directory,'vedzora.sqlite'), VEDZORA_BACKUP_DIR:join(directory,'backups'),
    VEDZORA_ORIGIN:origin, VEDZORA_HOST:'0.0.0.0', VEDZORA_PORT:String(port),
    VEDZORA_PRODUCTION:'1', VEDZORA_SECURE_COOKIE:'1', VEDZORA_TRUST_PROXY:'1' };
}

export function initialiseOwner(env) {
  const store = openStore(env.VEDZORA_DB);
  try {
    store.transaction(() => {
      if (!store.one('SELECT 1 FROM institutes LIMIT 1')) {
        if (!env.VEDZORA_OWNER_EMAIL || !env.VEDZORA_OWNER_PASSWORD || [demoPassword,'VedzoraDemo!2026'].includes(env.VEDZORA_OWNER_PASSWORD)) throw new Error('Set private owner credentials before the first deployment.');
        createInstitute(store,{name:env.VEDZORA_OWNER_NAME || 'Academy owner',email:env.VEDZORA_OWNER_EMAIL,password:env.VEDZORA_OWNER_PASSWORD});
      }
      validateProduction(store,env);
      if (env.VEDZORA_OWNER_RESET_ID) {
        if ([demoPassword,'VedzoraDemo!2026'].includes(env.VEDZORA_OWNER_PASSWORD)) throw new Error('Use a private owner password.');
        const institute = store.one('SELECT id FROM institutes LIMIT 1');
        recoverOwner(store,institute.id,env.VEDZORA_OWNER_EMAIL,env.VEDZORA_OWNER_PASSWORD,env.VEDZORA_OWNER_RESET_ID);
      }
    });
  } finally {
    store.db.close();
  }
}

export async function backupBeforeUpgrade(env) {
  const source = env.VEDZORA_DB;
  if (!existsSync(source)) return;
  const database = new DatabaseSync(source, { readOnly: true });
  let pending;
  try {
    const applied = new Set(database.prepare('SELECT version FROM schema_migrations').all().map(row => row.version));
    pending = readdirSync(new URL('../migrations/', import.meta.url)).filter(name => name.endsWith('.sql') && !applied.has(name)).sort();
  } finally {
    database.close();
  }
  if (!pending.length) return;
  const filename = 'pre-upgrade-' + pending[0].slice(0,3) + '-' + randomUUID() + '.sqlite';
  const snapshot = join(env.VEDZORA_BACKUP_DIR, filename);
  await copyDatabase(source, snapshot);
  const backup = new DatabaseSync(snapshot, { readOnly: true });
  try {
    if (backup.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' || backup.prepare('PRAGMA foreign_key_check').all().length)
      throw new Error('Pre-upgrade backup did not pass verification.');
  } finally {
    backup.close();
  }
  console.log('Pre-upgrade SQLite snapshot verified: ' + filename);
  return snapshot;
}

async function startRailway() {
  const env = process.env;
  const explicitOrigin=Boolean(env.VEDZORA_ORIGIN);
  Object.assign(env,railwayConfig(env));
  if (process.platform === 'linux') {
    const paths = readFileSync('/proc/self/mountinfo','utf8').split('\n').map(line =>
      line.split(' ')[4]?.replace(/\\([0-7]{3})/g,(_,octal)=>String.fromCharCode(parseInt(octal,8))));
    if (!paths.includes(env.RAILWAY_VOLUME_MOUNT_PATH)) throw new Error('The configured database directory must be a mounted Railway volume.');
    console.log('Verified persistent volume mount at ' + env.RAILWAY_VOLUME_MOUNT_PATH);
  }
  const directory = join(env.RAILWAY_VOLUME_MOUNT_PATH,'academy');
  process.umask(0o077);
  mkdirSync(directory,{recursive:true,mode:0o700});
  // Some Railway volumes are owned by root. Give only our data folder to
  // the node user from the image, then relinquish privileges before opening it.
  if (process.getuid?.() === 0) {
    chownSync(directory,1000,1000);
    process.setgroups([]);
    process.setgid(1000);
    process.setuid(1000);
  }
  const production=env.RAILWAY_SERVICE_NAME==='refactored-fiesta' && env.RAILWAY_ENVIRONMENT_NAME==='production';
  if (production) {
    const latest=verifyRecovery(env.VEDZORA_DB,env.VEDZORA_BACKUP_DIR);
    console.log('Verified live SQLite database and daily recovery point '+latest);
  }
  await backupBeforeUpgrade(env);
  initialiseOwner(env);
  delete env.VEDZORA_OWNER_PASSWORD;
  startServer({healthcheckHost:'healthcheck.railway.app',domainTransition:production && !explicitOrigin});
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv[2] === '--container' && !process.env.RAILWAY_ENVIRONMENT_ID) startServer();
  else await startRailway();
}
