import * as reg from './registration.mjs';
import {createHash,randomBytes} from 'node:crypto';
import {audit,localDate,saveAdmission,reviewAdmission} from './core.mjs';
import {check,str,syllabusText,choice,whole,date,time,email,paise} from './validation.mjs';
import {enquire} from './editorial.mjs';
import {toolNames,programmeTypes} from '../public/academy-options.js';

function office(a){check(['owner','administrator'].includes(a.role),'Administrator access required.',403)}
const hash=value=>createHash('sha256').update(value).digest('hex');
const clean=(x,k,max=150)=>str(x,k,{max,optional:true});
const formats=['Online','Offline'];
const stamp=(s,t,value)=>{
 const input=str(value,'Date and time');
 const [day,hour]=input.split('T');
 check(input===date(day)+'T'+time(hour),'Select a date and time.');
 const zone=s.one('SELECT timezone FROM institutes WHERE id=?',t).timezone;
 const now=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).replace(' ','T');
 check(input>now,'Choose a future date and time in the academy time zone.');
 return input;
};

export function preferences(s,tenant,desk=false){
 const settings=s.one('SELECT * FROM web_settings WHERE tenant=?',tenant);
 const config=settings?{revision:settings.revision,slots:JSON.parse(settings.slots),modes:JSON.parse(settings.modes),tools:JSON.parse(settings.tools)}:{revision:0,slots:[],modes:[],tools:toolNames};
 if(config.slots.length){
   const busy=new Set(s.all("SELECT scheduled FROM demo_bookings WHERE tenant=? AND decision IN ('Approved','Rescheduled')",tenant).map(r=>r.scheduled));
   config.slots=config.slots.filter(x=>{try{return (desk||!busy.has(x))&&stamp(s,tenant,x)}catch{return false}});
 }
 return config;
}
export function setupWeb(s,a,b){
 office(a);
 const revision=whole(b.revision,'Settings revision',0,1e9);
 const slots=[...new Set(clean(b.slots,'Slots',6000).split(/\s+/).filter(Boolean).map(x=>stamp(s,a.tenant,x)))].sort();
 check(Array.isArray(b.tools)&&Array.isArray(b.modes),'Choose the available modes and tools.');
 const list=(values,allowed)=>JSON.stringify([...new Set(values.map(x=>choice(x,allowed,'option')))]);
 return s.transaction(()=>{
  check(preferences(s,a.tenant,true).revision===revision,'Settings changed. Reload and try again.',409);
  s.run('INSERT OR REPLACE INTO web_settings VALUES(?,?,?,?,?)',a.tenant,JSON.stringify(slots),list(b.modes,formats),list(b.tools,toolNames),revision+1);
  audit(s,a,'updated','website','availability','Changed demo availability and learning tools');
  return {ok:true};
 });
}
export function requestDemo(s,t,b){
 const student=str(b.student,'Student name'),school=str(b.school,'School name'),subject=str(b.subject,'Subject',{max:100});
 const board=s.one("SELECT name FROM catalogue WHERE tenant=? AND id=? AND kind='board'",t,str(b.boardId,'Board'))?.name;
 check(board,'Choose an educational board.');
 const level=s.one("SELECT name FROM catalogue WHERE tenant=? AND id=? AND kind='class'",t,str(b.grade,'Class'))?.name;
 check(level,'Choose a class.');
 const id=str(b.requestId,'Request reference');
 const preferred=b.slot?str(b.slot,'Slot'):(b.day||b.hour)?str(b.day,'Day')+'T'+str(b.hour,'Time'):'';
 const mode=clean(b.mode,'Mode');
 const info=[student,school,board,level,subject,mode,preferred];
 return s.transaction(()=>{
   const existing=s.one('SELECT student,school,board,level,subject,mode,preferred FROM demo_bookings WHERE tenant=? AND id=?',t,id);
   if(existing)check(JSON.stringify(Object.values(existing))===JSON.stringify(info),'Start a new request.',409);
   else {
    const config=preferences(s,t);
    check(!config.modes.length?!mode:config.modes.includes(mode),'Choose an offered learning mode.');
    if(config.slots.length)check(config.slots.includes(preferred),'This time is unavailable. Refresh the page.');
    else check(!b.slot,'This time is unavailable. Refresh the page.');
    if(preferred)stamp(s,t,preferred);
    check(!s.one("SELECT 1 FROM website_enquiries WHERE tenant=? AND id=?",t,id),'Start a new request.',409);
   }
   enquire(s,t,{...b,email:email(b.email,true),purpose:'Book a demonstration',visit:true,requestId:id});
   if(!existing)s.run('INSERT INTO demo_bookings(tenant,id,student,school,board,level,subject,mode,preferred,consent_at) VALUES(?,?,?,?,?,?,?,?,?,?)',t,id,...info,new Date().toISOString());
   return {received:true};
 });
}
export function bookingDecision(s,a,id,b){
 office(a);
 const d=choice(b.decision,['Approved','Rescheduled','Cancelled'],'decision');
 const slot=d==='Cancelled'?'':stamp(s,a.tenant,b.scheduled);
 return s.transaction(()=>{
   const row=s.one('SELECT revision,decision,scheduled FROM demo_bookings WHERE tenant=? AND id=?',a.tenant,id);
   check(row,'Booking unavailable.',404);
   if(row.decision===d&&row.scheduled===slot)return {ok:true};
   check(row.decision!=='Cancelled'&&row.revision===Number(b.revision),'This request was closed or changed. Refresh first.',409);
   check(!slot||!s.one("SELECT 1 FROM demo_bookings WHERE tenant=? AND id<>? AND scheduled=? AND decision IN ('Approved','Rescheduled')",a.tenant,id,slot),'This time is already booked.',409);
   s.run('UPDATE demo_bookings SET scheduled=?,decision=?,revision=revision+1 WHERE tenant=? AND id=?',slot,d,a.tenant,id);
   s.run('UPDATE website_enquiries SET status=? WHERE tenant=? AND id=?',d==='Cancelled'?'Closed':'In progress',a.tenant,id);
   audit(s,a,d,'demo',id,'Demo booking '+d.toLowerCase());
   return {ok:true};
 });
}

export function publicApplication(s,t,b,demo,identity){
 check(!b.website&&b.consent===true,'Parent consent is required.');
 const requirements=clean(b.requirements,'Additional academic requirements',600);
 const {name,schoolName,guardian,guardianPhone,classId,sessionId,boardId,batchId,subjectId,email}=b;
 if(batchId&&!demo)check(programmes(s,t,false).some(c=>c.id===batchId&&(c.capacity==null||c.enrolled<c.capacity)),'Choose a published batch with available seats.');
 return s.transaction(()=>{
   const policy=reg.rules(s,t);
   check(policy.free,'Online registration is closed. Contact the academy.');
   const {id}=saveAdmission(s,{tenant:t},{name,gender:b.gender,schoolName,guardian,guardianPhone,classId,sessionId,boardId,batchId,subjectId,email,consent:true,subjectIds:b.subjectIds,other:b.other,otherSubject:b.otherSubject});
   s.run('UPDATE admissions SET requirements=? WHERE tenant=? AND id=?',requirements,t,id);
   reg.saveSecret(s,t,id,b);
   if(policy.automatic&&b.password&&(!policy.profile||(classId&&schoolName&&boardId&&email)))reviewAdmission(s,{tenant:t,automatic:true},id,{status:'account'});
   const reference='AP-'+randomBytes(16).toString('hex').toUpperCase();
   s.run('INSERT INTO admission_tracking VALUES(?,?,?)',t,id,hash(reference));
   if(identity) s.run('INSERT INTO admission_identities(tenant,admission_id,provider,subject_hash) VALUES(?,?,?,?)',
     t,id,identity.provider,identity.subject);
   return {received:true,reference};
 });
}
export function track(s,t,b){
 const code=str(b.reference,'Private reference').toUpperCase();
 const row=s.one('SELECT a.stage,a.consultation FROM admissions a JOIN admission_tracking r ON (a.tenant,a.id)=(r.tenant,r.admission_id) WHERE a.tenant=? AND r.digest=?',t,hash(code));
 check(row,'Reference unavailable. Check your code or contact admissions.',404);
 return {status:row.stage,consultation:row.stage==='Consultation scheduled'?row.consultation:''};
}
export function progress(s,a,id,b){
 office(a);
 const stage=choice(b.status,['Under review','Consultation scheduled','Approved','Waitlisted','Cancelled'],'stage');
 const consult=stage==='Consultation scheduled'?stamp(s,a.tenant,b.consultation):'';
 return s.transaction(()=>{
   const row=s.one('SELECT status,stage FROM admissions WHERE tenant=? AND id=?',a.tenant,id);
   check(row&&['pending','correction'].includes(row.status),'This application is closed.',409);
   check(stage!=='Approved'||row.status==='pending','First correct and resubmit the application.');
   s.run("UPDATE admissions SET stage=?,consultation=?,status=CASE WHEN ?='Cancelled' THEN 'rejected' ELSE status END WHERE tenant=? AND id=?",stage,consult,stage,a.tenant,id);
   if(stage==='Cancelled'){
     s.run('DELETE FROM signup_secrets WHERE tenant=? AND application=?',a.tenant,id);
     s.run("UPDATE subject_requests SET status='Rejected',updated_at=? WHERE tenant=? AND application=? AND status!='Withdrawn'",new Date().toISOString(),a.tenant,id);
   }
   reg.log(s,a,stage,id);
   audit(s,a,'updated','admission',id,'Admission stage updated',{stage});
   return {ok:true};
 });
}
// Pre-existing board syllabuses were explicitly published independently of enrolment.
export function publishedGuides(s,t){
 return s.all(`SELECT DISTINCT b.id,b.class_id,p.subject_id,b.session_id,b.subject_id AS batch_subject_id,
    c.name AS class_name,q.name AS subject,c.name||' '||q.name AS name,1 AS guide
   FROM public_syllabuses p JOIN batches b ON (b.tenant,b.id)=(p.tenant,p.batch_id)
   JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
   JOIN catalogue q ON (q.tenant,q.id)=(p.tenant,p.subject_id)
   WHERE p.tenant=? AND b.active=1 AND (b.ends_on IS NULL OR b.ends_on>=?) ORDER BY c.name,q.name`,t,localDate(s,{tenant:t}));
}
export function programmes(s,t,demo,desk=false){
 const day=localDate(s,{tenant:t});
 return s.all(`SELECT b.id,b.name,b.board_id,b.class_id,b.session_id,b.subject_id,c.name AS class_name,q.name AS subject,p.name AS branch,
   b.fee_paise,b.capacity,b.starts_on,b.ends_on,u.name AS educator,w.mode,w.category,w.objectives,w.schedule,w.syllabus,w.live,w.revision,
   (SELECT count(*) FROM enrolments e WHERE e.tenant=b.tenant AND e.batch_id=b.id AND e.ends_on IS NULL) AS enrolled
   FROM batches b JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
   JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.subject_id) LEFT JOIN catalogue p ON (p.tenant,p.id)=(b.tenant,b.branch_id)
   LEFT JOIN users u ON (u.tenant,u.id)=(b.tenant,b.teacher_id) AND u.active=1
   LEFT JOIN programme_publications w ON (w.tenant,w.batch_id)=(b.tenant,b.id)
   LEFT JOIN standard_catalogue d ON d.kind='class' AND c.name=d.name
   WHERE b.tenant=? AND b.active=1 AND (b.ends_on IS NULL OR b.ends_on>=?) AND (? OR (w.live=1 AND u.id IS NOT NULL))
   ORDER BY COALESCE(d.sort_order,999),c.name,b.name`,t,day,Number(demo||desk));
}
export function publishProgramme(s,a,id,b){
 office(a);
 const live=Number(b.live===true);
 return s.transaction(()=>{
  const batch=programmes(s,a.tenant,false,true).find(x=>x.id===id);
  check(batch,'Batch unavailable.',404);
  check((batch.revision||0)===Number(b.revision),'This programme was changed. Reopen it.',409);
  const mode=choice(b.mode,['Online','Offline','Hybrid'],'learning mode');
  const category=choice(b.category,programmeTypes,'programme type');
  const fields=['objectives','schedule','syllabus'].map(key=>
    key==='syllabus'?syllabusText(b[key],!live):str(b[key],key,{max:800,optional:!live}));
  check(!live||b.consent===true,'Confirm permission to publish these details.');
  check(!live||batch.educator,'Assign an active educator to this batch before publishing.');
  if(b.fee!==undefined||b.capacity!==undefined){
   const fee=b.fee===undefined?batch.fee_paise:b.fee===''?null:paise(b.fee,true);
   const capacity=b.capacity===undefined?batch.capacity:b.capacity===''?null:whole(b.capacity,'Capacity',Math.max(1,batch.enrolled),100000);
   if(fee!==batch.fee_paise||capacity!==batch.capacity){
    check(b.confirmTerms===true,'Confirm the changes to future charges and capacity.');
    s.run('UPDATE batches SET capacity=?,fee_paise=? WHERE tenant=? AND id=?',capacity,fee,a.tenant,id);
    audit(s,a,'updated','batch',id,'Updated future fees and capacity',{fee,capacity,previousFee:batch.fee_paise,previousCapacity:batch.capacity});
   }
  }
  s.run('INSERT OR REPLACE INTO programme_publications VALUES(?,?,?,?,?,?,?,?,?)',a.tenant,id,mode,category,...fields,live,Number(b.revision)+1);
  audit(s,a,live?'published':'withdrew','programme',id,batch.name);
  return {ok:true};
 });
}
