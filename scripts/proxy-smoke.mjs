import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import https from 'node:https';
import net from 'node:net';
import {mkdtempSync,mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {openStore} from '../src/db.mjs';
import {createInstitute} from '../src/seed.mjs';
import {validateProduction} from '../src/operations.mjs';
import {createApp} from '../server.mjs';

if(!process.env.CADDY_PATH) throw new Error('Set CADDY_PATH to an installed Caddy 2 executable.');
mkdirSync('work',{recursive:true});
const scratch=mkdtempSync(resolve('work','https-test-'));
const db=join(scratch,'test.sqlite');
const store=openStore(db);
const credentials={email:'owner@example.test',password:'Local-QA-Credential-Only'};
createInstitute(store,{...credentials,name:'TLS Test Owner'});
const probe=net.createServer();
await new Promise(done=>probe.listen(0,'127.0.0.1',done));
const port=probe.address().port;
await new Promise(done=>probe.close(done));
const origin='https://127.0.0.1:'+port;
validateProduction(store,{VEDZORA_PRODUCTION:'1',VEDZORA_DB:db,VEDZORA_BACKUP_DIR:scratch,VEDZORA_ORIGIN:origin,VEDZORA_SECURE_COOKIE:'1'});
const app=createApp(store,{origin,secure:true,trustedProxy:true});
await new Promise(done=>app.listen(0,'127.0.0.1',done));
const storage=join(scratch,'storage').replaceAll('\\','/');
const config=join(scratch,'Caddyfile');
writeFileSync(config,`{
  admin off
  auto_https disable_redirects
  skip_install_trust
  storage file_system {
    root "${storage}"
  }
}
${origin} {
  bind 127.0.0.1
  tls internal
  reverse_proxy 127.0.0.1:${app.address().port}
}
`);
const caddy=spawn(process.env.CADDY_PATH,['run','--config',config,'--adapter','caddyfile'],{stdio:['ignore','ignore','pipe'],windowsHide:true,env:{...process.env,APPDATA:scratch,XDG_CONFIG_HOME:scratch,XDG_DATA_HOME:scratch}});
let log='';
caddy.stderr.on('data',part=>{log=(log+part).slice(-1200);});
const root=join(storage,'pki','authorities','local','root.crt');
function call(path,body,cookie) {
  return new Promise((resolveResponse,reject)=>{
    const req=https.request(origin+path,{ca:readFileSync(root),method:body?'POST':'GET',
      headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})}},res=>{
      const bytes=[];res.on('data',b=>bytes.push(b));res.on('end',()=>resolveResponse({status:res.statusCode,headers:res.headers,text:Buffer.concat(bytes).toString()}));
    });
    req.on('error',reject);req.end(body && JSON.stringify(body));
  });
}
try {
  let ready=false;
  for(let i=0;i<70 && caddy.exitCode===null;i++){
    if(existsSync(root))try {ready=(await call('/health')).status===200;}catch{ /* Caddy is still starting. */ }
    if(ready) break;
    await pause(150);
  }
  assert.ok(ready,log);
  assert.ok((await call('/')).text.includes('/login/owner'));
  const login=await call('/api/login',{...credentials,portal:'owner'});
  assert.equal(login.status,200);assert.match(login.headers['strict-transport-security'],/max-age/);
  const cookie=login.headers['set-cookie'][0];assert.match(cookie,/; Secure/);
  assert.equal(JSON.parse((await call('/api/session',null,cookie.split(';')[0])).text).user.role,'owner');
  assert.equal(JSON.parse((await call('/api/session')).text).demo,false);
  console.log('Loopback HTTPS passed with a private test CA. Public homepage, owner login, Secure cookie, HSTS and authenticated session verified.');
} finally {
  caddy.kill();
  app.closeAllConnections();await new Promise(done=>app.close(done));store.db.close();
}
