import { openStore } from '../src/db.mjs';
import { readFileSync } from 'node:fs';
import { createInstitute, seedDemo } from '../src/seed.mjs';

if (!['demo', 'owner'].includes(process.argv[2])) {
  console.error('Usage: node scripts/bootstrap.mjs demo|owner');
  process.exitCode = 1;
} else {
  const store = openStore();
  try {
    if (process.argv[2]==='demo' && process.env.VEDZORA_PRODUCTION==='1') throw new Error('Demo bootstrapping is disabled in production.');
    const user = process.argv[2] === 'demo' ? seedDemo(store) : createInstitute(store, {
      name: process.env.VEDZORA_OWNER_NAME,
      email: process.env.VEDZORA_OWNER_EMAIL,
      password: process.env.VEDZORA_OWNER_PASSWORD_STDIN==='1' ? readFileSync(0,'utf8').replace(/\r?\n$/,'')
        : process.env.VEDZORA_OWNER_PASSWORD_FILE ? readFileSync(process.env.VEDZORA_OWNER_PASSWORD_FILE,'utf8').replace(/\r?\n$/,'') : process.env.VEDZORA_OWNER_PASSWORD,
    });
    console.log(`Initialised ${user.email}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    store.db.close();
  }
}
