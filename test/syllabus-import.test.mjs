import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openStore} from '../src/db.mjs';
import {seedDemo,demoPassword} from '../src/seed.mjs';
import {createApp} from '../server.mjs';

test('Only an authenticated owner can import document text into an unpublished syllabus draft',async t=>{
  const store=openStore(':memory:');
  seedDemo(store);
  const app=createApp(store);
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));store.db.close();});
  const origin='http://127.0.0.1:'+app.address().port;
  const post=(path,type,body,cookie='')=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':type,Cookie:cookie},body});
  const login=async key=>{
    const response=await post('/api/login','application/json',JSON.stringify({email:key+'@aptilore.example',password:demoPassword}));
    assert.equal(response.status,200);
    return response.headers.get('set-cookie').split(';')[0];
  };
  const upload=(type,data,cookie)=>post('/api/syllabuses/import',type,data,cookie);
  const pdf=readFileSync(new URL('./fixtures/syllabus.pdf',import.meta.url));
  const word=readFileSync(new URL('./fixtures/syllabus.docx',import.meta.url));
  assert.equal((await upload('application/pdf',pdf)).status,401);
  assert.equal((await upload('application/pdf',pdf,await login('student'))).status,403);
  const owner=await login('owner');
  for (const [type,data] of [['application/pdf',pdf],['application/vnd.openxmlformats-officedocument.wordprocessingml.document',word]]) {
    const response=await upload(type,data,owner);
    assert.equal(response.status,200);
    assert.match((await response.json()).text,/Fictional syllabus unit one/);
  }
  assert.equal((await upload('application/msword',pdf,owner)).status,415);
  assert.equal((await upload('application/pdf',Buffer.from('%PDF-empty'),owner)).status,422);
  assert.equal(store.one('SELECT COUNT(*) n FROM public_syllabuses').n,0);
  await post('/api/logout','application/json','{}',owner);
  assert.equal((await upload('application/pdf',pdf,owner)).status,401);
});
