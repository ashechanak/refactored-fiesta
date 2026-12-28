import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {openStore} from '../src/db.mjs';
import {createInstitute,seedDemo,demoPassword} from '../src/seed.mjs';
import {changeStudentPassword,getUser,authenticate,changeAccess,newPasswordHash} from '../src/auth.mjs';
import {savePublication,withdrawPublication} from '../src/published-syllabuses.mjs';
import * as core from '../src/core.mjs';
import * as reg from '../src/registration.mjs';
import * as profiles from '../src/profile-requests.mjs';
import {progress,publicApplication,programmes} from '../src/intake.mjs';
import {batchScope,learningBoard,publishLearning} from '../src/learning.mjs';
import {directory,familyPortal,dashboard} from '../src/read.mjs';
import {createApp} from '../server.mjs';

const form=(extra={})=>({name:'Example learner',guardian:'Example guardian',guardianPhone:'0000001992',consent:true,...extra});
const pwd='Acorn!Moth-482',email='child@fictional.example';
function fixture(t){
 const s=openStore(':memory:');t.after(()=>s.db.close());
 const a=createInstitute(s,{name:'Owner Example',email:'owner@fictional.example',password:randomUUID()});
 const apply=x=>{publicApplication(s,a.tenant,form({gender:'Female',...x}));return s.one('SELECT id FROM admissions ORDER BY rowid DESC').id};
 const grant=(id,x={})=>core.reviewAdmission(s,a,id,{status:'account',...x}).studentId;
 const login=()=>getUser(s,authenticate(s,{email,password:pwd}));
 return {s,a,apply,grant,login};
}
test('General approval activates one login without academic setup, charges or access to class materials',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 const id=apply({email,password:pwd});
 assert.throws(login,/Invalid/);
 assert.notEqual(s.one('SELECT password_hash FROM signup_secrets').password_hash,pwd);
 const st=grant(id);
 const learner=login();
 assert.equal(learner.role,'student');
 assert.equal(familyPortal(s,learner).children[0].id,st);
 assert.equal(reg.studentHome(s,learner).requests.length,0);
 assert.equal(directory(s,a).students[0].class_name,null);
 assert.equal(dashboard(s,a,core.localDate(s,a).slice(0,7)).metrics.students,1);
 assert.throws(()=>grant(id),/closed/);
 assert.throws(()=>apply({email,password:pwd}),/matching/);
 for(const table of ['batches','invoices','enrolments','signup_secrets','class_sessions'])assert.equal(s.one('SELECT count(*) n FROM '+table).n,0);
 assert.equal(s.one("SELECT count(*) n FROM catalogue WHERE kind='branch'").n,0);
 assert.equal(s.one("SELECT name FROM catalogue WHERE kind='session'").name,'2027–2028');
 assert.equal(reg.studentHome(s,learner).profile.session_id,null);
 const b=core.saveBatch(s,a,{name:'Math',classId:'xi',subjectId:'math'}).id;
 publishLearning(s,a,{kind:'material',batchId:b,title:'Class only',body:'Private assignment'});
 reg.decideSubjects(s,learner,{subjectIds:['math'],student:'someone-else'});
 const ask=reg.studentHome(s,learner).requests[0];
 assert.equal(ask.name,'Mathematics');
 reg.decideSubjects(s,a,{student:st,decisions:[{id:ask.id,status:'Approved'}]});
 assert.deepEqual(batchScope(s,learner),[]);
 assert.equal(JSON.stringify(learningBoard(s,learner)).includes('Private assignment'),false);
 core.enrol(s,a,st,{batchId:b});
 assert.equal(batchScope(s,learner).length,1);
 assert.equal(JSON.stringify(learningBoard(s,learner)).includes('Private assignment'),true);
});
test('One profile, multiple catalogue subjects, independent decisions and two enrolments',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 const id=apply({email,password:pwd,subjectIds:['physics','math','english','computer'],other:true,otherSubject:'Geology',classId:'xi',boardId:'cbse'});
 const items=reg.subjects(s,a.tenant,id);
 assert.equal(items.length,5);
 assert.equal(items[4].name,'Geology');
 reg.decideSubjects(s,a,{application:id,decisions:items.map(({id},i)=>({id,status:['Approved','Approved','Pending','Rejected','Withdrawn'][i]})),subjectIds:['chemistry']});
 const st=grant(id);
 const student=login();
 assert.equal(reg.studentHome(s,student).requests.length,6);
 assert.throws(()=>reg.decideSubjects(s,student,{decisions:[{id:items[3].id,status:'Approved'}]}),/staff/);
 for(const sub of ['physics','math','computer']){
   const batch=core.saveBatch(s,a,{name:sub,subjectId:sub,classId:'xi',fee:sub==='math'?'0':''});
   if(sub==='computer')assert.throws(()=>core.enrol(s,a,st,{batchId:batch.id}),/subject decision/);
   else core.enrol(s,a,st,{batchId:batch.id});
 }
 assert.equal(batchScope(s,student).length,2);
 assert.equal(reg.studentHome(s,student).requests.filter(x=>x.status==='Enrolled').length,2);
 assert.equal(s.one('SELECT count(*) n FROM students').n,1);
 assert.equal(s.one('SELECT count(*) n FROM invoices').n,0);
 assert.equal(s.one("SELECT COUNT(*) n FROM users WHERE role='student'").n,1);
});
test('Name-only drafts stay private, have no invented capacity or fee and can be completed and reactivated',t=>{
 const {s,a}=fixture(t);
  const {id}=core.saveBatch(s,a,{name:'New ideas',lifecycle:'draft'});
 const draft=directory(s,a).batches[0];
 assert.equal(draft.lifecycle,'draft');assert.equal(draft.active,0);
 for(const k of ['teacher_id','class_id','branch_id','session_id','capacity','board_id','fee_paise','starts_on','ends_on'])assert.equal(draft[k],null);
 assert.deepEqual(programmes(s,a.tenant,true),[]);
  core.saveBatch(s,a,{lifecycle:'active'},id); assert.equal(directory(s,a).batches[0].lifecycle,'active');
 core.saveBatch(s,a,{lifecycle:'active',classId:'vi',subjectId:'science',fee:'0'},id);
 for(const lifecycle of ['suspended','archived','active']){
   core.saveBatch(s,a,{lifecycle},id);
   const row=directory(s,a).batches[0];
   assert.equal(row.active,Number(lifecycle==='active'));assert.equal(row.fee_paise,0);
 }
 assert.equal(programmes(s,a.tenant,false).length,0);
});
test('Owner policy cannot disable consent or elevate staff access. Automatic approval never enrols',t=>{
 const {s,a,apply,login}=fixture(t);
 const teacher=core.saveAccount(s,a,{name:'Teacher',email:'faculty@fictional.example',password:randomUUID(),role:'faculty'});
 assert.throws(()=>reg.configure(s,teacher,{automatic:true}),/Owner/);
 assert.throws(()=>reg.configure(s,a,{consent:false}),/settings/);
 reg.configure(s,a,{subject:true,multiple:false,school:true});
 assert.throws(()=>apply({}),/school/i);
 assert.throws(()=>apply({schoolName:'Test'}),/subject/);
 assert.throws(()=>apply({schoolName:'Test',subjectIds:['english','math']}),/one subject/);
 reg.configure(s,a,{automatic:true,school:false,subject:false});
 assert.throws(()=>apply({consent:false}),/consent/);
 const id=apply({email,password:pwd,subjectId:'english',role:'owner'});
 assert.equal(login().role,'student');assert.equal(s.one('SELECT status FROM admissions WHERE id=?',id).status,'approved');
 assert.equal(s.one('SELECT COUNT(*) n FROM enrolments').n,0);
 assert.throws(()=>reg.configure(s,a,{documents:true}),/manual/);
 reg.configure(s,a,{automatic:false,free:false});
 assert.throws(()=>apply({name:'New'}),/closed/);
});
test('Bulk decisions need confirmation, reject unauthorized access and roll back together on a full batch',t=>{
 const {s,a,apply}=fixture(t);
 const ids=[apply({name:'A'}),apply({name:'B'})];
 assert.throws(()=>core.bulk(s,a,{mode:'account',ids}),/Confirm/);
 assert.throws(()=>core.bulk(s,{...a,role:'administrator'},{mode:'account',ids,confirm:true}),/Owner/);
 core.bulk(s,a,{mode:'account',ids,confirm:true});
 const students=directory(s,a).students.map(x=>x.id);
 const batchId=core.saveBatch(s,a,{name:'Test',classId:'vi',subjectId:'math',capacity:1}).id;
 const job={mode:'enrol',batchId,ids:students,confirm:true};
 assert.throws(()=>core.bulk(s,a,job),/full/);
 assert.equal(s.one('SELECT count(*) n FROM enrolments').n,0);
 core.saveBatch(s,a,{capacity:2},batchId);
 core.bulk(s,a,job);
 assert.equal(s.one('SELECT count(*) n FROM enrolments').n,2);
});
test('Student recovery expires, is single use and invalidates previous sessions. Suspension cancels outstanding codes',t=>{
 const {s,a,apply,grant,login}=fixture(t);grant(apply({email,password:pwd}));
 const session=authenticate(s,{email,password:pwd}),st=getUser(s,session);
 assert.throws(()=>reg.issueReset(s,st,st.id),/Owner/);
 assert.throws(()=>reg.issueReset(s,a,a.id),/student/);
 const first=reg.issueReset(s,a,st.id);
 s.run('UPDATE student_resets SET expires=0');
 assert.throws(()=>reg.useReset(s,{...first,email,password:randomUUID()}),/expired/);
 const next={...reg.issueReset(s,a,st.id),email,password:'Birch#82Tidal'};
 assert.notEqual(s.one('SELECT digest FROM student_resets').digest,next.code);
 reg.useReset(s,next);
 assert.equal(getUser(s,session),undefined);assert.throws(login,/Invalid/);
 assert.throws(()=>reg.useReset(s,next),/expired/);
 const current=authenticate(s,next);
 const token=reg.issueReset(s,a,st.id);
 changeAccess(s,a,st.id,false);assert.equal(getUser(s,current),undefined);
 changeAccess(s,a,st.id,true);assert.throws(()=>reg.useReset(s,{...next,...token}),/expired/);
 assert.ok(authenticate(s,next));
 assert.ok(!JSON.stringify(reg.desk(s,a)).includes(next.password));
});

test('A file from migration 25 retains its pending application, previous login and original subject after migration and restart',t=>{
 const path=join(mkdtempSync(join(tmpdir(),'aptilore-fixture-')),'sample.sqlite');
 const db=new DatabaseSync(path);
 const migrations=new URL('../migrations/',import.meta.url);
 db.exec('CREATE TABLE schema_migrations(version TEXT PRIMARY KEY) STRICT');
 for(const f of readdirSync(migrations).filter(f=>f.endsWith('.sql')&&f<'026').sort()){
   db.exec(readFileSync(new URL(f,migrations),'utf8'));
   db.prepare('INSERT INTO schema_migrations VALUES (?)').run(f);
 }
 db.exec(`INSERT INTO institutes(id,name,tagline,timezone,accent,contact) VALUES('demo','Fixture','Test','Asia/Kolkata','#111111','');
 INSERT INTO catalogue SELECT 'demo',id,kind,name FROM standard_catalogue;
 INSERT INTO catalogue VALUES('demo','year','session','Session');
 INSERT INTO catalogue VALUES('demo','branch','branch','North');`);
 const pass=randomUUID();
 for(const role of ['owner','student'])db.prepare('INSERT INTO users(tenant,id,name,email,password,role) VALUES(?,?,?,?,?,?)').run('demo',role,role,role+'@example.test',newPasswordHash(pass),role);
 db.exec(`INSERT INTO students(tenant,id,number,name,class_id,board_id,session_id,status,admitted_on,user_id) VALUES('demo','old','N1','Previous','vi','cbse','year','active','2026-01-01','student');
 INSERT INTO batches(tenant,id,name,class_id,subject_id,branch_id,session_id,capacity,fee_paise,starts_on,ends_on) VALUES('demo','b','Batch','vi','science','branch','year',8,50000,'2026-01-01','2099-01-01');
 INSERT INTO enrolments VALUES('demo','old','b','2026-01-01',NULL);
 INSERT INTO admissions(tenant,id,name,phone,guardian,guardian_phone,class_id,board_id,consent,status,created_at,subject_id)
 VALUES('demo','old-app','New learner','','Guardian','0000011111','vi','cbse',1,'pending','2026-01-01','math');
 INSERT INTO public_admission_sources VALUES('demo','old-app','2026-01-01','admissions-v2')`);
 db.close();
 let s=openStore(path);
 const previous=getUser(s,authenticate(s,{email:'student@example.test',password:pass}));
 const a=getUser(s,authenticate(s,{email:'owner@example.test',password:pass}));
 assert.equal(familyPortal(s,previous).children[0].id,'old');
 assert.equal(reg.subjects(s,'demo','old-app')[0].subject_id,'math');
 assert.equal(directory(s,a).students[0].gender,null);
 assert.equal(directory(s,a).applications[0].gender,null);
 core.profile(s,a,'old',{name:'Corrected learner',gender:'Other'});
 assert.equal(reg.studentHome(s,previous).requests[0].status,'Enrolled');
 const newId=core.reviewAdmission(s,a,'old-app',{status:'account',email,password:pwd}).studentId;
 s.db.close();s=openStore(path);t.after(()=>s.db.close());
 assert.equal(core.getStudent(s,a.tenant,'old').gender,'Other');
 assert.equal(core.getStudent(s,a.tenant,newId).gender,null);
 assert.equal(getUser(s,authenticate(s,{email:'student@example.test',password:pass})).name,'Corrected learner');
 assert.equal(s.one('PRAGMA foreign_keys').foreign_keys,1);assert.deepEqual(s.all('PRAGMA foreign_key_check'),[]);
 assert.equal(s.one('PRAGMA integrity_check').integrity_check,'ok');
 assert.equal(s.one('SELECT COUNT(*) n FROM public_admission_sources').n,1);
 assert.equal(s.one('SELECT fee_paise FROM batches').fee_paise,50000);
  assert.deepEqual({...s.one("SELECT id,name,class_id,subject_id,branch_id,session_id,capacity,fee_paise,starts_on,ends_on,active,board_id,lifecycle FROM batches WHERE tenant='demo' AND id='b'")},{id:'b',name:'Batch',class_id:'vi',subject_id:'science',branch_id:'branch',session_id:'year',capacity:8,fee_paise:50000,starts_on:'2026-01-01',ends_on:'2099-01-01',active:1,board_id:null,lifecycle:'active'});
 assert.equal(s.one('SELECT count(*) n FROM enrolments').n,1);
 assert.equal(reg.studentHome(s,getUser(s,authenticate(s,{email,password:pwd}))).profile.id,newId);
 assert.equal(reg.subjects(s,'demo','old-app').length,1);
});
test('Private HTTP endpoints restrict staff, students and parents. No login hashes are returned to the owner',async t=>{
 const s=openStore(':memory:'),a=seedDemo(s),app=createApp(s);
 await new Promise(done=>app.listen(0,'127.0.0.1',done));
 t.after(()=>{app.closeAllConnections();app.close();s.db.close()});
 const origin='http://127.0.0.1:'+app.address().port;
 const hit=(path,cookie,body)=>fetch(origin+'/api/'+path,{headers:{origin,cookie,'content-type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
 const sign=async name=>{
   const res=await hit('login','',{email:name+'@aptilore.example',password:demoPassword});
   assert.equal(res.status,200);return res.headers.get('set-cookie').split(';')[0];
 };
 assert.equal((await hit('registrations','')).status,401);
 for(const who of ['faculty','parent','student']){
   const c=await sign(who);
   assert.equal((await hit('registrations',c)).status,403);
   assert.equal((await hit('registration-settings',c,{automatic:true})).status,403);
   assert.equal((await hit('accounts/'+a.id+'/reset',c,{})).status,403);
   assert.equal((await hit('my-registration',c)).status,who==='student'?200:403);
   if(who!=='student')assert.equal((await hit('subject-requests',c,{subjectIds:['math']})).status,403);
 }
 const c=await sign('owner');
 for(const p of ['registrations','directory']){
   const r=await hit(p,c);
   assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
   assert.doesNotMatch(await r.text(),/"password"|password_hash|signup_secrets|token_hash/);
 }
});
test('A student must know their current password. Changing it expires sessions and recovery codes',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 grant(apply({email,password:pwd}));
 const actor=login(),password='Stone$Night83';
 const {code}=reg.issueReset(s,a,actor.id);
 assert.throws(()=>changeStudentPassword(s,a,{current:pwd,password}),/Student/);
 assert.throws(()=>changeStudentPassword(s,actor,{current:'wrong',password}),/current/);
 changeStudentPassword(s,actor,{current:pwd,password});
 assert.equal(s.one('SELECT count(*) n FROM auth_sessions').n,0);
 assert.throws(login,/Invalid/);
 assert.throws(()=>reg.useReset(s,{email,code,password:randomUUID()}),/invalid/);
 assert.equal(getUser(s,authenticate(s,{email,password})).id,actor.id);
});
test('Profile edits, review controls, in-app alerts and corrections preserve one application',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 reg.configure(s,a,{documents:true,consultation:true});
 const id=apply({email,password:pwd,subjectIds:['math']});
 assert.ok(core.notices(s,a).some(x=>x.title==='New registration'));
 core.reviewAdmission(s,a,id,{status:'correction'});
 assert.equal(s.one('SELECT stage FROM admissions').stage,'Correction requested');
 core.reviewAdmission(s,a,id,{status:'pending'});
 assert.throws(()=>grant(id),/consultation/);
 assert.throws(()=>grant(id,{consulted:true}),/document/);
 const student=grant(id,{consulted:true,documents:true});
 const actor=login();
 assert.equal(core.notices(s,actor).length,0);
 core.profile(s,a,student,{classId:'vi',boardId:'cbse',schoolName:'Fictional academy'});
 assert.equal(reg.studentHome(s,actor).profile.school_name,'Fictional academy');
 core.profile(s,a,student,{classId:'',boardId:'',schoolName:''});
 assert.equal(reg.studentHome(s,actor).profile.class_id,null);
 reg.decideSubjects(s,actor,{subjectIds:['english']});
 assert.ok(core.notices(s,a).some(x=>x.title.startsWith('New subject request')));
 reg.configure(s,a,{notifications:false});
 assert.equal(core.notices(s,a).length,0);
 assert.equal(s.one('SELECT count(*) n FROM admissions').n,1);
});
test('End enrolments by subject only with confirmation, keeping other classes and history',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 const student=grant(apply({email,password:pwd,subjectIds:['math','english']}));
 const actor=login();
 for(const subjectId of ['math','english']){
   const batchId=core.saveBatch(s,a,{classId:'vi',subjectId,name:subjectId}).id;
   core.enrol(s,a,student,{batchId});
 }
 const id=reg.studentHome(s,actor).requests.find(x=>x.subject_id==='math').id;
 const update={student,decisions:[{id,status:'Completed'}]};
 assert.throws(()=>reg.decideSubjects(s,a,update),/Confirm/);
 update.confirmEnd=true;
 assert.throws(()=>reg.decideSubjects(s,a,update),/first day/);
 s.run("UPDATE enrolments SET starts_on='2020-01-01'");
 reg.decideSubjects(s,a,update);
 assert.equal(s.one('SELECT count(*) n FROM enrolments').n,2);
 assert.equal(s.one('SELECT count(*) n FROM enrolments WHERE ends_on IS NULL').n,1);
 assert.equal(batchScope(s,actor).length,1);
 assert.equal(reg.studentHome(s,actor).requests.find(x=>x.id===id).status,'Completed');
});

test('Rejection and legacy cancellation both retire pending sign-in and close subject requests',t=>{
 const {s,a,apply,login}=fixture(t);
 for(const how of ['rejected','Cancelled']){
   const id=apply({email,password:pwd,subjectIds:['math','english']});
   if(how==='rejected')core.reviewAdmission(s,a,id,{status:how});
   else progress(s,a,id,{status:how});
   assert.equal(s.one('SELECT COUNT(*) n FROM signup_secrets').n,0);
   assert.ok(reg.subjects(s,a.tenant,id).every(x=>x.status==='Rejected'));
   assert.throws(login,/Invalid/);
   assert.throws(()=>core.reviewAdmission(s,a,id,{status:'account'}),/closed/);
 }
});

test('The homepage welcome follows public registration settings and stays off other pages',async t=>{
 const {s,a}=fixture(t);
 const app=createApp(s);
 await new Promise(done=>app.listen(0,'127.0.0.1',done));
 t.after(()=>{app.closeAllConnections();app.close()});
 const page=async path=>(await fetch('http://127.0.0.1:'+app.address().port+path)).text();
 const welcome=async()=> (await page('/')).match(/<dialog id="admissions-welcome"[^]*?<\/dialog>/)?.[0];
 const dialog=await welcome();
 assert.match(dialog,/data-auto="true"/);
 for(const path of ['/admissions#registration','/request-callback','/book-a-demo','/free-study-material']){
   assert.ok(dialog.includes('href="'+path+'"'));
 }
 assert.doesNotMatch(dialog,/vedzora/i);
 assert.doesNotMatch(await page('/admissions'),/id="admissions-welcome"/);
 reg.configure(s,a,{free:false});
 const closed=await welcome();
 assert.match(closed,/data-auto="false"/);
 assert.match(closed,/href="\/contact"/);
 assert.doesNotMatch(closed,/Apply for admission/);
 reg.configure(s,a,{free:true});
 assert.match(await welcome(),/data-auto="true"/);
});

test('Staff records can omit public academic fields and optional notes without weakening consent or fee checks',t=>{
 const {s,a,apply,grant}=fixture(t);
 reg.configure(s,a,{email:true,subject:true,session:true,batch:true,board:true,level:true,school:true});
 assert.throws(()=>apply({}),/school/i);
 assert.throws(()=>core.saveAdmission(s,a,form({consent:false})),/consent/);
 const {id}=core.saveAdmission(s,a,form());
 assert.ok(grant(id));
 assert.equal(s.one('SELECT count(*) n FROM enrolments').n,0);
 const payment={category:'Stationery',amount:'10',paidOn:core.localDate(s,a)};
 core.recordExpense(s,a,payment);
 assert.equal(s.one('SELECT description FROM expenses').description,'');
 assert.throws(()=>core.recordExpense(s,a,{...payment,amount:''}));
 assert.equal(s.one('SELECT count(*) n FROM expenses').n,1);
});
test('Blank and partial batches work for admission',t=>{
  const {s,a}=fixture(t);
  const one=core.saveBatch(s,a,{}).id;
  const two=core.saveBatch(s,a,{classId:'xi'}).id;
  const b=s.one('SELECT * FROM batches WHERE tenant=? AND id=?',a.tenant,one);
  assert.equal(b.lifecycle,'active');
  assert.equal(b.class_id,null);
  assert.equal(b.subject_id,null);
  assert.equal(b.name,null);
  assert.equal(b.name,s.one('SELECT name FROM batches WHERE tenant=? AND id=?',a.tenant,two).name);
  const {id}=core.saveAdmission(s,a,form({classId:'xi',boardId:'cbse',subjectIds:['math'],batchId:one}));
  const result=core.reviewAdmission(s,a,id,{status:'approved',batchId:one});
  assert.equal(s.one('SELECT count(*) n FROM enrolments WHERE batch_id=?',one).n,1);
  assert.throws(()=>core.saveBatch(s,a,{classId:'xii'},one),/conflicts/);
  assert.equal(s.one('SELECT class_id FROM batches WHERE id=?',one).class_id,null);
  core.saveBatch(s,a,{classId:'xi'},one);
  assert.equal(s.one('SELECT class_id FROM batches WHERE id=?',one).class_id,'xi');
  assert.throws(()=>core.saveBatch(s,a,{classId:'xii'},one),/existing class/);
  assert.throws(()=>core.saveBatch(s,a,{subjectId:'math'},one),/existing class/);
});
test('Blank batch persists across SQLite restart',async()=>{
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const dir=mkdtempSync(join(tmpdir(),'aptilore-batch-'));
  const path=join(dir,'store.sqlite');
  let s;
  try{
    s=openStore(path);
    const a=createInstitute(s,{name:'Owner Example',email:'owner@fictional.example',password:randomUUID()});
    const {id}=core.saveBatch(s,a,{name:'',lifecycle:''});
    const partial=core.saveBatch(s,a,{classId:'xi',capacity:'18'}).id;
    assert.notEqual(id,partial);
    s.db.close();s=null;
    s=openStore(path);
    const b=s.one('SELECT * FROM batches WHERE tenant=? AND id=?',a.tenant,id);
    assert.ok(b);
    const second=s.one('SELECT * FROM batches WHERE tenant=? AND id=?',a.tenant,partial);
    assert.equal(second.name,null);
    assert.equal(second.class_id,'xi');
    assert.equal(second.capacity,18);
    assert.equal(second.lifecycle,'active');
    assert.equal(second.active,1);
    assert.equal(b.active,1);
    assert.equal(b.name,null);
    assert.equal(b.lifecycle,'active');
    for(const k of ['class_id','subject_id','teacher_id','branch_id','session_id','board_id','capacity','fee_paise','starts_on','ends_on'])assert.equal(b[k],null);
  }finally{
    if(s)s.db.close();
    rmSync(dir,{recursive:true,force:true});
  }
});

test('Session selection and custom staff sessions survive approval and stay optional',t=>{
 const {s,a,grant}=fixture(t);
 const id=core.saveAdmission(s,a,form({sessionId:'academic-2027'})).id;
 const student=grant(id);
 assert.equal(directory(s,a).students.find(x=>x.id===student).session,'2027–2028');
 const other=core.saveAdmission(s,a,form({name:'Second student',newSession:'2028–2029'})).id;
 assert.equal(directory(s,a).applications.find(x=>x.id===other).session,'2028–2029');
 assert.throws(()=>core.saveAdmission(s,{tenant:a.tenant},form({newSession:'Unauthorized'})),/Staff/);
 assert.throws(()=>core.saveAdmission(s,a,form({newSession:'Not saved'})),/matching/);
 assert.equal(s.one("SELECT 1 FROM catalogue WHERE name='Not saved'"),undefined);
 assert.throws(()=>grant(other,{sessionId:'math'}),/session/);
 grant(other,{sessionId:'academic-2027'});
 assert.equal(directory(s,a).students.filter(x=>x.session_id==='academic-2027').length,2);
});

test('Publication fills a blank course transactionally and follows the enrolled learner and board',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 const student=grant(apply({email,password:pwd,boardId:'cbse',sessionId:'academic-2027'}));
 const learner=login();
 const batchId=core.saveBatch(s,a,{name:'Example batch'}).id;
 core.enrol(s,a,student,{batchId});
 const data={batchId,classId:'viii',subjectId:'math',content:'Fictional first term',boardId:'cbse'};
 const portal=()=>familyPortal(s,learner).children[0];
 assert.throws(()=>savePublication(s,a,{...data,boardId:'isc'}),/board/);
 assert.equal(portal().class_name,null);
 assert.equal(reg.studentHome(s,learner).requests.length,0);
 assert.throws(()=>savePublication(s,a,{...data,subjectId:''}),/class and subject/);
 const {id}=savePublication(s,a,data);
 const p=portal();
 assert.equal(p.class_name,'Class VIII');
 assert.equal(p.batches,'Example batch');
 assert.equal(p.courses[0].subject,'Mathematics');
 assert.equal(p.courses[0].syllabuses[0].publication_id,id);
 assert.equal(reg.studentHome(s,learner).requests[0].status,'Enrolled');
 assert.equal(reg.studentHome(s,learner).profile.session_id,'academic-2027');
 assert.throws(()=>savePublication(s,a,{...data,classId:'xi'}),/differs/);
 assert.throws(()=>savePublication(s,learner,data),/educator/);
 savePublication(s,a,{...data,boardId:'icse'});
 assert.equal(portal().courses[0].syllabuses.length,1);
 savePublication(s,a,{content:'Revised text'},id);
 assert.equal(s.one('SELECT p.content FROM student_syllabuses v JOIN public_syllabuses p ON (p.tenant,p.id)=(v.tenant,v.publication_id) WHERE v.tenant=? AND v.student_id=?',a.tenant,student).content,'Revised text');
 const next=core.saveBatch(s,a,{name:'Example English',classId:'viii',subjectId:'english'}).id;
 savePublication(s,a,{...data,batchId:next,subjectId:'english'});
 assert.equal(portal().courses.length,1);
 core.enrol(s,a,student,{batchId:next});
 assert.equal(portal().courses.length,2);
 assert.match(portal().batches,/Example English/);
 withdrawPublication(s,a,id);
 assert.equal(portal().courses.find(b=>b.id===batchId).syllabuses.length,0);
 assert.deepEqual(s.all('PRAGMA foreign_key_check'),[]);
});

test('Personal corrections reach the profile, portal and card without changing student login credentials',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 const student=grant(apply({email,password:pwd}));
 const user=login();
 const original=directory(s,a).students[0];
 const fields={name:'Fictional Learner',email:'new@example.test',phone:'+91 00000 00291',guardian:'Updated Guardian',guardianPhone:'0000000292',dob:'2013-05-12'};
 assert.throws(()=>core.profile(s,user,student,fields),/Staff/);
 assert.throws(()=>core.profile(s,{...a,tenant:'other'},student,fields),/not found/);
 core.profile(s,a,student,fields);
 const updated=directory(s,a).students[0];
 assert.equal(updated.number,original.number);
 assert.equal(updated.name,fields.name);
 assert.equal(updated.email,fields.email);
 assert.equal(updated.phone,fields.phone);
 assert.equal(updated.guardian,fields.guardian);
 assert.equal(updated.guardian_phone,fields.guardianPhone);
 assert.equal(updated.dob,fields.dob);
 assert.equal(login().name,fields.name);
 assert.equal(login().email,email);
 assert.equal(familyPortal(s,user).children[0].name,fields.name);
 assert.equal(reg.studentHome(s,user).profile.name,fields.name);
 assert.throws(()=>core.profile(s,a,student,{name:'   '}),/student name/);
 for(const invalid of [{phone:'abc'},{guardianPhone:'123'},{dob:'9999-12-31'},{email:'malformed'}]){
   assert.throws(()=>core.profile(s,a,student,{...invalid,name:'This must roll back'}));
   assert.equal(login().name,fields.name);
 }
 core.profile(s,a,student,{phone:'',email:'',dob:''});
 const cleared=directory(s,a).students[0];
 assert.equal(cleared.phone,'');
 assert.equal(cleared.email,null);
 assert.equal(cleared.dob,null);
 assert.equal(cleared.guardian_phone,fields.guardianPhone);
 assert.equal(login().id,user.id);
});

test('Syllabus subjects can differ from an enrolled batch without changing students or other publications',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 const student=grant(apply({email,password:pwd,classId:'ix',boardId:'cbse'}));
 const batchId=core.saveBatch(s,a,{name:'Fictional IX',classId:'ix',subjectId:'science'}).id;
 core.enrol(s,a,student,{batchId});
 const learner=login();
 const base={batchId,boardId:'cbse',classId:'ix'};
 const original=savePublication(s,a,{...base,content:'Science text'});
 const extra=savePublication(s,a,{...base,subjectId:'english',content:'New text'});
 const course=()=>familyPortal(s,learner).children[0].courses[0];
 assert.equal(course().subject,'Science');
 assert.deepEqual(course().syllabuses.map(g=>g.subject),['English','Science']);
 assert.throws(()=>savePublication(s,a,{subjectId:'science',content:'Duplicate'},extra.id),/already exists/);
 assert.throws(()=>savePublication(s,a,{subjectId:'physics',content:'Wrong board'},extra.id),/subject/);
 assert.throws(()=>savePublication(s,a,{...base,subjectId:'ix',content:'Invalid'}),/valid class/);
 assert.throws(()=>savePublication(s,{...a,tenant:'other'},{subjectId:'math',content:'Invalid'},extra.id),/unavailable/);
 assert.equal(s.one('SELECT content FROM public_syllabuses WHERE id=?',extra.id).content,'New text');
 savePublication(s,a,{subjectId:'math',content:'Updated maths'},extra.id);
 assert.deepEqual(course().syllabuses.map(g=>g.subject),['Mathematics','Science']);
 assert.equal(course().syllabuses[0].publication_id,extra.id);
 assert.equal(s.one('SELECT content FROM public_syllabuses WHERE id=?',original.id).content,'Science text');
 assert.equal(course().subject,'Science');
 assert.deepEqual(reg.studentHome(s,learner).requests.map(r=>r.subject_id),['science']);
 assert.deepEqual(s.all('PRAGMA foreign_key_check'),[]);
});

test('Gender is mandatory for student registration and editable with the name in Student Accounts',t=>{
 const {s,a,apply,grant,login}=fixture(t);
 for(const gender of [undefined,null,'',' ',false,'Unlisted',['Male']])
   assert.throws(()=>apply({gender}),/gender/i);
 assert.equal(directory(s,a).applications.length,0);
 const id=apply({email,password:pwd,gender:'Non-binary'});
 assert.equal(directory(s,a).applications[0].gender,'Non-binary');
 const student=grant(id);
 const account=()=>directory(s,a).students.find(x=>x.id===student);
 assert.equal(account().gender,'Non-binary');
 const {number,user_id}=account();
 const admin={...a,role:'administrator'};
 core.profile(s,admin,student,{name:'New Example',gender:'Male'});
 assert.equal(login().name,'New Example');
 assert.equal(directory(s,admin).students[0].gender,'Male');
 assert.equal(account().number,number);
 assert.equal(account().user_id,user_id);
 assert.equal(directory(s,a).applications[0].gender,'Non-binary');
 assert.throws(()=>core.profile(s,login(),student,{gender:'Other'}),/staff/i);
 assert.throws(()=>core.profile(s,a,student,{gender:'invalid',name:'Rejected'}),/gender/i);
 core.profile(s,a,student,{schoolName:'Sample school'});
 assert.equal(account().gender,'Male');
 assert.equal(account().name,'New Example');
 core.profile(s,a,student,{gender:''});
 assert.equal(account().gender,null);
 const staffId=core.saveAdmission(s,a,form({name:'Staff entry'})).id;
 assert.equal(core.getStudent(s,a.tenant,grant(staffId)).gender,null);
 const pending=apply({name:'New application',gender:'Other'});
 core.saveAdmission(s,a,form({name:'Amended application'}),pending);
 assert.equal(directory(s,a).applications.find(x=>x.id===pending).gender,'Other');
 core.saveAdmission(s,a,form({name:'Amended application',gender:'Female'}),pending);
 assert.equal(core.getStudent(s,a.tenant,grant(pending)).gender,'Female');
});

test('Profile and login changes stay private until the institute owner approves the whole request',t=>{
 const {s,a,grant,apply,login}=fixture(t);
 const id=grant(apply({email,password:pwd}));
 const token=authenticate(s,{email,password:pwd}),user=getUser(s,token);
 const number=profiles.mine(s,user).profile.number;
 const pixels=Buffer.alloc(240*240*4,127).toString('base64');
 const loginEmail='learner-new@fictional.example';
 const changes={name:'New Learner',loginEmail,email:'contact@fictional.example',gender:'Other',
   phone:'0000002345',schoolName:'Academy',dob:'2011-12-11',pixels,consent:true};
 for(const fields of [{name:user.name},{role:'owner'},{id},{email:'abc'},{phone:'bad'},{gender:''},
   {pixels},{pixels:'abc',consent:true},{name:''},{dob:'2999-12-31'}])assert.throws(()=>profiles.submit(s,user,fields));
 const request=profiles.submit(s,user,changes).id;
 assert.throws(()=>profiles.submit(s,user,changes),/already/);
 assert.equal(profiles.mine(s,user).request.status,'pending');
 assert.equal(profiles.mine(s,user).profile.has_photo,0);
 assert.equal(profiles.mine(s,user).profile.name,user.name);
 assert.equal(profiles.pending(s,a)[0].id,request);
 assert.equal(profiles.review(s,a,request).request.changes.loginEmail,loginEmail);
 assert.ok(profiles.review(s,a,request).request.photo.startsWith('iVBOR'));
 assert.throws(()=>profiles.review(s,{...a,tenant:'other'},request),/unavailable/);
 for(const actor of [user,{...a,role:'administrator'},{...a,role:'parent'},{...a,role:'faculty'}]){
   assert.throws(()=>profiles.review(s,actor,request),/Owner/);
   assert.throws(()=>profiles.pending(s,actor),/Owner/);
   assert.throws(()=>profiles.decide(s,actor,request,{status:'approved',verified:true}),/authorised/);
 }
 assert.throws(()=>profiles.decide(s,a,request,{status:'approved'}),/Verify/);
 assert.equal(login().name,user.name);
 reg.issueReset(s,a,user.id);
 profiles.decide(s,a,request,{status:'approved',verified:true,note:'Verified'});
 assert.equal(getUser(s,token),undefined);
 assert.equal(s.one('SELECT count(*) n FROM student_resets').n,0);
 assert.throws(login,/Invalid/);
 const updated=getUser(s,authenticate(s,{email:loginEmail,password:pwd}));
 assert.equal(updated.id,user.id);
 assert.equal(updated.name,changes.name);
 assert.equal(getUser(s,authenticate(s,{email:number,password:pwd,portal:'student'})).id,user.id);
 const result=profiles.mine(s,updated);
 for(const k of ['name','email','phone','gender','schoolName','dob','loginEmail'])assert.equal(result.profile[k],changes[k]);
 assert.equal(result.profile.has_photo,1);
 assert.equal(result.request.status,'approved');
 assert.equal(result.request.photo,null);
 assert.equal(result.request.note,'Verified');
 assert.equal(result.profile.id,id);
 assert.equal(profiles.pending(s,a).length,0);
 assert.throws(()=>profiles.decide(s,a,request,{status:'approved',verified:true}),/closed/);
});

test('Withdrawals, conflicts, duplicate email and declined changes preserve existing profiles',t=>{
 const {s,a,grant,apply,login}=fixture(t);
 const student=grant(apply({email,password:pwd}));
 const u=login(),other='another@fictional.example';
 grant(apply({name:'Another learner',email:other,password:pwd}));
 const second=getUser(s,authenticate(s,{email:other,password:pwd}));
 const {id}=profiles.submit(s,u,{loginEmail:other,name:'Pending name'});
 assert.equal(profiles.mine(s,second).request,null);
 assert.throws(()=>profiles.decide(s,second,id,{status:'withdrawn'}),/own/);
 assert.throws(()=>profiles.decide(s,a,id,{status:'approved',verified:true}),/in use/);
 assert.equal(login().name,u.name);
 profiles.decide(s,u,id,{status:'withdrawn'});
 assert.equal(profiles.mine(s,u).request.status,'withdrawn');
 const next=profiles.submit(s,u,{name:'New learner'}).id;
 core.profile(s,a,student,{name:'Updated independently'});
 assert.equal(profiles.review(s,a,next).stale,true);
 assert.throws(()=>profiles.decide(s,a,next,{status:'approved'}),/profile changed/i);
 profiles.decide(s,a,next,{status:'declined',note:'Please resubmit.'});
 assert.equal(profiles.mine(s,u).request.note,'Please resubmit.');
 assert.equal(login().name,'Updated independently');
 const contact=profiles.submit(s,u,{email:'details@fictional.example'}).id;
 profiles.decide(s,a,contact,{status:'approved'});
 assert.equal(login().email,email);
 assert.equal(profiles.mine(s,u).profile.email,'details@fictional.example');
});
