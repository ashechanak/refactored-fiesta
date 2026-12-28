import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {getDocumentProxy} from 'unpdf';
import {openStore} from '../src/db.mjs';
import {seedDemo,demoPassword} from '../src/seed.mjs';
import {createApp} from '../server.mjs';
import {longWord} from '../scripts/syllabus-fixture.mjs';

test('Publish, edit, replace and withdraw originals without changing the reading copy',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'course-attachments-'));
  const path=join(dir,'synthetic.sqlite');
  let store=openStore(path),app,origin;
  seedDemo(store);
  async function start(){
    app=createApp(store);
    await new Promise(done=>app.listen(0,'127.0.0.1',done));
    origin='http://127.0.0.1:'+app.address().port;
  }
  async function close(){
    app.closeAllConnections();
    await new Promise(done=>app.close(done));
    store.db.close();
  }
  t.after(async()=>{await close();rmSync(dir,{recursive:true,force:true})});
  await start();
  const batchId=store.one("SELECT id FROM batches WHERE name='IX Mathematics'").id;
  const details={batchId,boardId:'icse',content:'Read this online <example>'};
  const pdf=readFileSync(new URL('./fixtures/syllabus.pdf',import.meta.url));
  const wordType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  async function send(route,fields,cookie='',file,method='POST'){
    const headers={Origin:origin,Cookie:cookie};
    let body;
    if(file){
      body=new FormData();
      body.set('fields',JSON.stringify(fields));
      body.set('document',file);
    }else{
      headers['Content-Type']='application/json';body=JSON.stringify(fields);
    }
    return fetch(origin+route,{headers,method,body});
  }
  async function login(role){
    const res=await send('/api/login',{email:role+'@aptilore.example',password:demoPassword});
    assert.equal(res.status,200);
    return res.headers.get('set-cookie').split(';')[0];
  }
  const owner=await login('owner'),student=await login('student');
  const route='/api/syllabuses';
  const file=new File([pdf],'Course guide.pdf',{type:'application/pdf'});
  assert.equal((await send(route,details,'',file)).status,401);
  assert.equal((await send(route,details,student,file)).status,403);
  assert.equal((await send(route,{...details,content:''},owner,file)).status,400);
  assert.equal(store.one('SELECT count(*) n FROM syllabus_documents').n,0);
  const result=await send(route,details,owner,file);
  assert.equal(result.status,200);
  const {id}=await result.json(),edit=route+'/'+id;
  const get=(kind='pdf')=>fetch(origin+'/syllabus-file/'+id+'/'+kind);
  const reader=()=>fetch(origin+'/syllabus?batch='+batchId+'&board=icse&edition='+id).then(r=>r.text());
  assert.match(await reader(),/Read this online &lt;example&gt;/);
  assert.match(await reader(),/Download PDF/);
  const saved=await get();
  assert.equal(saved.headers.get('content-type'),'application/pdf');
  assert.match(saved.headers.get('content-disposition'),/attachment;.*Course%20guide.pdf/);
  assert.ok(Buffer.from(await saved.arrayBuffer()).equals(pdf));
  assert.equal((await send(edit,{content:'Second reading'},owner,null,'PATCH')).status,200);
  await close();store=openStore(path);await start();
  assert.ok(Buffer.from(await (await get()).arrayBuffer()).equals(pdf));
  assert.match(await reader(),/Second reading/);
  const bad=new File(['invalid file'],'broken.pdf',{type:'application/pdf'});
  assert.equal((await send(edit,{content:'Lost edit'},owner,bad,'PATCH')).status,415);
  assert.match(await reader(),/Second reading/);
  assert.ok(Buffer.from(await (await get()).arrayBuffer()).equals(pdf));
  const word=longWord('Fictional Word file');
  const doc=new File([word],'replacement.docx',{type:wordType});
  assert.equal((await send(edit,{content:'Unit 1   Reading copy'},owner,doc,'PATCH')).status,200);
  const original=await get('original');
  assert.equal(original.headers.get('content-type'),wordType);
  assert.ok(Buffer.from(await original.arrayBuffer()).equals(word));
  assert.match(await reader(),/Original DOCX/);
  async function verifyReading(phrase){
    const generated=await get();
    assert.equal(generated.status,200);
    const doc=await getDocumentProxy(new Uint8Array(await generated.arrayBuffer()),{verbosity:0,isEvalSupported:false});
    try{
      const page=await doc.getPage(1);
      assert.ok((await page.getTextContent()).items.map(i=>i.str).join(' ').includes(phrase));
    }finally{await doc.loadingTask.destroy()}
  }
  await Promise.all(Array.from({length:4},()=>verifyReading('Reading copy')));
  assert.equal((await send(edit+'/withdraw',{},owner)).status,200);
  assert.equal((await get()).status,404);
  assert.equal((await get('original')).status,404);
  assert.equal(store.one('SELECT count(*) n FROM syllabus_documents').n,0);
  const legacy=await send(route,{...details,content:'Older text copy'},owner);
  const legacyId=(await legacy.json()).id;
  const legacyBase=origin+'/syllabus-file/'+legacyId;
  assert.equal((await fetch(legacyBase+'/original')).status,404);
  assert.equal((await fetch(legacyBase+'/pdf')).status,200);
  store.run('UPDATE batches SET active=0 WHERE id=?',batchId);
  assert.equal((await fetch(legacyBase+'/pdf')).status,404);
  assert.deepEqual(store.all('PRAGMA foreign_key_check'),[]);
});
