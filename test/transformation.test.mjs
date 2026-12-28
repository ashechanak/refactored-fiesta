import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server.mjs';
import {openStore} from '../src/db.mjs';
import {seedDemo,demoPassword} from '../src/seed.mjs';
import {authenticate,createIdentity} from '../src/auth.mjs';
import {savePage,library,history} from '../src/editorial.mjs';
import {copyDatabase} from '../src/backup.mjs';
import {classroom,addNote} from '../src/classroom-notes.mjs';
import {acceptFeedback,moderate,feedbackDesk} from '../src/feedback.mjs';
import {runProgramme} from '../public/logic-playground.js';
import {changeLayout,layout} from '../src/home-layout.mjs';
import {applyScholarship,decide,scholarships} from '../src/scholarships.mjs';
import {sendProject,reviewProject,projects} from '../src/contributions.mjs';
import {mentorDesk,tutor} from '../src/mentor.mjs';
import {publishLearning,learningBoard,startExam,saveExam,recordResource} from '../src/learning.mjs';
import {plan,finish,passport} from '../src/passport.mjs';

function fixture(t,path=':memory:') {
  const s=openStore(path), owner=seedDemo(s);
  t.after(()=>s.db.close());
  const actor=key=>s.one('SELECT role,tenant,id FROM portal_users WHERE email=?',key+'@aptilore.example');
  return {s,owner,actor};
}
const page={slug:'fixture',title:'Sample lesson',summary:'Review lesson',body:'Read <carefully>.',kind:'Academy',position:10,visible:true,mode:'publish',revision:0};

test('Public revisions survive reopen and preserve scheduled, hidden and draft visibility',t=>{
  const path=join(mkdtempSync(join(tmpdir(),'vedzora-revision-')),'test.sqlite');
  const {s,owner,actor}=fixture(t,path);
  const read=()=>library(s,owner.tenant).find(p=>p.slug===page.slug);
  assert.throws(()=>savePage(s,actor('faculty'),page),/access/);
  savePage(s,actor('admin'),page);
  savePage(s,owner,{...page,revision:1,title:'Draft',mode:'draft'});
  assert.equal(read().title,page.title);
  assert.throws(()=>savePage(s,owner,page),/changed/);
  savePage(s,owner,{...page,revision:2,title:'Future',mode:'schedule',publishAt:new Date(Date.now()+60000).toISOString()});
  assert.equal(read().title,page.title);
  s.run('UPDATE website_revisions SET publish_at=? WHERE tenant=? AND slug=? AND revision=3',new Date(Date.now()-2).toISOString(),owner.tenant,page.slug);
  assert.equal(read().title,'Future');
  savePage(s,owner,{...page,revision:3,visible:false});
  assert.equal(read(),undefined);
  const previous=history(s,owner,page.slug).at(-1);
  savePage(s,owner,{...previous,slug:page.slug,mode:'publish',revision:4});
  const disk=openStore(path);try{assert.equal(library(disk,owner.tenant).find(p=>p.slug===page.slug).title,page.title);}finally{disk.db.close();}
  assert.ok(!library(s,'other-academy').some(p=>p.slug===page.slug));
});

test('Student passport isolates learners, validates ownership and handles repeated writes',t=>{
  const {s,actor}=fixture(t),student=actor('student'),g={id:randomUUID(),title:'Revise decimals',target:'2027-02-01'};
  plan(s,student,g);plan(s,student,g);
  assert.equal(passport(s,student).goals.length,1);
  assert.throws(()=>finish(s,actor('parent'),g.id),/student login/);
  const other=createIdentity(s,student.tenant,{role:'student',name:'Fictional second student',email:'second@example.test',password:demoPassword});
  s.run("UPDATE students SET user_id=? WHERE tenant=? AND id=(SELECT id FROM students WHERE tenant=? AND status='active' AND user_id IS NULL LIMIT 1)",other.id,student.tenant,student.tenant);
  assert.throws(()=>finish(s,other,g.id),/unavailable/);assert.equal(passport(s,other).goals.length,0);
  assert.throws(()=>finish(s,{...student,tenant:'unrelated'},g.id));
  finish(s,student,g.id);finish(s,student,g.id);
  assert.equal(passport(s,student).completed,1);assert.equal(passport(s,student).streak,1);
});

test('Synthetic restore recovers a publication and learner goal and clears login sessions',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'vedzora-restore-')),source=join(dir,'source.sqlite'),snap=join(dir,'snapshot.sqlite'),restored=join(dir,'restored.sqlite');
 const {s,owner,actor}=fixture(t,source),student=actor('student');
 savePage(s,owner,page);plan(s,student,{id:randomUUID(),title:'Fictional revision goal',target:'2027-01-01'});
 authenticate(s,{email:'owner@aptilore.example',password:demoPassword});
 await copyDatabase(source,snap);await copyDatabase(snap,restored,{restore:true});
 const copy=openStore(restored);try{
   assert.equal(copy.one('PRAGMA integrity_check').integrity_check,'ok');
   assert.equal(copy.all('PRAGMA foreign_key_check').length,0);
   assert.equal(library(copy,owner.tenant).find(p=>p.slug===page.slug).title,page.title);
   assert.equal(passport(copy,student).goals[0].title,'Fictional revision goal');
   assert.equal(copy.one('SELECT count(*) AS n FROM auth_sessions').n,0);
   assert.ok(s.one('SELECT count(*) AS n FROM auth_sessions').n>0);
 }finally{copy.db.close();}
});

test('Families exchange messages only about linked children and cannot read staff plans',t=>{
  const {s,actor,owner}=fixture(t),parent=actor('parent'),family=classroom(s,parent),p=family.pairs[0];
  const msg={id:randomUUID(),kind:'Family message',batch:p.batch_id,student:p.id,content:'Fictional progress question'};
  addNote(s,parent,msg);addNote(s,parent,msg);assert.equal(classroom(s,parent).notes.length,1);
  const plan={...msg,id:randomUUID(),kind:'Remedial plan',content:'Private educator notes'};
  assert.throws(()=>addNote(s,parent,plan),/Educator/);addNote(s,owner,plan);
  assert.equal(classroom(s,parent).notes.length,1);
  assert.throws(()=>addNote(s,parent,{...msg,id:randomUUID(),student:'unlinked'}),/unavailable/);
  assert.throws(()=>classroom(s,actor('student')),/access/);
  s.run('DELETE FROM parent_links WHERE tenant=? AND parent_id=? AND student_id=?',parent.tenant,parent.id,p.id);
  assert.equal(classroom(s,parent).notes.length,0);
});

test('Reader feedback stays private until consent, moderation and a separate editorial publication',t=>{
 const {s,owner,actor}=fixture(t),entry={source:'Parent',feedback:'Fictional comments for a test',consent:false};
 acceptFeedback(s,owner.tenant,entry);
 let row=feedbackDesk(s,owner)[0];assert.equal(row.display_name,'');
 assert.throws(()=>moderate(s,owner,row.id,{action:'Prepare draft'}),/consent/);
 assert.throws(()=>feedbackDesk(s,actor('student')),/access/);
 acceptFeedback(s,owner.tenant,{...entry,consent:true});
 row=feedbackDesk(s,owner).find(f=>f.consent);
 moderate(s,owner,row.id,{action:'Prepare draft'});
 assert.ok(library(s,owner.tenant,true).some(p=>p.slug==='voice-'+row.id));
 assert.ok(!library(s,owner.tenant).some(p=>p.slug==='voice-'+row.id));
});

test('Educational programs support variables, arithmetic, and line-by-line feedback',()=>{
  assert.equal(runProgramme('LET a = 6\nLET b = 4\nPRINT a * b / 2\nPRINT -(a+b)'),'12\n-10');
  assert.throws(()=>runProgramme('PRINT 1 / 0'),/Line 1/);
  assert.throws(()=>runProgramme('PRINT missing'),/already assigned/);
});

test('Layout edits, scholarship publication and private decisions',t=>{
  const {s,owner,actor}=fixture(t),student=actor('student'),input=layout(s,owner.tenant);
  input.blocks.find(r=>r.key==='courses').visible=false;
  assert.throws(()=>changeLayout(s,student,input),/Editorial/);
  changeLayout(s,owner,input);assert.throws(()=>changeLayout(s,owner,input),/changed/);
  assert.equal(layout(s,owner.tenant).blocks.find(r=>r.key==='courses').visible,false);
  const award={...page,slug:'fictional-opportunity',kind:'Scholarships',deadline:'2090-01-01'};
  const application={slug:award.slug,statement:'Fictional academic goals'};
  assert.throws(()=>applyScholarship(s,student,application),/unavailable/);
  savePage(s,owner,award);applyScholarship(s,student,application);applyScholarship(s,student,application);
  assert.equal(scholarships(s,student).applications.length,1);
  const studentId=s.one('SELECT id FROM students WHERE tenant=? AND user_id=?',student.tenant,student.id).id;
  assert.throws(()=>decide(s,student,{...application,studentId,status:'Awarded'}),/access/);
  decide(s,owner,{...application,studentId,status:'Awarded'});assert.equal(scholarships(s,student).applications[0].status,'Awarded');
});

test('Assigned resources and student projects keep private records inside the class',t=>{
  const {s,owner,actor}=fixture(t),student=actor('student'),batch=learningBoard(s,student).batches[0].id;
  const {id}=publishLearning(s,owner,{kind:'material',title:'Fictional worksheet',body:'Practice question',batchId:batch});
  recordResource(s,student,id,{action:'read'});recordResource(s,student,id,{action:'bookmark',saved:true});
  assert.equal(learningBoard(s,student).resources.length,1);
  assert.equal(learningBoard(s,student).resources[0].saved,1);
  assert.throws(()=>recordResource(s,actor('parent'),id,{action:'read'}),/student login/);
  const input={batch,title:'Fictional reflection',content:'A class investigation'};
  const project=sendProject(s,student,input);
  assert.equal(projects(s,student).entries[0].id,project.id);
  assert.throws(()=>reviewProject(s,student,project.id,{decision:'Reviewed'}),/Educator/);
  assert.throws(()=>reviewProject(s,owner,project.id,{decision:'Draft for publication'}),/Review/);
  reviewProject(s,owner,project.id,{decision:'Reviewed',feedback:'Clear reasoning.'});
  reviewProject(s,owner,project.id,{decision:'Draft for publication'});
  const slug='project-'+project.id;
  assert.ok(library(s,owner.tenant,true).some(p=>p.slug===slug));
  assert.ok(!library(s,owner.tenant).some(p=>p.slug===slug));
  const hidden=library(s,owner.tenant,true).find(p=>p.slug===slug);
  assert.throws(()=>savePage(s,owner,{...hidden,mode:'publish'}),/permission/);
  s.run('UPDATE batches SET active=0 WHERE tenant=? AND id=?',student.tenant,batch);
  assert.ok(!projects(s,student).entries.length);
  assert.ok(!learningBoard(s,student).resources.length);
  assert.throws(()=>recordResource(s,student,id,{action:'read'}),/not found/);
});

test('Mentor opt-in, scope, daily budget and failure handling',async t=>{
  const {s,actor}=fixture(t),student=actor('student');
  const env={VEDZORA_AI_BASE:'http://127.0.0.1:8888/v1',VEDZORA_AI_MODEL:'fixture',VEDZORA_MENTOR_ENABLED:'1',VEDZORA_MENTOR_DAILY_LIMIT:'2'};
  const question={subject:'Science',mode:'Hint',language:'English',question:'Explain the water cycle',consent:true};
  assert.equal(mentorDesk(s,student,{}).enabled,false);
  await assert.rejects(tutor(s,student,question,{}),/unavailable/);
  assert.equal(mentorDesk(s,student,{...env,VEDZORA_AI_BASE:'https://unapproved.example'}).enabled,false);
  await assert.rejects(tutor(s,actor('parent'),question,env),/student login/);
  await assert.rejects(tutor(s,student,{...question,consent:false},env),/schoolwork/);
  await tutor(s,student,question,env,async(url,opts)=>{
    assert.equal(url,'http://127.0.0.1:8888/v1/chat/completions');
    assert.ok(!opts.body.includes(student.id));
    return Response.json({choices:[{message:{content:'Synthetic test response'}}]});
  });
  await assert.rejects(tutor(s,student,{...question,question:'Unstored'},env,async()=>Response.error()),/unavailable/);
  await assert.rejects(tutor(s,student,question,env),/daily/i);
  assert.equal(mentorDesk(s,student,env).history.length,1);
  assert.equal(mentorDesk(s,student,env).history[0].question,question.question);
});

test('Scheduled challenges enforce batch permissions, open and close times, and score privacy',t=>{
  const {s,owner,actor}=fixture(t),student=actor('student'),batchId=learningBoard(s,student).batches[0].id;
  const at=ms=>new Date(Date.now()+ms).toISOString();
  const spec={kind:'exam',batchId,title:'Fictional number challenge',minutes:30,questions:[{prompt:'Two plus two?',options:['Four','Five'],correct:0,marks:1}],challenge:'Weekly challenge',opensAt:at(500000),closesAt:at(900000)};
  assert.throws(()=>publishLearning(s,owner,{...spec,closesAt:at(-1000)}),/window/);
  assert.equal(learningBoard(s,student).items.filter(i=>i.challenge).length,0);
  const {id}=publishLearning(s,owner,spec);
  assert.throws(()=>startExam(s,student,id),/window/);
  const closes=at(60000);
  s.run('UPDATE academic_challenges SET opens_at=?,closes_at=? WHERE tenant=? AND item_id=?',at(-2000),closes,owner.tenant,id);
  const exam=startExam(s,student,id);
  assert.equal(exam.expires_at,closes);assert.equal(exam.questions[0].correct,undefined);
  assert.equal(saveExam(s,student,id,{finish:true,answers:[0]}).score,1);
  assert.throws(()=>startExam(s,actor('parent'),id),/student login/);
});

test('HTTP permissions, enquiries and public image lifecycle',async t=>{
  const {s,owner}=fixture(t),app=createApp(s);
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));});
  const origin='http://127.0.0.1:'+app.address().port;
  const cookie=key=>'vz_session='+authenticate(s,{email:key+'@aptilore.example',password:demoPassword});
  const oc=cookie('owner'),sc=cookie('student');
  const post=(path,data,session='')=>fetch(origin+path,{method:'POST',headers:{origin,cookie:session,'Content-Type':'application/json'},body:JSON.stringify(data)});
  const imageUpload=session=>fetch(origin+'/api/editorial-image?width=1&height=1',{method:'POST',headers:{origin,cookie:session,'Content-Type':'application/octet-stream'},body:Buffer.from([30,80,40,255])});
  assert.equal((await imageUpload(sc)).status,403);
  const image=await imageUpload(oc);assert.equal(image.status,201);const {id}=await image.json();
  const photo=()=>fetch(origin+'/published-image/'+id);
  assert.equal((await photo()).status,404);
  const upload={...page,image:id,alt:'Green swatch',consent:true};
  assert.equal((await post('/api/editorial',{...upload,consent:false},oc)).status,400);
  assert.equal((await post('/api/editorial',upload,oc)).ok,true);
  const png=await photo();assert.equal(png.headers.get('content-type'),'image/png');assert.equal(Buffer.from(await png.arrayBuffer()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.match(await (await fetch(origin+'/read/fixture')).text(),/Read &lt;carefully&gt;/);
  savePage(s,owner,{...upload,revision:1,visible:false});
  assert.equal((await photo()).status,404);
  const enquiry={name:'Fictional family',email:'family@example.test',purpose:'Request a callback',message:'Call about maths lessons.',consent:true};
  assert.equal((await post('/api/public/enquiries',enquiry)).status,400);
  assert.equal((await post('/api/public/enquiries',{...enquiry,phone:'------()'})).status,400);
  assert.equal((await post('/api/public/enquiries',{...enquiry,phone:'0000012345',consent:false})).status,400);
  assert.equal((await post('/api/public/enquiries',{...enquiry,phone:'0000012345'})).status,202);
  const desk=session=>fetch(origin+'/api/editorial',{headers:{cookie:session}});
  assert.equal((await desk('')).status,401);assert.equal((await desk(sc)).status,403);
  const {enquiries}=await (await desk(oc)).json();
  assert.equal(enquiries[0].name,enquiry.name);
  assert.equal((await post('/api/enquiries/'+enquiries[0].id,{status:'Closed'},oc)).ok,true);
  assert.equal((await fetch(origin+'/universe')).status,200);
  assert.match(await (await fetch(origin+'/contact?lang=bn')).text(),/বার্তা পাঠান/);
  assert.equal((await fetch(origin+'/collection/educators')).status,404);
  assert.equal((await fetch(origin+'/collection/faq')).status,200);
  assert.doesNotMatch(await (await fetch(origin+'/library')).text(),/family@example.test/);
});

test('Public demo requests are validated, retry-safe and visible to the academy only',async t=>{
  const {s,owner,actor}=fixture(t);
  const {enquire}=await import('../src/editorial.mjs');
  const request={visit:true,requestId:randomUUID(),name:'Test Family',phone:'0000012345',purpose:'Book a demonstration',grade:'ix',subject:'English',message:'Friday evening',consent:true};
  for(const change of [{grade:'unknown'},{consent:false},{phone:''},{subject:' '},{website:'spam'}]){
    assert.throws(()=>enquire(s,owner.tenant,{...request,...change}),e=>e.status===400);
  }
  assert.deepEqual(enquire(s,owner.tenant,request),{received:true});
  assert.deepEqual(enquire(s,owner.tenant,request),{received:true});
  assert.throws(()=>enquire(s,owner.tenant,{...request,subject:'Science'}),e=>e.status===409);
  const rows=s.all('SELECT name,message FROM website_enquiries WHERE tenant=?',owner.tenant);
  assert.equal(rows.length,1);
  assert.match(rows[0].message,/Class IX.*English.*Friday evening/);
  const privateItem=publishLearning(s,owner,{kind:'material',title:'Private classroom resource',body:'Private classroom text',batchId:learningBoard(s,actor('student')).batches[0].id});
  assert.ok(privateItem.id);
  const app=createApp(s);
  await new Promise(ready=>app.listen(0,'127.0.0.1',ready));
  t.after(()=>app.close());
  const origin='http://127.0.0.1:'+app.address().port;
  const page=await (await fetch(origin+'/free-study-material')).text();
  assert.match(page,/Fractions of a set/);
  assert.doesNotMatch(page,/Private classroom|Friday evening|Test Family/);
  assert.equal((await fetch(origin+'/api/editorial')).status,401);
});
