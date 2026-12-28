import { randomUUID } from 'node:crypto';
import { audit, localDate } from './core.mjs';
import { check, choice, str, whole } from './validation.mjs';

const educators = ['owner','administrator','faculty'];
const iso = () => new Date().toISOString();
const isStaff = a => educators.includes(a.role);

export function batchScope(s, a) {
  if (isStaff(a)) return s.all(`SELECT id,name FROM batches WHERE tenant=? AND active=1 ${a.role === 'faculty' ? 'AND teacher_id=?' : ''} ORDER BY name`,
    a.tenant,...(a.role === 'faculty' ? [a.id] : []));
  check(['student','parent'].includes(a.role),'Learning access is unavailable.',403);
  const day = localDate(s,a);
  return s.all(`SELECT DISTINCT b.id,b.name FROM student_access x JOIN students st ON (st.tenant,st.id)=(x.tenant,x.student_id)
    JOIN enrolments e ON (e.tenant,e.student_id)=(x.tenant,x.student_id) JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
    WHERE x.tenant=? AND x.user_id=? AND st.status='active' AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?)
    AND b.active=1 AND (b.starts_on IS NULL OR b.starts_on<=?) AND (b.ends_on IS NULL OR b.ends_on>=?) ORDER BY b.name`,a.tenant,a.id,day,day,day,day);
}

function scopedItem(s,a,id,kind) {
  const row=s.one('SELECT * FROM learning_items WHERE tenant=? AND id=? AND kind=?',a.tenant,id,kind);
  check(row && batchScope(s,a).some(b=>b.id===row.batch_id),'Learning item not found.',404);
  return row;
}

export function learnerId(s,a) {
  check(a.role==='student','A student login is required.',403);
  const student=s.one("SELECT id FROM students WHERE tenant=? AND user_id=? AND status='active'",a.tenant,a.id);
  check(student,'No active student linked to this account.',403);
  return student.id;
}

export function learningBoard(s,a) {
  const batches=batchScope(s,a);
  const ids=JSON.stringify(batches.map(b=>b.id));
  const familyScope = isStaff(a) ? '' : 'AND EXISTS (SELECT 1 FROM student_access x WHERE x.tenant=r.tenant AND x.student_id=r.student_id AND x.user_id=?)';
  const args=[a.tenant,ids,...(isStaff(a)?[]:[a.id])];
  const items=s.all(`SELECT i.id,i.batch_id,b.name AS batch,i.kind,i.title,i.body,i.due_at,i.max_marks,i.minutes,ch.category AS challenge,ch.opens_at,ch.closes_at FROM learning_items i LEFT JOIN academic_challenges ch ON (ch.tenant,ch.item_id)=(i.tenant,i.id)
    JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id) WHERE i.tenant=? AND b.id IN (SELECT value FROM json_each(?)) ORDER BY i.created_at DESC,i.id`,a.tenant,ids);
  const related=`JOIN learning_items i ON (i.tenant,i.id)=(r.tenant,r.item_id)
    JOIN students st ON (st.tenant,st.id)=(r.tenant,r.student_id)
    WHERE r.tenant=? AND i.batch_id IN (SELECT value FROM json_each(?)) ${familyScope}`;
  const now=iso();
  s.run('UPDATE exam_attempts SET submitted_at=expires_at WHERE tenant=? AND submitted_at IS NULL AND expires_at<=?',a.tenant,now);
  const submissions=s.all(`SELECT r.item_id,r.student_id,st.name AS student,r.body,r.marks,r.feedback,r.submitted_at,r.graded_at
    FROM learning_submissions r ${related} ORDER BY r.submitted_at DESC`,...args);
  const attempts=s.all(`SELECT r.item_id,r.student_id,st.name AS student,CASE WHEN r.submitted_at IS NOT NULL THEN r.score END AS score,
    r.max_marks,r.expires_at,r.submitted_at FROM exam_attempts r ${related} ORDER BY r.started_at DESC`,...args);
  const resources=a.role==='student'?s.all(`SELECT r.item_id,r.last_seen,r.saved FROM learner_resources r
   JOIN learning_items i ON (i.tenant,i.id)=(r.tenant,r.item_id)
   WHERE r.tenant=? AND r.student_id=(SELECT id FROM students WHERE tenant=? AND user_id=? AND status='active')
     AND i.batch_id IN (SELECT value FROM json_each(?)) ORDER BY r.last_seen DESC`,a.tenant,a.tenant,a.id,ids):[];
  return {batches,items,submissions,attempts,resources};
}

export function recordResource(s,a,id,input) {
  const student=learnerId(s,a);scopedItem(s,a,id,'material');
  if(input.action==='read')s.run(`INSERT INTO learner_resources(tenant,student_id,item_id,last_seen) VALUES(?,?,?,?)
    ON CONFLICT(tenant,student_id,item_id) DO UPDATE SET last_seen=excluded.last_seen`,a.tenant,student,id,iso());
  else {
    check(input.action==='bookmark'&&typeof input.saved==='boolean','Choose a bookmark action.');
    s.run(`INSERT INTO learner_resources(tenant,student_id,item_id,saved) VALUES(?,?,?,?)
      ON CONFLICT(tenant,student_id,item_id) DO UPDATE SET saved=excluded.saved`,a.tenant,student,id,input.saved?1:0);
  }
  return {ok:true};
}

function validateQuestions(raw) {
  check(Array.isArray(raw) && raw.length>=1 && raw.length<=100,'Create between 1 and 100 questions.');
  return raw.map(q=>{
    check(q && Array.isArray(q.options) && q.options.length>=2 && q.options.length<=6,'Each question needs 2–6 choices.');
    const options=q.options.map(option=>str(option,'Option',{max:800}));
    check(new Set(options).size===options.length,'Use distinct choices for each question.');
    return {prompt:str(q.prompt,'Question',{max:2000}),options,correct:whole(q.correct,'Correct option',0,options.length-1),marks:whole(q.marks,'Question marks',1,1000)};
  });
}

export function publishLearning(s,a,input) {
  check(isStaff(a),'Teaching access is required.',403);
  const kind=choice(input.kind,['material','assignment','exam'],'Item type');
  check(batchScope(s,a).some(row=>row.id===input.batchId),'Choose an authorised batch.',403);
  const title=str(input.title,'Title',{max:160}), body=str(input.body,'Content',{max:20000,optional:kind==='exam'});
  let due=null;
  if (kind==='assignment') {
    check(typeof input.dueAt==='string' && Number.isFinite(Date.parse(input.dueAt)) && Date.parse(input.dueAt)>Date.now(),'Choose a future assignment deadline.');
    due=new Date(input.dueAt).toISOString();
  }
  const questions=kind==='exam'?validateQuestions(input.questions):[];
  const marks=kind==='exam'?questions.reduce((sum,q)=>sum+q.marks,0):kind==='assignment'?whole(input.maxMarks,'Maximum marks',1,10000):0;
  const minutes=kind==='exam'?whole(input.minutes,'Duration',1,480):0;
  const id=randomUUID();
  return s.transaction(()=>{
    s.run('INSERT INTO learning_items VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',a.tenant,id,input.batchId,a.id,kind,title,body,due,marks,minutes,JSON.stringify(questions),iso());
    if(input.challenge){
      check(kind==='exam','Challenges require assessment questions.');
      const category=choice(input.challenge,['Daily quiz','Weekly challenge','Monthly competition'],'Challenge type');
      const opens=Date.parse(input.opensAt),closes=Date.parse(input.closesAt);
      check(Number.isFinite(opens)&&Number.isFinite(closes)&&closes>opens&&closes>Date.now(),'Choose a valid challenge window.');
      s.run('INSERT INTO academic_challenges VALUES(?,?,?,?,?)',a.tenant,id,category,new Date(opens).toISOString(),new Date(closes).toISOString());
    }
    audit(s,a,'published','learning',id,title,{kind,batchId:input.batchId});
    return {id};
  });
}

export function submitAssignment(s,a,id,input) {
  const student=learnerId(s,a), item=scopedItem(s,a,id,'assignment');
  const now=iso();
  check(now<=item.due_at,'The submission deadline has passed.',409);
  const body=str(input.body,'Submission',{max:20000});
  const result=s.run(`INSERT INTO learning_submissions(tenant,item_id,student_id,body,submitted_at) VALUES (?,?,?,?,?)
    ON CONFLICT(tenant,item_id,student_id) DO UPDATE SET body=excluded.body,submitted_at=excluded.submitted_at WHERE marks IS NULL`,
  a.tenant,id,student,body,now);
  check(result.changes,'This submission has already been graded.',409);
  return {id};
}

export function reviseAssignment(s,a,id,input) {
  const student=learnerId(s,a), item=scopedItem(s,a,id,'assignment');
  const ref=str(input.id,'Request ID'),body=str(input.body,'Revised answer',{max:20000});
  check(/^[a-f0-9-]{36}$/.test(ref),'Invalid request ID.');
  return s.transaction(()=>{
    const key=[a.tenant,id,student],previous=s.one('SELECT revised_body FROM assignment_revisions WHERE tenant=? AND item_id=? AND student_id=? AND id=?',...key,ref);
    if(previous){check(previous.revised_body===body,'Request already used.',409);return {id};}
    const row=s.one('SELECT * FROM learning_submissions WHERE tenant=? AND item_id=? AND student_id=?',...key);
    check(row&&row.marks!==null&&row.feedback&&row.graded_at===(input.gradedAt??null),'Reopen the current assessment before revising.',409);
    const now=iso();
    check(now<=item.due_at,'The submission deadline has passed.',409);
    check(body!==row.body,'Update the answer using the feedback.');
    s.run('INSERT INTO assignment_revisions VALUES(?,?,?,?,?,?,?,?,?,?)',...key,ref,row.body,row.marks,row.feedback,row.graded_at,body,now);
    s.run("UPDATE learning_submissions SET body=?,submitted_at=?,marks=NULL,feedback='',graded_at=NULL WHERE tenant=? AND item_id=? AND student_id=?",body,now,...key);
    return {id};
  });
}

export function gradeAssignment(s,a,id,input) {
  check(isStaff(a),'Teaching access is required.',403);
  const item=scopedItem(s,a,id,'assignment');
  const marks=whole(input.marks,'Marks',0,item.max_marks);
  const feedback=str(input.feedback,'Feedback',{optional:true,max:3000});
  return s.transaction(()=>{
    const result=s.run('UPDATE learning_submissions SET marks=?,feedback=?,graded_at=? WHERE tenant=? AND item_id=? AND student_id=?',marks,feedback,iso(),a.tenant,id,str(input.studentId,'Student'));
    check(result.changes,'Submission not found.',404);
    audit(s,a,'graded','assignment',id,'Assignment graded',{studentId:input.studentId,marks});
    return {id,marks};
  });
}

export function startExam(s,a,id) {
  const student=learnerId(s,a), item=scopedItem(s,a,id,'exam');
  const questions=JSON.parse(item.questions);
  return s.transaction(()=>{
    const now=iso();
    const window=s.one('SELECT opens_at,closes_at FROM academic_challenges WHERE tenant=? AND item_id=?',a.tenant,id);
    if(window)check(now>=window.opens_at&&now<window.closes_at,'This challenge is outside its scheduled window.',409);
    const expiry=new Date(Math.min(Date.parse(now)+item.minutes*60000,window?Date.parse(window.closes_at):Infinity)).toISOString();
    s.run(`INSERT INTO exam_attempts(tenant,item_id,student_id,started_at,expires_at,answers,max_marks) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(tenant,item_id,student_id) DO NOTHING`,a.tenant,id,student,now,expiry,
    JSON.stringify(questions.map(()=>null)),item.max_marks);
    s.run('UPDATE exam_attempts SET submitted_at=expires_at WHERE tenant=? AND item_id=? AND student_id=? AND submitted_at IS NULL AND expires_at<=?',a.tenant,id,student,now);
    const row=s.one('SELECT expires_at,submitted_at,answers FROM exam_attempts WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
    return {id,expires_at:row.expires_at,submitted_at:row.submitted_at,answers:JSON.parse(row.answers),questions:questions.map(({prompt,options,marks})=>({prompt,options,marks}))};
  });
}

export function saveExam(s,a,id,input) {
  const student=learnerId(s,a), item=scopedItem(s,a,id,'exam');
  return s.transaction(()=>{
    const row=s.one('SELECT * FROM exam_attempts WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
    check(row,'Start the exam before saving answers.',409);
    const now=iso();
    if (row.submitted_at || now>=row.expires_at) {
      if (!row.submitted_at) s.run('UPDATE exam_attempts SET submitted_at=expires_at WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
      return {submitted:true,score:row.score,max_marks:row.max_marks};
    }
    const qs=JSON.parse(item.questions);
    check(typeof input.finish==='boolean' && Array.isArray(input.answers) && input.answers.length===qs.length,'Provide one answer entry for each question.');
    let score=0;
    input.answers.forEach((v,i)=>{
      check(v===null || (Number.isInteger(v) && v>=0 && v<qs[i].options.length),'Invalid choice.');
      if (v===qs[i].correct) score+=qs[i].marks;
    });
    s.run('UPDATE exam_attempts SET answers=?,score=?,submitted_at=? WHERE tenant=? AND item_id=? AND student_id=?',
      JSON.stringify(input.answers),score,input.finish?now:null,a.tenant,id,student);
    return {submitted:input.finish,score:input.finish?score:null,max_marks:item.max_marks};
  });
}
