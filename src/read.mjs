import { attendanceRate, institute, listCatalogue, listSchedule, localDate, notices } from './core.mjs';
import { check, addDays, period, shiftMonth } from './validation.mjs';

export function directory(store, actor) {
  if (actor.role === 'accountant') return {
    students: store.all('SELECT id,number,name FROM students WHERE tenant=? ORDER BY name', actor.tenant),
    batches: [], applications: [], catalogue: [], accounts: [], enrolments: [],
  };
  const staff = ['owner','administrator','receptionist'].includes(actor.role);
  const studentScope = actor.role === 'faculty' ? `AND EXISTS (SELECT 1 FROM enrolments e JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
    WHERE e.tenant=s.tenant AND e.student_id=s.id AND e.ends_on IS NULL AND b.teacher_id=?)` : '';
  const batchScope = actor.role === 'faculty' ? 'AND b.teacher_id=?' : '';
  const students = store.all(`SELECT s.id,s.number,s.name,s.status,
    ${actor.role==="receptionist"?"0 AND ":""}EXISTS(SELECT 1 FROM student_photos ph WHERE ph.tenant=s.tenant AND ph.student_id=s.id) AS has_photo,s.class_id,s.board_id,s.session_id,s.admitted_on,
    c.name AS class_name,v.name AS board,q.name AS session,
    (SELECT group_concat(coalesce(nullif(b.name,''),'Unnamed batch'),', ' ORDER BY b.name) FROM enrolments e JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
      WHERE e.tenant=s.tenant AND e.student_id=s.id AND e.ends_on IS NULL ${batchScope}) AS batches
    ${staff ? ',s.email,s.guardian,s.guardian_phone,s.school_name' : ''}
    ${['owner','administrator'].includes(actor.role) ? ',s.phone,s.dob,s.gender' : ''}
    ${actor.role === 'owner' ? ',s.user_id,s.user_id IS NOT NULL AS has_login' : ''}
    FROM students s LEFT JOIN catalogue c ON (c.tenant,c.id)=(s.tenant,s.class_id)
    LEFT JOIN catalogue v ON (v.tenant,v.id)=(s.tenant,s.board_id) LEFT JOIN catalogue q ON (q.tenant,q.id)=(s.tenant,s.session_id)
    WHERE s.tenant=? ${studentScope} ORDER BY s.name`, ...(batchScope ? [actor.id] : []), actor.tenant, ...(studentScope ? [actor.id] : []));
  const batches = store.all(`SELECT b.*, c.name AS class_name,p.name AS subject,r.name AS branch,q.name AS session,u.name AS teacher,
    (SELECT COUNT(*) FROM enrolments e WHERE e.tenant=b.tenant AND e.batch_id=b.id AND e.ends_on IS NULL) AS enrolled
    FROM batches b LEFT JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
    LEFT JOIN catalogue p ON (p.tenant,p.id)=(b.tenant,b.subject_id) LEFT JOIN catalogue r ON (r.tenant,r.id)=(b.tenant,b.branch_id)
    LEFT JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.session_id) LEFT JOIN users u ON (u.tenant,u.id)=(b.tenant,b.teacher_id)
    WHERE b.tenant=? ${batchScope} ORDER BY b.name`, actor.tenant, ...(batchScope ? [actor.id] : []));
  const applications = staff ? store.all(`SELECT a.*,EXISTS(SELECT 1 FROM signup_secrets z WHERE z.tenant=a.tenant AND z.application=a.id) AS prepared, c.name AS class_name,b.name AS batch,q.name AS subject,v.name AS board,term.name AS session FROM admissions a
    LEFT JOIN catalogue term ON (term.tenant,term.id)=(a.tenant,a.session_id)
    LEFT JOIN catalogue c ON (c.tenant,c.id)=(a.tenant,a.class_id)
    LEFT JOIN catalogue v ON (v.tenant,v.id)=(a.tenant,a.board_id)
    LEFT JOIN catalogue q ON (q.tenant,q.id)=(a.tenant,a.subject_id)
    LEFT JOIN batches b ON (b.tenant,b.id)=(a.tenant,a.batch_id)
    WHERE a.tenant=? ORDER BY a.created_at DESC,a.id`, actor.tenant) : [];
  const enrolments = staff ? store.all('SELECT student_id,batch_id FROM enrolments WHERE tenant=? AND ends_on IS NULL', actor.tenant) : [];
  const catalogue = listCatalogue(store, actor.tenant);
  const accounts = actor.role === 'owner'
    ? store.all('SELECT id,name,email,role,active FROM portal_users WHERE tenant=? ORDER BY role,name', actor.tenant)
    : actor.role==='administrator' ? store.all("SELECT id,name,role FROM users WHERE tenant=? AND role='faculty' AND active=1 ORDER BY name",actor.tenant) : [];
  if (actor.role === 'faculty') for (const row of batches) delete row.fee_paise;
  if(staff){
    const map=new Map(applications.map(a=>[a.id,a]));
    for(const a of applications)a.requests=[];
    for(const x of store.all(`SELECT r.application,r.subject_id,r.status,r.label,coalesce(c.name,r.label) AS name
      FROM subject_requests r LEFT JOIN catalogue c ON (r.tenant,r.subject_id)=(c.tenant,c.id)
      WHERE r.tenant=? AND r.application IS NOT NULL`,actor.tenant))map.get(x.application)?.requests.push(x);
  }
  return { students, batches, applications, catalogue, accounts, enrolments };
}

export function feeRegister(store, actor, month) {
  const t = actor.tenant;
  const cycle = period(month);
  const invoices = store.all(`SELECT i.id,i.student_id,i.period,i.amount_paise,i.paid_paise,i.credit_paise,s.name AS student,s.number,b.name AS batch
    FROM invoice_balances i JOIN students s ON (s.tenant,s.id)=(i.tenant,i.student_id)
    JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id) WHERE i.tenant=? AND i.period=?
    ORDER BY s.name,b.name`, t, cycle);
  const payments = store.all(`SELECT p.id,p.amount_paise,p.allocated_paise,p.received_on,p.method,p.receipt_number,p.reversed_at,s.name AS student,s.number
    FROM payment_balances p JOIN students s ON (s.tenant,s.id)=(p.tenant,p.student_id)
    WHERE p.tenant=? AND substr(p.received_on,1,7)=? ORDER BY p.received_on DESC,p.created_at DESC`, t, cycle);
  const expenses = store.all(`SELECT id,category,description,amount_paise,paid_on FROM expenses
    WHERE tenant=? AND substr(paid_on,1,7)=? ORDER BY paid_on DESC,id`, t, cycle);
  const balances = store.all(`SELECT s.id,s.name,s.number,c.name AS class_name,
    COALESCE((SELECT SUM(i.amount_paise-i.credit_paise-i.paid_paise) FROM invoice_balances i WHERE i.tenant=s.tenant AND i.student_id=s.id),0) AS outstanding,
    COALESCE((SELECT SUM(p.amount_paise-p.allocated_paise) FROM payment_balances p WHERE p.tenant=s.tenant AND p.student_id=s.id AND p.reversed_at IS NULL),0) AS advance
    FROM students s LEFT JOIN catalogue c ON (c.tenant,c.id)=(s.tenant,s.class_id)
    WHERE s.tenant=? ORDER BY s.name`, t);
  const startMonth = institute(store, t).session_start;
  const year = Number(cycle.slice(0, 4)) - Number(Number(cycle.slice(5)) < startMonth);
  const first = `${year}-${String(startMonth).padStart(2, '0')}`;
  const months = Array.from({ length: 12 }, (_, index) => shiftMonth(first, index));
  const annual = store.all(`SELECT student_id,period,SUM(amount_paise) AS amount_paise,SUM(paid_paise) AS paid_paise,
    SUM(credit_paise) AS credit_paise FROM invoice_balances WHERE tenant=? AND period BETWEEN ? AND ?
    GROUP BY student_id,period ORDER BY period`, t, months[0], months[11]);
  return { invoices, payments, expenses, balances, annual, months };
}

export function dashboard(store, actor, month, filters = {}) {
  const cycle = period(month);
  const t = actor.tenant;
  const day = localDate(store, actor);
  const studentFilters = [['classId', 'class_id'], ['boardId', 'board_id'], ['sessionId', 'session_id'], ['status', 'status']];
  const batchFilters = [['branchId', 'branch_id'], ['subjectId', 'subject_id'], ['teacherId', 'teacher_id'], ['batchId', 'id']];
  const sb = studentFilters.filter(([key]) => filters[key]);
  const bb = batchFilters.filter(([key]) => filters[key]);
  const studentRows = store.all('SELECT id,class_id,board_id,session_id,status,admitted_on FROM students WHERE tenant=?', t);
  const batchRows = store.all('SELECT id,class_id,session_id,subject_id,teacher_id,branch_id,active FROM batches WHERE tenant=?', t);
  const batchFilter = row => [...bb, ...sb.filter(([key]) => ['classId', 'sessionId'].includes(key))].every(([key, col]) => row[col] === filters[key]);
  const batchIds = new Set(batchRows.filter(batchFilter).map(row => row.id));
  const memberships = store.all('SELECT student_id,batch_id FROM enrolments WHERE tenant=? AND ends_on IS NULL', t);
  const enrolled = new Set(memberships.filter(link => batchIds.has(link.batch_id)).map(link => link.student_id));
  const students = studentRows.filter(row => sb.every(([key, col]) => row[col] === filters[key]) && (!bb.length || enrolled.has(row.id)));
  const studentIds = new Set(students.map(row => row.id));
  const studentOnly = sb.some(([key]) => ['boardId', 'status'].includes(key));
  const visibleBatches = studentOnly
    ? new Set(memberships.filter(link => studentIds.has(link.student_id) && batchIds.has(link.batch_id)).map(link => link.batch_id))
    : batchIds;
  const months = Array.from({ length: 6 }, (_, index) => shiftMonth(cycle, index - 5));
  const invoices = store.all('SELECT student_id,batch_id,period,amount_paise,credit_paise,paid_paise FROM invoice_balances WHERE tenant=? AND period BETWEEN ? AND ?', t, months[0], cycle)
    .filter(row => studentIds.has(row.student_id) && batchIds.has(row.batch_id));
  const payments = store.all(`SELECT p.id,p.student_id,p.received_on,p.amount_paise,p.allocated_paise,p.receipt_number,p.method,s.name AS student
    FROM payment_balances p JOIN students s ON (s.tenant,s.id)=(p.tenant,p.student_id)
    WHERE p.tenant=? AND p.reversed_at IS NULL AND substr(p.received_on,1,7) BETWEEN ? AND ?
    ORDER BY p.received_on DESC,p.created_at DESC`, t, months[0], cycle).filter(row => studentIds.has(row.student_id));
  const specificallyBatched = bb.length > 0;
  const attributed = specificallyBatched ? store.all(`SELECT a.payment_id,a.amount_paise,i.batch_id FROM allocations a
    JOIN invoices i ON (i.tenant,i.id)=(a.tenant,a.invoice_id) WHERE a.tenant=?`, t) : [];
  const receipts = payments.map(row => ({
    ...row, filtered_paise: specificallyBatched
      ? attributed.reduce((total, item) => total + (item.payment_id === row.id && batchIds.has(item.batch_id) ? item.amount_paise : 0), 0)
      : row.amount_paise,
  })).filter(row => row.filtered_paise > 0);
  const expenses = store.all('SELECT paid_on,amount_paise FROM expenses WHERE tenant=? AND substr(paid_on,1,7) BETWEEN ? AND ?', t, months[0], cycle);
  const schedule = listSchedule(store, actor, day, day).filter(row => visibleBatches.has(row.batch_id) && row.status === 'scheduled');
  const marks = store.all(`SELECT a.status,a.student_id,s.batch_id FROM attendance a
    JOIN class_sessions s ON (s.tenant,s.id)=(a.tenant,a.session_id) WHERE a.tenant=? AND s.date=? AND s.status='scheduled'`, t, day)
    .filter(row => studentIds.has(row.student_id) && visibleBatches.has(row.batch_id));
  const sum = (rows, read) => rows.reduce((result, row) => result + read(row), 0);
  const series = months.map(key => ({
    month: key,
    expected: sum(invoices.filter(row => row.period === key), row => row.amount_paise - row.credit_paise),
    collected: sum(receipts.filter(row => row.received_on.startsWith(key)), row => row.filtered_paise),
    admissions: students.filter(row => row.admitted_on.startsWith(key)).length,
  }));
  const pending = store.all(`SELECT class_id,board_id,session_id,batch_id FROM admissions WHERE tenant=? AND status IN ('pending','correction')`, t)
    .filter(row => sb.every(([key, col]) => key === 'status' || row[col] === filters[key]) && (!bb.length || batchIds.has(row.batch_id))).length;
  const last = series.at(-1);
  const monthlyExpenses = sum(expenses.filter(row => row.paid_on.startsWith(cycle)), row => row.amount_paise);
  const monthInvoices = invoices.filter(row => row.period === cycle);
  const recent = store.all('SELECT action,entity,message,created_at FROM audit WHERE tenant=? ORDER BY sequence DESC LIMIT 6', t);
  const faculty = store.one("SELECT COUNT(*) AS n FROM users WHERE tenant=? AND role='faculty' AND active=1", t).n;
  return {
    day, month: cycle, series, schedule, recent, payments: receipts.slice(0, 5),
    metrics: {
      students: students.length, active: students.filter(row => row.status === 'active').length,
      admissions: last.admissions, pending, batches: batchRows.filter(row => visibleBatches.has(row.id) && row.active).length,
      faculty, classes: schedule.length, attendance: attendanceRate(marks), marks: marks.length,
      expected: last.expected, collected: last.collected, expenses: monthlyExpenses, surplus: last.collected - monthlyExpenses,
      outstanding: sum(monthInvoices, row => row.amount_paise - row.credit_paise - row.paid_paise),
      advance: sum((specificallyBatched ? [] : payments).filter(row => row.received_on.startsWith(cycle)), row => row.amount_paise - row.allocated_paise),
    },
  };
}

export function familyPortal(store, actor, requested) {
  const t = actor.tenant;
  const day = localDate(store, actor);
  const children = store.all(`SELECT s.id,s.name,s.number,s.status,c.name AS class_name,
    (SELECT name FROM catalogue WHERE tenant=s.tenant AND id=s.session_id) AS session,
    EXISTS(SELECT 1 FROM student_photos ph WHERE ph.tenant=s.tenant AND ph.student_id=s.id) AS has_photo FROM student_access a
    JOIN students s ON (s.tenant,s.id)=(a.tenant,a.student_id) LEFT JOIN catalogue c ON (c.tenant,c.id)=(s.tenant,s.class_id)
    WHERE a.tenant=? AND a.user_id=? ORDER BY s.name`, t, actor.id);
  const selectedId = requested || children[0]?.id;
  if (requested) check(children.some(c => c.id === requested),'Student profile unavailable.',404);
  const historyFrom = shiftMonth(day, -2) + '-01';
  for (const child of children.filter(c => requested === undefined || c.id === selectedId)) {
    child.courses = store.all(`SELECT DISTINCT b.id,b.name,c.name AS class_name,q.name AS subject,
        term.name AS session,u.name AS teacher,e.starts_on,coalesce(st.board_id,b.board_id) AS board_id,
        (w.live=1 AND u.id IS NOT NULL AND length(trim(w.syllabus))>0) AS programme
      FROM enrolments e JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
      LEFT JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
      LEFT JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.subject_id)
      JOIN students st ON (st.tenant,st.id)=(e.tenant,e.student_id)
      LEFT JOIN programme_publications w ON (w.tenant,w.batch_id)=(b.tenant,b.id)
      LEFT JOIN catalogue term ON (term.tenant,term.id)=(b.tenant,b.session_id)
      LEFT JOIN users u ON (u.tenant,u.id)=(b.tenant,b.teacher_id) AND u.active=1
      WHERE e.tenant=? AND e.student_id=? AND e.ends_on IS NULL AND b.active=1
        AND (b.ends_on IS NULL OR b.ends_on>=?) ORDER BY q.name,b.name`,t,child.id,day);
    child.batches = child.courses.map(b=>b.name||'Unnamed batch').join(', ');
    const guides = store.all(`SELECT v.batch_id,v.board_id,v.publication_id,v.state_name,c.name AS board,v.subject_id,sub.name AS subject,d.format
      FROM student_syllabuses v JOIN catalogue c ON (c.tenant,c.id)=(v.tenant,v.board_id)
      JOIN catalogue sub ON (sub.tenant,sub.id)=(v.tenant,v.subject_id)
      LEFT JOIN syllabus_documents d ON (d.tenant,d.publication_id)=(v.tenant,v.publication_id)
      WHERE v.tenant=? AND v.student_id=? ORDER BY sub.name,c.name,v.state_name`,t,child.id);
    for(const course of child.courses)course.syllabuses=guides.filter(g=>g.batch_id===course.id);
    child.schedule = store.all(`SELECT DISTINCT s.id,s.date,s.starts,s.ends,s.status,s.label,b.name AS batch,q.name AS subject,r.name AS room
      FROM class_sessions s JOIN enrolments e ON (e.tenant,e.batch_id)=(s.tenant,s.batch_id)
      JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id)
      LEFT JOIN catalogue r ON (r.tenant,r.id)=(s.tenant,s.room_id)
      LEFT JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.subject_id)
      WHERE s.tenant=? AND e.student_id=? AND s.date>=e.starts_on AND (e.ends_on IS NULL OR s.date<e.ends_on)
        AND s.date BETWEEN ? AND ? ORDER BY s.date,s.starts`, t, child.id, day, addDays(day, 30));
    child.attendance = store.all(`SELECT s.date,a.status,b.name AS batch FROM attendance a
      JOIN class_sessions s ON (s.tenant,s.id)=(a.tenant,a.session_id) JOIN batches b ON (b.tenant,b.id)=(s.tenant,s.batch_id)
      WHERE a.tenant=? AND a.student_id=? AND s.status='scheduled' AND s.date>=? ORDER BY s.date DESC`, t, child.id, historyFrom);
    child.rate = attendanceRate(child.attendance);
    child.invoices = store.all(`SELECT i.id,i.period,i.amount_paise,i.credit_paise,i.paid_paise,b.name AS batch FROM invoice_balances i
      JOIN batches b ON (b.tenant,b.id)=(i.tenant,i.batch_id)
      WHERE i.tenant=? AND i.student_id=? ORDER BY i.period DESC,b.name`, t, child.id);
    child.payments = store.all(`SELECT id,receipt_number,received_on,method,amount_paise,reversed_at FROM payment_balances
      WHERE tenant=? AND student_id=? ORDER BY received_on DESC,created_at DESC`, t, child.id);
  }
  return { day, selectedId, children, notices: notices(store, actor) };
}
