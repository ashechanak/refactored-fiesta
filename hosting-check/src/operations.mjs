import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { copyDatabase } from './backup.mjs';
import { csv } from './exports.mjs';
import { addDays, shiftMonth, today } from './validation.mjs';
import { check } from './validation.mjs';

export function isDemo(store) {
  return Boolean(store.one("SELECT 1 FROM audit WHERE action='configured' AND entity='institute' AND message='Fictional academy workspace initialised' LIMIT 1"));
}

export function validateProduction(store, env) {
  if (env.VEDZORA_PRODUCTION !== '1') return;
  const url=new URL(env.VEDZORA_ORIGIN || 'http://invalid.local');
  if(url.protocol!=='https:' || url.origin!==env.VEDZORA_ORIGIN || env.VEDZORA_SECURE_COOKIE!=='1') throw new Error('Production requires a canonical HTTPS origin and Secure cookies.');
  if(!env.VEDZORA_BACKUP_DIR || !env.VEDZORA_DB || env.VEDZORA_DB===':memory:') throw new Error('Configure persistent database and backup locations.');
  if(isDemo(store) || store.one("SELECT 1 FROM users WHERE lower(email) LIKE '%@vedzora.example' OR lower(email) LIKE '%@aptilore.example'")) throw new Error('Production cannot use a fictional demo database. Bootstrap an empty database with a private owner account.');
  if(!store.one("SELECT 1 FROM users WHERE role='owner' AND active=1")) throw new Error('Bootstrap the private owner account before starting production.');
}

export async function maintenance(store, database, folder, instant=new Date()) {
  const institute=store.one('SELECT id,timezone FROM institutes LIMIT 1');
  if(!institute) return;
  const day=today(institute.timezone,instant);
  const backups=resolve(folder), reports=join(backups,'reports');
  mkdirSync(reports,{recursive:true,mode:0o700});
  const path=join(backups,'vedzora-'+day+'.sqlite');
  if(!existsSync(path)) {
    const temp=path+'.'+randomUUID()+'.tmp';
    await copyDatabase(database,temp);
    renameSync(temp,path);
  }
  const cutoff=addDays(day,-29);
  for(const name of readdirSync(backups)) {
    const match=/^vedzora-(\d{4}-\d{2}-\d{2})\.sqlite$/.exec(name);
    if(match && match[1]<cutoff) unlinkSync(join(backups,name));
  }
  const period=shiftMonth(day,-1);
  const report=join(reports, 'finance-'+period+'.csv');
  if(!existsSync(report)) {
    const begin=period+'-01', end=day.slice(0,7)+'-01', tenant=institute.id;
    const net=store.one(`SELECT COALESCE(SUM(amount_paise),0) AS gross,COALESCE(SUM(CASE WHEN reversed_at IS NOT NULL THEN amount_paise ELSE 0 END),0) AS reversed
      FROM payment_balances WHERE tenant=? AND received_on>=? AND received_on<?`,tenant,begin,end);
    const expenses=store.one('SELECT COALESCE(SUM(amount_paise),0) AS value FROM expenses WHERE tenant=? AND paid_on>=? AND paid_on<?',tenant,begin,end).value;
    const invoices=store.one('SELECT COALESCE(SUM(amount_paise-credit_paise-paid_paise),0) AS due FROM invoice_balances WHERE tenant=? AND period=?',tenant,period);
    const temp=report+'.'+randomUUID()+'.tmp';
    writeFileSync(temp,csv(['Fee month','Snapshot on','Gross receipts (INR)','Reversed receipts (INR)','Valid receipts (INR)','Expenses (INR)','Cash surplus (INR)','Open invoice balance (INR)'],
      [[period,day,net.gross/100,net.reversed/100,(net.gross-net.reversed)/100,expenses/100,(net.gross-net.reversed-expenses)/100,invoices.due/100]]),{mode:0o600,flag:'wx'});
    renameSync(temp,report);
  }
  return day;
}

export function startMaintenance(store, env) {
  if(!env.VEDZORA_BACKUP_DIR) return () => {};
  let busy=false;
  let lastReportedDay;
  async function run() {
    if(busy) return;
    busy=true;
    try {
      const day=await maintenance(store,env.VEDZORA_DB || 'data/vedzora.sqlite',env.VEDZORA_BACKUP_DIR);
      if (day && day !== lastReportedDay) {
        console.log('Daily SQLite snapshot present for ' + day);
        lastReportedDay=day;
      }
    }
    catch(error) { console.error('Backup or report generation failed:',error.message); }
    finally {busy=false;}
  }
  void run();
  const timer=setInterval(run,15*60*1000);
  timer.unref();
  return ()=>clearInterval(timer);
}

export function archivedReports(folder) {
  if(!folder || !existsSync(join(folder,'reports'))) return [];
  return readdirSync(join(folder,'reports')).filter(name=>/^finance-\d{4}-(0[1-9]|1[0-2])\.csv$/.test(name)).sort().reverse().map(name=>name.slice(8,15));
}

export function archivedReportPath(folder,period) {
  check(archivedReports(folder).includes(period),'Report not found.',404);
  return join(folder,'reports','finance-'+period+'.csv');
}
