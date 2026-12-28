import {randomUUID, randomBytes, createHash} from 'node:crypto';
import {check, choice, str, email, today} from './validation.mjs';
import {offersRequestedSubject} from '../public/admission-form.js';
import {studentPasswordHash} from './auth.mjs';

const defaults={school:false,email:false,level:false,board:false,batch:false,subject:false,branch:false,session:false,consultation:false,documents:false,profile:false,automatic:false,free:true,multiple:true,notifications:true};
const clock=()=>new Date().toISOString();
const digest=text=>createHash('sha256').update(text).digest('hex');
export function rules(s,t){
  return {...defaults,...JSON.parse(s.one('SELECT settings FROM registration_rules WHERE tenant=?',t)?.settings||'{}')};
}
export function log(s,a,event,app=null,student=null){
  s.run('INSERT INTO registration_history(tenant,actor,application,student,event,created_at) VALUES(?,?,?,?,?,?)',
    a.tenant,a.id||null,app,student,event,clock());
}
export function configure(s,a,b){
  check(a.role==='owner','Owner access required.',403);
  const r=rules(s,a.tenant);
  for(const key of Object.keys(b)){
    check(Object.hasOwn(defaults,key)&&typeof b[key]==='boolean','Check registration settings.');
    r[key]=b[key];
  }
  check(!r.automatic||(r.free&&!r.documents&&!r.consultation),'Automatic approval requires free registration and no manual checks.');
  return s.transaction(()=>{
    s.run('INSERT INTO registration_rules VALUES(?,?) ON CONFLICT(tenant) DO UPDATE SET settings=excluded.settings',a.tenant,JSON.stringify(r));
    log(s,a,'Registration settings updated · '+Object.keys(r).filter(k=>r[k]).join(', '));
    return r;
  });
}
export function requested(s,t,input,level,board,first,policy){
  const ids=input.subjectIds??(input.subjectId?[input.subjectId]:[]);
  check(Array.isArray(ids)&&ids.length<=150&&ids.every(x=>typeof x==='string'&&x.length<=100),'Select available subjects.');
  const keys=new Set(ids);
  if(first) keys.add(first);
  const rows=[];
  const catalogue=s.all('SELECT kind,id,name FROM catalogue WHERE tenant=?',t);
  const label=(id,kind)=>catalogue.find(x=>x.id===id&&x.kind===kind)?.name;
  for(const id of keys){
    const name=label(id,'subject');
    check(name&&offersRequestedSubject(label(board,'board')||'',{class_name:label(level,'class')||'',subject:name}),'Choose a subject available for the selected class and board.');
    rows.push({id,label:''});
  }
  if(input.other===true) rows.push({id:null,label:str(input.otherSubject,'Other subject',{optional:true,max:100})||'Other'});
  check(!policy.subject||rows.length,'Select at least one subject.');
  check(policy.multiple||rows.length<=1,'Select one subject.');
  return rows;
}
export function subjects(s,t,app,student){
  return s.all(`SELECT r.id,r.subject_id,r.status,r.label,r.updated_at,COALESCE(c.name,r.label) AS name
    FROM subject_requests r LEFT JOIN catalogue c ON (c.tenant,c.id)=(r.tenant,r.subject_id)
    WHERE r.tenant=? AND (r.application=? OR r.student_id=?) ORDER BY r.rowid`,t,app||null,student||null);
}
function insertRequest(s,t,app,student,item,status){
  s.run('INSERT INTO subject_requests VALUES (?,?,?,?,?,?,?,?)',t,randomUUID(),app||null,student||null,item.id,item.label,status,clock());
}
export function syncRequests(s,a,app,rows){
  const t=a.tenant,existing=subjects(s,t,app);
  for(const old of existing){
    if(!rows.some(x=>x.id===old.subject_id&&x.label===old.label)&&old.status!=='Withdrawn'){
      check(old.status!=='Enrolled','An enrolment must be managed separately.');
      s.run("UPDATE subject_requests SET status='Withdrawn',updated_at=? WHERE tenant=? AND id=?",clock(),t,old.id);
      log(s,a,'Withdrawn · '+old.name,app);
    }
  }
  for(const item of rows){
    const old=existing.find(x=>x.subject_id===item.id&&x.label===item.label);
    if(!old)insertRequest(s,t,app,null,item,'Requested');
    else if(old.status==='Withdrawn')s.run("UPDATE subject_requests SET status='Requested',updated_at=? WHERE tenant=? AND id=?",clock(),t,old.id);
  }
  log(s,a,a.id?'Application saved':'New registration',app);
}
export function recordEnrolment(s,a,student,batch){
  const t=a.tenant,app=s.one('SELECT id FROM admissions WHERE tenant=? AND student_id=?',t,student)?.id;
  if(!batch.subject_id){log(s,a,'Enrolled · '+batch.name,app,student);return;}
  const old=subjects(s,t,app,student).find(x=>x.subject_id===batch.subject_id);
  if(old)s.run("UPDATE subject_requests SET status='Enrolled',updated_at=? WHERE tenant=? AND id=?",clock(),t,old.id);
  else insertRequest(s,t,app,student,{id:batch.subject_id,label:''},'Enrolled');
  log(s,a,'Enrolled · '+batch.name,app,student);
}
export function decideSubjects(s,a,b){
  const self=a.role==='student',t=a.tenant;
  check(self||['owner','administrator'].includes(a.role),'Access denied.',403);
  return s.transaction(()=>{
    const app=!self&&b.application?s.one('SELECT * FROM admissions WHERE tenant=? AND id=?',t,b.application):null;
    if(!self&&b.application)check(app,'Application unavailable.',404);
    const st=self?s.one("SELECT * FROM students WHERE tenant=? AND user_id=? AND status='active'",t,a.id)
      :(app?app.student_id:b.student)?s.one('SELECT * FROM students WHERE tenant=? AND id=?',t,app?app.student_id:b.student):null;
    check(app||st,'Profile unavailable.',404);
    check(app?.status!=='rejected','This application is closed.',409);
    const student=app?.student_id||st?.id,application=app?.id||s.one('SELECT id FROM admissions WHERE tenant=? AND student_id=?',t,student)?.id;
    const current=subjects(s,t,application,student);
    const edits=b.decisions||[];
    check(Array.isArray(edits)&&(!self||!edits.length),'Subject review requires staff access.',403);
    for(const edit of edits){
      const row=current.find(x=>x.id===edit.id);
      check(row,'Subject request unavailable.',404);
      check(!edit.version||edit.version===row.updated_at,'The subject has changed. Refresh first.',409);
      const status=choice(edit.status,['Requested','Approved','Pending','Rejected','Completed','Withdrawn'],'subject decision');
      if(row.status==='Enrolled'){
        check(b.confirmEnd===true&&['Completed','Withdrawn'].includes(status),'Confirm the end of all enrolments in this subject.',409);
        const date=today(s.one('SELECT timezone FROM institutes WHERE id=?',t).timezone);
        const links=s.all(`SELECT e.batch_id,e.starts_on FROM enrolments e JOIN batches b ON (e.tenant,e.batch_id)=(b.tenant,b.id)
          WHERE e.tenant=? AND e.student_id=? AND b.subject_id=? AND e.ends_on IS NULL`,t,student,row.subject_id);
        for(const link of links){
          check(link.starts_on<date,'Preserve the first day of enrolment. End this subject after its start date.',409);
          check(!s.one(`SELECT 1 FROM attendance a JOIN class_sessions c ON (a.tenant,a.session_id)=(c.tenant,c.id)
            WHERE a.tenant=? AND a.student_id=? AND c.batch_id=? AND c.date>=?`,t,student,link.batch_id,date),'Cannot invalidate attendance already recorded.',409);
          s.run('UPDATE enrolments SET ends_on=? WHERE tenant=? AND student_id=? AND batch_id=? AND ends_on IS NULL',date,t,student,link.batch_id);
          log(s,a,'Enrolment ended · '+link.batch_id,application,student);
        }
      }
      if(status===row.status)continue;
      s.run('UPDATE subject_requests SET status=?,updated_at=? WHERE tenant=? AND id=?',status,clock(),t,row.id);
      log(s,a,status+' · '+row.name,application,student);
    }
    const items=requested(s,t,{subjectIds:b.subjectIds||[],other:b.other,otherSubject:b.otherSubject},(st||app).class_id,(st||app).board_id,null,{multiple:!self||rules(s,t).multiple});
    check(edits.length||items.length,'Choose at least one subject.');
    for(const item of items){
      const old=current.find(x=>x.subject_id===item.id&&x.label===item.label);
      check(!old||old.status==='Withdrawn','This subject is already on the profile.',409);
      const status=self?'Requested':'Approved';
      if(old)s.run('UPDATE subject_requests SET status=?,updated_at=? WHERE tenant=? AND id=?',status,clock(),t,old.id);
      else insertRequest(s,t,application,student,item,status);
      log(s,a,(self?'New subject request':'Subject added')+' · '+(item.label||s.one('SELECT name FROM catalogue WHERE tenant=? AND id=?',t,item.id).name),application,student);
    }
    return {ok:true};
  });
}

export function saveSecret(s,t,id,b){
  if(!b.password)return;
  const address=email(b.email);
  check(!s.one('SELECT id FROM users WHERE email=?',address),'Duplicate registration.',409);
  s.run('INSERT INTO signup_secrets VALUES (?,?,?,?)',t,id,address,studentPasswordHash(b.password));
}
export function activate(s,a,app,student){
  const t=a.tenant,secret=s.one('SELECT * FROM signup_secrets WHERE tenant=? AND application=?',t,app.id);
  if(!secret)return false;
  check(secret.address===app.email&&!s.one('SELECT id FROM users WHERE email=?',app.email),'Check this sign-in email before approval.',409);
  const uid=randomUUID();
  s.run("INSERT INTO users(tenant,id,name,email,password,role) VALUES(?,?,?,?,?,'student')",t,uid,app.name,app.email,secret.password_hash);
  s.run('UPDATE students SET user_id=? WHERE tenant=? AND id=?',uid,t,student);
  s.run('DELETE FROM signup_secrets WHERE tenant=? AND application=?',t,app.id);
  log(s,a,'Student login activated',app.id,student);
  return true;
}
export function issueReset(s,a,id){
  check(a.role==='owner','Owner access required.',403);
  const t=a.tenant;
  return s.transaction(()=>{
    const student=s.one(`SELECT s.id FROM students s JOIN users u ON (u.tenant,u.id)=(s.tenant,s.user_id)
      WHERE s.tenant=? AND u.id=? AND u.role='student' AND u.active=1 AND s.status='active'`,t,id);
    check(student,'Active student account required.',404);
    const code=randomBytes(24).toString('base64url');
    s.run('INSERT OR REPLACE INTO student_resets VALUES(?,?,?,?)',t,id,digest(code),Date.now()+900000);
    log(s,a,'Recovery code issued',null,student.id);
    return {code};
  });
}
export function useReset(s,b){
  const invalid='This code is invalid or has expired.';
  check(typeof b.code==='string'&&b.code.length===32,invalid);
  return s.transaction(()=>{
    const row=s.one(`SELECT r.tenant,r.user_id,st.id FROM student_resets r JOIN users u ON (u.tenant,u.id)=(r.tenant,r.user_id)
       JOIN students st ON (st.tenant,st.user_id)=(r.tenant,r.user_id)
       WHERE r.digest=? AND r.expires>? AND u.email=? AND u.role='student' AND u.active=1 AND st.status='active'`,
       digest(b.code),Date.now(),email(b.email));
    check(row,invalid);
    s.run('UPDATE users SET password=? WHERE tenant=? AND id=?',studentPasswordHash(b.password),row.tenant,row.user_id);
    s.run('DELETE FROM student_resets WHERE tenant=? AND user_id=?',row.tenant,row.user_id);
    s.run('DELETE FROM auth_sessions WHERE tenant=? AND user_id=?',row.tenant,row.user_id);
    log(s,{tenant:row.tenant},'Student password reset',null,row.id);
    return {ok:true};
  });
}

export function studentHome(s,a){
  check(a.role==='student','Student login required.',403);
  const t=a.tenant;
  const st=s.one(`SELECT s.id,s.name,s.number,s.school_name,s.class_id,s.board_id,s.session_id,s.status,a.id AS application,a.stage
    FROM students s LEFT JOIN admissions a ON (s.tenant,s.id)=(a.tenant,a.student_id) WHERE s.tenant=? AND s.user_id=?`,t,a.id);
  check(st,'Student unavailable.',404);
  return {profile:st,requests:subjects(s,t,st.application,st.id),catalogue:s.all("SELECT id,name,kind FROM catalogue WHERE tenant=? AND kind IN ('subject','class','board','session')",t),
    updates:s.all('SELECT event,created_at FROM registration_history WHERE tenant=? AND (student=? OR application=?) ORDER BY seq DESC LIMIT 8',t,st.id,st.application),
    multiple:rules(s,t).multiple};
}
export function desk(s,a){
  check(['owner','administrator'].includes(a.role),'Staff access required.',403);
  const t=a.tenant;
  const activity=s.all(`SELECT h.event,h.created_at,coalesce(st.name,p.name) AS name,h.student,h.application
    FROM registration_history h LEFT JOIN students st ON (st.tenant,st.id)=(h.tenant,h.student)
    LEFT JOIN admissions p ON (p.tenant,p.id)=(h.tenant,h.application)
    WHERE h.tenant=? ORDER BY seq DESC LIMIT 50`,t);
  const requests=s.all(`SELECT r.*,coalesce(c.name,r.label) AS name FROM subject_requests r
    LEFT JOIN catalogue c ON (r.tenant,r.subject_id)=(c.tenant,c.id) WHERE r.tenant=? ORDER BY r.rowid`,t);
  return {activity,requests,rules:rules(s,t)};
}
