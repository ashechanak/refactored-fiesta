import {test} from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {randomUUID} from 'node:crypto';
import {openStore} from '../src/db.mjs';
import {createInstitute} from '../src/seed.mjs';
import {createIdentity} from '../src/auth.mjs';
import {createApp} from '../server.mjs';
import {gateway,readiness} from '../gateway/forward.mjs';

test('Fictional Aptilore on its generated hostname also accepts the canonical origin through the gateway',async t=>{
  const db=openStore(':memory:'),password=randomUUID();
  const actor=createInstitute(db,{email:'owner@fictional.example',password,name:'Example Owner'});
  createIdentity(db,actor.tenant,{name:'Example Teacher',email:'teacher@fictional.example',password,role:'faculty'});
  const app=createApp(db,{secure:true,origin:'https://refactored-fiesta-production-74e294ab.up.railway.app',domainTransition:true,trustedProxy:true});
  await new Promise(ok=>app.listen(0,'127.0.0.1',ok));
  const backend={hostname:'127.0.0.1',port:app.address().port};
  const bridge=gateway({...backend,active:true});
  await new Promise(ok=>bridge.listen(0,'127.0.0.1',ok));
  t.after(()=>{for(const s of [bridge,app]){s.closeAllConnections();s.close()}db.db.close()});
  assert.ok(await readiness(backend));
  function call(path,cookie,body,origin='https://aptilore.com'){
    const headers={host:'aptilore.com',...(cookie?{cookie}:{}),...(body?{origin,'content-type':'application/json'}:{})};
    return new Promise((ok,no)=>request({hostname:'127.0.0.1',port:bridge.address().port,path,headers,method:body?'POST':'GET'},res=>{
      let data='';
      res.setEncoding('utf8');res.on('data',b=>data+=b);
      res.on('end',()=>ok({status:res.statusCode,h:res.headers,data}));
    }).on('error',no).end(body?JSON.stringify(body):undefined));
  }
  for(const path of ['/','/courses','/read/meaning','/login/owner']){
    const r=await call(path);
    assert.equal(r.status,200,path);assert.ok(r.h['strict-transport-security']);assert.ok(r.h['content-security-policy']);
    if(path==='/courses')assert.match(r.data,/rel="canonical" href="https:\/\/aptilore.com\/courses"/);
  }
  assert.equal((await call('/api/dashboard')).status,401);
  const sessions=[];
  for(const portal of ['owner','teacher']){
    const r=await call('/api/login',null,{portal,email:portal+'@fictional.example',password});
    assert.equal(r.status,200);
    const header=r.h['set-cookie'][0];
    for(const tag of ['Secure','SameSite=Strict','HttpOnly'])assert.ok(header.includes(tag));
    assert.doesNotMatch(header,/Domain=/i);
    sessions.push(header.split(';')[0]);
  }
  const [owner,teacher]=sessions;
  for(const [cookie,role] of [[owner,'owner'],[teacher,'faculty'],[null,null],[owner,'owner']]){
    const r=await call('/api/session',cookie);
    assert.equal(JSON.parse(r.data).user?.role??null,role);
    assert.match(r.h['cache-control'],/no-store/);
    assert.equal(r.h['cdn-cache-control'],'no-store');
  }
  assert.equal((await call('/api/logout',owner,{},'https://unrelated.example')).status,403);
  assert.equal((await call('/api/dashboard',owner)).status,200);
  assert.equal((await call('/api/dashboard',teacher)).status,403);
  assert.equal((await call('/api/dashboard')).status,401);
  for(const cookie of sessions){
    assert.equal((await call('/api/logout',cookie,{})).status,200);
    assert.equal(JSON.parse((await call('/api/session',cookie)).data).user,null);
  }
});
