import {randomUUID} from 'node:crypto';
import {audit,enrol,institute,localDate,notices as officialNotices} from './core.mjs';
import {addDays,check,choice,date,str,whole,resourceLink} from './validation.mjs';
import {batchScope,learnerId,learningBoard,lastDecision} from './learning.mjs';
import {familyPortal} from './read.mjs';
import {passport} from './passport.mjs';
import {ics} from './exports.mjs';

const teachers=['administrator','owner','faculty'];
const optional=(value,max=160)=>str(value,'Lesson detail',{optional:true,max});
const revision=b=>whole(b.revision,'Revision',0,100000000);

function lesson(s,a,id) {
  check(teachers.includes(a.role),'Teaching access required.',403);
  const row=s.one(`SELECT c.batch_id,c.date,c.starts,j.details,j.revision,
    EXISTS(SELECT 1 FROM class_delivery d WHERE d.tenant=c.tenant AND d.session_id=c.id)
    OR EXISTS(SELECT 1 FROM attendance m WHERE m.tenant=c.tenant AND m.session_id=c.id) AS conducted
    FROM class_sessions c JOIN batches b ON (b.tenant,b.id)=(c.tenant,c.batch_id)
    LEFT JOIN lesson_journal j ON (j.tenant,j.session_id,j.batch_id)=(c.tenant,c.id,c.batch_id)
    WHERE c.tenant=? AND c.id=? AND c.status='scheduled' AND (?<>'faculty' OR COALESCE(c.teacher_id,b.teacher_id)=?)`,a.tenant,id,a.role,a.id);
  check(row,'Lesson unavailable.',404);
  return row;
}
export function saveLesson(s,a,id,b) {
  return s.transaction(()=>{
    const row=lesson(s,a,id);
    const details={mode:choice(b.mode,['Offline','Online','Hybrid'],'Mode'),kind:choice(b.kind,['Regular','Revision','Special','Practical'],'Class type'),
      chapter:optional(b.chapter),topic:optional(b.topic),meeting:resourceLink(b.meeting),instructions:optional(b.instructions,500),
      recording:resourceLink(b.recording),notes:optional(b.notes,5000),next:optional(b.next,500),worksheet:resourceLink(b.worksheet),
      coverage:b.coverage==null||b.coverage===''?null:whole(b.coverage,'Syllabus coverage',0,100)};
    if(details.notes||details.next||details.recording||details.coverage!==null)check(row.conducted,'Mark the class conducted first.',409);
    const json=JSON.stringify(details);
    if(json===row.details)return {revision:row.revision};
    check(revision(b)===(row.revision||0),'This lesson changed. Reopen it before saving.',409);
    s.run(`INSERT INTO lesson_journal VALUES(?,?,?,1,?,?,?) ON CONFLICT(tenant,session_id) DO UPDATE SET
      author_id=excluded.author_id, revision=lesson_journal.revision+1, details=excluded.details,updated_at=excluded.updated_at`,
      a.tenant,id,row.batch_id,a.id,new Date().toISOString(),json);
    audit(s,a,'published','lesson',id,'Class information updated',{revision:revision(b)+1});
    return {revision:revision(b)+1};
  });
}
export function event(s,a,b) {
  check(['owner','administrator'].includes(a.role),'Administration required.',403);
  const day=date(b.day),kind=choice(b.kind,['Holiday','Event'],'Calendar entry'),title=str(b.title,'Title');
  return s.transaction(()=>{
    const existing=s.one('SELECT id FROM calendar_events WHERE tenant=? AND day=? AND title=? AND kind=?',a.tenant,day,title,kind);
    if(existing)return existing;
    if(kind==='Holiday')check(!s.one("SELECT 1 FROM class_sessions WHERE tenant=? AND date=? AND status='scheduled'",a.tenant,day),'Reschedule or cancel classes before announcing a holiday.',409);
    const id=randomUUID();
    s.run('INSERT INTO calendar_events VALUES(?,?,?,?,?)',a.tenant,id,day,title,kind);
    audit(s,a,'published','calendar',id,kind,{day});
    return {id};
  });
}

export function routine(s,a,child,start,end) {
  check(['student','parent'].includes(a.role)&&s.one('SELECT 1 FROM student_access WHERE tenant=? AND user_id=? AND student_id=?',a.tenant,a.id,child),'Student unavailable.',404);
  check(date(start)<=date(end)&&addDays(start,370)>=end,'Choose up to one academic year.');
  return s.all(`SELECT c.id,c.batch_id,c.date,c.starts,c.ends,c.status,c.label,b.name AS batch,q.name AS subject,
    u.name AS teacher,r.name AS room, c.teacher_id<>b.teacher_id AS substitute, att.status AS attendance,
    EXISTS(SELECT 1 FROM audit WHERE tenant=c.tenant AND entity='class' AND entity_id=c.id AND action='rescheduled') AS moved,
    EXISTS(SELECT 1 FROM class_delivery d WHERE d.tenant=c.tenant AND d.session_id=c.id)
    OR EXISTS(SELECT 1 FROM attendance m WHERE m.tenant=c.tenant AND m.session_id=c.id) AS conducted,
    CASE WHEN c.status='scheduled' AND st.status='active' THEN j.details END AS details
    FROM class_sessions c JOIN batches b ON (b.tenant,b.id)=(c.tenant,c.batch_id)
    JOIN students st ON st.tenant=c.tenant AND st.id=?
    LEFT JOIN catalogue r ON (r.tenant,r.id)=(c.tenant,c.room_id)
    LEFT JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.subject_id)
    LEFT JOIN users u ON (u.tenant,u.id)=(c.tenant,coalesce(c.teacher_id,b.teacher_id))
    LEFT JOIN attendance att ON (att.tenant,att.session_id,att.student_id)=(c.tenant,c.id,st.id)
    LEFT JOIN lesson_journal j ON (j.tenant,j.session_id,j.batch_id)=(c.tenant,c.id,c.batch_id)
    WHERE c.tenant=? AND c.date BETWEEN ? AND ? AND EXISTS (SELECT 1 FROM enrolments e WHERE e.tenant=c.tenant
    AND e.batch_id=c.batch_id AND e.student_id=st.id AND c.date>=e.starts_on AND (e.ends_on IS NULL OR c.date<e.ends_on))
    ORDER BY c.date,c.starts,c.id`,child,a.tenant,start,end).map(({details,...row})=>({...row,...JSON.parse(details||'{}')}));
}
export function schoolCalendar(s,a,q) {
  const rows=routine(s,a,q.get('child'),q.get('start'),q.get('end')).filter(r=>r.status==='scheduled'&&(!q.get('batch')||q.get('batch')===r.batch_id));
  return ics(rows,institute(s,a.tenant).timezone);
}

export function desk(s,a,q) {
  check(['student','parent'].includes(a.role),'Family access required.',403);
  const portal=familyPortal(s,a,q.get('child')||''),child=portal.children.find(c=>c.id===portal.selectedId);
  if(!child)return portal;
  const day=portal.day,zone=institute(s,a.tenant).timezone,student=a.role==='student',key=[a.tenant,child.id];
  const first=addDays(day,-180),last=addDays(day,185);
  const start=q.get('start')||first,end=q.get('end')||last;
  const schedule=routine(s,a,child.id,first,last);
  const calendar=start>=first&&end<=last?null:routine(s,a,child.id,start,end);
  const events=s.all('SELECT day,title,kind FROM calendar_events WHERE tenant=? AND day BETWEEN ? AND ? ORDER BY day',a.tenant,start<first?start:first,end>last?end:last);
  const board=s.one('SELECT c.name FROM students st JOIN catalogue c ON (c.tenant,c.id)=(st.tenant,st.board_id) WHERE st.tenant=? AND st.id=?',...key)?.name;
  const data=learningBoard(s,a,child.id);
  const marks=s.all(`SELECT c.date,c.batch_id,b.name AS batch,q.name AS subject,att.status FROM attendance att
    JOIN class_sessions c ON (c.tenant,c.id)=(att.tenant,att.session_id) JOIN batches b ON (b.tenant,b.id)=(c.tenant,c.batch_id)
    LEFT JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.subject_id)
    WHERE att.tenant=? AND att.student_id=? AND c.status='scheduled' ORDER BY c.date DESC`,...key);
  const personal=student&&child.status==='active'?passport(s,a):null;
  const history=s.all(`SELECT e.starts_on,e.ends_on,b.name AS batch,term.name AS session,cl.name AS grade FROM enrolments e
    JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
    LEFT JOIN catalogue term ON (term.tenant,term.id)=(b.tenant,b.session_id)
    LEFT JOIN catalogue cl ON (cl.tenant,cl.id)=(b.tenant,b.class_id)
    WHERE e.tenant=? AND e.student_id=? AND e.ends_on IS NOT NULL ORDER BY e.ends_on DESC`,...key);
  const results=s.all(`SELECT i.title,b.name AS batch,i.max_marks,coalesce(r.marks,ea.score) AS score,
      coalesce(r.submitted_at,ea.submitted_at) AS submitted_at,r.feedback FROM learning_items i
    JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id)
    LEFT JOIN learning_submissions r ON (r.tenant,r.item_id,r.student_id)=(i.tenant,i.id,?)
    LEFT JOIN exam_attempts ea ON (ea.tenant,ea.item_id,ea.student_id)=(i.tenant,i.id,?)
    WHERE i.tenant=? AND (r.submitted_at IS NOT NULL OR ea.submitted_at IS NOT NULL)
    AND EXISTS(SELECT 1 FROM enrolments e WHERE e.tenant=i.tenant AND e.batch_id=i.batch_id AND e.student_id=? AND e.ends_on IS NOT NULL)
    ORDER BY submitted_at DESC`,child.id,child.id,...key);
  return {...portal,...data,history,results,board,schedule,calendar,events,marks,personal,zone,serverTime:new Date().toISOString()};
}

export function saveDraft(s,a,id,b) {
  const student=learnerId(s,a),key=[a.tenant,id,student],answer=optional(b.answer,12000);
  return s.transaction(()=>{
    const item=s.one(`SELECT i.batch_id,i.due_at,d.late FROM learning_items i LEFT JOIN learning_details d ON (d.tenant,d.item_id)=(i.tenant,i.id)
      WHERE i.tenant=? AND i.id=? AND i.kind='assignment'`,a.tenant,id);
    check(item&&batchScope(s,a).some(x=>x.id===item.batch_id),'Assignment unavailable.',404);
    check(lastDecision(s,a.tenant,id,student)!=='Excused','Homework already excused.',409);
    check((item.late||item.due_at>=new Date().toISOString())&&!s.one('SELECT 1 FROM learning_submissions WHERE tenant=? AND item_id=? AND student_id=?',...key),'Assignment closed or already submitted.',409);
    const old=s.one('SELECT * FROM answer_drafts WHERE tenant=? AND item_id=? AND student_id=?',...key);
    if(old?.answer===answer)return {revision:old.revision,savedAt:old.saved_at};
    check((old?.revision||0)===revision(b),'A newer draft exists. Copy your answer and reopen the assignment.',409);
    const savedAt=new Date().toISOString();
    s.run(`INSERT INTO answer_drafts VALUES(?,?,?,?,?,?) ON CONFLICT(tenant,item_id,student_id) DO UPDATE SET
      revision=excluded.revision,answer=excluded.answer,saved_at=excluded.saved_at`,...key,revision(b)+1,answer,savedAt);
    return {revision:revision(b)+1,savedAt};
  });
}

export function study(s,a) {
  const batches=batchScope(s,a), student=a.role==='student'?learnerId(s,a):null;
  check(student||teachers.includes(a.role),'Teaching or student access required.',403);
  const questions=s.all(`SELECT d.*,st.name AS student,b.name AS batch FROM student_questions d
    JOIN students st ON (st.tenant,st.id)=(d.tenant,d.student_id) JOIN batches b ON (b.tenant,b.id)=(d.tenant,d.batch_id)
    WHERE d.tenant=? AND d.batch_id IN (SELECT value FROM json_each(?)) AND (? IS NULL OR d.student_id=?) ORDER BY d.updated_at DESC LIMIT 200`,
    a.tenant,JSON.stringify(batches.map(b=>b.id)),student,student);
  const cards=student?s.all('SELECT * FROM study_cards WHERE tenant=? AND student_id=? ORDER BY due,id',a.tenant,student):[];
  return {batches,questions,cards,day:localDate(s,a)};
}
export function updateStudy(s,a,b) {
  const id=str(b.id,'ID',{max:36});
  check(/^[a-f0-9-]{36}$/.test(id),'Invalid request.');
  const day=localDate(s,a),stamp=new Date().toISOString(),student=a.role==='student'?learnerId(s,a):null;
  return s.transaction(()=>{
    if(b.action==='card'&&student){
      s.run('INSERT INTO study_cards VALUES(?,?,?,?,?,?,?,0,0) ON CONFLICT DO NOTHING',a.tenant,student,id,
        str(b.subject,'Subject'),str(b.prompt,'Question',{max:1000}),str(b.answer,'Answer',{max:3000}),day);
    }else if(b.action==='review'&&student){
      const card=s.one('SELECT streak,reviews FROM study_cards WHERE tenant=? AND student_id=? AND id=?',a.tenant,student,id);
      check(card&&card.reviews===revision(b),'Reopen this card before reviewing.',409);
      const streak=b.remembered===true?card.streak+1:0;
      s.run('UPDATE study_cards SET reviews=reviews+1,streak=?,due=? WHERE tenant=? AND student_id=? AND id=?',streak,addDays(day,[1,2,4,7,14,30][Math.min(streak,5)]),a.tenant,student,id);
    }else if(b.action==='ask'&&student){
      check(batchScope(s,a).some(x=>x.id===b.batch),'Batch unavailable.',404);
      s.run(`INSERT INTO student_questions(tenant,batch_id,student_id,id,question,status,updated_at)
        VALUES(?,?,?,?,?,'Submitted',?) ON CONFLICT DO NOTHING`,a.tenant,b.batch,student,id,str(b.question,'Question',{max:2000}),stamp);
    }else{
      const row=study(s,a).questions.find(x=>x.id===id);
      check(row,'Question unavailable.',404);
      check(row.revision===revision(b),'Question updated. Reopen it first.',409);
      const state=student?choice(b.action,['Resolved','Reopened'],'Action'):choice(b.action,['Answered','Awaiting clarification','Resolved'],'Action');
      const response=student?row.response:str(b.answer,'Response',{max:3000});
      s.run('UPDATE student_questions SET status=?,response=?,updated_at=?,revision=revision+1 WHERE tenant=? AND id=?',state,response,stamp,a.tenant,id);
      audit(s,a,'updated','question',id,state);
    }
    return {id};
  });
}

export function notifications(s,a){
  check(['parent','student'].includes(a.role),'Family access required.',403);
  const day=localDate(s,a),now=new Date(),notices=officialNotices(s,a).map(n=>({...n,id:'notice-'+n.id}));
  const data=learningBoard(s,a);
  const add=(id,title,body,stamp)=>notices.push({id,title,body,created_at:stamp,audience:'Academic'});
  for(const r of data.items){
    const sub=data.submissions.find(x=>x.item_id===r.id);
    const name=[r.batch,r.title].filter(Boolean).join(' · ');
    add('item-'+r.id,({material:'New study material',assignment:'Homework assigned',exam:'Examination published'})[r.kind],name,r.created_at);
    const decision=data.homeworkHistory.find(x=>x.item_id===r.id);
    if(decision&&['Excused','Returned for correction'].includes(decision.state))add('homework-'+decision.seq,decision.state,name,decision.recorded_at);
    if(r.kind==='assignment'&&decision?.state!=='Excused'&&!sub&&Date.parse(r.due_at)-now<=86400000){
      const overdue=Date.parse(r.due_at)<now;
      add((overdue?'late-':'soon-')+r.id,overdue?'Homework overdue':'Homework due within 24 hours',name,overdue?r.due_at:new Date(Math.max(+new Date(r.created_at),Date.parse(r.due_at)-86400000)).toISOString());
    }
    if(r.kind==='exam'&&r.opens_at&&Date.parse(r.opens_at)-now<=86400000&&Date.parse(r.closes_at)>now)
      add('exam-'+r.id,'Examination reminder',name,new Date(Math.max(Date.parse(r.created_at),Date.parse(r.opens_at)-86400000)).toISOString());
  }
  for(const r of data.submissions.filter(r=>r.graded_at))add('grade-'+r.item_id+r.student_id+r.graded_at,'Homework evaluated',r.student+' · '+data.items.find(i=>i.id===r.item_id)?.title,r.graded_at);
  for(const r of data.attempts.filter(r=>r.submitted_at))add('exam-result-'+r.item_id+r.student_id,'Exam result available',r.student+' · '+data.items.find(i=>i.id===r.item_id)?.title,r.submitted_at);
  const ids=s.all('SELECT student_id FROM student_access WHERE tenant=? AND user_id=?',a.tenant,a.id);
  const classes=new Map(ids.flatMap(x=>routine(s,a,x.student_id,day,addDays(day,7))).map(r=>[r.id,r]));
  for(const r of classes.values()){
    const title=r.status==='cancelled'?'Class cancelled':r.moved?'Class rescheduled':r.substitute?'Substitute teacher':r.date===day?'Class today':'Upcoming class';
    add([r.id,r.date,r.starts,r.ends,r.status,r.teacher].join('-'),title,[r.subject,r.batch,r.date,r.starts+' – '+r.ends,r.teacher].filter(Boolean).join(' · '),r.date);
  }
  for(const r of s.all('SELECT * FROM calendar_events WHERE tenant=? AND day BETWEEN ? AND ?',a.tenant,day,addDays(day,30)))add('event-'+r.id,r.kind,r.title,r.day);
  for(const award of awardDesk(s,a).awards)add('award-'+award.id,'Certificate issued',award.recipient+' · '+award.title,award.awarded_on);
  const seen=new Set(s.all('SELECT item FROM notice_reads WHERE tenant=? AND user_id=?',a.tenant,a.id).map(r=>r.item));
  return notices.map(r=>({...r,read:seen.has(r.id)})).sort((x,y)=>Number(x.read)-Number(y.read)||y.created_at.localeCompare(x.created_at));
}
export function readNotice(s,a,b){
  const id=str(b.id,'Notification',{max:400});
  check(notifications(s,a).some(r=>r.id===id),'Notification unavailable.',404);
  s.run('INSERT OR IGNORE INTO notice_reads VALUES(?,?,?,?)',a.tenant,a.id,id,new Date().toISOString());
  return {ok:true};
}

export function promote(s,a,id,b){
  check(a.role==='owner'&&b.approve===true,'Owner approval required.',403);
  const day=localDate(s,a),key=[a.tenant,id],request=str(b.request,'Approval reference',{max:64});
  const batches=b.batches;
  check(Array.isArray(batches)&&batches.length&&batches.length<=30&&batches.every(x=>typeof x==='string'),'Choose the next session’s batches.');
  return s.transaction(()=>{
    const prior=s.one('SELECT destination FROM academic_transitions WHERE tenant=? AND student_id=? AND id=?',...key,request);
    if(prior){
      check(JSON.stringify(JSON.parse(prior.destination).batches)===JSON.stringify(batches),'Request already used.',409);
      return {id};
    }
    const st=s.one(`SELECT class_id,session_id FROM students WHERE tenant=? AND id=? AND status='active'`,...key);
    check(st?.session_id&&st.session_id===b.previous,'Reopen the student’s current session.',409);
    const destination=s.one('SELECT class_id,session_id FROM batches WHERE tenant=? AND id=?',a.tenant,batches[0]);
    check(destination?.class_id&&destination.session_id&&destination.session_id!==st.session_id,'Choose a new academic session and class.');
    const current=s.all('SELECT batch_id,starts_on FROM enrolments WHERE tenant=? AND student_id=? AND ends_on IS NULL',...key);
    check(current.every(x=>x.starts_on<day),'Review new or future enrolments before promotion.',409);
    check(!s.one(`SELECT 1 FROM attendance m JOIN class_sessions c ON (m.tenant,m.session_id)=(c.tenant,c.id)
      WHERE m.tenant=? AND m.student_id=? AND c.date>=?`,...key,day),'Attendance is already recorded. Promote on a later day.',409);
    check(!s.one('SELECT 1 FROM exam_attempts WHERE tenant=? AND student_id=? AND submitted_at IS NULL AND expires_at>?',...key,new Date().toISOString()),'Finish the active examination first.',409);
    const subjects=s.all('SELECT subject_id,status FROM subject_requests WHERE tenant=? AND student_id=?',...key);
    s.run('INSERT INTO academic_transitions VALUES(?,?,?,?,?,?,?)',...key,request,day,JSON.stringify({...st,current,subjects}),JSON.stringify({...destination,batches}),a.id);
    s.run('UPDATE enrolments SET ends_on=? WHERE tenant=? AND student_id=? AND ends_on IS NULL',day,...key);
    s.run('UPDATE students SET class_id=?,session_id=? WHERE tenant=? AND id=?',destination.class_id,destination.session_id,...key);
    for(const batchId of batches){
      check(s.one('SELECT 1 FROM batches WHERE tenant=? AND id=? AND class_id=? AND session_id=?',a.tenant,batchId,destination.class_id,destination.session_id),'Every batch must match the new class and session.');
      enrol(s,a,id,{batchId});
    }
    s.run(`UPDATE subject_requests SET status='Completed',updated_at=? WHERE tenant=? AND student_id=? AND status='Enrolled'
      AND NOT EXISTS(SELECT 1 FROM enrolments e JOIN batches b ON (e.tenant,e.batch_id)=(b.tenant,b.id) WHERE
      e.tenant=subject_requests.tenant AND e.student_id=subject_requests.student_id AND e.ends_on IS NULL AND b.subject_id=subject_requests.subject_id)`,new Date().toISOString(),...key);
    audit(s,a,'promoted','student',id,'Academic session changed',{request});
    return {id};
  });
}

export function awardDesk(s,a){
  const staff=teachers.includes(a.role);
  check(staff||['parent','student'].includes(a.role),'Access denied.',403);
  const batches=batchScope(s,a),ids=JSON.stringify(batches.map(r=>r.id)),day=localDate(s,a);
  const students=staff?s.all(`SELECT DISTINCT st.id,st.name,st.number,e.batch_id FROM students st JOIN enrolments e ON (e.tenant,e.student_id)=(st.tenant,st.id)
    WHERE st.tenant=? AND e.batch_id IN (SELECT value FROM json_each(?)) AND st.status='active' AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?) ORDER BY st.name`,a.tenant,ids,day,day):[];
  const awards=s.all(`SELECT l.id,l.recipient,l.title,l.description,l.awarded_on,b.name AS batch,u.name AS author
    FROM learning_awards l JOIN users u ON (u.tenant,u.id)=(l.tenant,l.author_id) JOIN batches b ON (b.tenant,b.id)=(l.tenant,l.batch_id)
    WHERE l.tenant=? AND ((? AND l.batch_id IN (SELECT value FROM json_each(?))) OR
    (NOT ? AND EXISTS(SELECT 1 FROM student_access x WHERE x.tenant=l.tenant AND x.student_id=l.student_id AND x.user_id=?))) ORDER BY l.awarded_on DESC`,
    a.tenant,Number(staff),ids,Number(staff),a.id);
  return {batches,students,awards};
}
export function award(s,a,b){
  check(teachers.includes(a.role),'Teaching access required.',403);
  const student=awardDesk(s,a).students.find(r=>r.id===b.student&&r.batch_id===b.batch);
  check(student,'Student unavailable.',404);
  const id=str(b.id,'Certificate reference',{max:36});
  check(/^[a-f0-9-]{36}$/.test(id),'Invalid award reference.');
  return s.transaction(()=>{
    const result=s.run('INSERT INTO learning_awards VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',a.tenant,id,student.id,b.batch,a.id,str(b.title,'Achievement'),optional(b.description,1000),localDate(s,a),student.name);
    if(result.changes)audit(s,a,'issued','certificate',id,'Academic achievement recorded',{student:student.id});
    return {id};
  });
}
export function personalStudy(s,a,id,b){
  const student=learnerId(s,a),key=[a.tenant,student,id];
  const row=s.one("SELECT batch_id FROM learning_items WHERE tenant=? AND id=? AND kind='material'",a.tenant,id);
  check(row&&batchScope(s,a).some(x=>x.id===row.batch_id),'Study material unavailable.',404);
  const notes=optional(b.notes,4000),completed=Number(b.completed===true);
  return s.transaction(()=>{
    const old=s.one('SELECT * FROM personal_learning WHERE tenant=? AND student_id=? AND item_id=?',...key);
    if(old?.notes===notes&&old.completed===completed)return {revision:old.revision};
    check((old?.revision||0)===revision(b),'Notes changed elsewhere. Copy your text and reopen the material.',409);
    s.run(`INSERT INTO personal_learning VALUES(?,?,?,?,?,1) ON CONFLICT(tenant,student_id,item_id) DO UPDATE SET
      notes=excluded.notes,completed=excluded.completed,revision=personal_learning.revision+1`,...key,notes,completed);
    return {revision:revision(b)+1};
  });
}
