import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {gateway,readiness} from './forward.mjs';

const listen=async(t,s)=>{
  await new Promise(done=>s.listen(0,'127.0.0.1',done));
  t.after(()=>{s.closeAllConnections();s.close()});
  return {hostname:'127.0.0.1',port:s.address().port};
};
function call(at,path,headers={},body,method=body?'POST':'GET'){
  return new Promise((ok,fail)=>{
    request({...at,path,method,headers:{host:'aptilore.com',...headers}},res=>{
      const chunks=[];
      res.on('data',b=>chunks.push(b));
      res.on('end',()=>ok({status:res.statusCode,h:res.headers,body:Buffer.concat(chunks).toString()}));
    }).on('error',fail).end(body);
  });
}
test('Health check sends one credential-free GET and accepts only a healthy reply',async t=>{
  const seen=[];
  const at=await listen(t,createServer((req,res)=>{
    seen.push([req.method,req.url,req.headers.host,!!req.headers.cookie,!!req.headers.authorization]);
    res.end(seen.length===1?'{"ok":true}':'unavailable');
  }));
  assert.equal(await readiness(at),true);
  assert.deepEqual(seen,[['GET','/health','aptilore.com',false,false]]);
  assert.equal(await readiness(at),false);
});
test('Disabled mode and alternate names have no path to the backend',async t=>{
  let count=0;
  const at=await listen(t,createServer((req,res)=>{count++;res.end()}));
  const off=await listen(t,gateway(at)),on=await listen(t,gateway({...at,active:true}));
  assert.equal((await call(off,'/')).status,404);
  assert.equal((await call(on,'/api/session',{host:'preview.example'})).status,404);
  assert.equal(count,0);
});
test('Routes, bytes, IP, cookies and cache controls survive the second hop',async t=>{
  const at=await listen(t,createServer(async(req,res)=>{
    const parts=[];
    for await(const b of req)parts.push(b);
    res.writeHead(201,{'cache-control':'public','set-cookie':['a=b; Secure; HttpOnly','c=d; Secure']});
    res.end(JSON.stringify([req.method,req.url,req.headers,Buffer.concat(parts).length]));
  }));
  const entry=await listen(t,gateway({...at,active:true}));
  const path='/api/example?lang=en&next=%2Fcourses';
  const result=await call(entry,path,{cookie:'a=b',origin:'https://aptilore.com','content-type':'application/octet-stream',
    'x-forwarded-for':'192.0.2.6, 192.0.2.7','sec-fetch-site':'same-origin'},Buffer.alloc(260000),'PATCH');
  const [verb,url,h,len]=JSON.parse(result.body);
  assert.equal(verb,'PATCH');assert.equal(url,path);assert.equal(len,260000);
  assert.equal(h.host,'aptilore.com');assert.equal(h.origin,'https://aptilore.com');
  assert.equal(h.cookie,'a=b');assert.equal(h['sec-fetch-site'],'same-origin');
  assert.equal(h['x-forwarded-for'],'192.0.2.7');assert.equal(h['x-forwarded-proto'],'https');
  assert.equal(result.status,201);assert.equal(result.h['set-cookie'].length,2);
  assert.match(result.h['cache-control'],/no-store/);assert.equal(result.h['cdn-cache-control'],'no-store');
});
test('An unavailable origin returns an empty, non-cacheable error',async t=>{
  const backend=createServer();
  const at=await listen(t,backend);
  await new Promise(done=>backend.close(done));
  const entry=await listen(t,gateway({...at,active:true}));
  const r=await call(entry,'/');
  assert.equal(r.status,502);assert.equal(r.body,'');assert.match(r.h['cache-control'],/no-store/);
});
