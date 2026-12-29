import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {openStore} from '../src/db.mjs';
import {createInstitute,seedDemo} from '../src/seed.mjs';
import {localDate,saveBatch,saveSession,cancelSession,saveAccount} from '../src/core.mjs';
import {addDays} from '../src/validation.mjs';
import {publishLearning,submitAssignment,gradeAssignment,startExam,saveExam} from '../src/learning.mjs';
import {desk,saveDraft,saveLesson,event,schoolCalendar,study,updateStudy,promote,notifications,readNotice} from '../src/unified.mjs';
import {coursework,readCoursework} from '../src/coursework.mjs';

function setup(t){
  const s=openStore(':memory:');t.after(()=>s.db.close());
  const owner=seedDemo(s),actor=user=>s.one('SELECT id,tenant,role FROM users WHERE tenant=? AND email=?',owner.tenant,user+'@aptilore.example');
  const student=actor('student'),teacher=actor('faculty'),other=actor('rohan'),parent=actor('parent');
  const id=s.one('SELECT id FROM students WHERE user_id=?',student.id).id;
  const batchId=s.one('SELECT batch_id FROM enrolments WHERE student_id=?',id).batch_id;
  const day=localDate(s,owner);
  const view=(a=student,query={})=>desk(s,a,new URLSearchParams(query));
  const task=()=>publishLearning(s,teacher,{batchId,kind:'assignment',title:'Algebra',chapter:'Functions',body:'Explain your process.',maxMarks:10,dueAt:new Date(Date.now()+1000000).toISOString()}).id;
  return {s,owner,student,teacher,other,parent,id,batchId,day,view,task};
}
test('Scheduled and conducted lessons use dated access, meeting permissions, conflict control and holiday rules',t=>{
  const {s,owner,student,teacher,other,parent,id,batchId,day,view}=setup(t);
  const row=view().schedule.find(r=>r.date===day);
  const change={revision:0,mode:'Online',kind:'Regular',meeting:'https://example.org/lesson',topic:'Lines'};
  assert.throws(()=>saveLesson(s,other,row.id,change),/unavailable/);
  assert.throws(()=>saveLesson(s,student,row.id,change),/Teaching/);
  assert.throws(()=>saveLesson(s,teacher,row.id,{...change,meeting:'javascript:invalid'}),/HTTPS/);
  assert.throws(()=>saveLesson(s,teacher,row.id,{...change,notes:'Too early'}),/conducted/);
  saveLesson(s,teacher,row.id,change);
  assert.equal(view(parent,{child:id}).schedule.find(x=>x.date===day).meeting,change.meeting);
  assert.throws(()=>saveLesson(s,teacher,row.id,{...change,topic:'Updated'}),/changed/);
  assert.throws(()=>view(parent,{child:'unknown'}),/unavailable/);
  const past=view().schedule.find(x=>x.date<day);
  saveLesson(s,teacher,past.id,{...change,notes:'Linear equations',coverage:25});
  assert.equal(view().schedule.find(x=>x.id===past.id).coverage,25);
  const input={batchId,date:day,starts:'15:30',ends:'16:30',teacherId:other.id};
  assert.throws(()=>saveSession(s,owner,input,row.id),/conflict/);
  input.starts='17:30';input.ends='18:30';
  saveSession(s,owner,input,row.id);
  const moved=view().schedule.find(x=>x.id===row.id);
  assert.ok(moved.moved&&moved.substitute);
  assert.throws(()=>saveLesson(s,teacher,row.id,change),/unavailable/);
  const params=new URLSearchParams({child:id,start:day,end:day});
  assert.match(schoolCalendar(s,student,params),/BEGIN:VEVENT/);
  assert.throws(()=>schoolCalendar(s,student,new URLSearchParams({child:'bad',start:day,end:day})),/unavailable/);
  cancelSession(s,owner,row.id);
  assert.equal(view().schedule.find(x=>x.id===row.id).meeting,undefined);
  assert.doesNotMatch(schoolCalendar(s,student,params),/BEGIN:VEVENT/);
  const holiday=addDays(day,3);
  event(s,owner,{day:holiday,kind:'Holiday',title:'Closed'});
  assert.throws(()=>saveSession(s,owner,{...input,date:holiday}),/holiday/);
  assert.ok(view().events.some(x=>x.day===holiday));
});
test('A private draft detects concurrent saves, never reaches guardians and closes on submission',t=>{
  const {s,student,parent,teacher,id,view,task}=setup(t),item=task();
  const first=saveDraft(s,student,item,{answer:'A',revision:0});
  assert.deepEqual(saveDraft(s,student,item,{answer:'A',revision:0}),first);
  assert.throws(()=>saveDraft(s,student,item,{answer:'B',revision:0}),/newer/);
  assert.equal(view().drafts.length,1);
  assert.equal(view(parent).drafts.length,0);
  assert.throws(()=>submitAssignment(s,student,item,{body:'B',revision:0}),/changed/);
  submitAssignment(s,student,item,{body:'A',revision:1});
  assert.throws(()=>saveDraft(s,student,item,{answer:'C',revision:1}),/closed/);
  gradeAssignment(s,teacher,item,{studentId:id,marks:9,feedback:'Clear.'});
  assert.equal(view().drafts.length,0);
  assert.equal(view().submissions[0].marks,9);
  const sibling=view(parent).children.find(x=>x.id!==id);
  assert.equal(view(parent,{child:sibling.id}).submissions.length,0);
  const reminder=notifications(s,student).find(n=>n.title==='Homework evaluated');
  assert.equal(reminder.read,false);readNotice(s,student,reminder);readNotice(s,student,reminder);
  assert.equal(notifications(s,student).find(n=>n.id===reminder.id).read,true);
  assert.equal(notifications(s,parent).find(n=>n.id===reminder.id).read,false);
});
test('Coursework images are reconstructed, available only to linked accounts and assigned teachers',async t=>{
  const {s,student,other,teacher,owner,parent,id,task,view}=setup(t),item=task();
  const sibling=view(parent).children.find(x=>x.id!==id);
  saveAccount(s,owner,{role:'student',name:'Test student',email:'teststudent@aptilore.example',password:'Example!Aa33',studentIds:[sibling.id]});
  const unrelated=s.one("SELECT tenant,id,role FROM users WHERE email='teststudent@aptilore.example'");
  const post=async bytes=>{
    const data=new FormData();data.append('fields',JSON.stringify({body:'Figures',revision:0}));
    data.append('attachment',new Blob([bytes],{type:'application/octet-stream'}));
    const response=new Response(data);
    return coursework(s,student,item,Buffer.from(await response.arrayBuffer()),response.headers.get('content-type'));
  };
  await assert.rejects(()=>post(Buffer.alloc(12)),/dimensions/);
  const raw=Buffer.alloc(12,255);raw.writeUInt32BE(1,0);raw.writeUInt32BE(1,4);
  await post(raw);
  const file=view().submissions[0].files[0].id;
  for(const actor of [student,teacher,parent,owner])assert.equal(readCoursework(s,actor,file).bytes.toString('hex',0,4),'89504e47');
  for(const actor of [other,unrelated])assert.throws(()=>readCoursework(s,actor,file),/unavailable/);
  await assert.rejects(()=>post(raw),/already/);
});
test('Timed examinations hide answers, enforce windows and return earned marks only at submission',t=>{
  const {s,teacher,student,batchId,view}=setup(t);
  const input={kind:'exam',title:'Numbers',batchId,minutes:10,questions:[{prompt:'Two plus two',options:['3','4'],correct:1,marks:3}],
    opensAt:new Date(Date.now()+60000).toISOString(),closesAt:new Date(Date.now()+120000).toISOString()};
  const {id}=publishLearning(s,teacher,input);
  assert.throws(()=>startExam(s,student,id),/window/);
  assert.equal(view().items[0].questions,undefined);
  const live=publishLearning(s,teacher,{...input,opensAt:new Date(Date.now()-1000).toISOString()});
  const attempt=startExam(s,student,live.id);
  assert.equal(attempt.expires_at,input.closesAt);
  assert.equal(attempt.questions[0].correct,undefined);
  assert.equal(saveExam(s,student,live.id,{answers:[1],finish:false}).score,null);
  assert.equal(saveExam(s,student,live.id,{answers:[1],finish:true}).score,3);
});
test('Private Recall cards and assigned teacher questions enforce revision and batch permissions',t=>{
  const {s,student,parent,batchId,teacher,other}=setup(t);
  const id=randomUUID();
  updateStudy(s,student,{id,action:'card',subject:'Math',prompt:'2+2',answer:'4'});
  updateStudy(s,student,{id,action:'review',remembered:true,revision:0});
  assert.equal(study(s,student).cards[0].reviews,1);
  assert.throws(()=>study(s,parent),/required/);
  assert.equal(study(s,teacher).cards.length,0);
  updateStudy(s,student,{action:'ask',id,batch:batchId,question:'How to check?'});
  const reply={action:'Answered',revision:1,id,answer:'Substitute the result.'};
  assert.throws(()=>updateStudy(s,other,reply),/unavailable/);
  updateStudy(s,teacher,reply);
  assert.throws(()=>updateStudy(s,teacher,reply),/updated/);
  assert.equal(study(s,student).questions[0].response,reply.answer);
  updateStudy(s,student,{id,action:'Resolved',revision:2});
  assert.equal(study(s,teacher).questions[0].status,'Resolved');
});
test('Promotion is owner-only, atomic and idempotent with earlier assessment history preserved',t=>{
  const {s,owner,teacher,student,task,id,batchId,view}=setup(t);
  const item=task();
  submitAssignment(s,student,item,{body:'Work'});
  gradeAssignment(s,teacher,item,{studentId:id,marks:7});
  const next=saveBatch(s,owner,{classId:'x',sessionId:'academic-2027',name:'Next session',teacherId:teacher.id,subjectId:'math',capacity:24});
  const input={request:randomUUID(),previous:'current',approve:true,batches:[next.id]};
  assert.throws(()=>promote(s,teacher,id,input),/Owner/);
  assert.throws(()=>promote(s,owner,id,{...input,batches:[next.id,batchId]}),/match/);
  assert.equal(view().batches[0].id,batchId);
  promote(s,owner,id,input);promote(s,owner,id,input);
  const d=view();
  assert.equal(d.batches[0].id,next.id);
  assert.equal(d.history.length,1);assert.equal(d.results[0].score,7);
  assert.equal(d.items.length,0);
  assert.equal(s.all('PRAGMA foreign_key_check').length,0);
});

test('Objective assessment formats, tolerances, deductions and hidden marking details',t=>{
  const {s,student,teacher,batchId}=setup(t);
  const input={kind:'exam',title:'Mixed',batchId,minutes:15,questions:[
    {type:'number',prompt:'Estimate',correct:12.5,tolerance:.25,marks:2},
    {type:'blank',prompt:'Complete',correct:'Area',marks:1},
    {type:'multiple',prompt:'Pick',options:['A','B','C'],correct:[0,2],marks:3},
    {type:'boolean',prompt:'True?',correct:1,marks:1,penalty:1}
  ]};
  const {id}=publishLearning(s,teacher,input);
  const start=startExam(s,student,id);
  for(const q of start.questions){assert.equal(q.correct,undefined);assert.equal(q.tolerance,undefined);}
  assert.throws(()=>saveExam(s,student,id,{answers:[12,'Area',[0,0],1],finish:false}),/choices/);
  const answers=[12.3,'area',[2,0],0];
  saveExam(s,student,id,{answers,finish:false});
  assert.deepEqual(startExam(s,student,id).answers,answers);
  assert.equal(saveExam(s,student,id,{answers,finish:true}).score,5);
});

test('Migration 035 preserves every schema 034 table on a populated private restore and is repeatable',async ()=>{
  const {mkdtempSync,copyFileSync,mkdirSync,readdirSync}=await import('node:fs');
  const {join}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const {copyDatabase}=await import('../src/backup.mjs');
  mkdirSync('work',{recursive:true});
  const dir=mkdtempSync(join('work','classroom-rehearsal-'));
  for(const sub of ['src','migrations'])mkdirSync(join(dir,sub));
  copyFileSync('src/db.mjs',join(dir,'src','db.mjs'));
  for(const file of readdirSync('migrations').filter(name=>name.endsWith('.sql')&&name<'035'))copyFileSync(join('migrations',file),join(dir,'migrations',file));
  const legacy=await import(pathToFileURL(join(dir,'src','db.mjs')));
  const file=join(dir,'before.sqlite'),snapshot=join(dir,'backup.sqlite'),copy=join(dir,'restore.sqlite');
  const old=legacy.openStore(file);
  const actor=createInstitute(old,{name:'Restore test',email:'restore@example.test',password:'TestAccount22!'});
  const {saveAdmission,reviewAdmission}=await import('../src/core.mjs');
  const batch=saveBatch(old,actor,{classId:'ix',subjectId:'math',sessionId:'academic-2027',name:'Test class'});
  const admission=saveAdmission(old,actor,{name:'Fictional Student',schoolName:'Test',guardian:'Test Guardian',guardianPhone:'0000000000',classId:'ix',boardId:'icse',sessionId:'academic-2027',batchId:batch.id,consent:true});
  reviewAdmission(old,actor,admission.id,{status:'approved'});
  const names=old.all("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'schema_migrations'").map(t=>t.name);
  const inspect=db=>names.map(n=>db.all('SELECT * FROM "'+n+'"').map(x=>JSON.stringify(x)).sort());
  const original=inspect(old);
  assert.equal(old.all('SELECT version FROM schema_migrations').length,34);
  old.db.close();
  await copyDatabase(file,snapshot);await copyDatabase(snapshot,copy,{restore:true});
  for(let pass=0;pass<2;pass++){
    const current=openStore(copy);
    try{
      assert.equal(current.all('SELECT version FROM schema_migrations WHERE version LIKE ?','035%').length,1);
      assert.deepEqual(inspect(current),original);
      assert.equal(current.one('PRAGMA integrity_check').integrity_check,'ok');
      assert.deepEqual(current.all('PRAGMA foreign_key_check'),[]);
    }finally{current.db.close();}
  }
});

test('An excused task cannot be submitted, returned work accepts corrections and records its history',async t=>{
  const {decideHomework}=await import('../src/learning.mjs');
  const {s,teacher,other,id,student,task,view}=setup(t);
  const item=task(),decision={studentId:id,state:'Excused'};
  assert.throws(()=>decideHomework(s,other,item,decision),/not found/);
  decideHomework(s,teacher,item,decision);
  assert.throws(()=>submitAssignment(s,student,item,{body:'Work'}),/excused/);
  decideHomework(s,teacher,item,{...decision,state:'Pending'});
  submitAssignment(s,student,item,{body:'First'});
  assert.throws(()=>submitAssignment(s,student,item,{body:'Overwrite'}),/correction/);
  decideHomework(s,teacher,item,{studentId:id,submittedAt:view().submissions[0].submitted_at,state:'Returned for correction',message:'Show your steps.'});
  submitAssignment(s,student,item,{body:'Second'});
  gradeAssignment(s,teacher,item,{studentId:id,marks:8});
  assert.deepEqual(view().homeworkHistory.map(r=>r.state),['Evaluated','Submitted','Returned for correction','Submitted','Pending','Excused']);
});

test('Certificates are scoped to teaching assignments and family links, private notes are student-only',async t=>{
  const {awardDesk,award,personalStudy}=await import('../src/unified.mjs');
  const {s,teacher,student,parent,id,batchId,other,view}=setup(t);
  const b={id:randomUUID(),batch:batchId,student:id,title:'Achievement'};
  assert.throws(()=>award(s,student,b),/Teaching/);
  assert.throws(()=>award(s,other,b),/unavailable/);
  award(s,teacher,b);award(s,teacher,b);
  assert.equal(awardDesk(s,parent).awards.length,1);
  assert.equal(awardDesk(s,other).awards.length,0);
  const item=publishLearning(s,teacher,{kind:'material',batchId,title:'Study',body:'Reference'}).id;
  personalStudy(s,student,item,{revision:0,completed:true,notes:'Private notes'});
  assert.equal(view().items[0].personal.completed,1);
  assert.equal(view(parent,{child:id}).items[0].personal,undefined);
  assert.throws(()=>personalStudy(s,student,item,{revision:0,notes:'Changed'}),/changed/);
});
