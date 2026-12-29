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

for(const version of [35,36])test('Migration '+version+' preserves every schema '+(version-1)+' table on a populated private restore and is repeatable',async ()=>{
  const {mkdtempSync,copyFileSync,mkdirSync,readdirSync}=await import('node:fs');
  const {join}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const {copyDatabase}=await import('../src/backup.mjs');
  mkdirSync('work',{recursive:true});
  const dir=mkdtempSync(join('work','classroom-rehearsal-'));
  for(const sub of ['src','migrations'])mkdirSync(join(dir,sub));
  copyFileSync('src/db.mjs',join(dir,'src','db.mjs'));
  for(const file of readdirSync('migrations').filter(name=>name.endsWith('.sql')&&name<'0'+version))copyFileSync(join('migrations',file),join(dir,'migrations',file));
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
  assert.equal(old.all('SELECT version FROM schema_migrations').length,version-1);
  old.db.close();
  await copyDatabase(file,snapshot);await copyDatabase(snapshot,copy,{restore:true});
  for(let pass=0;pass<2;pass++){
    const current=openStore(copy);
    try{
      assert.equal(current.all('SELECT version FROM schema_migrations WHERE version LIKE ?','0'+version+'%').length,1);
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

import {learningBoard,examPaper,markPaper,teachingRoster,homeworkRoster,recordResource} from '../src/learning.mjs';
test('Selective distribution applies to feeds, family dashboard, excusals, drafts, file downloads and exam attempts',t=>{
  const {s,student,parent,teacher,id,batchId,view}=setup(t);
  const peer=teachingRoster(s,teacher).find(r=>r.batch_id===batchId&&r.id!==id);
  assert.ok(peer);
  const base={title:'Personal tuition',body:'Review chapter',batchId,students:[peer.id]};
  assert.throws(()=>publishLearning(s,teacher,{...base,students:[],kind:'material'}),/Select/);
  assert.throws(()=>publishLearning(s,teacher,{...base,students:[randomUUID()],kind:'material'}),/outside/);
  const m=publishLearning(s,teacher,{...base,kind:'material'}).id;
  const f=randomUUID();
  s.run('INSERT INTO coursework_files VALUES(?,?,?,?,?,?)',teacher.tenant,f,m,null,'png',Buffer.from('fixture'));
  const hw=publishLearning(s,teacher,{...base,kind:'assignment',maxMarks:10,dueAt:new Date(Date.now()+600000).toISOString()}).id;
  const exam=publishLearning(s,teacher,{...base,kind:'exam',minutes:20,questions:[{type:'boolean',prompt:'Yes?',correct:0,marks:1}]}).id;
  assert.deepEqual(homeworkRoster(s,teacher,hw).map(r=>r.id),[peer.id]);
  assert.throws(()=>saveDraft(s,student,hw,{revision:0,answer:'No'}),/unavailable/);
  assert.throws(()=>recordResource(s,student,m,{action:'read'}),/not found/);
  assert.throws(()=>startExam(s,student,exam),/not found/);
  for(const actor of [student,parent]){
    assert.throws(()=>readCoursework(s,actor,f),/unavailable/);
    assert.doesNotMatch(JSON.stringify(view(actor,{child:id})),/Personal tuition/);
    assert.doesNotMatch(JSON.stringify(notifications(s,actor)),/Personal tuition/);
  }
});
test('Manual marking hides results until publication, validates new types and detects stale responses',t=>{
  const {s,teacher,other,student,parent,batchId,id}=setup(t);
  const item=publishLearning(s,teacher,{batchId,kind:'exam',title:'Instrument review',students:[id],minutes:20,questions:[
    {type:'written',prompt:'Explain',marks:6,explanation:'Teacher notes'},
    {type:'diagram',diagram:'A → B',prompt:'End?',options:['A','B'],correct:1,marks:2},
    {type:'match',left:['x','y'],options:['y','x'],correct:[1,0],marks:2,prompt:'Pair them'}
  ]}).id;
  const first=startExam(s,student,item);
  assert.doesNotMatch(JSON.stringify(first),/Teacher notes|correct/);
  const b={answers:['My reasoning',1,[1,0]],flags:[true,false,true],finish:false,revision:0};
  saveExam(s,student,item,b);
  assert.deepEqual(startExam(s,student,item).flags,b.flags);
  assert.throws(()=>saveExam(s,student,item,b),/another device/);
  assert.equal(saveExam(s,student,item,{...b,revision:1,finish:true}).score,null);
  const grade={student:id,marks:[4],feedback:'Work on precision',revision:0,publish:false};
  assert.throws(()=>markPaper(s,other,item,grade),/not found/);
  markPaper(s,teacher,item,grade);
  assert.equal(learningBoard(s,parent).attempts.find(x=>x.item_id===item).score,null);
  assert.throws(()=>examPaper(s,student,item),/Awaiting/);
  assert.throws(()=>markPaper(s,teacher,item,{...grade,revision:1,marks:[],publish:true}),/marks/);
  assert.throws(()=>markPaper(s,teacher,item,grade),/changed/);
  markPaper(s,teacher,item,{...grade,revision:1,publish:true});
  assert.equal(examPaper(s,student,item).score,8);
  assert.equal(learningBoard(s,parent).attempts.find(x=>x.item_id===item).score,8);
  assert.throws(()=>markPaper(s,teacher,item,{...grade,revision:2}),/published/);
});

import {calendarAdmin,editMaterial,exportHistory,logStudy,messageFile,mySyllabus,settings,thread,trackPlayback} from '../src/unified.mjs';
import {mentorControls,mentorDesk,tutor} from '../src/mentor.mjs';
test('Portal reader requires the selected student and matching enrolled board. Text revisions retain the prior version.',t=>{
  const {s,owner,student,id,batchId,teacher,other,parent,view}=setup(t);
  const guide=randomUUID(),query=new URLSearchParams({child:id});
  s.run('INSERT INTO public_syllabuses(tenant,id,batch_id,board_id,content,subject_id) VALUES(?,?,?,?,?,?)',owner.tenant,guide,batchId,'icse','Private rehearsal','math');
  assert.equal(mySyllabus(s,student,guide,query).content,'Private rehearsal');
  assert.equal(mySyllabus(s,parent,guide,query).content,'Private rehearsal');
  assert.throws(()=>mySyllabus(s,student,guide,new URLSearchParams({child:randomUUID()})),/unavailable/);
  assert.throws(()=>mySyllabus(s,teacher,guide,query),/unavailable/);
  s.run("UPDATE public_syllabuses SET board_id='cbse' WHERE tenant=? AND id=?",owner.tenant,guide);
  assert.throws(()=>mySyllabus(s,student,guide,query),/unavailable/);
  const m=publishLearning(s,teacher,{batchId,kind:'material',title:'Vectors',body:'First edition'}).id;
  const edit={title:'Vectors',chapter:'Motion',body:'Second edition',revision:0};
  assert.throws(()=>editMaterial(s,other,m,edit),/unavailable/);
  editMaterial(s,teacher,m,edit);
  assert.throws(()=>editMaterial(s,teacher,m,edit),/changed/);
  assert.equal(editMaterial(s,owner,m).history[0].previous.body,'First edition');
  assert.equal(view().items.find(x=>x.id===m).body,edit.body);
});
test('Study time, reminder settings and playback positions remain private to a single student',t=>{
  const {s,owner,student,parent,teacher,day,view,id}=setup(t);
  const log={id:randomUUID(),day,subject:'Geometry',minutes:21,notes:'private plan'};
  logStudy(s,student,log);logStudy(s,student,log);
  logStudy(s,student,{period:'weekly',minutes:100});
  assert.ok(view().plan.periods.every(r=>r.total===21));
  assert.equal(view().plan.periods[1].minutes,100);
  assert.equal(view(parent,{child:id}).plan,null);
  assert.throws(()=>logStudy(s,parent,log),/student login/);
  settings(s,student,{hours:6,days:0,attendance:true,fees:true,large:true});
  assert.equal(settings(s,parent).hours,24);
  assert.equal(view().preferences.hours,6);
  assert.doesNotThrow(()=>notifications(s,student));
  const row=view().schedule.find(x=>x.conducted);
  const recording='https://example.org/lecture.mp4';
  saveLesson(s,owner,row.id,{mode:'Online',kind:'Regular',recording,revision:0});
  const info={day:row.date,seconds:72,bookmark:true,recording};
  trackPlayback(s,student,row.id,info);
  assert.equal(view().schedule.find(x=>x.id===row.id).playback.seconds,72);
  assert.throws(()=>trackPlayback(s,student,row.id,{...info,recording:'https://invalid.test'}),/unavailable/);
  assert.equal(view(parent,{child:id}).schedule.find(x=>x.id===row.id).playback,undefined);
  assert.throws(()=>trackPlayback(s,teacher,row.id,info),/student login/);
});
test('Calendar edits, holiday rechecks, private question threads, moderation and owner reports',t=>{
  const {s,owner,student,teacher,parent,other,batchId,view,day,task}=setup(t);
  const e={kind:'Event',title:'Term day',day};
  const id=event(s,owner,e).id;
  assert.throws(()=>calendarAdmin(s,teacher),/Administration/);
  assert.throws(()=>calendarAdmin(s,owner,{...e,id,revision:0,kind:'Holiday'}),/Reschedule/);
  calendarAdmin(s,owner,{...e,id,revision:0,hidden:true});
  assert.equal(view().events.some(x=>x.title===e.title),false);
  calendarAdmin(s,owner,{...e,id,revision:1,hidden:false});
  assert.equal(view().events.some(x=>x.title===e.title),true);
  assert.equal(calendarAdmin(s,owner).history.length,2);
  const question=randomUUID();
  updateStudy(s,student,{id:question,batch:batchId,question:'A question',action:'ask'});
  thread(s,student,question,{body:'A detail',revision:1},{format:'png',bytes:Buffer.from('image')});
  const m=study(s,teacher).questions.find(q=>q.id===question).messages[0];
  assert.equal(messageFile(s,teacher,m.id).bytes.toString(),'image');
  for(const x of [other,parent])assert.throws(()=>messageFile(s,x,m.id),/unavailable/);
  thread(s,teacher,question,{report:true,message:m.id});
  assert.throws(()=>thread(s,teacher,question,{resolveReport:true,message:m.id}),/Administration/);
  thread(s,owner,question,{resolveReport:true,message:m.id});
  assert.ok(study(s,student).questions[0].messages[0].reviewed_at);
  task();
  for(const kind of ['audit','homework']){
    assert.throws(()=>exportHistory(s,teacher,kind),/Owner/);
    assert.ok(exportHistory(s,owner,kind).rows.length);
  }
});
test('Owner can restrict a configured local mentor. Active papers pause tutoring without contacting a provider.',async t=>{
  const {s,teacher,owner,student,batchId}=setup(t);
  const env={VEDZORA_MENTOR_ENABLED:'1',VEDZORA_AI_MODEL:'Test',VEDZORA_AI_BASE:'http://localhost:8080'};
  assert.throws(()=>mentorControls(s,teacher,{paused:true,daily:2}),/Owner/);
  mentorControls(s,owner,{paused:true,daily:2});
  assert.equal(mentorDesk(s,student,env).enabled,false);
  mentorControls(s,owner,{paused:false,daily:2});
  assert.equal(mentorDesk(s,student,env).enabled,true);
  const exam=publishLearning(s,teacher,{batchId,kind:'exam',title:'Exam',minutes:20,questions:[{type:'boolean',prompt:'Question?',marks:1,correct:0}]}).id;
  startExam(s,student,exam);
  assert.equal(mentorDesk(s,student,env).locked,true);
  await assert.rejects(tutor(s,student,{},env,()=>assert.fail()),/active examination/);
});

test('Bulk publishing is atomic and cannot leave behind an item if any batch is out of scope',t=>{
  const {s,owner,teacher,batchId}=setup(t);
  const second=saveBatch(s,owner,{name:'Extension',teacherId:teacher.id}).id;
  const payload={kind:'material',batchId,title:'Course sheet',body:'Exercise'};
  assert.throws(()=>publishLearning(s,teacher,{...payload,extraBatches:[second,randomUUID()]}),/authorised/);
  assert.equal(learningBoard(s,teacher).items.some(x=>x.title===payload.title),false);
  assert.equal(publishLearning(s,teacher,{...payload,extraBatches:[second,second,batchId]}).ids.length,2);
});
