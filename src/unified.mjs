import {library} from './editorial.mjs';
import {audienceFilter} from './learning.mjs';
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
    const existing=s.one('SELECT id,hidden FROM academic_events WHERE tenant=? AND day=? AND title=? AND kind=?',a.tenant,day,title,kind);
    check(!existing?.hidden,'Restore this event from Calendar history.',409);
    if(existing)return {id:existing.id};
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
  const events=s.all('SELECT day,title,kind FROM academic_events WHERE hidden=0 AND tenant=? AND day BETWEEN ? AND ? ORDER BY day',a.tenant,start<first?start:first,end>last?end:last);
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
    LEFT JOIN released_exams ea ON (ea.tenant,ea.item_id,ea.student_id)=(i.tenant,i.id,?)
    WHERE i.tenant=? AND (r.submitted_at IS NOT NULL OR ea.submitted_at IS NOT NULL)
    AND EXISTS(SELECT 1 FROM enrolments e WHERE e.tenant=i.tenant AND e.batch_id=i.batch_id AND e.student_id=? AND e.ends_on IS NOT NULL)
    ORDER BY submitted_at DESC`,child.id,child.id,...key);
  if(student&&child.status==='active'){
    const positions=new Map(s.all('SELECT * FROM playback WHERE tenant=? AND student_id=?',...key).map(r=>[r.session_id,r]));
    for(const row of schedule){
      const pos=positions.get(row.id);
      if(pos&&row.recording===pos.recording)row.playback={seconds:pos.seconds,bookmark:pos.bookmark};
    }
  }
  const books=q.get('library')==='1'?library(s,a.tenant).filter(p=>['Knowledge Vault','Open Classroom'].includes(p.kind))
    .map(p=>({title:p.title,body:p.body,summary:p.summary,kind:p.kind,file:p.extras?.fileId})):undefined;
  return {...portal,...data,books,preferences:settings(s,a),plan:student&&personal?planner(s,a,child.id):null,history,results,board,schedule,calendar,events,marks,personal,zone,serverTime:new Date().toISOString()};
}

export function saveDraft(s,a,id,b) {
  const student=learnerId(s,a),key=[a.tenant,id,student],answer=optional(b.answer,12000);
  return s.transaction(()=>{
    const item=s.one(`SELECT i.batch_id,i.due_at,d.late FROM learning_items i LEFT JOIN learning_details d ON (d.tenant,d.item_id)=(i.tenant,i.id)
      WHERE i.tenant=? AND i.id=? AND i.kind='assignment'`,a.tenant,id);
    check(item&&audienceFilter(s,a)({id})&&batchScope(s,a).some(x=>x.id===item.batch_id),'Assignment unavailable.',404);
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
  const messages=s.all(`SELECT m.id,m.question_id,m.body,m.format,m.created_at,m.reported_at,m.reviewed_at,u.name
    FROM doubt_messages m JOIN users u ON (u.tenant,u.id)=(m.tenant,m.actor_id)
    WHERE m.tenant=? AND m.question_id IN (SELECT value FROM json_each(?)) ORDER BY m.created_at`,a.tenant,JSON.stringify(questions.map(q=>q.id)));
  const byQuestion=Map.groupBy(messages,m=>m.question_id);
  for(const q of questions)q.messages=byQuestion.get(q.id)||[];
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
      const row=questionAccess(s,a,id);
      check(row,'Question unavailable.',404);
      check(row.revision===revision(b),'Question updated. Reopen it first.',409);
      const state=student?choice(b.action,['Resolved','Reopened'],'Action'):choice(b.action,['Answered','Awaiting clarification','Resolved'],'Action');
      const response=student?row.response:str(b.answer,'Response',{max:3000});
      if(!student)s.run('INSERT INTO doubt_messages VALUES(?,?,?,?,?,NULL,NULL,NULL,NULL,?)',a.tenant,randomUUID(),id,a.id,response,stamp);
      s.run('UPDATE student_questions SET status=?,response=?,updated_at=?,revision=revision+1 WHERE tenant=? AND id=?',state,response,stamp,a.tenant,id);
      audit(s,a,'updated','question',id,state);
    }
    return {id};
  });
}

export function notifications(s,a){
  check(['parent','student'].includes(a.role),'Family access required.',403);
  const day=localDate(s,a),now=new Date(),notices=officialNotices(s,a).map(n=>({...n,id:'notice-'+n.id}));
  const data=learningBoard(s,a),prefs=settings(s,a),lead=prefs.hours*3600000;
  const add=(id,title,body,stamp)=>notices.push({id,title,body,created_at:stamp,audience:'Academic'});
  for(const r of data.items){
    const sub=data.submissions.find(x=>x.item_id===r.id);
    const name=[r.batch,r.title].filter(Boolean).join(' · ');
    if(prefs.materials||r.kind!=='material')add('item-'+r.id,({material:'New study material',assignment:'Homework assigned',exam:'Examination published'})[r.kind],name,r.created_at);
    const decision=data.homeworkHistory.find(x=>x.item_id===r.id);
    if(decision&&['Excused','Returned for correction'].includes(decision.state))add('homework-'+decision.seq,decision.state,name,decision.recorded_at);
    if(r.kind==='assignment'&&decision?.state!=='Excused'&&!sub&&Date.parse(r.due_at)-now<=lead){
      const overdue=Date.parse(r.due_at)<now;
      add((overdue?'late-':'soon-')+r.id,overdue?'Homework overdue':'Homework due within '+prefs.hours+' hours',name,overdue?r.due_at:new Date(Math.max(+new Date(r.created_at),Date.parse(r.due_at)-lead)).toISOString());
    }
    if(r.kind==='exam'&&r.opens_at&&Date.parse(r.opens_at)-now<=lead&&Date.parse(r.closes_at)>now)
      add('exam-'+r.id,'Examination reminder',name,new Date(Math.max(Date.parse(r.created_at),Date.parse(r.opens_at)-lead)).toISOString());
  }
  for(const r of data.submissions.filter(r=>r.graded_at))add('grade-'+r.item_id+r.student_id+r.graded_at,'Homework evaluated',r.student+' · '+data.items.find(i=>i.id===r.item_id)?.title,r.graded_at);
  for(const r of data.attempts.filter(r=>r.submitted_at&&r.score!=null))add('exam-result-'+r.item_id+r.student_id,'Exam result available',r.student+' · '+data.items.find(i=>i.id===r.item_id)?.title,r.submitted_at);
  const ids=s.all('SELECT student_id FROM student_access WHERE tenant=? AND user_id=?',a.tenant,a.id);
  const classes=new Map(ids.flatMap(x=>routine(s,a,x.student_id,day,addDays(day,prefs.days))).map(r=>[r.id,r]));
  for(const r of classes.values()){
    const title=r.status==='cancelled'?'Class cancelled':r.moved?'Class rescheduled':r.substitute?'Substitute teacher':r.date===day?'Class today':'Upcoming class';
    add([r.id,r.date,r.starts,r.ends,r.status,r.teacher].join('-'),title,[r.subject,r.batch,r.date,r.starts+' – '+r.ends,r.teacher].filter(Boolean).join(' · '),r.date);
  }
  if(prefs.fees)for(const row of s.all(`SELECT i.id,i.period,i.created_at FROM invoice_balances i JOIN student_access x
    ON (x.tenant,x.student_id)=(i.tenant,i.student_id) WHERE i.tenant=? AND x.user_id=? AND i.amount_paise>i.credit_paise+i.paid_paise`,a.tenant,a.id))
    add('balance-'+row.id,'Fees outstanding','Check the fee statement for '+row.period,row.created_at);
  if(prefs.attendance)for(const child of ids)for(const row of routine(s,a,child.student_id,addDays(day,-7),day))
    if(row.attendance)add('presence-'+child.student_id+row.id+row.attendance,'Attendance recorded',[row.batch,row.date,row.attendance].join(' · '),row.date);
  for(const r of s.all('SELECT * FROM academic_events WHERE hidden=0 AND tenant=? AND day BETWEEN ? AND ?',a.tenant,day,addDays(day,30)))add('event-'+r.id+'-'+r.revision,r.kind,r.title,r.day);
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
  check(row&&audienceFilter(s,a)({id})&&batchScope(s,a).some(x=>x.id===row.batch_id),'Study material unavailable.',404);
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

function anchors(day){
  return {daily:day,weekly:addDays(day,-((new Date(day).getUTCDay()+6)%7)),monthly:day.slice(0,7)+'-01'};
}
function planner(s,a,student){
  const key=[a.tenant,student],day=localDate(s,a);
  const periods=Object.entries(anchors(day)).map(([period,anchor])=>({
    period,anchor,minutes:s.one('SELECT minutes FROM study_targets WHERE tenant=? AND student_id=? AND period=? AND anchor=?',...key,period,anchor)?.minutes,
    total:s.one('SELECT coalesce(sum(minutes),0) total FROM study_sessions WHERE tenant=? AND student_id=? AND day BETWEEN ? AND ?',...key,anchor,day).total
  }));
  return {periods,day,logs:s.all('SELECT day,subject,minutes,notes FROM study_sessions WHERE tenant=? AND student_id=? ORDER BY day DESC,rowid DESC LIMIT 30',...key),
    due:s.one('SELECT count(*) n FROM study_cards WHERE tenant=? AND student_id=? AND due<=?',...key,day).n};
}
export function logStudy(s,a,b){
  const key=[a.tenant,learnerId(s,a)],day=localDate(s,a);
  if(b.period){
    const period=choice(b.period,['daily','weekly','monthly'],'Target period');
    s.run('INSERT INTO study_targets VALUES(?,?,?,?,?) ON CONFLICT(tenant,student_id,period,anchor) DO UPDATE SET minutes=excluded.minutes',
      ...key,period,anchors(day)[period],whole(b.minutes,'Minutes',1,{daily:1440,weekly:10080,monthly:44640}[period]));
  }else{
    const when=date(b.day),id=str(b.id,'Study log ID',{max:36});
    check(when<=day&&when>=addDays(day,-365),'Choose a study date in the past year.');
    s.transaction(()=>{
      if(s.one('SELECT 1 FROM study_sessions WHERE tenant=? AND student_id=? AND id=?',...key,id))return;
      const total=s.one('SELECT coalesce(sum(minutes),0) n FROM study_sessions WHERE tenant=? AND student_id=? AND day=?',...key,when).n;
      const minutes=whole(b.minutes,'Minutes',1,1440);
      check(total+minutes<=1440,'These sessions exceed one day.');
      s.run('INSERT INTO study_sessions VALUES(?,?,?,?,?,?,?)',...key,id,when,str(b.subject,'Subject'),minutes,optional(b.notes,2000));
    });
  }
  return {ok:true};
}
export function trackPlayback(s,a,id,b){
  const student=learnerId(s,a),day=date(b.day);
  const row=routine(s,a,student,day,day).find(x=>x.id===id);
  check(row?.recording&&row.recording===b.recording,'Recording unavailable.',404);
  const seconds=whole(b.seconds,'Position',0,86400);
  s.run(`INSERT INTO playback VALUES(?,?,?,?,?,?,?) ON CONFLICT(tenant,student_id,session_id) DO UPDATE SET
    recording=excluded.recording,seconds=excluded.seconds,bookmark=excluded.bookmark,updated_at=excluded.updated_at`,
    a.tenant,student,id,row.recording,seconds,Number(b.bookmark===true),new Date().toISOString());
  return {ok:true};
}
export function settings(s,a,b){
  check(['student','parent'].includes(a.role),'Family access required.',403);
  const key=[a.tenant,a.id];
  if(b){
    const prefs={hours:whole(b.hours,'Reminder hours',1,168),days:whole(b.days,'Class notice days',0,7),
      attendance:b.attendance===true,fees:b.fees===true,materials:b.materials!==false,large:b.large===true};
    s.run('INSERT INTO academic_preferences VALUES(?,?,?) ON CONFLICT(tenant,user_id) DO UPDATE SET settings=excluded.settings',...key,JSON.stringify(prefs));
  }
  return {hours:24,days:7,materials:true,...JSON.parse(s.one('SELECT settings FROM academic_preferences WHERE tenant=? AND user_id=?',...key)?.settings||'{}')};
}
export function calendarAdmin(s,a,b){
  check(['owner','administrator'].includes(a.role),'Administration required.',403);
  if(!b)return {events:s.all('SELECT * FROM academic_events WHERE tenant=? ORDER BY day DESC',a.tenant),
    history:s.all('SELECT * FROM calendar_changes WHERE tenant=? ORDER BY updated_at DESC LIMIT 100',a.tenant).map(r=>({...r,previous:JSON.parse(r.previous)})),
    sessions:s.all('SELECT previous,updated_at FROM scheduled_changes WHERE tenant=? ORDER BY updated_at DESC LIMIT 100',a.tenant).map(r=>({...r,previous:JSON.parse(r.previous)}))};
  return s.transaction(()=>{
    const old=s.one('SELECT * FROM academic_events WHERE tenant=? AND id=?',a.tenant,b.id);
    check(old&&old.revision===revision(b),'Calendar changed. Reload the event.',409);
    const day=date(b.day),kind=choice(b.kind,['Holiday','Event'],'Event type'),title=str(b.title,'Event title'),hidden=Number(b.hidden===true);
    if(!hidden&&kind==='Holiday')check(!s.one("SELECT 1 FROM class_sessions WHERE tenant=? AND date=? AND status='scheduled'",a.tenant,day),'Reschedule classes before announcing this holiday.',409);
    check(!s.one('SELECT 1 FROM calendar_events WHERE tenant=? AND day=? AND title=? AND kind=? AND id<>?',a.tenant,day,title,kind,b.id),'This event already exists.',409);
    s.run('INSERT INTO calendar_changes VALUES(?,?,?,?,?,?,?)',a.tenant,b.id,old.revision+1,a.id,JSON.stringify(old),hidden,new Date().toISOString());
    s.run('UPDATE calendar_events SET day=?,title=?,kind=? WHERE tenant=? AND id=?',day,title,kind,a.tenant,b.id);
    audit(s,a,hidden?'withdrawn':'updated','calendar',b.id,kind,{day});
    return {ok:true};
  });
}
export function editMaterial(s,a,id,b){
  check(teachers.includes(a.role),'Teaching access required.',403);
  const key=[a.tenant,id];
  const row=s.one(`SELECT i.title,i.body,i.batch_id,d.chapter,d.topic,d.reference FROM learning_items i
    LEFT JOIN learning_details d ON (i.tenant,i.id)=(d.tenant,d.item_id) WHERE i.tenant=? AND i.id=? AND i.kind='material'`,...key);
  check(row&&batchScope(s,a).some(x=>x.id===row.batch_id),'Material unavailable.',404);
  const history=s.all('SELECT revision,previous,edited_at FROM learning_edits WHERE tenant=? AND item_id=? ORDER BY revision DESC',...key);
  if(!b)return {...row,history:history.map(r=>({...r,previous:JSON.parse(r.previous)}))};
  check(revision(b)===history.length,'Material changed. Reopen before editing.',409);
  return s.transaction(()=>{
    s.run('INSERT INTO learning_edits VALUES(?,?,?,?,?,?)',...key,history.length+1,a.id,JSON.stringify(row),new Date().toISOString());
    s.run('UPDATE learning_items SET title=?,body=? WHERE tenant=? AND id=?',str(b.title,'Title'),str(b.body,'Study text',{max:20000}),...key);
    s.run(`INSERT INTO learning_details VALUES(?,?,?,?,?,0) ON CONFLICT(tenant,item_id) DO UPDATE SET
      chapter=excluded.chapter,topic=excluded.topic,reference=excluded.reference`,...key,optional(b.chapter),optional(b.topic),resourceLink(b.reference));
    audit(s,a,'edited','learning',id,'Updated study material');
    return {ok:true};
  });
}

export function mySyllabus(s,a,id,q){
  const child=q.get('child');
  check(['parent','student'].includes(a.role)&&s.one('SELECT 1 FROM student_access WHERE tenant=? AND user_id=? AND student_id=?',a.tenant,a.id,child),'Student unavailable.',404);
  const programme=q.get('programme')==='1';
  const row=programme?s.one(`SELECT w.syllabus AS content FROM programme_publications w
    JOIN batches b ON (b.tenant,b.id)=(w.tenant,w.batch_id)
    JOIN users u ON (u.tenant,u.id)=(b.tenant,b.teacher_id)
    JOIN enrolments e ON (e.tenant,e.batch_id)=(b.tenant,b.id)
    JOIN students st ON (st.tenant,st.id)=(e.tenant,e.student_id)
    WHERE w.tenant=? AND w.batch_id=? AND e.student_id=? AND st.status='active' AND w.live=1 AND b.active=1 AND u.active=1 AND e.ends_on IS NULL
      AND (b.ends_on IS NULL OR b.ends_on>=?)`,a.tenant,id,child,localDate(s,a)):
    s.one(`SELECT p.content,d.format FROM student_syllabuses v JOIN public_syllabuses p ON (p.tenant,p.id)=(v.tenant,v.publication_id)
      LEFT JOIN syllabus_documents d ON (d.tenant,d.publication_id)=(p.tenant,p.id)
      WHERE v.tenant=? AND v.publication_id=? AND v.student_id=?`,a.tenant,id,child);
  check(row?.content,'Syllabus unavailable.',404);
  return row;
}

function questionAccess(s,a,id){
  const row=s.one('SELECT * FROM student_questions WHERE tenant=? AND id=?',a.tenant,id);
  check(row&&((a.role==='student'&&row.student_id===learnerId(s,a))||teachers.includes(a.role))
    &&batchScope(s,a).some(x=>x.id===row.batch_id),'Question unavailable.',404);
  return row;
}
export function messageFile(s,a,id){
  const file=s.one('SELECT question_id,format FROM doubt_messages WHERE tenant=? AND id=? AND format IS NOT NULL',a.tenant,id);
  check(file,'Attachment unavailable.',404);
  questionAccess(s,a,file.question_id);
  return {format:file.format,bytes:Buffer.from(s.one('SELECT attachment FROM doubt_messages WHERE tenant=? AND id=?',a.tenant,id).attachment)};
}
export function thread(s,a,id,b,file){
  const key=[a.tenant,id],row=questionAccess(s,a,id);
  return s.transaction(()=>{
    if(b.report||b.resolveReport){
      const review=b.resolveReport===true;
      check(!review||['owner','administrator'].includes(a.role),'Administration required.',403);
      const target=str(b.message,'Message ID');
      const result=s.run(review?
        'UPDATE doubt_messages SET reviewed_at=? WHERE tenant=? AND question_id=? AND id=? AND reported_at IS NOT NULL AND reviewed_at IS NULL':
        'UPDATE doubt_messages SET reported_at=? WHERE tenant=? AND question_id=? AND id=? AND reported_at IS NULL',
        new Date().toISOString(),...key,target);
      check(result.changes,'Message already processed.',409);
      audit(s,a,review?'reviewed':'reported','question',id,'Doubt moderation',{target});
      return {ok:true};
    }
    check(row.revision===revision(b),'Question updated. Reopen it first.',409);
    const now=new Date().toISOString();
    const text=str(b.body,'Message',{max:3000});
    if(file){
      const used=s.one(`SELECT coalesce(sum(length(attachment)),0) n FROM doubt_messages WHERE tenant=?`,a.tenant).n;
      check(used+file.bytes.length<=16*1024*1024,'Question file allowance reached.',413);
    }
    s.run('INSERT INTO doubt_messages VALUES(?,?,?,?,?,?,?,NULL,NULL,?)',a.tenant,randomUUID(),id,a.id,text,file?.format??null,file?.bytes??null,now);
    s.run('UPDATE student_questions SET updated_at=?,revision=revision+1,status=? WHERE tenant=? AND id=?',
      now,a.role==='student'?'Reopened':'Answered',...key);
    audit(s,a,'replied','question',id,'Academic follow-up');
    return {ok:true};
  });
}
export function exportHistory(s,a,kind){
  check(a.role==='owner','Owner access required.',403);
  if(kind==='audit')return {headers:['Sequence','Date UTC','Actor ID','Action','Record type','Record ID','Summary'],
    rows:s.all('SELECT sequence,created_at,actor_id,action,entity,entity_id,message FROM audit WHERE tenant=? ORDER BY sequence',a.tenant).map(r=>Object.values(r))};
  check(kind==='homework','Unknown export.',404);
  const rows=s.all(`SELECT b.name batch,i.title,i.created_at,i.due_at,st.number,st.name student,
    r.submitted_at,r.marks,i.max_marks,r.feedback,h.state,h.message,h.recorded_at
    FROM learning_items i JOIN batches b ON (i.tenant,i.batch_id)=(b.tenant,b.id)
    JOIN enrolments e ON (i.tenant,i.batch_id)=(e.tenant,e.batch_id)
    JOIN students st ON (e.tenant,e.student_id)=(st.tenant,st.id)
    LEFT JOIN learning_submissions r ON (r.tenant,r.item_id,r.student_id)=(i.tenant,i.id,st.id)
    LEFT JOIN homework_log h ON (h.tenant,h.item_id,h.student_id)=(i.tenant,i.id,st.id)
    WHERE i.tenant=? AND i.kind='assignment'
    AND (e.ends_on IS NULL OR e.ends_on>substr(i.created_at,1,10) OR r.submitted_at IS NOT NULL OR h.seq IS NOT NULL)
    AND (NOT EXISTS(SELECT 1 FROM item_audience v WHERE v.tenant=i.tenant AND v.item_id=i.id)
      OR EXISTS(SELECT 1 FROM item_audience v WHERE v.tenant=i.tenant AND v.item_id=i.id AND v.student_id=st.id))
    GROUP BY i.id,st.id,h.seq ORDER BY i.created_at,st.name,h.seq`,a.tenant);
  return {headers:['Batch','Assignment','Published UTC','Due UTC','Student ID','Student','Latest submission UTC','Current marks','Maximum','Feedback','Action','Note','Action UTC'],rows:rows.map(r=>Object.values(r))};
}
