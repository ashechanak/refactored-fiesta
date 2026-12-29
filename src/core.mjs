import * as reg from './registration.mjs';
import {displayInstitute} from './identity.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { createIdentity } from './auth.mjs';
import { profileLinks } from './social.mjs';
import { genderOptions, offersBatchForBoard, offersRequestedSubject } from '../public/admission-form.js';
import { addDays, check, choice, date, email, paise, period, shiftMonth, str, time, today, whole } from './validation.mjs';

export const catalogueKinds = ['class', 'board', 'subject', 'session', 'branch', 'room'];
export const paymentMethods = ['Cash', 'UPI', 'Bank transfer', 'Debit card', 'Credit card', 'Cheque', 'Other'];
export const attendanceStatuses = ['present', 'absent', 'late', 'excused'];
const now = () => new Date().toISOString();

export function audit(store, actor, action, entity, id, message, detail = {}) {
  store.run(`INSERT INTO audit(tenant,actor_id,action,entity,entity_id,message,detail,created_at)
    VALUES (?,?,?,?,?,?,?,?)`, actor.tenant, actor.id, action, entity, id, message, JSON.stringify(detail), now());
}

export function institute(store, tenant) {
  return displayInstitute(store.one('SELECT * FROM institutes WHERE id=?', tenant));
}

export function listCatalogue(store, tenant, admissionsOnly = false) {
  return store.all(`SELECT c.id,c.kind,c.name FROM catalogue c
    LEFT JOIN standard_catalogue d ON c.kind=d.kind AND c.name=d.name
    WHERE c.tenant=? ${admissionsOnly ? "AND c.kind IN ('class','board','session','subject')" : ''}
    ORDER BY c.kind,COALESCE(d.sort_order,999),c.name`, tenant);
}

export function localDate(store, actor) {
  return today(institute(store, actor.tenant).timezone);
}

function counter(store, tenant, name) {
  return store.one(`INSERT INTO counters VALUES (?,?,1)
    ON CONFLICT(tenant,name) DO UPDATE SET value=value+1 RETURNING value`, tenant, name).value;
}

function reference(store, tenant, id, kind) {
  const item = store.one('SELECT * FROM catalogue WHERE tenant=? AND id=? AND kind=?', tenant, str(id, kind), kind);
  check(item, `Choose an existing ${kind}.`);
  return item.id;
}

function teacher(store, tenant, id) {
  if (!id) return null;
  const row = store.one("SELECT id FROM users WHERE tenant=? AND id=? AND role='faculty' AND active=1", tenant, str(id, 'Teacher'));
  check(row, 'Choose an active faculty account.');
  return row.id;
}

export function saveAccount(store, actor, input) {
  check(actor.role === 'owner', 'Only the educator owner can create accounts.',403);
  const role = choice(input.role, ['administrator', 'faculty', 'student', 'parent', 'accountant', 'receptionist'], 'Role');
  return store.transaction(() => {
    const children = input.studentIds ?? [];
    check(Array.isArray(children) && children.length <= 20 && new Set(children).size === children.length, 'Choose valid linked students.');
    const expected = role === 'student' ? children.length === 1 : role === 'parent' ? children.length > 0 : children.length === 0;
    check(expected, 'Choose one student for a student account or at least one for a parent account.');
    const students = children.map(id => getStudent(store, actor.tenant, id));
    check(role !== 'student' || !students[0].user_id, 'This student already has a login.', 409);
    const user = createIdentity(store, actor.tenant, { ...input, role });
    if (role === 'student') {store.run('UPDATE students SET user_id=? WHERE tenant=? AND id=?', user.id, actor.tenant, students[0].id);reg.log(store,actor,'Student login created',null,students[0].id);}
    if (role === 'parent') for (const student of students) {
      store.run('INSERT INTO parent_links VALUES (?,?,?)', actor.tenant, user.id, student.id);
    }
    audit(store, actor, 'created', 'account', user.id, `${user.name} account created`);
    return user;
  });
}

export function saveCatalogue(store, actor, input) {
  const kind = choice(input.kind, catalogueKinds, 'Catalogue type');
  const name = str(input.name, 'Name', { max: 80 });
  const id = randomUUID();
  return store.transaction(() => {
    check(!store.one('SELECT id FROM catalogue WHERE tenant=? AND kind=? AND name=?', actor.tenant, kind, name), 'This item already exists.', 409);
    store.run('INSERT INTO catalogue VALUES (?,?,?,?)', actor.tenant, id, kind, name);
    audit(store, actor, 'created', kind, id, `${name} added to the catalogue`);
    return { id };
  });
}

export function saveBrand(store, actor, input) {
  check(actor.role === 'owner','Owner access is required.',403);
  const name = str(input.name, 'Institute name', { max: 80 });
  const tagline = str(input.tagline, 'Tagline', { max: 120, optional: true });
  const timezone = str(input.timezone, 'Time zone', { max: 80 });
  try { today(timezone); } catch { check(false, 'Enter an IANA time zone, such as Asia/Kolkata.'); }
  const accent = str(input.accent, 'Accent');
  check(/^#[\da-f]{6}$/i.test(accent), 'Choose a valid accent colour.');
  const contact = str(input.contact, 'Contact', { optional: true, max: 120 });
  const address = str(input.address, 'Address', { optional: true, max: 200 });
  const logo = str(input.logoUrl, 'Logo URL', { optional: true, max: 2048 });
  check(!logo || /^https:\/\/[a-z0-9][^\s]*$/i.test(logo), 'Enter an HTTPS logo URL.');
  const start = whole(input.sessionStart, 'Fee year start month', 1, 12);
  return store.transaction(() => {
    const links = profileLinks(input, institute(store,actor.tenant));
    store.run(`UPDATE institutes SET name=?,tagline=?,timezone=?,accent=?,contact=?,address=?,logo_url=?,session_start=?,
      facebook_url=?,whatsapp_url=?,instagram_url=?,youtube_url=? WHERE id=?`,
      name, tagline, timezone, accent, contact, address, logo, start, ...links, actor.tenant);
    audit(store, actor, 'updated', 'institute', actor.tenant, 'Institute settings updated');
    return institute(store, actor.tenant);
  });
}

function studentGender(value, optional) {
  if (optional && (value == null || value === '')) return null;
  return choice(value,genderOptions,'gender');
}

function admissionFields(store, tenant, input, staff, gender) {
  const name = str(input.name, 'Student name');
  const dob = input.dob ? date(input.dob, 'Date of birth') : null;
  check(!dob || dob <= today(institute(store, tenant).timezone), 'Date of birth cannot be in the future.');
  const address = email(input.email, true) || null;
  const phone = str(input.phone, 'Student phone', { optional: true, max: 25 });
  const guardian = str(input.guardian, 'Parent’s name');
  const guardianPhone = str(input.guardianPhone, 'Parent’s phone number', { max: 25 });
  check(validPhone(guardianPhone), 'Enter a parent’s phone number with 7 to 15 digits.');
  check(!phone || validPhone(phone), 'Enter a valid student phone number.');
  const policy=staff?{multiple:true}:reg.rules(store,tenant);
  const schoolName = str(input.schoolName,'School name',{optional:true}) || null;
  check(!policy.school||schoolName,'Enter the school name.');
  const classId = input.classId ? reference(store,tenant,input.classId,'class') : null;
  const boardId = input.boardId ? reference(store,tenant,input.boardId,'board') : null;
  const sessionId = input.sessionId ? reference(store,tenant,input.sessionId,'session') : null;
  if(input.batchId)check(store.one('SELECT 1 FROM batches WHERE tenant=? AND id=?',tenant,input.batchId),'Select an available batch.');
  const batch=input.batchId ? getBatch(store,tenant,input.batchId) : null;
  check(!policy.email||address,'Enter a sign-in email.');
  check(!policy.level||classId,'Choose a class.');
  check(!policy.board||boardId,'Choose a board.');
  check(!policy.batch||batch,'Choose a batch preference.');
  check(!policy.session||sessionId||batch?.session_id,'Choose an academic session.');
  if(batch){
    check((!batch.class_id||!classId||batch.class_id===classId)&&(!sessionId||!batch.session_id||batch.session_id===sessionId)
      &&batch.active&&(!batch.ends_on||batch.ends_on>=localDate(store,{tenant})),'Choose a current or upcoming batch in the same class and academic session for this subject.');
    check(!batch.board_id||!boardId||batch.board_id===boardId,'Select a batch for this board.');
    if(boardId)checkBoardSubject(store,tenant,boardId,batch);
  }
  const asked=reg.requested(store,tenant,input,classId||batch?.class_id,boardId,batch?.subject_id,policy);
  const subjectId=batch?.subject_id||asked.find(x=>x.id)?.id||null;
  check(input.consent===true,'Parent consent is required.');
  return {fields:[name,dob,address,phone,guardian,guardianPhone,classId,boardId,sessionId,batch?.id||null,1,schoolName,subjectId,gender],asked};
}

export function validPhone(value) {
  return /^\+?[\d ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
}

function checkDuplicate(store, tenant, fields, except = '') {
  const [name, dob, address, , , guardianPhone] = fields;
  const match = `((? IS NOT NULL AND email=?) OR (lower(name)=lower(?) AND ((? IS NOT NULL AND dob=?) OR replace(replace(replace(replace(replace(guardian_phone,' ',''),'-',''),'(',''),')',''),'+','')=?)))`;
  const args = [address, address, name, dob, dob, guardianPhone.replace(/\D/g,'')];
  check((!address||!store.one(`SELECT s.id FROM students s JOIN users u ON (u.tenant,u.id)=(s.tenant,s.user_id) WHERE s.tenant=? AND u.email=?`,tenant,address))
    && !store.one(`SELECT id FROM students WHERE tenant=? AND ${match}`, tenant, ...args)
    && !store.one(`SELECT id FROM admissions WHERE tenant=? AND id<>? AND status IN ('pending','correction') AND ${match}`, tenant, except, ...args),
  'A matching student or open application already exists. Review the existing record.', 409);
}

export function saveAdmission(store, actor, input, existingId = '') {
  const t = actor.tenant;
  return store.transaction(() => {
    const row = existingId && store.one('SELECT * FROM admissions WHERE tenant=? AND id=?', t, existingId);
    if (existingId) check(row, 'Application not found.', 404);
    if (row) check(['pending', 'correction'].includes(row.status), 'This application is closed.', 409);
    if(input.newSession){
      check(actor.id && ['owner','administrator'].includes(actor.role),'Staff only.',403);
      check(!input.sessionId,'Select a session or add one, not both.');
      const {id}=saveCatalogue(store,actor,{kind:'session',name:input.newSession});
      input={...input,sessionId:id};
    }
    const staffEntry=!!actor.id&&['owner','administrator','receptionist'].includes(actor.role);
    const gender=row && input.gender===undefined && staffEntry ? row.gender : studentGender(input.gender,staffEntry);
    const {fields,asked} = admissionFields(store,t,input,staffEntry && actor.role!=='receptionist',gender);
    checkDuplicate(store, t, fields, existingId);
    const id = existingId || randomUUID();
    if(row&&actor.role==='receptionist'){
      const prior=reg.subjects(store,t,id).filter(x=>x.status!=='Withdrawn');
      check(prior.filter(x=>x.status!=='Requested').every(x=>asked.some(y=>y.id===x.subject_id&&y.label===x.label)),'Only an administrator can amend reviewed subjects.',403);
    }
    if (row) store.run(`UPDATE admissions SET name=?,dob=?,email=?,phone=?,guardian=?,guardian_phone=?,
      class_id=?,board_id=?,session_id=?,batch_id=?,consent=?,school_name=?,subject_id=?,gender=?,status='pending',stage='Application received',consultation='',note='' WHERE tenant=? AND id=?`, ...fields, t, id);
    else store.run(`INSERT INTO admissions(tenant,id,name,dob,email,phone,guardian,guardian_phone,class_id,board_id,session_id,batch_id,consent,school_name,subject_id,gender,status,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?)`, t, id, ...fields, now());
    if(row&&row.email!==fields[2])store.run('DELETE FROM signup_secrets WHERE tenant=? AND application=?',t,id);
    reg.syncRequests(store,actor,id,asked);
    if (actor.id) audit(store, actor, row ? 'updated' : 'created', 'admission', id, `${fields[0]} application ${row ? 'updated' : 'received'}`);
    else store.run('INSERT INTO public_admission_sources VALUES (?,?,?,?)',t,id,now(),'admissions-v2');
    return { id };
  });
}

export function reviewAdmission(store, actor, id, input) {
  const t=actor.tenant;
  const auto=!actor.id&&actor.automatic===true;
  check(auto||['owner','administrator'].includes(actor.role),'Owner or administrator required.',403);
  const decision=choice(input.status,['account','approved','pending','correction','rejected'],'Decision');
  const status=decision==='account'?'approved':decision;
  const note=str(input.note,'Review note',{optional:true,max:500});
  return store.transaction(()=>{
    const a=store.one('SELECT * FROM admissions WHERE tenant=? AND id=?',t,id);
    check(a,'Application not found.',404);
    check(['pending','correction'].includes(a.status),'This application is closed.',409);
    let studentId=null,activated=false;
    if(status==='approved'){
      if(!auto && input.sessionId && input.sessionId!==a.session_id){
        a.session_id=reference(store,t,input.sessionId,'session');
        store.run('UPDATE admissions SET session_id=? WHERE tenant=? AND id=?',a.session_id,t,id);
      }
      const policy=reg.rules(store,t);
      check(a.consent,'Record parent consent before approval.');
      check(a.guardian.trim()&&validPhone(a.guardian_phone),'Complete the parent details before approval.');
      check(!policy.consultation||input.consulted===true,'Confirm the consultation first.');
      check(!policy.documents||input.documents===true,'Confirm the document review first.');
      check(!policy.profile||(a.school_name&&a.class_id&&a.board_id&&a.email),'Complete the student profile first.');
      let batch;
      if(decision==='approved'){
        const batchId=input.batchId||a.batch_id;
        check(batchId,'Choose a matching batch before approval. The application remains pending.');
        batch=getBatch(store,t,batchId);
        const requested=reg.subjects(store,t,id).filter(x=>x.subject_id&&!['Rejected','Withdrawn','Completed'].includes(x.status));
        check((!batch.class_id||!a.class_id||batch.class_id===a.class_id)&&(!batch.subject_id||!requested.length||requested.some(x=>x.subject_id===batch.subject_id))
          &&(!a.session_id||!batch.session_id||batch.session_id===a.session_id),'Choose a batch matching the application’s class, subject and session.');
      }
      checkDuplicate(store,t,[a.name,a.dob,a.email,a.phone,a.guardian,a.guardian_phone],id);
      studentId=randomUUID();
      const day=localDate(store,actor);
      const number='AP-'+day.slice(0,4)+'-'+String(counter(store,t,'student')).padStart(4,'0');
      store.run(`INSERT INTO students(tenant,id,number,name,dob,email,phone,guardian,guardian_phone,class_id,board_id,session_id,status,admitted_on,school_name,gender)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'active',?,?,?)`,t,studentId,number,a.name,a.dob,a.email,a.phone,a.guardian,a.guardian_phone,
        a.class_id,a.board_id,a.session_id,day,a.school_name,a.gender);
      store.run('UPDATE subject_requests SET student_id=? WHERE tenant=? AND application=?',studentId,t,id);
      activated=reg.activate(store,actor,a,studentId);
      if(!activated&&input.password){
        saveAccount(store,actor,{role:'student',studentIds:[studentId],name:a.name,email:input.email||a.email,password:input.password});
        activated=true;
      }
      if(batch){
        addEnrolment(store,actor,studentId,batch.id);
        store.run('UPDATE admissions SET batch_id=?,session_id=coalesce(session_id,?),subject_id=? WHERE tenant=? AND id=?',batch.id,batch.session_id,batch.subject_id,t,id);
      }
    }
    if(status==='rejected'){
      store.run('DELETE FROM signup_secrets WHERE tenant=? AND application=?',t,id);
      store.run("UPDATE subject_requests SET status='Rejected',updated_at=? WHERE tenant=? AND application=? AND status!='Withdrawn'",now(),t,id);
    }
    const stage={account:'Account approved',approved:'Admission confirmed',pending:'Application received',correction:'Correction requested',rejected:'Cancelled'}[decision];
    store.run("UPDATE admissions SET status=?,stage=?,note=?,student_id=? WHERE tenant=? AND id=?",status,stage,note,studentId,t,id);
    reg.log(store,actor,stage+(auto?' · automatic':''),id,studentId);
    if(!auto)audit(store,actor,status,'admission',id,a.name+' · '+stage,{note,studentId,documents:!!input.documents,consulted:!!input.consulted});
    return {id,studentId,activated};
  });
}

export function getStudent(store, tenant, id) {
  const row = store.one('SELECT * FROM students WHERE tenant=? AND id=?', tenant, str(id, 'Student'));
  check(row, 'Student not found.', 404);
  return row;
}

function getBatch(store, tenant, id) {
  const row = store.one(`SELECT b.*, c.name AS class_name, s.name AS subject FROM batches b
    LEFT JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
    LEFT JOIN catalogue s ON (s.tenant,s.id)=(b.tenant,b.subject_id)
    WHERE b.tenant=? AND b.id=?`, tenant, str(id, 'Batch'));
  check(row, 'Batch not found.', 404);
  return row;
}

function checkBoardSubject(store, tenant, boardId, batch) {
  const board = store.one("SELECT name FROM catalogue WHERE tenant=? AND id=? AND kind='board'", tenant, boardId);
  check(board && offersBatchForBoard(board.name, batch), 'For CBSE Classes VI–X, choose Science for Physics, Chemistry and Biology.');
}

export function saveBatch(store,actor,input,existing=''){
  check(['owner','administrator'].includes(actor.role),'Staff access required.',403);
  const t=actor.tenant,id=existing||randomUUID();
  return store.transaction(()=>{
    const old=existing?store.one('SELECT * FROM batches WHERE tenant=? AND id=?',t,id):null;
    check(!existing||old,'Batch unavailable.',404);
    const take=(name,key)=>Object.hasOwn(input,name)?input[name]:old?.[key];
    const suppliedName=take('name','name'); const name=suppliedName==null||(typeof suppliedName==='string'&&!suppliedName.trim())?null:str(suppliedName,'Batch name',{max:80});
    const ref=key=>take(key+'Id',key+'_id')?reference(store,t,take(key+'Id',key+'_id'),key):null;
    const level=ref('class'),subject=ref('subject'),branch=ref('branch'),session=ref('session'),board=ref('board');
    const faculty=teacher(store,t,take('teacherId','teacher_id'));
    const seats=take('capacity','capacity');
    const capacity=seats==null||seats===''?null:whole(seats,'Capacity',1,100000);
    const fee=input.fee===undefined?old?.fee_paise??null:input.fee===''||input.fee===null?null:paise(input.fee,true);
    const start=take('startsOn','starts_on'),end=take('endsOn','ends_on');
    const starts=start?date(start,'Course start'):null,ends=end?date(end,'Course end'):null;
    check(!starts||!ends||ends>=starts,'Course end must be on or after the start date.');
    const lifecycle=choice(input.lifecycle===''||input.lifecycle==null?(old?.lifecycle??'active'):input.lifecycle,['active','draft','suspended','archived'],'batch state');
    const active=Number(lifecycle==='active');
    if(active&&level&&subject) reg.requested(store,t,{subjectId:subject},level,board,null,{multiple:true});

    if(name)check(!store.one('SELECT id FROM batches WHERE tenant=? AND session_id IS ? AND branch_id IS ? AND name=? AND id<>?',t,session,branch,name,id),'This batch already exists in the session and branch.',409);
    const data=[name,level,subject,faculty,branch,session,capacity,fee,starts,ends,active,board,lifecycle];
    if(old){
      if(level!==old.class_id||subject!==old.subject_id||board!==old.board_id){
        check(!store.one('SELECT 1 FROM public_syllabuses WHERE tenant=? AND batch_id=?',t,id),
          'Withdraw the published syllabus before changing the class, subject or board.',409);
      }
      const count=store.one('SELECT count(*) n FROM enrolments WHERE tenant=? AND batch_id=? AND ends_on IS NULL',t,id).n;
      check(capacity===null||capacity>=count,'Capacity cannot be smaller than the current roster.');
      if(count||store.one('SELECT 1 FROM enrolments WHERE tenant=? AND batch_id=?',t,id)){
        if(!old.class_id&&level)check(!store.one('SELECT 1 FROM enrolments e JOIN students s ON (e.tenant,e.student_id)=(s.tenant,s.id) WHERE e.tenant=? AND e.batch_id=? AND s.class_id IS NOT NULL AND s.class_id<>?',t,id,level),'The new class conflicts with enrolled profiles.');
            check(lifecycle!=='draft'&&(!old.class_id||level===old.class_id)&&subject===old.subject_id&&(!old.session_id||session===old.session_id)&&(!old.board_id||board===old.board_id),'Keep the existing class, subject, board and session for a batch with enrolment history.');
        check(!store.one(`SELECT 1 FROM enrolments e JOIN students s ON (e.tenant,e.student_id)=(s.tenant,s.id)
          WHERE e.tenant=? AND e.batch_id=? AND (s.board_id<>? OR s.session_id<>?)`,t,id,board,session),'The new board or session conflicts with enrolled profiles.');
      }
      check(!store.one("SELECT 1 FROM class_sessions WHERE tenant=? AND batch_id=? AND status='scheduled' AND (date<? OR date>?)",t,id,starts,ends),'Keep scheduled classes within the batch dates.');
      if(old.fee_paise!==fee&&count)check(input.confirmFee===true,'Confirm changes to future charges.');
      store.run('UPDATE batches SET name=?,class_id=?,subject_id=?,teacher_id=?,branch_id=?,session_id=?,capacity=?,fee_paise=?,starts_on=?,ends_on=?,active=?,board_id=?,lifecycle=? WHERE tenant=? AND id=?',...data,t,id);
      store.run('UPDATE programme_publications SET live=0,revision=revision+1 WHERE tenant=? AND batch_id=? AND live=1',t,id);
    }else store.run('INSERT INTO batches(tenant,id,name,class_id,subject_id,teacher_id,branch_id,session_id,capacity,fee_paise,starts_on,ends_on,active,board_id,lifecycle) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',t,id,...data);
    audit(store,actor,old?'updated':'created','batch',id,name+' · '+lifecycle,{fee,capacity});
    return {id};
  });
}

function addEnrolment(store, actor, studentId, batchId) {
  const t = actor.tenant;
  const student = getStudent(store, t, studentId);
  const batch = getBatch(store, t, batchId);
  const day = localDate(store, actor);
  check(student.status === 'active' && batch.active && (!batch.ends_on || batch.ends_on >= day), 'Choose an active student and a current or upcoming batch.');
  check((!batch.class_id||!student.class_id||student.class_id===batch.class_id) && (!student.session_id||!batch.session_id||student.session_id===batch.session_id), 'Student and batch must share a class and academic session.');
  check(!student.board_id||!batch.board_id||batch.board_id===student.board_id,'Choose a matching board.');
  if(student.board_id)checkBoardSubject(store,t,student.board_id,batch);
  const req=store.one('SELECT status FROM subject_requests WHERE tenant=? AND student_id=? AND subject_id=?',t,studentId,batch.subject_id);
  check(!req||!['Rejected','Withdrawn','Completed'].includes(req.status),'Update the subject decision before enrolling.');
  store.run('UPDATE students SET class_id=coalesce(class_id,?),board_id=coalesce(board_id,?),session_id=coalesce(session_id,?) WHERE tenant=? AND id=?',batch.class_id,batch.board_id,batch.session_id,t,studentId);
  check(!store.one('SELECT 1 FROM enrolments WHERE tenant=? AND student_id=? AND batch_id=? AND ends_on IS NULL', t, studentId, batchId), 'Student is already enrolled in this batch.', 409);
  check(batch.capacity===null||store.one('SELECT COUNT(*) n FROM enrolments WHERE tenant=? AND batch_id=? AND ends_on IS NULL', t, batchId).n < batch.capacity, 'The batch is full.', 409);
  const starts = !batch.starts_on || day > batch.starts_on ? day : batch.starts_on;
  const conflict = store.one(`SELECT a.date,a.starts FROM class_sessions a JOIN class_sessions b
    ON b.tenant=a.tenant AND b.date=a.date AND a.starts<b.ends AND b.starts<a.ends
    JOIN enrolments e ON e.tenant=b.tenant AND e.batch_id=b.batch_id
    WHERE a.tenant=? AND a.batch_id=? AND a.status='scheduled' AND b.status='scheduled'
      AND a.date>=? AND e.student_id=? AND e.starts_on<=a.date AND (e.ends_on IS NULL OR a.date<e.ends_on) LIMIT 1`, t, batchId, starts, studentId);
  check(!conflict, conflict && `Student has a timetable conflict on ${conflict.date} at ${conflict.starts}.`, 409);
  const previous = store.one('SELECT MAX(ends_on) AS latest FROM enrolments WHERE tenant=? AND student_id=? AND batch_id=?', t, studentId, batchId);
  check(!previous.latest || previous.latest <= starts, 'This enrolment was already closed today. Retry after its closing date.', 409);
  store.run('INSERT INTO enrolments VALUES (?,?,?,?,NULL)', t, studentId, batchId, starts);
  reg.recordEnrolment(store,actor,studentId,batch);
  audit(store, actor, 'enrolled', 'student', studentId, `${student.name} enrolled in ${batch.name}`);
}

export function enrol(store, actor, studentId, input) {
  return store.transaction(() => {
    const t = actor.tenant;
    const batchId = str(input.batchId, 'Batch');
    if (input.fromBatchId) {
      const previous = str(input.fromBatchId, 'Original batch');
      check(previous !== batchId, 'Choose a different destination batch.');
      const row = store.one('SELECT starts_on FROM enrolments WHERE tenant=? AND student_id=? AND batch_id=? AND ends_on IS NULL', t, studentId, previous);
      check(row, 'No current enrolment in the original batch.', 404);
      const day = localDate(store, actor);
      const existing = store.one(`SELECT 1 FROM attendance a JOIN class_sessions s ON (s.tenant,s.id)=(a.tenant,a.session_id)
        WHERE a.tenant=? AND a.student_id=? AND s.batch_id=? AND s.date>=?`, t, studentId, previous, day);
      check(!existing, 'This transfer would invalidate attendance already marked for today or later.', 409);
      if (row.starts_on >= day) store.run('DELETE FROM enrolments WHERE tenant=? AND student_id=? AND batch_id=? AND ends_on IS NULL', t, studentId, previous);
      else store.run('UPDATE enrolments SET ends_on=? WHERE tenant=? AND student_id=? AND batch_id=? AND ends_on IS NULL', day, t, studentId, previous);
      const prev=getBatch(store,t,previous);
      if(!store.one('SELECT 1 FROM enrolments e JOIN batches b ON (e.tenant,e.batch_id)=(b.tenant,b.id) WHERE e.tenant=? AND e.student_id=? AND e.ends_on IS NULL AND b.subject_id=?',t,studentId,prev.subject_id)){
        store.run("UPDATE subject_requests SET status='Approved',updated_at=? WHERE tenant=? AND student_id=? AND subject_id=? AND status='Enrolled'",now(),t,studentId,prev.subject_id);
      }
      reg.log(store,actor,'Transferred from '+prev.name,null,studentId);
      audit(store, actor, 'ended', 'enrolment', studentId, 'Original batch enrolment ended', { previous });
    }
    addEnrolment(store, actor, studentId, batchId);
    return { id: studentId };
  });
}

export function changeStudentStatus(store, actor, id, input) {
  const status = choice(input.status, ['active', 'suspended', 'withdrawn', 'completed'], 'Student status');
  const student = getStudent(store, actor.tenant, id);
  return store.transaction(() => {
    store.run('UPDATE students SET status=? WHERE tenant=? AND id=?', status, actor.tenant, id);
    audit(store, actor, 'status', 'student', id, `${student.name} marked ${status}`, { from: student.status, to: status });
    return { id };
  });
}

function scheduleScope(actor, alias = 's') {
  if (actor.role !== 'faculty') return { sql: '', args: [] };
  return { sql: `AND (${alias}.teacher_id=? OR b.teacher_id=?)`, args: [actor.id, actor.id] };
}

export function listSchedule(store, actor, start, end) {
  const scope = scheduleScope(actor);
  return store.all(`SELECT s.*,j.details,j.revision,coalesce(b.name,'Batch #'||b.id) AS batch, p.name AS subject,u.name AS teacher,r.name AS room,
    EXISTS(SELECT 1 FROM class_delivery d WHERE d.tenant=s.tenant AND d.session_id=s.id)
    OR EXISTS(SELECT 1 FROM attendance m WHERE m.tenant=s.tenant AND m.session_id=s.id) AS conducted
    FROM class_sessions s JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id)
    LEFT JOIN lesson_journal j ON (j.tenant,j.session_id,j.batch_id)=(s.tenant,s.id,b.id)
    LEFT JOIN catalogue p ON (p.tenant,p.id)=(b.tenant,b.subject_id)
    LEFT JOIN catalogue r ON (r.tenant,r.id)=(s.tenant,s.room_id)
    LEFT JOIN users u ON (u.tenant,u.id)=(s.tenant,s.teacher_id)
    WHERE s.tenant=? AND s.date BETWEEN ? AND ? ${scope.sql} ORDER BY s.date,s.starts,s.id`,
  actor.tenant, date(start), date(end), ...scope.args);
}

function rememberSchedule(store,actor,id){
  const old=store.one('SELECT * FROM class_sessions WHERE tenant=? AND id=?',actor.tenant,id);
  if(old)store.run(`INSERT INTO scheduled_changes SELECT ?,?,coalesce(max(revision),0)+1,?,?,? FROM scheduled_changes WHERE tenant=? AND session_id=?`,
    actor.tenant,id,actor.id,JSON.stringify(old),new Date().toISOString(),actor.tenant,id);
}
export function saveSession(store, actor, input, id = undefined) {
  const t = actor.tenant;
  const day = date(input.date);
  const starts = time(input.starts);
  const ends = time(input.ends);
  check(starts < ends, 'End time must be after start time.');
  const batch = getBatch(store, t, input.batchId);
  const teacherId = teacher(store, t, input.teacherId || batch.teacher_id);
  const room = input.roomId ? reference(store, t, input.roomId, 'room') : null;
  const label = str(input.label, 'Session label', { optional: true, max: 100 });
  const repeats = whole(input.repeats === '' ? 1 : input.repeats ?? 1, 'Number of weeks', 1, id ? 1 : 24);
  return store.transaction(() => {
    if (id) {
      const old = store.one('SELECT status FROM class_sessions WHERE tenant=? AND id=?', t, id);
      check(!store.one('SELECT 1 FROM class_delivery WHERE tenant=? AND session_id=?',t,id),'Preserve the recorded class.',409);
      check(old?.status === 'scheduled', 'Scheduled class not found.', 404);
      check(!store.one('SELECT 1 FROM attendance WHERE tenant=? AND session_id=?', t, id), 'Attendance exists for this class. Preserve the original schedule.', 409);
    }
    const ids = [];
    for (let week = 0; week < repeats; week += 1) {
      const occurrence = addDays(day, 7 * week);
      check(!store.one("SELECT 1 FROM academic_events WHERE hidden=0 AND tenant=? AND day=? AND kind='Holiday'",t,occurrence),'There is an institute holiday on '+occurrence+'.',409);
      if(id)check(!store.one("SELECT 1 FROM lesson_journal WHERE tenant=? AND session_id=? AND batch_id<>?",t,id,batch.id),'Schedule a new class to avoid transferring private lesson information.',409);
      check(batch.active && (!batch.starts_on||occurrence >= batch.starts_on) && (!batch.ends_on||occurrence <= batch.ends_on), 'Every session must fall within the active batch dates.');
      const overlap = store.one(`SELECT s.starts,s.ends,b.name FROM class_sessions s JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id)
        WHERE s.tenant=? AND s.date=? AND s.status='scheduled' AND s.id<>? AND s.starts<? AND s.ends>?
        AND (s.batch_id=? OR s.teacher_id=? OR s.room_id=? OR EXISTS (
          SELECT 1 FROM enrolments x JOIN enrolments y ON (y.tenant,y.student_id)=(x.tenant,x.student_id)
          WHERE x.tenant=s.tenant AND x.batch_id=s.batch_id AND y.batch_id=?
          AND x.starts_on<=s.date AND y.starts_on<=s.date AND (x.ends_on IS NULL OR s.date<x.ends_on)
          AND (y.ends_on IS NULL OR s.date<y.ends_on))) LIMIT 1`,
      t, occurrence, id || '', ends, starts, batch.id, teacherId, room, batch.id);
      check(!overlap, overlap && `Scheduling conflict with ${overlap.name} on ${occurrence} (${overlap.starts}–${overlap.ends}).`, 409);
      const eventId = id || randomUUID();
      if(id)rememberSchedule(store,actor,id);
      if (id) store.run(`UPDATE class_sessions SET batch_id=?,teacher_id=?,room_id=?,date=?,starts=?,ends=?,label=? WHERE tenant=? AND id=?`,
        batch.id, teacherId, room, occurrence, starts, ends, label, t, id);
      else store.run(`INSERT INTO class_sessions(tenant,id,batch_id,teacher_id,room_id,date,starts,ends,status,label)
        VALUES (?,?,?,?,?,?,?,?,'scheduled',?)`, t, eventId, batch.id, teacherId, room, occurrence, starts, ends, label);
      ids.push(eventId);
    }
    audit(store, actor, id ? 'rescheduled' : 'scheduled', 'class', ids[0], `${batch.name} ${id ? 'rescheduled' : 'scheduled'}`, { day, repeats });
    return { ids };
  });
}

export function cancelSession(store, actor, id) {
  return store.transaction(() => {
    check(!store.one('SELECT 1 FROM class_delivery WHERE tenant=? AND session_id=?',actor.tenant,id),'Preserve the recorded class.',409);
    check(!store.one('SELECT 1 FROM attendance WHERE tenant=? AND session_id=?', actor.tenant, id), 'Attendance exists for this session.', 409);
    rememberSchedule(store,actor,id);
    const result = store.run("UPDATE class_sessions SET status='cancelled' WHERE tenant=? AND id=? AND status='scheduled'", actor.tenant, id);
    check(result.changes, 'Scheduled class not found.', 404);
    audit(store, actor, 'cancelled', 'class', id, 'Class cancelled');
    return { id };
  });
}

export function sessionRoster(store, actor, id) {
  const scope = scheduleScope(actor);
  const session = store.one(`SELECT s.*,b.name AS batch FROM class_sessions s JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id)
    WHERE s.tenant=? AND s.id=? ${scope.sql}`, actor.tenant, id, ...scope.args);
  check(session, 'Class session not found.', 404);
  const roster = store.all(`SELECT st.id,st.name,st.number,a.status FROM enrolments e
    JOIN students st ON (st.tenant,st.id)=(e.tenant,e.student_id)
    LEFT JOIN attendance a ON a.tenant=e.tenant AND a.student_id=e.student_id AND a.session_id=?
    WHERE e.tenant=? AND e.batch_id=? AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?)
    ORDER BY st.name`, id, actor.tenant, session.batch_id, session.date, session.date);
  return { session, roster };
}

export function saveAttendance(store, actor, id, input) {
  return store.transaction(() => {
    const { session, roster } = sessionRoster(store, actor, id);
    check(session.status === 'scheduled' && session.date <= localDate(store, actor), 'Attendance is available for current and past scheduled classes.');
    check(Array.isArray(input.marks) && input.marks.length > 0 && input.marks.length <= roster.length, 'Provide valid attendance marks.');
    const byId = new Map(roster.map(row => [row.id, row]));
    const seen = new Set();
    for (const mark of input.marks) {
      check(mark && byId.has(mark.studentId) && !seen.has(mark.studentId), 'Invalid or duplicate roster entry.');
      const status = choice(mark.status, attendanceStatuses, 'Attendance status');
      const previous = byId.get(mark.studentId).status;
      seen.add(mark.studentId);
      if (previous === status) continue;
      store.run(`INSERT INTO attendance VALUES (?,?,?,?,?,?) ON CONFLICT(tenant,session_id,student_id)
        DO UPDATE SET status=excluded.status,marked_by=excluded.marked_by,updated_at=excluded.updated_at`, actor.tenant, id, mark.studentId, status, actor.id, now());
      audit(store, actor, previous ? 'corrected' : 'marked', 'attendance', id, `${byId.get(mark.studentId).name} marked ${status}`, { studentId: mark.studentId, previous, status });
    }
    return { saved: seen.size };
  });
}

export function attendanceRegister(store, actor, month) {
  const scope = scheduleScope(actor);
  return store.all(`SELECT st.number,st.name,b.name AS batch,p.name AS subject,s.date,a.status
    FROM attendance a JOIN class_sessions s ON (s.tenant,s.id)=(a.tenant,a.session_id)
    JOIN students st ON (st.tenant,st.id)=(a.tenant,a.student_id)
    JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id) JOIN catalogue p ON (p.tenant,p.id)=(b.tenant,b.subject_id)
    WHERE a.tenant=? AND substr(s.date,1,7)=? AND s.status='scheduled' ${scope.sql}
    ORDER BY s.date,s.starts,st.name`, actor.tenant, period(month), ...scope.args);
}

export function attendanceRate(marks) {
  const eligible = marks.filter(mark => mark.status !== 'excused');
  return eligible.length ? Math.round(100 * eligible.filter(mark => ['present', 'late'].includes(mark.status)).length / eligible.length) : null;
}

function allocatePayment(store, tenant, paymentId, studentId, available) {
  const invoices = store.all(`SELECT id,amount_paise-credit_paise-paid_paise AS balance FROM invoice_balances
    WHERE tenant=? AND student_id=? AND amount_paise>credit_paise+paid_paise ORDER BY period,created_at,id`, tenant, studentId);
  for (const invoice of invoices) {
    if (available <= 0) break;
    const amount = Math.min(available, invoice.balance);
    store.run('INSERT INTO allocations VALUES (?,?,?,?,?)', tenant, paymentId, invoice.id, studentId, amount);
    available -= amount;
  }
}

export function generateFees(store, actor, month) {
  const t = actor.tenant;
  const cycle = period(month);
  const start = cycle + '-01';
  const next = shiftMonth(cycle, 1) + '-01';
  return store.transaction(() => {
    const items = store.all(`SELECT DISTINCT e.student_id,b.id AS batch_id,b.fee_paise FROM enrolments e
      JOIN students st ON (st.tenant,st.id)=(e.tenant,e.student_id)
      JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
      WHERE e.tenant=? AND st.status='active' AND b.active=1 AND b.fee_paise>0 AND (b.starts_on IS NULL OR b.starts_on<?)
       AND (b.ends_on IS NULL OR b.ends_on>=?) AND e.starts_on<? AND (e.ends_on IS NULL OR e.ends_on>?)`, t, next, start, next, start);
    let generated = 0;
    const affected = new Set();
    for (const item of items) {
      const result = store.run(`INSERT INTO invoices VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(tenant,student_id,batch_id,period) DO NOTHING`, t, randomUUID(), item.student_id, item.batch_id, cycle, item.fee_paise, now());
      generated += result.changes;
      if (result.changes) affected.add(item.student_id);
    }
    for (const studentId of affected) {
      for (const payment of store.all(`SELECT id,amount_paise-allocated_paise AS available FROM payment_balances
        WHERE tenant=? AND student_id=? AND reversed_at IS NULL AND amount_paise>allocated_paise ORDER BY received_on,created_at,id`, t, studentId)) {
        allocatePayment(store, t, payment.id, studentId, payment.available);
      }
    }
    if (generated) audit(store, actor, 'generated', 'invoices', cycle, `${generated} fee invoices generated for ${cycle}`);
    return { generated };
  });
}

export function recordPayment(store, actor, input) {
  const t = actor.tenant;
  const student = getStudent(store, t, input.studentId);
  const amount = paise(input.amount);
  const method = choice(input.method, paymentMethods, 'Payment method');
  const received = date(input.receivedOn, 'Payment date');
  check(received <= localDate(store, actor), 'Payment date cannot be in the future.');
  const reference = str(input.reference, 'Payment reference', { optional: true, max: 100 }) || null;
  const key = str(input.idempotencyKey, 'Payment submission key', { max: 100 });
  const id = randomUUID();
  return store.transaction(() => {
    const prior = store.one('SELECT * FROM payments WHERE tenant=? AND idempotency_key=?', t, key);
    if (prior) {
      check(prior.student_id === student.id && prior.amount_paise === amount && prior.method === method && prior.received_on === received && prior.reference === reference, 'Payment submission key was already used for different details.', 409);
      return { id: prior.id, number: prior.receipt_number };
    }
    check(!reference || !store.one('SELECT 1 FROM payments WHERE tenant=? AND method=? AND reference=?', t, method, reference), 'This payment reference has already been recorded.', 409);
    const same = store.one(`SELECT 1 FROM payment_balances WHERE tenant=? AND student_id=? AND method=? AND amount_paise=? AND received_on=?
      AND reference IS NULL AND reversed_at IS NULL`, t, student.id, method, amount, received);
    check(reference || !same || input.confirmDuplicate === true, 'A matching payment exists for this date. Verify it and confirm if this is a separate collection.', 409);
    const balance = store.one('SELECT COALESCE(SUM(amount_paise-credit_paise-paid_paise),0) AS amount FROM invoice_balances WHERE tenant=? AND student_id=?', t, student.id).amount;
    const number = `REC-${received.slice(0, 4)}-${String(counter(store, t, 'receipt')).padStart(5, '0')}`;
    store.run(`INSERT INTO payments(tenant,id,student_id,amount_paise,received_on,method,reference,receipt_number,verification,idempotency_key,recorded_by,created_at,balance_after_paise)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, t, id, student.id, amount, received, method, reference, number, randomBytes(7).toString('hex').toUpperCase(), key, actor.id, now(), Math.max(0, balance - amount));
    allocatePayment(store, t, id, student.id, amount);
    audit(store, actor, 'recorded', 'payment', id, `Payment recorded · ${number}`);
    return { id, number };
  });
}

export function reversePayment(store, actor, id, input) {
  const reason = str(input.reason, 'Reversal reason', { max: 300 });
  return store.transaction(() => {
    const p = store.one('SELECT receipt_number,student_id,reversed_at FROM payment_balances WHERE tenant=? AND id=?', actor.tenant, id);
    check(p && !p.reversed_at, 'Active receipt not found.', 404);
    store.run('INSERT INTO reversals VALUES (?,?,?,?,?)', actor.tenant, id, reason, actor.id, now());
    const advances = store.all(`SELECT id,amount_paise-allocated_paise AS available FROM payment_balances
      WHERE tenant=? AND student_id=? AND reversed_at IS NULL AND amount_paise>allocated_paise ORDER BY received_on,created_at,id`, actor.tenant, p.student_id);
    for (const advance of advances) allocatePayment(store, actor.tenant, advance.id, p.student_id, advance.available);
    audit(store, actor, 'reversed', 'payment', id, `Payment reversed · ${p.receipt_number}`, { reason });
    return { id };
  });
}

export function creditInvoice(store, actor, id, input) {
  const amount = paise(input.amount);
  const reason = str(input.reason, 'Credit reason', { max: 300 });
  return store.transaction(() => {
    const row = store.one('SELECT amount_paise-credit_paise-paid_paise AS balance FROM invoice_balances WHERE tenant=? AND id=?', actor.tenant, id);
    check(row, 'Invoice not found.', 404);
    check(amount <= row.balance, 'Credit cannot exceed the outstanding invoice amount.');
    store.run('INSERT INTO fee_credits VALUES (?,?,?,?,?,?,?)', actor.tenant, randomUUID(), id, reason, amount, actor.id, now());
    audit(store, actor, 'credited', 'invoice', id, 'Fee credit recorded', { amount, reason });
    return { id };
  });
}

export function recordExpense(store, actor, input) {
  const category = str(input.category, 'Expense category', { max: 80 });
  const description = str(input.description, 'Description', { max: 240, optional:true });
  const amount = paise(input.amount);
  const paid = date(input.paidOn, 'Expense date');
  check(paid <= localDate(store, actor), 'Expense date cannot be in the future.');
  const id = randomUUID();
  return store.transaction(() => {
    store.run('INSERT INTO expenses VALUES (?,?,?,?,?,?,?)', actor.tenant, id, category, description, amount, paid, actor.id);
    audit(store, actor, 'recorded', 'expense', id, `${category} expense recorded`);
    return { id };
  });
}

export function receipt(store, actor, id) {
  const family = ['student', 'parent'].includes(actor.role);
  const filter = family ? 'AND EXISTS (SELECT 1 FROM student_access a WHERE a.tenant=p.tenant AND a.student_id=p.student_id AND a.user_id=?)' : '';
  const row = store.one(`SELECT p.id,p.amount_paise,p.received_on,p.method,p.receipt_number,p.verification,p.reversed_at,p.balance_after_paise,
    p.amount_paise-p.allocated_paise AS advance_paise,s.name AS student,s.number FROM payment_balances p
    JOIN students s ON (s.tenant,s.id)=(p.tenant,p.student_id) WHERE p.tenant=? AND p.id=? ${filter}`,
  actor.tenant, id, ...(family ? [actor.id] : []));
  check(row, 'Receipt not found.', 404);
  const allocations = store.all(`SELECT i.period,b.name AS batch,SUM(a.amount_paise) AS amount_paise FROM allocations a
    JOIN invoices i ON (i.tenant,i.id)=(a.tenant,a.invoice_id) JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id)
    WHERE a.tenant=? AND a.payment_id=? GROUP BY i.id,i.period,b.name ORDER BY i.period,b.name`, actor.tenant, id);
  return { ...row, allocations };
}

export function notices(store, actor) {
  const filter = ['owner','administrator'].includes(actor.role) ? '' : "AND audience IN ('all',?)";
  const alerts=!filter&&reg.rules(store,actor.tenant).notifications?store.all(`SELECT h.seq AS id,h.event AS title,
    coalesce(st.name,p.name,'')||' · Review in Student Accounts' AS body,'staff' AS audience,h.created_at
    FROM registration_history h LEFT JOIN students st ON (h.tenant,h.student)=(st.tenant,st.id)
    LEFT JOIN admissions p ON (h.tenant,h.application)=(p.tenant,p.id)
    WHERE h.tenant=? AND (h.event='New registration' OR h.event LIKE 'New subject request%') ORDER BY h.seq DESC LIMIT 25`,actor.tenant):[];
  const posted=store.all(`SELECT id,title,body,audience,created_at FROM notices WHERE tenant=? ${filter} ORDER BY created_at DESC,id DESC LIMIT 100`,
    actor.tenant, ...(filter ? [actor.role] : []));
  return [...posted,...alerts].sort((x,y)=>y.created_at.localeCompare(x.created_at));
}

export function publishNotice(store, actor, input) {
  const title = str(input.title, 'Title', { max: 100 });
  const body = str(input.body, 'Message', { max: 1000 });
  const audience = choice(input.audience, ['all', 'student', 'parent', 'faculty'], 'Audience');
  const id = randomUUID();
  return store.transaction(() => {
    store.run('INSERT INTO notices VALUES (?,?,?,?,?,?,?)', actor.tenant, id, title, body, audience, actor.id, now());
    audit(store, actor, 'published', 'notice', id, `${title} published`);
    return { id };
  });
}

export function profile(store,actor,id,b){
  check(['owner','administrator'].includes(actor.role),'Staff access required.',403);
  return store.transaction(()=>{
    const t=actor.tenant,old=getStudent(store,t,id);
    const name=b.name===undefined?old.name:str(b.name,'Student name');
    const gender=b.gender===undefined?old.gender:studentGender(b.gender,true);
    const dob=b.dob===undefined?old.dob:b.dob?date(b.dob,'Date of birth'):null;
    check(!dob||dob<=localDate(store,actor),'Date of birth cannot be in the future.');
    const phone=b.phone===undefined?old.phone:str(b.phone,'Student phone',{optional:true,max:25});
    const guardian=b.guardian===undefined?old.guardian:str(b.guardian,'Parent or guardian name',{optional:true});
    const guardianPhone=b.guardianPhone===undefined?old.guardian_phone:str(b.guardianPhone,'Parent or guardian phone',{optional:true,max:25});
    check(!phone||validPhone(phone),'Enter a valid student phone number.');
    check(!guardianPhone||validPhone(guardianPhone),'Enter a valid parent or guardian phone number.');
    const ref=(key,kind)=>!Object.hasOwn(b,key)?old[kind+'_id']:b[key]?reference(store,t,b[key],kind):null;
    const level=ref('classId','class'),board=ref('boardId','board'),session=ref('sessionId','session');
    const school=b.schoolName===undefined?old.school_name:str(b.schoolName,'School name',{optional:true})||null;
    for(const row of store.all('SELECT batch_id FROM enrolments WHERE tenant=? AND student_id=? AND ends_on IS NULL',t,id)){
      const batch=getBatch(store,t,row.batch_id);
      check((!batch.class_id||level===batch.class_id)&&(!batch.session_id||session===batch.session_id)&&(!batch.board_id||board===batch.board_id),'This change conflicts with a current batch.');
      if(board)checkBoardSubject(store,t,board,batch);
    }
    const address=b.email===undefined?old.email:email(b.email,true)||null;
    check(!address||(!store.one('SELECT id FROM students WHERE tenant=? AND email=? AND id<>?',t,address,id)
      && !store.one('SELECT st.id FROM students st JOIN users u ON (u.tenant,u.id)=(st.tenant,st.user_id) WHERE st.tenant=? AND u.email=? AND st.id<>?',t,address,id)),'This email is linked to another student.',409);
    store.run(`UPDATE students SET class_id=?,board_id=?,session_id=?,school_name=?,email=?,
      name=?,dob=?,phone=?,guardian=?,guardian_phone=?,gender=? WHERE tenant=? AND id=?`,
      level,board,session,school,address,name,dob,phone,guardian,guardianPhone,gender,t,id);
    if(old.user_id && name!==old.name){
      check(store.run("UPDATE users SET name=? WHERE tenant=? AND id=? AND role='student'",name,t,old.user_id).changes,
        'Student login unavailable.',409);
    }
    audit(store,actor,'updated','student',id,'Student profile updated');
    reg.log(store,actor,'Profile updated',null,id);
    return {ok:true};
  });
}

export function bulk(store,a,b){
  check(a.role==='owner','Owner access required.',403);
  const mode=choice(b.mode,['account','enrol'],'bulk action');
  check(b.confirm===true&&Array.isArray(b.ids)&&b.ids.length>0&&b.ids.length<=100&&b.ids.length===new Set(b.ids).size,'Confirm between 1 and 100 unique records.');
  return store.transaction(()=>{
    for(const id of b.ids){
      if(mode==='account')reviewAdmission(store,a,id,{status:'account',consulted:b.consulted,documents:b.documents});
      else enrol(store,a,id,{batchId:b.batchId});
    }
    return {count:b.ids.length};
  });
}
