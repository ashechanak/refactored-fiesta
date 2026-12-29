import {audienceFilter} from './learning.mjs';
import {models} from '../public/lab-models.js';
import {addDays,check,str,today,whole} from './validation.mjs';
import {institute,localDate} from './core.mjs';
import {learnerId} from './learning.mjs';
import {familyPortal} from './read.mjs';

function weekOf(day) {
  const weekday=new Date(day+'T12:00:00Z').getUTCDay();
  const start=addDays(day,-((weekday+6)%7));
  return {start,end:addDays(start,6)};
}

export function saveReflection(s,a,b) {
  const student=learnerId(s,a);
  check(typeof b.model==='string' && Object.hasOwn(models,b.model),'Choose an experiment.');
  const model=models[b.model], id=str(b.id,'Request ID');
  check(/^[a-f0-9-]{36}$/.test(id),'Invalid request ID.');
  function settings(values) {
    check(Array.isArray(values)&&values.length===model.inputs.length,'Use the experiment controls.');
    return values.map((v,i)=>{
      const [,min,max,,step]=model.inputs[i],steps=(v-min)/step;
      check(Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(steps-Math.round(steps))<0.00001,'Parameter outside its range.');
      return v;
    });
  }
  const initial=settings(b.initial),final=settings(b.final);
  check(final.some((v,i)=>v!==initial[i]),'Change at least one parameter.');
  const prediction=str(b.prediction,'Prediction',{max:1200}),explanation=str(b.explanation,'Explanation',{max:2000});
  const args=[a.tenant,student,id],values=[b.model,prediction,JSON.stringify(initial),JSON.stringify(final),model.calc(...final).result,explanation];
  return s.transaction(()=>{
    const previous=s.one('SELECT model,prediction,initial_values,final_values,observation,explanation FROM lab_reflections WHERE tenant=? AND student_id=? AND id=?',...args);
    if(previous)check(Object.values(previous).every((v,i)=>v===values[i]),'Request already used.',409);
    else s.run('INSERT INTO lab_reflections VALUES(?,?,?,?,?,?,?,?,?,?)',...args,...values,new Date().toISOString());
    return {id};
  });
}

function reflectionsFor(s,tenant,student) {
  return s.all('SELECT id,model,prediction,initial_values,final_values,observation,explanation,created_at FROM lab_reflections WHERE tenant=? AND student_id=? ORDER BY created_at DESC LIMIT 100',tenant,student)
    .map(r=>({...r,title:models[r.model].title,settings:models[r.model].inputs.map(([name],i)=>name+' '+JSON.parse(r.initial_values)[i]+' → '+JSON.parse(r.final_values)[i]).join(', ')}));
}
export const passportReflections=(s,a)=>reflectionsFor(s,a.tenant,learnerId(s,a));

export function teachingSessions(s,a) {
  check(['faculty','administrator','owner'].includes(a.role),'Teaching access required.',403);
  const week=weekOf(localDate(s,a));
  return s.all(`SELECT c.id,c.date,c.starts,c.label,b.name AS batch,q.translations,COALESCE(q.revision,0) AS revision
    FROM class_sessions c JOIN batches b ON (b.tenant,b.id)=(c.tenant,c.batch_id)
    LEFT JOIN home_questions q ON (q.tenant,q.session_id)=(c.tenant,c.id)
    WHERE c.tenant=? AND c.status='scheduled' AND c.date BETWEEN ? AND ?
    AND (?<>'faculty' OR COALESCE(c.teacher_id,b.teacher_id)=?) ORDER BY c.date,c.starts,b.name`,
    a.tenant,week.start,addDays(week.end,7),a.role,a.id).map(r=>({...r,translations:JSON.parse(r.translations||'{}')}));
}
export function saveHomeQuestion(s,a,b) {
  return s.transaction(()=>{
    const row=teachingSessions(s,a).find(r=>r.id===b.session);
    check(row,'Lesson unavailable.',404);
    const entries={};
    for(const lang of ['en','hi','bn']){
      const entry=b.translations?.[lang];
      entries[lang]={question:str(entry?.question,'Question ('+lang+')',{max:600}),explanation:str(entry?.explanation,'Explanation ('+lang+')',{max:1500})};
    }
    if(JSON.stringify(entries)===JSON.stringify(row.translations))return {revision:row.revision};
    check(whole(b.revision,'Revision',0,1000000)===row.revision,'This question changed. Reopen the lesson before saving.',409);
    s.run(`INSERT INTO home_questions VALUES(?,?,?,1) ON CONFLICT(tenant,session_id) DO UPDATE SET
      translations=excluded.translations,revision=home_questions.revision+1`,a.tenant,row.id,JSON.stringify(entries));
    return {revision:row.revision+1};
  });
}

export function familyDashboard(s,a,requested,now=new Date()) {
  check(['student','parent'].includes(a.role),'Family access required.',403);
  const portal=familyPortal(s,a,requested??'');
  const child=portal.children.find(c=>c.id===portal.selectedId);
  if(!child)return portal;
  const args=[a.tenant,child.id],zone=institute(s,a.tenant).timezone,day=today(zone,now),week=weekOf(day);
  const time=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
  const batches=s.all(`SELECT DISTINCT b.id,b.name FROM batches b JOIN enrolments e ON (e.tenant,e.batch_id)=(b.tenant,b.id)
    WHERE e.tenant=? AND e.student_id=? AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?)
    AND b.active=1 AND (b.starts_on IS NULL OR b.starts_on<=?) AND (b.ends_on IS NULL OR b.ends_on>=?)`,...args,day,day,day,day).filter(()=>child.status==='active');
  const ids=JSON.stringify(batches.map(b=>b.id));
  const items=s.all(`SELECT i.id,i.batch_id,i.kind,i.title,i.body,i.due_at,b.name AS batch,i.max_marks,i.minutes,
    c.opens_at,c.closes_at,r.saved,r.last_seen,sub.submitted_at AS handed_in,ea.submitted_at AS finished,ea.expires_at
    FROM learning_items i JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id)
    LEFT JOIN academic_challenges c ON (c.tenant,c.item_id)=(i.tenant,i.id)
    LEFT JOIN learner_resources r ON (r.tenant,r.item_id,r.student_id)=(i.tenant,i.id,?)
    LEFT JOIN learning_submissions sub ON (sub.tenant,sub.item_id,sub.student_id)=(i.tenant,i.id,?)
    LEFT JOIN exam_attempts ea ON (ea.tenant,ea.item_id,ea.student_id)=(i.tenant,i.id,?)
    WHERE i.tenant=? AND i.batch_id IN (SELECT value FROM json_each(?)) ORDER BY i.due_at,i.created_at DESC`,
    child.id,child.id,child.id,a.tenant,ids).filter(audienceFilter(s,a,child.id));
  const excused=new Set(s.all(`SELECT h.item_id FROM homework_log h WHERE h.tenant=? AND h.student_id=? AND h.state='Excused'
    AND NOT EXISTS(SELECT 1 FROM homework_log n WHERE n.tenant=h.tenant AND n.item_id=h.item_id AND n.student_id=h.student_id AND n.seq>h.seq)`,...args).map(x=>x.item_id));
  const pending=items.filter(i=>i.kind==='assignment'&&!i.handed_in&&!excused.has(i.id)&&i.due_at>=now.toISOString());
  const overdue=items.filter(i=>i.kind==='assignment'&&!i.handed_in&&!excused.has(i.id)&&i.due_at<now.toISOString()&&today(zone,new Date(i.due_at))>=week.start);
  const exams=items.filter(i=>i.kind==='exam'&&!i.finished&&(!i.expires_at||i.expires_at>now.toISOString())&&(!i.closes_at||i.closes_at>now.toISOString())&&(!i.opens_at||today(zone,new Date(i.opens_at))<=week.end));
  const material=items.filter(i=>i.kind==='material'&&(i.saved||i.last_seen)).sort((x,y)=>(y.last_seen||'').localeCompare(x.last_seen||'')||y.saved-x.saved)[0];
  const goals=s.all('SELECT id,title,target_day,created_on,completed_on FROM learning_goals WHERE tenant=? AND student_id=? ORDER BY target_day',...args);
  const reflections=reflectionsFor(s,...args);
  const projects=s.all("SELECT id,title,content,feedback,reviewed_at,created_at FROM contributions WHERE tenant=? AND student_id=? AND status IN ('Reviewed','Returned','In editorial review')",...args);
  const grades=s.all(`SELECT (SELECT v.prior_marks FROM assignment_revisions v WHERE (v.tenant,v.item_id,v.student_id)=(r.tenant,r.item_id,r.student_id) ORDER BY v.revised_at DESC LIMIT 1) AS previous_marks,i.title,i.max_marks,r.body,r.marks,r.feedback,r.submitted_at,r.graded_at FROM learning_submissions r
    JOIN learning_items i ON (i.tenant,i.id)=(r.tenant,r.item_id) WHERE r.tenant=? AND r.student_id=? AND r.marks IS NOT NULL`,...args);
  const prior=s.all(`SELECT i.title,i.max_marks,r.prior_marks,r.prior_body,r.prior_feedback,r.prior_graded_at
    FROM assignment_revisions r JOIN learning_items i ON (i.tenant,i.id)=(r.tenant,r.item_id)
    WHERE r.tenant=? AND r.student_id=? ORDER BY r.revised_at DESC LIMIT 50`,...args);
  const byDate=(x,y)=>(y.date||'').localeCompare(x.date||'');
  const timeline=[
    ...goals.filter(g=>g.completed_on).map(g=>({kind:'Goal completed',date:g.completed_on,title:g.title,detail:'Planned for '+g.target_day+' · Completed '+g.completed_on})),
    ...projects.map(p=>({kind:'Project reviewed',date:p.reviewed_at,title:p.title,detail:p.content+'\n\nTeacher feedback: '+p.feedback})),
    ...prior.map(g=>({kind:'Earlier assessment',date:g.prior_graded_at,title:g.title,detail:g.prior_body+'\n\n'+g.prior_marks+' / '+g.max_marks+' · '+g.prior_feedback})),
    ...grades.map(g=>({kind:g.previous_marks!=null&&g.marks>g.previous_marks?'Assignment improved after feedback':'Assignment assessed',date:g.graded_at,title:g.title,detail:g.body+'\n\n'+(g.previous_marks!=null?'Previously '+g.previous_marks+' / '+g.max_marks+' · ':'')+g.marks+' / '+g.max_marks+' · '+g.feedback})),
    ...reflections.map(r=>({kind:'Experiment recorded',date:r.created_at,title:r.title,detail:[r.prediction,r.settings,r.observation,r.explanation].join('\n\n')}))
  ].sort(byDate).slice(0,50);
  const messages=s.all(`SELECT n.created_at AS date,b.name AS title,n.content AS detail FROM classroom_notes n
    JOIN users u ON (u.tenant,u.id)=(n.tenant,n.author_id) JOIN batches b ON (b.tenant,b.id)=(n.tenant,n.batch_id)
    WHERE n.tenant=? AND n.student_id=? AND n.kind='Family message' AND u.role<>'parent' ORDER BY n.created_at DESC LIMIT 1`,...args);
  const feedback=[...messages,...prior.map(g=>({date:g.prior_graded_at,title:g.title,detail:g.prior_feedback})),...grades.filter(g=>g.feedback).map(g=>({date:g.graded_at,title:g.title,detail:g.feedback})),
    ...projects.filter(p=>p.feedback).map(p=>({date:p.reviewed_at,title:p.title,detail:p.feedback}))].sort(byDate)[0];
  const questions=s.all(`SELECT c.date,b.name AS batch,c.label,q.translations FROM home_questions q JOIN class_sessions c ON (c.tenant,c.id)=(q.tenant,q.session_id)
    JOIN batches b ON (b.tenant,b.id)=(c.tenant,c.batch_id) WHERE c.tenant=? AND c.date BETWEEN ? AND ? AND c.status='scheduled'
    AND c.batch_id IN (SELECT value FROM json_each(?)) AND EXISTS (SELECT 1 FROM enrolments e WHERE e.tenant=c.tenant AND e.batch_id=c.batch_id AND e.student_id=? AND e.starts_on<=c.date AND (e.ends_on IS NULL OR e.ends_on>c.date))
    ORDER BY c.date DESC,c.starts DESC`,a.tenant,week.start,week.end,ids,child.id).map(r=>({...r,translations:JSON.parse(r.translations)}));
  const results=s.all(`SELECT i.title,r.score,r.max_marks,r.submitted_at FROM released_exams r JOIN learning_items i
    ON (i.tenant,i.id)=(r.tenant,r.item_id) WHERE r.tenant=? AND r.student_id=? AND r.submitted_at IS NOT NULL
    ORDER BY r.submitted_at DESC`,...args);
  const coverage=s.all(`SELECT c.batch_id,json_extract(j.details,'$.coverage') AS value FROM lesson_journal j
    JOIN class_sessions c ON (c.tenant,c.id,c.batch_id)=(j.tenant,j.session_id,j.batch_id)
    WHERE j.tenant=? AND c.batch_id IN (SELECT value FROM json_each(?)) AND c.status='scheduled' AND c.date<=?
    AND json_extract(j.details,'$.coverage') IS NOT NULL AND EXISTS(SELECT 1 FROM enrolments e WHERE e.tenant=c.tenant AND e.batch_id=c.batch_id
      AND e.student_id=? AND e.starts_on<=c.date AND (e.ends_on IS NULL OR e.ends_on>c.date))
    ORDER BY c.date,c.starts`,a.tenant,ids,day,child.id);
  const batchesCovered=Object.fromEntries(coverage.map(x=>[x.batch_id,x.value]));
  const studyDays=new Set(goals.map(g=>g.completed_on).filter(Boolean));
  let cursor=studyDays.has(day)?day:addDays(day,-1),streak=0;
  while(studyDays.has(cursor)){streak++;cursor=addDays(cursor,-1);}
  const courseProgress={};
  if(a.role==='student'){
    const done=new Set(s.all('SELECT item_id FROM personal_learning WHERE tenant=? AND student_id=? AND completed=1',...args).map(x=>x.item_id));
    for(const item of items.filter(x=>x.kind==='material')){
      const p=courseProgress[item.batch_id]??={total:0,complete:0};
      p.total++;if(done.has(item.id))p.complete++;
    }
  }
  portal.insights={courseProgress,day,week,zone,results,batchesCovered,streak,batches,next:child.schedule.find(r=>r.status==='scheduled'&&(r.date>day||(r.date===day&&r.ends>time))),
    pending,overdue,exams,material,goal:goals.find(g=>!g.completed_on),feedback,timeline,questions,
    attendance:child.attendance.filter(m=>m.date>=week.start&&m.date<=day)};
  return portal;
}
