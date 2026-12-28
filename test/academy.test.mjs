import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readdirSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from '../src/db.mjs';
import {seedDemo,createInstitute,demoPassword} from '../src/seed.mjs';
import {authenticate,getUser,changeAccess,createIdentity} from '../src/auth.mjs';
import {publishLearning,learningBoard,submitAssignment,gradeAssignment,startExam,saveExam} from '../src/learning.mjs';
import {isDemo,maintenance,validateProduction,archivedReports,archivedReportPath} from '../src/operations.mjs';
import {createApp} from '../server.mjs';
import {enrol,reviewAdmission,saveAdmission,saveBatch,saveCatalogue,localDate} from '../src/core.mjs';
import {boardReading,syllabusBoards} from '../src/syllabuses.mjs';
import {savePublication,withdrawPublication} from '../src/published-syllabuses.mjs';
import {railwayConfig,initialiseOwner} from '../scripts/railway-start.mjs';

function setup(t) {
  const s=openStore(':memory:');t.after(()=>s.db.close());
  const owner=seedDemo(s);
  const actor=key=>s.one('SELECT id,name,role,tenant FROM portal_users WHERE email=?',key+'@aptilore.example');
  const student=actor('student'), teacher=actor('faculty'), parent=actor('parent'), admin=actor('admin');
  const batch=learningBoard(s,student).batches[0].id;
  return {s,owner,student,teacher,parent,admin,batch,actor};
}
const examSpec=(batchId)=>({kind:'exam',batchId,title:'Coordinate geometry',minutes:10,questions:[
  {prompt:'Which point is the origin?',options:['(1,1)','(0,0)'],correct:1,marks:3}]});

test('Public syllabus resolves the active course, board, class and academic session',async t=>{
  const {s,owner,student}=setup(t),app=createApp(s);
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));});
  const root='http://127.0.0.1:'+app.address().port;
  const batchId = name => s.one('SELECT id FROM batches WHERE tenant=? AND name=?',owner.tenant,name).id;
  const id=batchId('VI Physics'),courseUrl=root+'/syllabus?batch='+id;
  const read=async url=>(await fetch(url)).text();
  assert.equal((await fetch(courseUrl+'&board=cbse')).status,404);
  assert.equal((await fetch(courseUrl+'&board=isc')).status,404);
  assert.match(await read(courseUrl),/Matter and measurement/);
  const direct=await fetch(courseUrl+'&board=icse&read=full',{redirect:'manual'});
  assert.equal(direct.status,200);
  assert.equal(direct.headers.get('location'),null);
  assert.doesNotMatch(await direct.text(),/<iframe|<object|<embed|href="[^"]*\.pdf/i);
  const upper=await read(root+'/syllabus?batch='+batchId('VIII Physics')+'&board=icse');
  assert.match(upper,/turning effect of a force/);
  for(const [batch,topic] of [['IX Science',/matter/i],['X Science',/electricity/i],['XII Biology',/inheritance/i]]){
    const r=await fetch(root+'/syllabus?batch='+batchId(batch)+'&board=cbse');
    const html=await r.text();
    assert.match(html,/class="syllabus-unit"/);
    assert.match(html,topic);
    assert.doesNotMatch(html,/href="[^"]*\.pdf/i);
  }
  const input={boardId:'other-state',batchId:id,stateName:'Fictional State Board',content:'Term one\n<revision>\nTerm two'};
  assert.throws(()=>savePublication(s,student,input),/educator/);
  assert.throws(()=>savePublication(s,owner,{...input,stateName:''}),/state board/i);
  const saved=savePublication(s,owner,input);
  assert.deepEqual(savePublication(s,owner,input),saved);
  const edition=courseUrl+'&board=other-state&edition='+saved.id;
  assert.match(await read(edition),/Term one\n&lt;revision&gt;\nTerm two/);
  assert.equal((await fetch(edition+'&read=full',{redirect:'manual'})).status,200);
  assert.equal((await fetch(courseUrl+'&board=icse&edition='+saved.id)).status,404);
  assert.throws(()=>savePublication(s,{...owner,tenant:'unrelated'},input,saved.id),/unavailable/);
  savePublication(s,owner,{content:'All updated units'},saved.id);
  assert.match(await read(edition),/All updated units/);
  withdrawPublication(s,owner,saved.id);
  assert.equal((await fetch(edition)).status,404);
  assert.equal((await fetch(root+'/syllabus?batch=unknown')).status,404);
  s.run('UPDATE batches SET active=0 WHERE tenant=? AND id=?',owner.tenant,id);
  assert.equal((await fetch(courseUrl)).status,404);
  const course={class_name:'Class XI',subject:'Mathematics'};
  assert.equal(boardReading(course,'CBSE','2029–30').sections.length,0);
  assert.equal(syllabusBoards([{id:'custom',name:'ISC',kind:'board'}],course).length,1);
});

test('A fresh private academy publishes the syllabus library without opening fictional enrolments',async t=>{
  const store=openStore(':memory:');
  t.after(()=>store.db.close());
  const owner=createInstitute(store,{name:'Library Fixture',email:'fixture@example.test',password:'Local-Fixture-Password-012'});
  const app=createApp(store);
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));});
  const root='http://127.0.0.1:'+app.address().port;
  const landing=await (await fetch(root)).text();
  assert.equal((landing.match(/class="syllabus-link"/g)||[]).length,47);
  assert.doesNotMatch(landing,/Main campus|Choose class|fictional batches/i);
  const response=await fetch(root+'/syllabus?class=x&subject=science&board=cbse');
  assert.equal(response.status,200);
  assert.match(await response.text(),/Life science, light and electricity/);
  assert.equal((await fetch(root+'/syllabus?class=xii&subject=science&board=cbse')).status,404);
  assert.match(await (await fetch(root+'/admissions')).text(),/id="application-form"/);
  assert.equal(store.one('SELECT COUNT(*) AS n FROM batches').n,0);
  const fields={name:'Fictional applicant',gender:'Male',schoolName:'Fictional school',guardian:'Fictional parent',
    guardianPhone:'0000001234',classId:'vi',boardId:'cbse',subjectId:'science',consent:true};
  const submit=overrides=>fetch(root+'/api/public/applications',{method:'POST',headers:{Origin:root,'Content-Type':'application/json'},
    body:JSON.stringify({...fields,...overrides})});
  assert.equal((await submit({gender:undefined})).status,400);
  assert.equal((await submit({subjectId:'physics'})).status,400);
  assert.equal((await submit({classId:'xii'})).status,400);
  assert.equal((await submit({subjectId:'invalid-subject'})).status,400);
  assert.equal((await submit({})).status,202);
  assert.equal((await submit({})).status,202);
  const applications=store.all('SELECT id,subject_id,batch_id,session_id,status FROM admissions WHERE tenant=?',owner.tenant);
  assert.equal(applications.length,1);
  const [pending]=applications;
  assert.deepEqual([pending.subject_id,pending.batch_id,pending.session_id,pending.status],['science',null,null,'pending']);
  const approve=batchId=>reviewAdmission(store,owner,pending.id,{status:'approved',batchId});
  assert.throws(()=>approve(),/matching batch/);
  const branchId=saveCatalogue(store,owner,{kind:'branch',name:'Fictional branch'}).id;
  const sessionId=saveCatalogue(store,owner,{kind:'session',name:'Fictional session'}).id;
  const day=localDate(store,owner);
  const batch=subjectId=>saveBatch(store,owner,{name:'Fictional '+subjectId,classId:'vi',subjectId,branchId,sessionId,
    startsOn:day,endsOn:day,capacity:3,fee:'10'}).id;
  assert.throws(()=>approve(batch('math')),/matching the application/);
  assert.equal(store.one('SELECT COUNT(*) AS n FROM students').n,0);
  const science=batch('science');
  const {studentId}=approve(science);
  assert.deepEqual({...store.one('SELECT batch_id,session_id,status FROM admissions WHERE tenant=? AND student_id=?',owner.tenant,studentId)},
    {batch_id:science,session_id:sessionId,status:'approved'});
  assert.equal(store.one('SELECT batch_id FROM enrolments WHERE tenant=? AND student_id=?',owner.tenant,studentId).batch_id,science);
});

test('Public website and online admission work without leaking records or permitting privileged fields',async t=>{
  const {s,batch}=setup(t),app=createApp(s);
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));});
  const origin='http://127.0.0.1:'+app.address().port;
  const landing=await (await fetch(origin)).text();
  assert.ok(landing.includes('/login/owner') && landing.includes('/admissions') && !landing.includes('Mira Sen'));
  const input={name:'Public Applicant',gender:'Other',schoolName:'Fictional School',guardian:'Fictional Parent',guardianPhone:'0000123456',classId:'ix',boardId:'other-state',sessionId:'current',batchId:batch,consent:true,status:'approved',role:'owner'};
  const send=payload=>fetch(origin+'/api/public/applications',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  assert.equal((await send({...input,consent:false})).status,400);
  for (const invalid of [{schoolName:'s'.repeat(151)},{guardian:''},{guardianPhone:'-------'},{batchId:'invalid'},{classId:'vii'}]) {
    assert.equal((await send({...input,...invalid})).status,400);
  }
  assert.equal((await send(input)).status,202);assert.equal((await send(input)).status,202);
  assert.deepEqual({...s.one("SELECT COUNT(*) AS n,MIN(status) AS status FROM admissions WHERE name='Public Applicant'")},{n:1,status:'pending'});
  assert.deepEqual({...s.one('SELECT COUNT(*) n,MIN(consent_version) AS version FROM public_admission_sources')},{n:1,version:'admissions-v2'});
  assert.equal((await fetch(origin+'/api/learning')).status,401);
});

test('Cloud startup requires durable storage and privately bootstraps the owner only once',async t=>{
  const mount=mkdtempSync(join(tmpdir(),'vedzora-cloud-'));
  const platform={RAILWAY_VOLUME_MOUNT_PATH:mount,RAILWAY_PUBLIC_DOMAIN:'academy.example.test',PORT:'8080'};
  assert.throws(()=>railwayConfig({...platform,RAILWAY_VOLUME_MOUNT_PATH:''}),/volume/);
  assert.throws(()=>railwayConfig({...platform,VEDZORA_ORIGIN:'http://plain.example.test'}),/HTTPS/);
  const env=railwayConfig(platform);
  assert.equal(env.VEDZORA_PORT,'8080');
  assert.throws(()=>initialiseOwner(env),/private owner/);
  const credentials={email:'owner@example.test',password:'Fictional-Test-Pass-1024'};
  assert.throws(()=>initialiseOwner({...env,VEDZORA_OWNER_EMAIL:'owner@aptilore.example',VEDZORA_OWNER_PASSWORD:credentials.password}),/fictional/);
  initialiseOwner({...env,VEDZORA_OWNER_EMAIL:credentials.email,VEDZORA_OWNER_PASSWORD:credentials.password});
  initialiseOwner(env);
  const store=openStore(env.VEDZORA_DB);
  t.after(()=>store.db.close());
  assert.equal(store.one('SELECT COUNT(*) AS n FROM users').n,1);
  assert.equal(getUser(store,authenticate(store,credentials)).role,'owner');
  const app=createApp(store,{origin:env.VEDZORA_ORIGIN,secure:true,healthcheckHost:'healthcheck.railway.app'});
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));});
  const root='http://127.0.0.1:'+app.address().port;
  const probe={headers:{Host:'healthcheck.railway.app'}};
  // Node fetch controls the Host header. Use http.request to exercise the actual edge probe.
  const {get}=await import('node:http');
  const status=path=>new Promise((done,fail)=>get(root+path,probe,res=>{res.resume();done(res.statusCode);}).on('error',fail));
  assert.equal(await status('/health'),200);
  assert.equal(await status('/'),403);
});
test('Private recovery rotates only the existing owner and consumes the request exactly once',t=>{
  const mount=mkdtempSync(join(tmpdir(),'vedzora-recovery-'));
  const env={...railwayConfig({RAILWAY_VOLUME_MOUNT_PATH:mount,RAILWAY_PUBLIC_DOMAIN:'test.example.org'}),
    VEDZORA_OWNER_EMAIL:'owner@example.test',VEDZORA_OWNER_PASSWORD:'Synthetic-Original-Password'};
  initialiseOwner(env);
  const store=openStore(env.VEDZORA_DB);
  t.after(()=>store.db.close());
  const signedIn=email=>authenticate(store,{email,password:'Synthetic-Original-Password'});
  const prior=signedIn(env.VEDZORA_OWNER_EMAIL);
  createIdentity(store,getUser(store,prior).tenant,{name:'Test teacher',email:'teacher@example.test',role:'faculty',password:env.VEDZORA_OWNER_PASSWORD});
  const teacher=signedIn('teacher@example.test');
  const reset={...env,VEDZORA_OWNER_RESET_ID:'4467333a-de6e-43dd-9259-234599c90f04',VEDZORA_OWNER_PASSWORD:'Synthetic-Replacement-Password'};
  assert.throws(()=>initialiseOwner({...reset,VEDZORA_OWNER_EMAIL:'teacher@example.test'}),/existing active owner/);
  assert.throws(()=>initialiseOwner({...reset,VEDZORA_OWNER_PASSWORD:'short'}),/12 and 128/);
  assert.equal(getUser(store,prior).role,'owner');
  initialiseOwner(reset);
  assert.equal(getUser(store,prior),undefined);
  assert.equal(getUser(store,teacher).role,'faculty');
  assert.throws(()=>signedIn(env.VEDZORA_OWNER_EMAIL),/Invalid email or password/);
  const renewed=authenticate(store,{email:env.VEDZORA_OWNER_EMAIL,password:reset.VEDZORA_OWNER_PASSWORD});
  initialiseOwner({...reset,VEDZORA_OWNER_PASSWORD:undefined});
  assert.equal(getUser(store,renewed).role,'owner');
  assert.equal(store.one("SELECT COUNT(*) AS n FROM audit WHERE action='recovered'").n,1);
});

test('Public assets revalidate while private pages and session responses remain uncached',async t=>{
  const {s}=setup(t), app=createApp(s,{secure:true});
  await new Promise(done=>app.listen(0,'127.0.0.1',done));
  t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));});
  const origin='http://127.0.0.1:'+app.address().port;
  const asset=await fetch(origin+'/app.js'), tag=asset.headers.get('etag');
  assert.ok(tag);
  assert.match(asset.headers.get('cache-control'),/public/);
  const cached=await fetch(origin+'/app.js',{headers:{'If-None-Match':'W/'+tag}});
  assert.equal(cached.status,304);
  assert.equal(await cached.text(),'');
  for (const path of ['/portal','/login/owner','/api/session']) {
    const response=await fetch(origin+path,{headers:{'If-None-Match':tag}});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.headers.get('etag'),null);
  }
});

test('CBSE uses combined Science in VI–X for admission, approval and later enrolment',t=>{
  const {s,owner}=setup(t);
  const batchId = name => s.one('SELECT id FROM batches WHERE tenant=? AND name=?',owner.tenant,name).id;
  const input = {name:'Board Test',schoolName:'Fictional School',guardian:'Test Parent',guardianPhone:'0000012345',
    classId:'vi',boardId:'cbse',sessionId:'current',consent:true};
  const apply = (name, changes={}) => saveAdmission(s,owner,{...input,batchId:batchId(name),...changes});
  for (const level of ['VI','VII','VIII','IX','X']) {
    for (const subject of ['Physics','Chemistry','Biology']) {
      assert.throws(()=>apply(level+' '+subject,{classId:level.toLowerCase()}),/choose Science/);
    }
  }
  const pending = apply('VI Physics',{boardId:'icse'});
  assert.throws(()=>saveAdmission(s,owner,{...input,batchId:batchId('VI Physics')},pending.id),/choose Science/);
  // An application filed under the previous rule must be corrected before approval.
  s.run('UPDATE admissions SET board_id=? WHERE tenant=? AND id=?','cbse',owner.tenant,pending.id);
  assert.throws(()=>reviewAdmission(s,owner,pending.id,{status:'approved'}),/choose Science/);
  assert.equal(s.one('SELECT status FROM admissions WHERE tenant=? AND id=?',owner.tenant,pending.id).status,'pending');
  saveAdmission(s,owner,{...input,batchId:batchId('VI Science')},pending.id);
  const {studentId}=reviewAdmission(s,owner,pending.id,{status:'approved'});
  assert.throws(()=>enrol(s,owner,studentId,{batchId:batchId('VI Biology')}),/choose Science/);
  enrol(s,owner,studentId,{batchId:batchId('VI Mathematics')});
  assert.ok(apply('XI Physics',{name:'Senior applicant',classId:'xi'}).id);
});
test('Administrator portal authenticates matching roles; mismatched role entry cannot create a session',t=>{
  const {s,admin}=setup(t);
  const credentials={email:'admin@aptilore.example',password:demoPassword};
  assert.throws(()=>authenticate(s,{...credentials,portal:'owner'}),/portal/);
  assert.equal(getUser(s,authenticate(s,{...credentials,portal:'administrator'})).role,'administrator');
  const batches = learningBoard(s,admin).batches;
  assert.equal(batches.length,47);
  const subjects = ['Biology','Chemistry','Computer','English','Mathematics','Physics'];
  for (const level of ['VI','VII','VIII','IX','X','XI','XII']) {
    const expected = ['XI','XII'].includes(level) ? subjects : [...subjects,'Science'];
    for (const subject of expected) assert.ok(batches.some(b => b.name === level + ' ' + subject));
  }
});
test('Study materials, assignments and grading follow batch and family permissions',t=>{
  const {s,teacher,student,batch,parent,actor}=setup(t);
  publishLearning(s,teacher,{kind:'material',batchId:batch,title:'Lines',body:'A line has constant slope.'});
  const task=publishLearning(s,teacher,{kind:'assignment',batchId:batch,title:'Slope',body:'Find the slope.',maxMarks:10,dueAt:new Date(Date.now()+600000).toISOString()});
  assert.ok(learningBoard(s,student).items.some(row=>row.title==='Lines'));
  assert.throws(()=>publishLearning(s,actor('rohan'),{...examSpec(batch)}),/authorised/);
  assert.throws(()=>submitAssignment(s,parent,task.id,{body:'answer'}),/student login/);
  submitAssignment(s,student,task.id,{body:'Two'});
  const learner=learningBoard(s,teacher).submissions[0].student_id;
  assert.throws(()=>gradeAssignment(s,actor('rohan'),task.id,{studentId:learner,marks:10}),/not found/);
  gradeAssignment(s,teacher,task.id,{studentId:learner,marks:8,feedback:'Show your calculation.'});
  assert.equal(learningBoard(s,parent).submissions[0].marks,8);
  assert.throws(()=>submitAssignment(s,student,task.id,{body:'Edited'}),/graded/);
  s.run('DELETE FROM parent_links WHERE tenant=? AND student_id=? AND parent_id=?',parent.tenant,learner,parent.id);
  assert.equal(learningBoard(s,parent).submissions.length,0);
});

test('Only the owner can disable staff accounts and active sessions are immediately revoked',t=>{
  const {s,owner,admin,teacher}=setup(t);
  const credentials={email:'faculty@aptilore.example',password:demoPassword};
  const token=authenticate(s,credentials);
  assert.throws(()=>changeAccess(s,admin,teacher.id,false),/Owner access/);
  assert.throws(()=>changeAccess(s,owner,owner.id,false),/remain active/);
  changeAccess(s,owner,teacher.id,false);
  assert.equal(getUser(s,token),undefined);
  assert.throws(()=>authenticate(s,credentials),/Invalid email/);
  changeAccess(s,owner,teacher.id,true);
  assert.equal(getUser(s,authenticate(s,credentials)).role,'faculty');
});
test('Timed exams hide keys and provisional marks and lock a single final result',t=>{
  const {s,student,teacher,batch,parent}=setup(t);
  const {id}=publishLearning(s,teacher,examSpec(batch));
  assert.equal(learningBoard(s,student).items[0].questions,undefined);
  const first=startExam(s,student,id);
  assert.equal(first.questions[0].correct,undefined);
  assert.equal(startExam(s,student,id).expires_at,first.expires_at);
  assert.equal(saveExam(s,student,id,{answers:[1],finish:false}).score,null);
  assert.equal(learningBoard(s,parent).attempts[0].score,null);
  assert.equal(saveExam(s,student,id,{answers:[1],finish:true}).score,3);
  assert.equal(saveExam(s,student,id,{answers:[0],finish:true}).score,3);
  assert.equal(learningBoard(s,parent).attempts[0].score,3);
});
test('An expired exam grades the last saved answers even after a late submission',t=>{
  const {s,student,teacher,batch}=setup(t);
  const {id}=publishLearning(s,teacher,examSpec(batch));
  startExam(s,student,id);
  saveExam(s,student,id,{answers:[0],finish:false});
  s.run('UPDATE exam_attempts SET expires_at=? WHERE item_id=?',new Date(Date.now()-2000).toISOString(),id);
  assert.equal(saveExam(s,student,id,{answers:[1],finish:true}).score,0);
  assert.ok(learningBoard(s,student).attempts[0].submitted_at);
});
test('Production preflight rejects demos, invalid origins and missing owners; snapshots and monthly reports persist',async t=>{
  const root=mkdtempSync(join(tmpdir(),'vedzora-ops-')),db=join(root,'academy.sqlite'),out=join(root,'backups');
  const s=openStore(db);t.after(()=>s.db.close());
  const env={VEDZORA_PRODUCTION:'1',VEDZORA_DB:db,VEDZORA_BACKUP_DIR:out,VEDZORA_ORIGIN:'https://academy.example.org',VEDZORA_SECURE_COOKIE:'1'};
  assert.throws(()=>validateProduction(s,env),/owner/);
  createInstitute(s,{name:'Fixture Owner',email:'private-owner@example.test',password:'Private-Test-Password-012'});
  assert.equal(s.one('SELECT COUNT(*) n FROM batches').n,0);
  assert.equal(s.one("SELECT COUNT(*) n FROM catalogue WHERE kind='class'").n,7);
  assert.doesNotThrow(()=>validateProduction(s,env));
  assert.throws(()=>validateProduction(s,{...env,VEDZORA_ORIGIN:'http://academy.example.org'}),/HTTPS/);
  const date=new Date('2026-12-07T12:00:00Z');
  await maintenance(s,db,out,date);await maintenance(s,db,out,date);
  assert.deepEqual(readdirSync(out).sort(),['reports','vedzora-2026-12-07.sqlite']);
  assert.match(readFileSync(join(out,'reports','finance-2026-11.csv'),'utf8'),/Gross receipts/);
  assert.deepEqual(archivedReports(out),['2026-11']);
  assert.equal(archivedReportPath(out,'2026-11'),join(out,'reports','finance-2026-11.csv'));
  const copy=openStore(join(out,'vedzora-2026-12-07.sqlite'));try{assert.equal(copy.one('SELECT count(*) n FROM users').n,1);}finally{copy.db.close();}
  const demo=setup(t).s;assert.ok(isDemo(demo));assert.throws(()=>validateProduction(demo,env),/fictional/);
});
