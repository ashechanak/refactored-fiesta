import {displayInstitute} from './identity.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { createIdentity } from './auth.mjs';
import { profileLinks } from './social.mjs';
import { offersBatchForBoard, offersRequestedSubject } from '../public/admission-form.js';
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
    if (role === 'student') store.run('UPDATE students SET user_id=? WHERE tenant=? AND id=?', user.id, actor.tenant, students[0].id);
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
  const tagline = str(input.tagline, 'Tagline', { max: 120 });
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

function admissionFields(store, tenant, input) {
  const name = str(input.name, 'Student name');
  const dob = input.dob ? date(input.dob, 'Date of birth') : null;
  check(!dob || dob <= today(institute(store, tenant).timezone), 'Date of birth cannot be in the future.');
  const address = email(input.email, true) || null;
  const phone = str(input.phone, 'Student phone', { optional: true, max: 25 });
  const guardian = str(input.guardian, 'Parent’s name');
  const guardianPhone = str(input.guardianPhone, 'Parent’s phone number', { max: 25 });
  check(validPhone(guardianPhone), 'Enter a parent’s phone number with 7 to 15 digits.');
  check(!phone || validPhone(phone), 'Enter a valid student phone number.');
  const schoolName = str(input.schoolName, 'School name');
  const classId = reference(store, tenant, input.classId, 'class');
  const boardId = reference(store, tenant, input.boardId, 'board');
  const sessionId = input.sessionId ? reference(store, tenant, input.sessionId, 'session') : null;
  const batch = input.batchId ? getBatch(store, tenant, input.batchId) : null;
  const subjectId = input.subjectId ? reference(store, tenant, input.subjectId, 'subject') : batch?.subject_id;
  check(subjectId, 'Choose a subject or a scheduled subject batch.');
  if (batch) {
    check(batch.class_id === classId && (!sessionId || batch.session_id === sessionId) && batch.subject_id === subjectId
      && batch.active && batch.ends_on >= localDate(store, {tenant}), 'Choose a current or upcoming batch in the same class and academic session for this subject.');
    checkBoardSubject(store, tenant, boardId, batch);
  } else {
    const labels = store.one(`SELECT c.name AS class_name, b.name AS board, s.name AS subject FROM catalogue c
      JOIN catalogue b ON b.tenant=c.tenant AND b.id=? JOIN catalogue s ON s.tenant=c.tenant AND s.id=?
      WHERE c.tenant=? AND c.id=?`,boardId,subjectId,tenant,classId);
    check(offersRequestedSubject(labels.board,labels), 'Choose a subject available for the selected class and board.');
  }
  check(input.consent === true, 'Parent consent is required.');
  return [name, dob, address, phone, guardian, guardianPhone, classId, boardId, sessionId || batch?.session_id || null, batch?.id || null, 1, schoolName, subjectId];
}

function validPhone(value) {
  return /^\+?[\d ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
}

function checkDuplicate(store, tenant, fields, except = '') {
  const [name, dob, address, , , guardianPhone] = fields;
  const match = `((? IS NOT NULL AND email=?) OR (lower(name)=lower(?) AND ((? IS NOT NULL AND dob=?) OR guardian_phone=?)))`;
  const args = [address, address, name, dob, dob, guardianPhone];
  check(!store.one(`SELECT id FROM students WHERE tenant=? AND ${match}`, tenant, ...args)
    && !store.one(`SELECT id FROM admissions WHERE tenant=? AND id<>? AND status IN ('pending','correction') AND ${match}`, tenant, except, ...args),
  'A matching student or open application already exists. Review the existing record.', 409);
}

export function saveAdmission(store, actor, input, existingId = '') {
  const t = actor.tenant;
  return store.transaction(() => {
    const row = existingId && store.one('SELECT * FROM admissions WHERE tenant=? AND id=?', t, existingId);
    if (existingId) check(row, 'Application not found.', 404);
    if (row) check(['pending', 'correction'].includes(row.status), 'This application is closed.', 409);
    const fields = admissionFields(store, t, input);
    checkDuplicate(store, t, fields, existingId);
    const id = existingId || randomUUID();
    if (row) store.run(`UPDATE admissions SET name=?,dob=?,email=?,phone=?,guardian=?,guardian_phone=?,
      class_id=?,board_id=?,session_id=?,batch_id=?,consent=?,school_name=?,subject_id=?,status='pending',stage='Application received',consultation='',note='' WHERE tenant=? AND id=?`, ...fields, t, id);
    else store.run(`INSERT INTO admissions(tenant,id,name,dob,email,phone,guardian,guardian_phone,class_id,board_id,session_id,batch_id,consent,school_name,subject_id,status,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?)`, t, id, ...fields, now());
    if (actor.id) audit(store, actor, row ? 'updated' : 'created', 'admission', id, `${fields[0]} application ${row ? 'updated' : 'received'}`);
    else store.run('INSERT INTO public_admission_sources VALUES (?,?,?,?)',t,id,now(),'admissions-v2');
    return { id };
  });
}

export function reviewAdmission(store, actor, id, input) {
  const t = actor.tenant;
  const status = choice(input.status, ['approved', 'correction', 'rejected'], 'Decision');
  const note = str(input.note, 'Review note', { optional: status === 'approved', max: 500 });
  return store.transaction(() => {
    const a = store.one('SELECT * FROM admissions WHERE tenant=? AND id=?', t, id);
    check(a, 'Application not found.', 404);
    check(['pending', 'correction'].includes(a.status), 'This application is closed.', 409);
    let studentId = null;
    if (status === 'approved') {
      check(a.consent, 'Record parent consent before approval.');
      check(a.school_name?.trim() && a.guardian.trim() && validPhone(a.guardian_phone),
        'Complete the school and parent details before approval.');
      const batchId = a.batch_id || input.batchId;
      check(batchId, 'Choose a matching batch before approval. The application remains pending.');
      const batch = getBatch(store,t,batchId);
      check(batch.class_id === a.class_id && (!a.subject_id || batch.subject_id === a.subject_id)
        && (!a.session_id || batch.session_id === a.session_id), 'Choose a batch matching the application’s class, subject and session.');
      checkDuplicate(store, t, [a.name, a.dob, a.email, a.phone, a.guardian, a.guardian_phone], id);
      studentId = randomUUID();
      const admissionDate = localDate(store, actor);
      const number = `VZ-${admissionDate.slice(0, 4)}-${String(counter(store, t, 'student')).padStart(4, '0')}`;
      store.run(`INSERT INTO students(tenant,id,number,name,dob,email,phone,guardian,guardian_phone,class_id,board_id,session_id,status,admitted_on,school_name)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'active',?,?)`, t, studentId, number, a.name, a.dob, a.email, a.phone, a.guardian, a.guardian_phone, a.class_id, a.board_id, batch.session_id, admissionDate, a.school_name);
      addEnrolment(store, actor, studentId, batch.id);
      store.run('UPDATE admissions SET batch_id=?,session_id=?,subject_id=? WHERE tenant=? AND id=?',batch.id,batch.session_id,batch.subject_id,t,id);
    }
    const stage = {approved:'Admission confirmed',correction:'Correction requested',rejected:'Cancelled'}[status];
    store.run("UPDATE admissions SET status=?,stage=?,consultation='',note=?,student_id=? WHERE tenant=? AND id=?", status, stage, note, studentId, t, id);
    audit(store, actor, status, 'admission', id, `${a.name} application ${status === 'correction' ? 'returned for correction' : status}`, { note, studentId });
    return { id, studentId };
  });
}

export function getStudent(store, tenant, id) {
  const row = store.one('SELECT * FROM students WHERE tenant=? AND id=?', tenant, str(id, 'Student'));
  check(row, 'Student not found.', 404);
  return row;
}

function getBatch(store, tenant, id) {
  const row = store.one(`SELECT b.*, c.name AS class_name, s.name AS subject FROM batches b
    JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
    JOIN catalogue s ON (s.tenant,s.id)=(b.tenant,b.subject_id)
    WHERE b.tenant=? AND b.id=?`, tenant, str(id, 'Batch'));
  check(row, 'Batch not found.', 404);
  return row;
}

function checkBoardSubject(store, tenant, boardId, batch) {
  const board = store.one("SELECT name FROM catalogue WHERE tenant=? AND id=? AND kind='board'", tenant, boardId);
  check(board && offersBatchForBoard(board.name, batch), 'For CBSE Classes VI–X, choose Science for Physics, Chemistry and Biology.');
}

export function saveBatch(store, actor, input) {
  const t = actor.tenant;
  const id = randomUUID();
  const name = str(input.name, 'Batch name', { max: 80 });
  const classId = reference(store, t, input.classId, 'class');
  const subjectId = reference(store, t, input.subjectId, 'subject');
  const teacherId = teacher(store, t, input.teacherId);
  const branchId = reference(store, t, input.branchId, 'branch');
  const sessionId = reference(store, t, input.sessionId, 'session');
  const capacity = whole(input.capacity, 'Capacity', 1, 1000);
  const fee = paise(input.fee, true);
  const starts = date(input.startsOn, 'Course start');
  const ends = date(input.endsOn, 'Course end');
  check(ends >= starts, 'Course end must be on or after the start date.');
  return store.transaction(() => {
    check(!store.one('SELECT id FROM batches WHERE tenant=? AND session_id=? AND branch_id=? AND name=?', t, sessionId, branchId, name), 'This batch already exists in the session and branch.', 409);
    store.run(`INSERT INTO batches(tenant,id,name,class_id,subject_id,teacher_id,branch_id,session_id,capacity,fee_paise,starts_on,ends_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, t, id, name, classId, subjectId, teacherId, branchId, sessionId, capacity, fee, starts, ends);
    audit(store, actor, 'created', 'batch', id, `${name} batch created`);
    return { id };
  });
}

function addEnrolment(store, actor, studentId, batchId) {
  const t = actor.tenant;
  const student = getStudent(store, t, studentId);
  const batch = getBatch(store, t, batchId);
  const day = localDate(store, actor);
  check(student.status === 'active' && batch.active && batch.ends_on >= day, 'Choose an active student and a current or upcoming batch.');
  check(student.class_id === batch.class_id && student.session_id === batch.session_id, 'Student and batch must share a class and academic session.');
  checkBoardSubject(store, t, student.board_id, batch);
  check(!store.one('SELECT 1 FROM enrolments WHERE tenant=? AND student_id=? AND batch_id=? AND ends_on IS NULL', t, studentId, batchId), 'Student is already enrolled in this batch.', 409);
  check(store.one('SELECT COUNT(*) n FROM enrolments WHERE tenant=? AND batch_id=? AND ends_on IS NULL', t, batchId).n < batch.capacity, 'The batch is full.', 409);
  const starts = day > batch.starts_on ? day : batch.starts_on;
  const conflict = store.one(`SELECT a.date,a.starts FROM class_sessions a JOIN class_sessions b
    ON b.tenant=a.tenant AND b.date=a.date AND a.starts<b.ends AND b.starts<a.ends
    JOIN enrolments e ON e.tenant=b.tenant AND e.batch_id=b.batch_id
    WHERE a.tenant=? AND a.batch_id=? AND a.status='scheduled' AND b.status='scheduled'
      AND a.date>=? AND e.student_id=? AND e.starts_on<=a.date AND (e.ends_on IS NULL OR a.date<e.ends_on) LIMIT 1`, t, batchId, starts, studentId);
  check(!conflict, conflict && `Student has a timetable conflict on ${conflict.date} at ${conflict.starts}.`, 409);
  const previous = store.one('SELECT MAX(ends_on) AS latest FROM enrolments WHERE tenant=? AND student_id=? AND batch_id=?', t, studentId, batchId);
  check(!previous.latest || previous.latest <= starts, 'This enrolment was already closed today. Retry after its closing date.', 409);
  store.run('INSERT INTO enrolments VALUES (?,?,?,?,NULL)', t, studentId, batchId, starts);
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
  return store.all(`SELECT s.*,b.name AS batch, p.name AS subject,u.name AS teacher,r.name AS room
    FROM class_sessions s JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id)
    JOIN catalogue p ON (p.tenant,p.id)=(b.tenant,b.subject_id)
    LEFT JOIN catalogue r ON (r.tenant,r.id)=(s.tenant,s.room_id)
    LEFT JOIN users u ON (u.tenant,u.id)=(s.tenant,s.teacher_id)
    WHERE s.tenant=? AND s.date BETWEEN ? AND ? ${scope.sql} ORDER BY s.date,s.starts,s.id`,
  actor.tenant, date(start), date(end), ...scope.args);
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
  const repeats = whole(input.repeats ?? 1, 'Number of weeks', 1, id ? 1 : 24);
  return store.transaction(() => {
    if (id) {
      const old = store.one('SELECT status FROM class_sessions WHERE tenant=? AND id=?', t, id);
      check(old?.status === 'scheduled', 'Scheduled class not found.', 404);
      check(!store.one('SELECT 1 FROM attendance WHERE tenant=? AND session_id=?', t, id), 'Attendance exists for this class. Preserve the original schedule.', 409);
    }
    const ids = [];
    for (let week = 0; week < repeats; week += 1) {
      const occurrence = addDays(day, 7 * week);
      check(batch.active && occurrence >= batch.starts_on && occurrence <= batch.ends_on, 'Every session must fall within the active batch dates.');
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
    check(!store.one('SELECT 1 FROM attendance WHERE tenant=? AND session_id=?', actor.tenant, id), 'Attendance exists for this session.', 409);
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
      WHERE e.tenant=? AND st.status='active' AND b.active=1 AND b.fee_paise>0 AND b.starts_on<?
       AND b.ends_on>=? AND e.starts_on<? AND (e.ends_on IS NULL OR e.ends_on>?)`, t, next, start, next, start);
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
  const description = str(input.description, 'Description', { max: 240 });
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
  return store.all(`SELECT id,title,body,audience,created_at FROM notices WHERE tenant=? ${filter} ORDER BY created_at DESC,id DESC LIMIT 100`,
    actor.tenant, ...(filter ? [actor.role] : []));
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
