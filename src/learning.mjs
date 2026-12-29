import { randomUUID } from 'node:crypto';
import { audit, localDate } from './core.mjs';
import { check, choice, str, whole, resourceLink } from './validation.mjs';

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
  check(row && audienceFilter(s,a)(row) && batchScope(s,a).some(b=>b.id===row.batch_id),'Learning item not found.',404);
  return row;
}

export function learnerId(s,a) {
  check(a.role==='student','A student login is required.',403);
  const student=s.one("SELECT id FROM students WHERE tenant=? AND user_id=? AND status='active'",a.tenant,a.id);
  check(student,'No active student linked to this account.',403);
  return student.id;
}

export function learningBoard(s,a,child) {
  let batches=batchScope(s,a);
  if(child){
    check(!isStaff(a)&&s.one('SELECT 1 FROM student_access WHERE tenant=? AND user_id=? AND student_id=?',a.tenant,a.id,child),'Student unavailable.',404);
    const day=localDate(s,a);
    const active=s.all(`SELECT batch_id FROM enrolments e JOIN students st ON (st.tenant,st.id)=(e.tenant,e.student_id)
      WHERE e.tenant=? AND e.student_id=? AND st.status='active' AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?)`,a.tenant,child,day,day);
    batches=batches.filter(b=>active.some(x=>x.batch_id===b.id));
  }
  const ids=JSON.stringify(batches.map(b=>b.id));
  const familyScope = isStaff(a) ? '' : child ? 'AND r.student_id=?' : 'AND EXISTS (SELECT 1 FROM student_access x WHERE x.tenant=r.tenant AND x.student_id=r.student_id AND x.user_id=?)';
  const args=[a.tenant,ids,...(isStaff(a)?[]:[child||a.id])];
  const items=s.all(`SELECT i.id,i.batch_id,b.name AS batch,i.kind,i.title,i.body,i.due_at,i.max_marks,i.minutes,i.created_at,u.name AS teacher,p.name AS subject,
    o.category,o.difficulty,o.mode,o.location,o.report_at,o.syllabus,o.release,o.ranking,d.chapter,d.topic,d.reference,d.late, NULLIF(ch.category,'Scheduled examination') AS challenge,ch.opens_at,ch.closes_at
    FROM learning_items i JOIN users u ON (u.tenant,u.id)=(i.tenant,i.author_id)
    LEFT JOIN exam_options o ON (o.tenant,o.item_id)=(i.tenant,i.id)
    LEFT JOIN learning_details d ON (d.tenant,d.item_id)=(i.tenant,i.id)
    LEFT JOIN academic_challenges ch ON (ch.tenant,ch.item_id)=(i.tenant,i.id)
    JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id) LEFT JOIN catalogue p ON (p.tenant,p.id)=(b.tenant,b.subject_id) WHERE i.tenant=? AND b.id IN (SELECT value FROM json_each(?)) ORDER BY i.created_at DESC,i.id`,a.tenant,ids);
  const related=`JOIN learning_items i ON (i.tenant,i.id)=(r.tenant,r.item_id)
    JOIN students st ON (st.tenant,st.id)=(r.tenant,r.student_id)
    WHERE r.tenant=? AND i.batch_id IN (SELECT value FROM json_each(?)) ${familyScope}`;
  const now=iso();
  s.run('UPDATE exam_attempts SET submitted_at=expires_at WHERE tenant=? AND submitted_at IS NULL AND expires_at<=?',a.tenant,now);
  const submissions=s.all(`SELECT r.item_id,r.student_id,st.name AS student,r.body,r.marks,r.feedback,r.submitted_at,r.graded_at
    FROM learning_submissions r ${related} ORDER BY r.submitted_at DESC`,...args);
  const attempts=s.all(`SELECT r.item_id,r.student_id,st.name AS student,(SELECT score FROM released_exams x WHERE (x.tenant,x.item_id,x.student_id)=(r.tenant,r.item_id,r.student_id)) AS score,
    r.max_marks,r.expires_at,r.submitted_at FROM exam_attempts r ${related} ORDER BY r.started_at DESC`,...args);
  if(!isStaff(a)&&attempts.length&&(child||a.role==='student')){
    const released=s.all(`SELECT r.item_id,i.questions,r.answers FROM released_exams r
      JOIN learning_items i ON (r.tenant,r.item_id)=(i.tenant,i.id)
      LEFT JOIN academic_challenges c ON (c.tenant,c.item_id)=(i.tenant,i.id)
      WHERE r.tenant=? AND r.student_id=? AND i.batch_id IN (SELECT value FROM json_each(?))
      AND (c.closes_at IS NULL OR c.closes_at<=?)`,a.tenant,child||learnerId(s,a),ids,now);
    const byId=new Map(attempts.map(row=>[row.item_id,row]));
    for(const r of released){
      const answers=JSON.parse(r.answers);
      const objective=JSON.parse(r.questions).map((q,i)=>q.type==='written'?null:points(q,answers[i])===q.marks).filter(x=>x!==null);
      const attempt=byId.get(r.item_id);
      if(attempt&&objective.length)attempt.accuracy={correct:objective.filter(Boolean).length,total:objective.length};
    }
  }
  const resources=a.role==='student'?s.all(`SELECT r.item_id,r.last_seen,r.saved FROM learner_resources r
   JOIN learning_items i ON (i.tenant,i.id)=(r.tenant,r.item_id)
   WHERE r.tenant=? AND r.student_id=(SELECT id FROM students WHERE tenant=? AND user_id=? AND status='active')
     AND i.batch_id IN (SELECT value FROM json_each(?)) ORDER BY r.last_seen DESC`,a.tenant,a.tenant,a.id,ids):[];
  const drafts=a.role==='student'?s.all(`SELECT d.item_id,d.answer,d.saved_at,d.revision FROM answer_drafts d
    JOIN learning_items i ON (i.tenant,i.id)=(d.tenant,d.item_id)
    JOIN students st ON (st.tenant,st.id)=(d.tenant,d.student_id)
    WHERE d.tenant=? AND st.user_id=? AND i.batch_id IN (SELECT value FROM json_each(?))`,a.tenant,a.id,ids):[];
  const files=s.all(`SELECT f.id,f.item_id,f.student_id,f.format FROM coursework_files f JOIN learning_items i
    ON (i.tenant,i.id)=(f.tenant,f.item_id) WHERE f.tenant=? AND i.batch_id IN (SELECT value FROM json_each(?))
    AND (f.student_id IS NULL OR ? OR EXISTS(SELECT 1 FROM student_access x WHERE x.tenant=f.tenant AND x.student_id=f.student_id
      AND x.user_id=? AND (? IS NULL OR x.student_id=?)))`,a.tenant,ids,Number(isStaff(a)),a.id,child??null,child??null);
  if(files.length){
    for(const item of items)item.files=files.filter(f=>f.item_id===item.id&&!f.student_id);
    for(const sub of submissions)sub.files=files.filter(f=>f.item_id===sub.item_id&&f.student_id===sub.student_id);
  }
  if(a.role==='student'){
    const records=s.all(`SELECT p.item_id,p.notes,p.completed,p.revision FROM personal_learning p
      JOIN students st ON (st.tenant,st.id)=(p.tenant,p.student_id) JOIN learning_items i ON (i.tenant,i.id)=(p.tenant,p.item_id)
      WHERE p.tenant=? AND st.user_id=? AND st.status='active' AND i.batch_id IN (SELECT value FROM json_each(?))`,a.tenant,a.id,ids);
    for(const item of items.filter(x=>x.kind==='material'))item.personal=records.find(r=>r.item_id===item.id);
  }
  const homeworkHistory=s.all(`SELECT r.seq,r.item_id,r.student_id,r.state,r.message,r.marks,r.recorded_at
    FROM homework_log r ${related} ORDER BY r.seq DESC`,...args);
  const allow=audienceFilter(s,a,child);
  return {batches,items:items.filter(allow),submissions:submissions.filter(allow),attempts:attempts.filter(allow),
    resources:resources.filter(allow),drafts:drafts.filter(allow),homeworkHistory:homeworkHistory.filter(allow)};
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
    check(q&&typeof q==='object','Enter a question.');
    const type=choice(q.type||'single',['single','multiple','number','blank','boolean','assertion','case','written','match','diagram'],'Question type');
    const base={type,prompt:str(q.prompt,'Question',{max:2000}),marks:whole(q.marks,'Question marks',1,1000),penalty:whole(q.penalty??0,'Wrong answer deduction',0,1000)};
    base.explanation=str(q.explanation,'Explanation',{optional:true,max:3000});
    if(type==='written')return {...base,penalty:0};
    if(type==='diagram')base.diagram=str(q.diagram,'Diagram',{max:3000});
    if(type==='number'){
      check(typeof q.correct==='number'&&Number.isFinite(q.correct)&&Number.isFinite(q.tolerance)&&q.tolerance>=0,'Enter a number and a nonnegative tolerance.');
      return {...base,correct:q.correct,tolerance:q.tolerance};
    }
    if(type==='blank')return {...base,correct:str(q.correct,'Expected answer',{max:500})};
    if(type==='boolean')return {...base,correct:whole(q.correct,'Correct option',0,1),options:['True','False']};
    check(q && Array.isArray(q.options) && q.options.length>=2 && q.options.length<=6,'Each question needs 2–6 choices.');
    const options=q.options.map(option=>str(option,'Option',{max:800}));
    check(new Set(options).size===options.length,'Use distinct choices for each question.');
    if(type==='match'){
      check(Array.isArray(q.left)&&q.left.length===options.length&&Array.isArray(q.correct)&&q.correct.length===options.length,'Provide one pair per choice.');
      const correct=q.correct.map(n=>whole(n,'Pair',0,options.length-1));
      check(new Set(correct).size===options.length,'Use each choice once.');
      return {...base,options,left:q.left.map(v=>str(v,'Pair',{max:500})),correct};
    }
    if(type==='multiple'){
      check(Array.isArray(q.correct)&&q.correct.length&&new Set(q.correct).size===q.correct.length,'Choose distinct correct options.');
      return {...base,options,correct:q.correct.map(v=>whole(v,'Correct option',0,options.length-1))};
    }
    return {...base,options,correct:whole(q.correct,'Correct option',0,options.length-1)};
  });
}

export function publishLearning(s,a,input) {
  check(isStaff(a),'Teaching access is required.',403);
  if(input.extraBatches!==undefined){
    check(['assignment','material'].includes(input.kind)&&Array.isArray(input.extraBatches)&&input.students===undefined,'Choose either batches or individual recipients.');
    const batches=[...new Set([input.batchId,...input.extraBatches])];
    check(batches.length<=30,'Select up to 30 batches per operation.');
    return s.transaction(()=>{
      const ids=batches.map(batchId=>publishLearning(s,a,{...input,batchId,extraBatches:undefined}).id);
      return {id:ids[0],ids};
    });
  }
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
    s.run('INSERT INTO learning_details VALUES(?,?,?,?,?,?)',a.tenant,id,str(input.chapter,'Chapter',{optional:true}),str(input.topic,'Topic',{optional:true}),resourceLink(input.reference),Number(kind==='assignment'&&input.late===true));
    publicationSettings(s,a,id,input,questions);
    if(input.challenge||input.opensAt||input.closesAt){
      check(kind==='exam','Challenges require assessment questions.');
      const category=!input.challenge?'Scheduled examination':choice(input.challenge,['Daily quiz','Weekly challenge','Monthly competition'],'Challenge type');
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
  const decision=lastDecision(s,a.tenant,id,student);
  check(decision!=='Excused','Homework already excused.',409);
  check(decision==='Returned for correction'||now<=item.due_at||s.one('SELECT late FROM learning_details WHERE tenant=? AND item_id=?',a.tenant,id)?.late,'The submission deadline has passed.',409);
  const body=str(input.body,'Submission',{max:20000});
  return s.transaction(()=>{
  const previous=s.one('SELECT body,marks FROM learning_submissions WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
  if(previous&&decision!=='Returned for correction'){
    check(previous.marks===null,'This submission has already been graded.',409);
    check(previous.body===body,'Request a correction before resubmitting.',409);
    return {id};
  }
  if(input.revision!=null)check((s.one('SELECT revision FROM answer_drafts WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student)?.revision||0)===input.revision,'Your draft has changed. Reopen the assignment.',409);
  const result=s.run(`INSERT INTO learning_submissions(tenant,item_id,student_id,body,submitted_at) VALUES (?,?,?,?,?)
    ON CONFLICT(tenant,item_id,student_id) DO UPDATE SET body=excluded.body,submitted_at=excluded.submitted_at WHERE marks IS NULL`,
  a.tenant,id,student,body,now);
  check(result.changes,'This submission has already been graded.',409);
  record(s,a,id,student,now>item.due_at?'Submitted late':'Submitted',body);
  s.run('DELETE FROM answer_drafts WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
  return {id};
  });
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
    check(now<=item.due_at||s.one('SELECT late FROM learning_details WHERE tenant=? AND item_id=?',a.tenant,id)?.late,'The submission deadline has passed.',409);
    check(body!==row.body,'Update the answer using the feedback.');
    record(s,a,id,student,'Submitted',body);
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
    record(s,a,id,input.studentId,'Evaluated',feedback,marks);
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
    const progress=s.one('SELECT flags,revision FROM exam_progress WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
    return {id,serverTime:iso(),flags:JSON.parse(progress?.flags||'[]'),revision:progress?.revision||0,expires_at:row.expires_at,submitted_at:row.submitted_at,answers:JSON.parse(row.answers),questions:questions.map(({prompt,options,marks,type,penalty,left,diagram})=>({prompt,options,marks,type,penalty,left,diagram}))};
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
      return {submitted:true,score:releasedScore(s,a.tenant,id,student),max_marks:row.max_marks};
    }
    const qs=JSON.parse(item.questions);
    check(typeof input.finish==='boolean' && Array.isArray(input.answers) && input.answers.length===qs.length,'Provide one answer entry for each question.');
    const score=Math.max(0,input.answers.reduce((sum,v,i)=>sum+points(qs[i],v),0));
    const revision=s.one('SELECT revision FROM exam_progress WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student)?.revision||0;
    check(input.revision===undefined||input.revision===revision,'Answers changed on another device. Reopen the exam.',409);
    if(input.flags!==undefined){
      check(Array.isArray(input.flags)&&input.flags.length===qs.length&&input.flags.every(f=>typeof f==='boolean'),'Check review flags.');
      s.run('INSERT INTO exam_progress VALUES(?,?,?,?,?) ON CONFLICT(tenant,item_id,student_id) DO UPDATE SET flags=excluded.flags,revision=excluded.revision',a.tenant,id,student,JSON.stringify(input.flags),revision+1);
    }else s.run('UPDATE exam_progress SET revision=revision+1 WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
    s.run('UPDATE exam_attempts SET answers=?,score=?,submitted_at=? WHERE tenant=? AND item_id=? AND student_id=?',
      JSON.stringify(input.answers),score,input.finish?now:null,a.tenant,id,student);
    return {revision:revision+1,submitted:input.finish,score:input.finish?releasedScore(s,a.tenant,id,student):null,max_marks:item.max_marks};
  });
}

export function lastDecision(s,t,item,student){
  return s.one('SELECT state FROM homework_log WHERE tenant=? AND item_id=? AND student_id=? ORDER BY seq DESC LIMIT 1',t,item,student)?.state;
}
function record(s,a,item,student,state,message,marks=null){
  s.run('INSERT INTO homework_log VALUES(NULL,?,?,?,?,?,?,?,?)',a.tenant,item,student,a.id,state,message,marks,iso());
}
export function homeworkRoster(s,a,id){
  check(isStaff(a),'Teaching access required.',403);
  const item=scopedItem(s,a,id,'assignment'),day=localDate(s,a);
  return s.all(`SELECT DISTINCT st.id,st.name,st.number FROM students st JOIN enrolments e ON (e.tenant,e.student_id)=(st.tenant,st.id)
    WHERE e.tenant=? AND e.batch_id=? AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?) AND st.status='active'
    AND NOT EXISTS(SELECT 1 FROM learning_submissions r WHERE r.tenant=st.tenant AND r.student_id=st.id AND r.item_id=?)
    AND (NOT EXISTS (SELECT 1 FROM item_audience v WHERE v.tenant=e.tenant AND v.item_id=?)
      OR EXISTS(SELECT 1 FROM item_audience v WHERE v.tenant=e.tenant AND v.item_id=? AND v.student_id=st.id))
    ORDER BY st.name`,a.tenant,item.batch_id,day,day,id,id,id).map(st=>({...st,excused:lastDecision(s,a.tenant,id,st.id)==='Excused'}));
}
export function decideHomework(s,a,id,b){
  check(isStaff(a),'Teaching access required.',403);
  const student=str(b.studentId,'Student');
  const state=choice(b.state,['Excused','Pending','Returned for correction'],'Decision');
  const message=str(b.message,'Feedback',{max:2000,optional:state!=='Returned for correction'});
  return s.transaction(()=>{
    scopedItem(s,a,id,'assignment');
    if(lastDecision(s,a.tenant,id,student)===state)return {id};
    if(state==='Returned for correction'){
      const row=s.one('SELECT marks,submitted_at FROM learning_submissions WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,id,student);
      check(row&&row.marks===null&&row.submitted_at===b.submittedAt,'Only current, ungraded work can be returned.',409);
    }else check(homeworkRoster(s,a,id).some(st=>st.id===student&&st.excused===(state==='Pending')),'Choose a current student without a submission.',409);
    record(s,a,id,student,state,message);
    audit(s,a,'updated','assignment',id,state,{student});
    return {id};
  });
}

export function audienceFilter(s,a,child=null){
  if(isStaff(a))return ()=>true;
  const today=localDate(s,a);
  const denied=new Set(s.all(`SELECT DISTINCT t.item_id FROM item_audience t WHERE t.tenant=? AND NOT EXISTS (
    SELECT 1 FROM item_audience v
    JOIN student_access x ON (x.tenant,x.student_id)=(v.tenant,v.student_id)
    JOIN students st ON (st.tenant,st.id)=(x.tenant,x.student_id)
    JOIN learning_items i ON (i.tenant,i.id)=(v.tenant,v.item_id)
    JOIN enrolments e ON (e.tenant,e.student_id,e.batch_id)=(x.tenant,x.student_id,i.batch_id)
    WHERE v.tenant=t.tenant AND v.item_id=t.item_id AND x.user_id=? AND st.status='active'
    AND (? IS NULL OR x.student_id=?) AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?))`,
    a.tenant,a.id,child,child,today,today).map(r=>r.item_id));
  return r=>!denied.has(r.item_id??r.id);
}

export function teachingRoster(s,a){
  check(isStaff(a),'Teaching access required.',403);
  const day=localDate(s,a);
  return s.all(`SELECT DISTINCT e.batch_id,st.id,st.name,st.number FROM students st
    JOIN enrolments e ON (e.tenant,e.student_id)=(st.tenant,st.id)
    WHERE e.tenant=? AND e.batch_id IN (SELECT value FROM json_each(?))
    AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?) AND st.status='active' ORDER BY st.name`,
    a.tenant,JSON.stringify(batchScope(s,a).map(b=>b.id)),day,day);
}
function publicationSettings(s,a,id,b,questions){
  if(b.students!==undefined){
    check(Array.isArray(b.students)&&b.students.length>0,'Select at least one student.');
    const allowed=new Set(teachingRoster(s,a).filter(r=>r.batch_id===b.batchId).map(r=>r.id));
    for(const student of new Set(b.students)){
      check(allowed.has(student),'Student outside the selected batch.',403);
      s.run('INSERT INTO item_audience VALUES(?,?,?)',a.tenant,id,student);
    }
  }
  if(!questions.length)return;
  const review=questions.some(q=>q.type==='written')||b.review===true;
  const report=b.reportAt?Date.parse(b.reportAt):null;
  if(report!==null)check(Number.isFinite(report)&&report<=Date.parse(b.opensAt),'Reporting time must be on or before the exam opens.');
  if(b.ranking)check(b.closesAt,'Set an exam window before enabling rankings.');
  s.run('INSERT INTO exam_options VALUES(?,?,?,?,?,?,?,?,?,?)',a.tenant,id,
    str(b.category||'Test','Exam type',{max:80}),choice(b.difficulty||'Standard',['Foundation','Standard','Advanced'],'Difficulty'),
    review?'review':'automatic',choice(b.mode||'Online',['Online','Supervised'],'Mode'),
    str(b.location,'Venue',{optional:true}),report===null?null:new Date(report).toISOString(),
    str(b.syllabus,'Syllabus',{optional:true,max:5000}),Number(b.ranking===true));
}
function releasedScore(s,t,id,student){
  return s.one('SELECT score FROM released_exams WHERE tenant=? AND item_id=? AND student_id=?',t,id,student)?.score??null;
}
function points(q,v){
  if(v===null)return 0;
  const valid=n=>Number.isInteger(n)&&n>=0&&n<q.options.length;
  let right=false;
  if(q.type==='written'){str(v,'Written answer',{max:6000});return 0;}
  if(q.type==='number'){
    check(Number.isFinite(v),'Invalid number.');
    right=Math.abs(v-q.correct)<=q.tolerance;
  }else if(q.type==='blank'){
    right=str(v,'Answer',{max:500}).toLowerCase()===q.correct.toLowerCase();
  }else if(q.type==='match'){
    check(Array.isArray(v)&&v.length===q.options.length&&v.every(x=>x===null||valid(x)),'Invalid pairing.');
    right=v.every((x,i)=>x===q.correct[i]);
  }else if(q.type==='multiple'){
    check(Array.isArray(v)&&v.length>0&&v.length<=6&&new Set(v).size===v.length&&v.every(valid),'Invalid choices.');
    right=v.length===q.correct.length&&v.every(n=>q.correct.includes(n));
  }else{check(valid(v),'Invalid choice.');right=v===q.correct;}
  return right?q.marks:-(q.penalty||0);
}
export function examPaper(s,a,id,student){
  const item=scopedItem(s,a,id,'exam'),staff=isStaff(a);
  if(!staff)student=learnerId(s,a);
  const key=[a.tenant,id,student||''];
  const row=s.one('SELECT * FROM exam_attempts WHERE tenant=? AND item_id=? AND student_id=?',...key);
  check(row?.submitted_at,'Submitted paper unavailable.',404);
  const score=releasedScore(s,...key);
  const window=s.one('SELECT closes_at FROM academic_challenges WHERE tenant=? AND item_id=?',a.tenant,id);
  const config=s.one('SELECT * FROM exam_options WHERE tenant=? AND item_id=?',a.tenant,id);
  if(!staff){
    check(score!==null,'Awaiting assessment.',409);
    check(!window||window.closes_at<=iso(),'Solutions unlock after the examination closes.',409);
  }
  const review=s.one('SELECT * FROM exam_reviews WHERE tenant=? AND item_id=? AND student_id=?',...key);
  const marks=JSON.parse(review?.grading||'[]'),answers=JSON.parse(row.answers);
  const questions=JSON.parse(item.questions).map((q,i)=>({...q,answer:answers[i],
    earned:q.type==='written'?marks[i]??null:points(q,answers[i])}));
  const result={questions,score,feedback:review?.feedback||'',revision:review?.revision||0,
    editable:staff&&config?.release==='review'&&!review?.published_at,
    seconds:Math.max(0,Math.round((Date.parse(row.submitted_at)-Date.parse(row.started_at))/1000))};
  if(config?.ranking&&window?.closes_at<=iso()&&score!==null){
    const stats=s.one('SELECT count(*) n,1+sum(score>?) position,round(avg(score),1) average FROM released_exams WHERE tenant=? AND item_id=?',score,a.tenant,id);
    if(stats.n>=5)result.rank=stats;
  }
  return result;
}
export function markPaper(s,a,id,b){
  check(isStaff(a),'Teaching access required.',403);
  return s.transaction(()=>{
    const paper=examPaper(s,a,id,b.student);
    check(paper.editable&&paper.revision===b.revision,'Assessment changed or already published. Reopen the paper.',409);
    check(typeof b.publish==='boolean'&&Array.isArray(b.marks),'Invalid review.');
    const grading=paper.questions.map((q,i)=>q.type!=='written'?q.earned:
      b.marks[i]==null&&!b.publish?null:whole(b.marks[i],'Written marks',0,q.marks));
    const feedback=str(b.feedback,'Feedback',{optional:true,max:5000}),now=iso();
    s.run(`INSERT INTO exam_reviews VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(tenant,item_id,student_id) DO UPDATE SET
      author_id=excluded.author_id,grading=excluded.grading,feedback=excluded.feedback,revision=excluded.revision,
      updated_at=excluded.updated_at,published_at=excluded.published_at`,
      a.tenant,id,b.student,a.id,JSON.stringify(grading),feedback,paper.revision+1,now,b.publish?now:null);
    if(b.publish)s.run('UPDATE exam_attempts SET score=? WHERE tenant=? AND item_id=? AND student_id=?',
      Math.max(0,grading.reduce((sum,v)=>sum+v,0)),a.tenant,id,b.student);
    audit(s,a,b.publish?'released':'reviewed','exam',id,'Exam assessment',{student:b.student});
    return {ok:true};
  });
}
