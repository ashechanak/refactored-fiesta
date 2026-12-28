import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createApp} from '../server.mjs';
import {openStore} from '../src/db.mjs';
import {createInstitute} from '../src/seed.mjs';
import {maintenance} from '../src/operations.mjs';
import {verifyRecovery} from '../src/recovery-check.mjs';
import {savePage} from '../src/editorial.mjs';
import {institute} from '../src/core.mjs';

const origin='https://aptilore.com';
const create=s=>createInstitute(s,{name:'Example owner',email:'fixture@example.test',password:randomUUID()});
async function fixture(t,options={}){
  const s=openStore(':memory:'),owner=create(s);
  s.run("UPDATE institutes SET name='VEDZORA Academy',tagline='Teach Smarter. Learn Better. Achieve More.',logo_url='https://example.test/old.svg'");
  const app=createApp(s,{origin,secure:true,...options});
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(()=>{app.closeAllConnections();app.close();s.db.close()});
  const read=(path,host='aptilore.com',from)=>new Promise((resolve,reject)=>{
    request({method:from?'POST':'GET',hostname:'127.0.0.1',port:app.address().port,path,headers:{host,...(from?{origin:from}:{}),accept:'text/html'}},res=>{
      let text='';res.setEncoding('utf8');res.on('data',v=>text+=v);
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));
    }).on('error',reject).end();
  });
  return {s,owner,read};
}
test('Existing identity and editorial records render as Aptilore without writes',async t=>{
  const {s,owner,read}=await fixture(t);
  savePage(s,owner,{slug:'local-story',title:'Vedzora news',kind:'Bulletin',summary:'Vedzora Academy',body:'Visit VEDZORA.',position:30,mode:'publish',revision:0,visible:true});
  s.run("UPDATE website_revisions SET kind='Life at VEDZORA' WHERE slug='local-story'");
  assert.equal(institute(s,owner.tenant).name,'Aptilore');
  for(const path of ['/','/api/session','/read/local-story','/collection/life-at-aptilore','/sitemap.xml']){
    const {text,status}=await read(path);
    assert.equal(status,200,path);
    assert.doesNotMatch(text,/vedzora|Teach Smarter|old\.svg|demoPassword/i);
    assert.match(text,/aptilore/i);
  }
  assert.equal(s.one('SELECT name FROM institutes').name,'VEDZORA Academy');
  assert.equal(s.one('SELECT body FROM website_revisions').body,'Visit VEDZORA.');
});
test('Canonical domain preserves paths, rejects unknown hosts and leaves the API private',async t=>{
  const {read}=await fixture(t);
  for(const h of ['www.aptilore.com','refactored-fiesta-production-74e294ab.up.railway.app']){
    const r=await read('/courses?lang=en',h);
    assert.equal(r.status,308);
    assert.equal(r.headers.location,origin+'/courses?lang=en');
    assert.equal((await read('/api/session',h)).status,403);
  }
  assert.equal((await read('/','example.test')).status,403);
  assert.equal((await read('/collection/life-at-vedzora')).headers.location,'/collection/life-at-aptilore');
  const missing=await read('/missing');
  assert.equal(missing.status,404);assert.match(missing.text,/Aptilore/);
  for(const path of ['/api/session','/portal','/login/owner']){
    const r=await read(path);
    assert.match(r.headers['x-robots-tag'],/noindex/);
    assert.equal(r.headers['cache-control'],'no-store');
    assert.ok(r.headers['strict-transport-security']);
  }
});
test('Public sitemap and every local link and image on its pages resolve without old branding',async t=>{
  const {read}=await fixture(t);
  const pages=[...(await read('/sitemap.xml')).text.matchAll(/<loc>https:\/\/aptilore\.com([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.ok(pages.length>20);
  const links=new Set();
  for(const page of pages){
    const {status,text}=await read(page);
    assert.equal(status,200,page);
    assert.doesNotMatch(text,/vedzora|Beyond Textbooks|The Dawn of Knowledge|Teach Smarter/i,page);
    assert.equal(text.match(/<h1\b/g)?.length,1,page);
    assert.ok(text.includes('rel="canonical" href="'+origin+page+'"'),page);
    assert.ok(text.includes('https://aptilore.com/share.png'),page);
    for(const [,url] of text.matchAll(/(?:href|src)="(\/[^"]+)"/g))links.add(url.split('#')[0].replaceAll('&amp;','&'));
  }
  for(const path of links)assert.equal((await read(path)).status,200,path);
  t.diagnostic(pages.length+' sitemap pages, '+links.size+' unique local references');
});
test('Production guard verifies the snapshot, owner and DB before allowing a restart',async t=>{
  const root=mkdtempSync(join(tmpdir(),'aptilore-')),database=join(root,'test.sqlite');
  const s=openStore(database);t.after(()=>s.db.close());create(s);
  assert.throws(()=>verifyRecovery(database,root),/No daily/);
  await maintenance(s,database,root);
  assert.match(verifyRecovery(database,root),/sqlite$/);
  s.run('UPDATE users SET active=0');
  assert.throws(()=>verifyRecovery(database,root),/recovery point/);
});

test('Railway transition preserves the fallback and rejects cross-host writes',async t=>{
  const old='refactored-fiesta-production-74e294ab.up.railway.app';
  for (const configured of ['https://'+old,origin]) {
    const {read}=await fixture(t,{origin:configured,domainTransition:true});
    for (const host of [old,'aptilore.com']) {
      const page=await read('/courses',host);
      assert.equal(page.status,200);
      assert.ok(page.text.includes('rel="canonical" href="https://aptilore.com/courses"'));
      assert.equal((await read('/api/session',host)).status,200);
      const other=host===old?origin:'https://'+old;
      assert.equal((await read('/api/session',host,other)).status,403);
      assert.equal((await read('/api/nothing',host,'https://'+host)).status,401);
    }
    assert.equal((await read('/','aptilore.com.example.org')).status,403);
    assert.equal((await read('/courses?q=1','www.aptilore.com')).headers.location,origin+'/courses?q=1');
    assert.equal((await read('/api/session','www.aptilore.com')).status,403);
  }
});
