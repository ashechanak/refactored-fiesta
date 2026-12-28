import {fullText,longWord,longPdf} from '../scripts/syllabus-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
  const parsedPdf=await upload('application/pdf',longPdf(),owner);
  assert.equal(parsedPdf.status,200);
  const pdfText=(await parsedPdf.json()).text;
  assert.ok(pdfText.length>30000 && pdfText.endsWith('Review page 15'));
  const textBody=fullText.repeat(20);
  const overFive=longWord(textBody);
  assert.ok(overFive.length>5*1024*1024);
  const wordType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  assert.equal((await post('/api/editorial-document',wordType,overFive,owner)).status,413);
  const parsedWord=await upload(wordType,overFive,owner);
  assert.equal(parsedWord.status,200);
  const {text}=await parsedWord.json();
  assert.ok(text===textBody);
  const batchId=store.one("SELECT id FROM batches WHERE name='IX Mathematics'").id;
  const publish=content=>post('/api/syllabuses','application/json',JSON.stringify({batchId,boardId:'cbse',content}),owner);
  for(const invalid of ['  ',123,'bad\0text']) assert.equal((await publish(invalid)).status,400);
  const saved=await publish(text);
  assert.equal(saved.status,200);
  const {id}=await saved.json();
  const content=text+'\n'+pdfText+'\nEdited <end> गणित';
  const update=await fetch(origin+'/api/syllabuses/'+id,{method:'PATCH',headers:{Origin:origin,Cookie:owner,'Content-Type':'application/json'},body:JSON.stringify({content})});
  assert.equal(update.status,200);
  const summary=await fetch(origin+'/api/syllabuses?summary',{headers:{Cookie:owner}});
  const brief=(await summary.json())[0];
  assert.equal(brief.class_name,'Class IX');
  assert.equal(brief.subject,'Mathematics');
  assert.equal('content' in brief,false);
  const detail=await fetch(origin+'/api/syllabuses/'+id,{headers:{Cookie:owner}});
  assert.ok((await detail.json()).content===content);
  const forbidden=await fetch(origin+'/api/syllabuses/'+id,{headers:{Cookie:await login('student')}});
  assert.equal(forbidden.status,403);
  const list=await fetch(origin+'/api/syllabuses',{headers:{Cookie:owner}});
  assert.ok((await list.json())[0].content===content);
  const page=await fetch(origin+'/syllabus?batch='+batchId+'&board=cbse');
  assert.ok((await page.text()).includes(content.replace('<end>','&lt;end&gt;')));
  assert.equal((await post('/api/syllabuses/'+id+'/withdraw','application/json',JSON.stringify({content}),owner)).status,413);
  await post('/api/logout','application/json','{}',owner);
  assert.equal((await upload('application/pdf',pdf,owner)).status,401);
});

test('029 retains existing board editions and constraints across a restart',t=>{
  const dir=mkdtempSync(join(tmpdir(),'fictional-syllabus-'));
  const path=join(dir,'sample.sqlite');
  let store=openStore(path);
  t.after(()=>{store.db.close();rmSync(dir,{recursive:true,force:true});});
  seedDemo(store);
  // Recreate the original table only in the new fictional database.
  store.db.exec('DROP TABLE syllabus_documents; DROP VIEW student_syllabuses; DROP TABLE public_syllabuses');
  store.run("DELETE FROM schema_migrations WHERE version IN ('030_student_courses.sql','031_syllabus_subjects.sql','032_syllabus_documents.sql')");
  store.db.exec(readFileSync(new URL('../migrations/008_public_syllabuses.sql',import.meta.url),'utf8'));
  store.run("DELETE FROM schema_migrations WHERE version='029_long_syllabuses.sql'");
  const {tenant,id}=store.one("SELECT tenant,id FROM batches WHERE name='IX Mathematics'");
  const insert=(key,state,content)=>{
    const migrated=store.one("SELECT 1 FROM schema_migrations WHERE version='031_syllabus_subjects.sql'");
    const sql=migrated
      ?"INSERT INTO public_syllabuses(tenant,id,batch_id,board_id,state_name,content,subject_id) VALUES(?,?,?,'other-state',?,?,'math')"
      :"INSERT INTO public_syllabuses(tenant,id,batch_id,board_id,state_name,content) VALUES(?,?,?,'other-state',?,?)";
    return store.run(sql,tenant,key,id,state,content);
  };
  insert('one','Sample Board','A'.repeat(30000));
  insert('two','Second Board','अभ्यास\nChapter 2');
  assert.throws(()=>insert('three','Third Board',fullText),/CHECK/);
  const rows=()=>store.all('SELECT tenant,id,batch_id,board_id,state_name,content FROM public_syllabuses ORDER BY id');
  const before=rows();
  store.run("UPDATE catalogue SET name='2027-28' WHERE id='academic-2027'");
  const originalSessions=store.all("SELECT id,name FROM catalogue WHERE kind='session' ORDER BY id");
  const originalStudents=store.all('SELECT id,number,session_id FROM students ORDER BY id');
  store.db.close();
  store=openStore(path);
  assert.deepEqual(rows(),before);
  assert.equal(store.one("SELECT count(*) n FROM public_syllabuses WHERE subject_id='math'").n,2);
  assert.deepEqual(store.all("SELECT id,name FROM catalogue WHERE kind='session' ORDER BY id"),originalSessions);
  assert.deepEqual(store.all('SELECT id,number,session_id FROM students ORDER BY id'),originalStudents);
  assert.throws(()=>insert('three','sample board','Duplicate'),/UNIQUE/);
  assert.throws(()=>insert('three','Third Board','   '),/CHECK/);
  assert.throws(()=>store.run("UPDATE public_syllabuses SET batch_id='unrelated'"),/FOREIGN KEY/);
  insert('three','Third Board',fullText);
  store.db.close();
  store=openStore(path);
  assert.ok(store.one("SELECT content FROM public_syllabuses WHERE id='three'").content===fullText);
  assert.deepEqual(store.all('PRAGMA foreign_key_check'),[]);
  assert.equal(store.one('PRAGMA integrity_check').integrity_check,'ok');
});

test('030 offers the upcoming intake in an existing institute with an empty session list',t=>{
  const store=openStore(':memory:');
  t.after(()=>store.db.close());
  store.run("INSERT INTO institutes(id,name,tagline,timezone,accent,contact) VALUES ('sample','Example','School','Asia/Kolkata','#3759d7','0000000000')");
  store.db.exec('DROP VIEW student_syllabuses');
  store.transaction(()=>store.db.exec(readFileSync(new URL('../migrations/030_student_courses.sql',import.meta.url),'utf8')));
  assert.equal(store.one("SELECT name FROM catalogue WHERE kind='session' AND tenant='sample'").name,'2027–2028');
  assert.deepEqual(store.all('PRAGMA foreign_key_check'),[]);
});
