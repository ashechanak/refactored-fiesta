import { cpSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major !== 24 || minor < 15) throw new Error('Build with Node.js 24.15 or newer in the 24.x line.');
const root = fileURLToPath(new URL('../', import.meta.url));
let output;
if (process.argv[2]) {
  output = resolve(process.argv[2]);
  mkdirSync(output); // Only write to a fresh directory.
} else {
  const work = join(root,'work');
  mkdirSync(work,{recursive:true});
  output = mkdtempSync(join(work,'release-'));
}

const entries = ['package.json','package-lock.json','server.mjs','src','migrations','public','scripts'];
for (const entry of entries) cpSync(join(root,entry),join(output,entry),{recursive:true});
for (const entry of readdirSync(output,{recursive:true})) {
  if (!/\.(mjs|js)$/.test(entry)) continue;
  const result = spawnSync(process.execPath,['--check',join(output,entry)],{stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Syntax check failed in ' + entry);
}
cpSync(join(root,'node_modules'),join(output,'node_modules'),{recursive:true});
// Resolve runtime imports and apply all migrations using the packaged files.
await import(pathToFileURL(join(output,'server.mjs')).href);
const { openStore } = await import(pathToFileURL(join(output,'src','db.mjs')).href);
const store = openStore(':memory:');
store.db.close();
console.log('Production build ready in ' + output);
