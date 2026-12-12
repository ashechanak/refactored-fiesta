import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, readFileSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import {backupBeforeUpgrade} from '../scripts/railway-start.mjs';
import {openStore} from '../src/db.mjs';

test('Railway verifies a recoverable snapshot before upgrading an existing volume',async()=>{
  const folder=mkdtempSync(join(tmpdir(),'vedzora-mobile-release-'));
  const env={VEDZORA_DB:join(folder,'academy.sqlite'),VEDZORA_BACKUP_DIR:join(folder,'backups')};
  assert.equal(await backupBeforeUpgrade(env),undefined);
  const db=new DatabaseSync(env.VEDZORA_DB);
  db.exec('CREATE TABLE schema_migrations(version TEXT PRIMARY KEY) STRICT;');
  const dir=new URL('../migrations/',import.meta.url);
  const baseline=readdirSync(dir).filter(n=>n.endsWith('.sql')&&Number(n.slice(0,3))<=10).sort();
  for(const file of baseline){
    db.exec(readFileSync(new URL(file,dir),'utf8'));
    db.prepare('INSERT INTO schema_migrations VALUES(?)').run(file);
  }
  db.close();
  await assert.rejects(backupBeforeUpgrade({...env,VEDZORA_BACKUP_DIR:env.VEDZORA_DB}));
  const snapshot=await backupBeforeUpgrade(env);
  const before=new DatabaseSync(snapshot,{readOnly:true});
  assert.equal(before.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,10);
  assert.equal(before.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  before.close();
  const migrated=openStore(env.VEDZORA_DB);migrated.db.close();
  assert.equal(await backupBeforeUpgrade(env),undefined);
});

test('The contact upgrade targets the academy once and preserves subsequent settings',()=>{
  const path=join(mkdtempSync(join(tmpdir(),'vedzora-phone-')),'academy.sqlite');
  const store=openStore(path);
  try {
    for (const tenant of ['vedzora','different']) {
      store.run("INSERT INTO institutes(id,name,tagline,timezone,accent,contact) VALUES (?, 'Test','','Asia/Kolkata','#3759d7','0000000731')",tenant);
    }
    store.run("DELETE FROM schema_migrations WHERE version='023_academy_phone.sql'");
  } finally {store.db.close();}
  const upgraded=openStore(path);
  try {
    assert.equal(upgraded.one("SELECT contact FROM institutes WHERE id='vedzora'").contact,'8240777796');
    assert.equal(upgraded.one("SELECT contact FROM institutes WHERE id='different'").contact,'0000000731');
    upgraded.run("UPDATE institutes SET contact='0000011731' WHERE id='vedzora'");
  } finally {upgraded.db.close();}
  const reopened=openStore(path);
  try {assert.equal(reopened.one("SELECT contact FROM institutes WHERE id='vedzora'").contact,'0000011731');}
  finally {reopened.db.close();}
});
