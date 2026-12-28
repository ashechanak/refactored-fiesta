import { readFileSync } from 'node:fs';
import { createIdentity } from './auth.mjs';
import { audit, generateFees, localDate, publishNotice, recordExpense, recordPayment, reviewAdmission, saveAccount, saveAdmission, saveBatch, saveSession } from './core.mjs';
import { addDays, shiftMonth } from './validation.mjs';

const tenant = 'vedzora';
export const demoPassword = 'AptiloreDemo!2026';

export function createInstitute(store, owner) {
  return store.transaction(() => {
    if (store.one('SELECT 1 FROM institutes LIMIT 1')) throw new Error('This database already has an institute. Choose a fresh database.');
    store.run('INSERT INTO institutes(id,name,tagline,timezone,accent,contact) VALUES (?,?,?,?,?,?)', tenant, 'Aptilore', 'Your classes, assignments and progress in one place.', 'Asia/Kolkata', '#3759d7', '8240777796');
    store.run('INSERT INTO catalogue(tenant,id,kind,name) SELECT ?,id,kind,name FROM standard_catalogue', tenant);
    store.run("INSERT INTO catalogue VALUES (?,'academic-2027','session','2027–2028')",tenant);
    return createIdentity(store, tenant, { ...owner, role: 'owner' });
  });
}

export function seedDemo(store) {
  return store.transaction(() => populateDemo(store));
}

function populateDemo(store) {
  const actor = createInstitute(store, { name: 'Aarav Sen', email: 'owner@aptilore.example', password: demoPassword });
  const day = localDate(store, actor);
  const year = Number(day.slice(0, 4)) - Number(Number(day.slice(5, 7)) < 4);
  const starts = shiftMonth(day, -6) + '-01';
  const ends = shiftMonth(day, 10) + '-28';
  const catalogue = [
    ['main', 'branch', 'Main campus'],
    ['current', 'session', `${year}–${String(year + 1).slice(-2)}`], ['alpha', 'room', 'Room 101'], ['beta', 'room', 'Room 202'],
  ];
  for (const row of catalogue) store.run('INSERT INTO catalogue VALUES (?,?,?,?)', tenant, ...row);
  const account = (role, name, slug, studentIds = []) =>
    saveAccount(store, actor, { role, name, email: `${slug}@aptilore.example`, password: demoPassword, studentIds });
  const faculty = account('faculty', 'Ananya Rao', 'faculty');
  const second = account('faculty', 'Rohan Mehta', 'rohan');
  const third = account('faculty', 'Ishita Bose', 'ishita');
  account('accountant', 'Maya Shah', 'accounts');
  account('receptionist', 'Kabir Paul', 'reception');
  account('administrator','Demo Administrator','admin');
  const definitions = [
    ['IX Mathematics', 'ix', 'math', faculty, '2400'],
    ['X Science', 'x', 'science', second, '2600'],
    ['XI Physics', 'xi', 'physics', third, '3200'],
    ['XII Chemistry', 'xii', 'chemistry', second, '3400'],
    ['X Mathematics', 'x', 'math', faculty, '2800'],
    ['XII English', 'xii', 'english', third, '2000'],
  ];
  const batches = definitions.map(([name, classId, subjectId, tutor, fee]) => ({
    ...saveBatch(store, actor, { name, classId, subjectId, teacherId: tutor.id, branchId: 'main', sessionId: 'current',
      capacity: 24, fee, startsOn: starts, endsOn: ends }), classId,
  }));
  const names = [
    'Mira Sen', 'Arjun Desai', 'Diya Kapoor', 'Vivaan Bose', 'Anika Rai', 'Riya Das', 'Ayaan Malik', 'Meera Iyer',
    'Aditya Rao', 'Kiara Dutta', 'Tanvi Nair', 'Ishan Saha', 'Amara Ghosh', 'Ritwik Roy', 'Sara Paul', 'Parth Singh',
    'Nila Das', 'Ira Mehta', 'Neel Shah', 'Avni Patel', 'Samar Jain', 'Tara Gupta', 'Dev Bhat', 'Anvi Jha',
    'Reyansh Gill', 'Aditi Basu', 'Om Verma', 'Myra Pal', 'Veer Joshi', 'Isha Bose', 'Kavya Dev', 'Ravi Deb',
  ];
  const students = names.map((name, index) => {
    const batch = batches[index % batches.length];
    const app = saveAdmission(store, actor, { name, schoolName: 'Fictional Academy School', guardian: index === 0 || index === 6 ? 'Nandini Sen' : 'Demo parent ' + (index + 1),
      guardianPhone: `000000${String(1000 + index)}`, classId: batch.classId, boardId: index % 5 ? 'cbse' : 'icse',
      sessionId: 'current', batchId: batch.id, consent: true });
    const { studentId } = reviewAdmission(store, actor, app.id, { status: 'approved' });
    const historical = shiftMonth(day, -Math.max(0, 5 - Math.floor(index / 5))) + '-01';
    store.run('UPDATE students SET admitted_on=? WHERE tenant=? AND id=?', historical, tenant, studentId);
    store.run('UPDATE enrolments SET starts_on=? WHERE tenant=? AND student_id=?', historical, tenant, studentId);
    return studentId;
  });
  account('student', names[0], 'student', [students[0]]);
  account('parent', 'Nandini Sen', 'parent', [students[0], students[6]]);
  for (let index = 0; index < 4; index += 1) {
    saveAdmission(store, actor, { name: ['Anya Mukherjee','Krish Kapoor','Zara Dey','Ishaan Roy'][index], schoolName: 'Fictional Academy School', guardian: 'Demo parent ' + (90 + index),
      guardianPhone: `00000090${String(index).padStart(2, '0')}`, classId: batches[index].classId, boardId: 'cbse',
      sessionId: 'current', batchId: batches[index].id, consent: true });
  }
  const schedule = [
    [0, '09:30', '10:30', 'alpha', 'Algebra & equations'],
    [1, '11:15', '12:15', 'beta', 'Light & reflection'],
    [2, '14:00', '15:15', 'alpha', 'Motion in a plane'],
    [3, '16:00', '17:00', 'beta', 'Organic chemistry'],
  ];
  for (const [batch, start, end, room, label] of schedule) {
    const input = { batchId: batches[batch].id, date: day, starts: start, ends: end, roomId: room, label };
    saveSession(store, actor, { ...input, repeats: 3 });
    const past = saveSession(store, actor, { ...input, date: addDays(day, -1) });
    const roster = store.all('SELECT student_id FROM enrolments WHERE tenant=? AND batch_id=? AND starts_on<=?', tenant, input.batchId, addDays(day, -1));
    for (const [index, student] of roster.entries()) {
      const status = ['present', 'present', 'late', 'absent', 'present', 'present'][index % 6];
      store.run('INSERT INTO attendance VALUES (?,?,?,?,?,?)', tenant, past.ids[0], student.student_id, status, actor.id, new Date().toISOString());
    }
  }
  for (let offset = -5; offset <= 0; offset += 1) {
    const month = shiftMonth(day, offset);
    generateFees(store, actor, month);
    const invoices = store.all(`SELECT i.student_id,i.amount_paise FROM invoices i JOIN students s ON (s.tenant,s.id)=(i.tenant,i.student_id)
      WHERE i.tenant=? AND i.period=? ORDER BY s.number,i.batch_id`, tenant, month);
    const receivedOn = offset ? month + '-15' : day;
    for (const [index, invoice] of invoices.entries()) {
      if (index % (offset ? 13 : 4) === 3) continue;
      const amount = index % 7 === 4 ? invoice.amount_paise * 0.65 : invoice.amount_paise;
      recordPayment(store, actor, { studentId: invoice.student_id, amount: (amount / 100).toFixed(2), receivedOn,
        method: index % 3 ? 'UPI' : 'Cash', reference: `DEMO-${month}-${index}`, idempotencyKey: `demo-${month}-${index}` });
    }
    recordExpense(store, actor, { category: 'Facilities', description: 'Fictional campus expense', amount: '8500', paidOn: receivedOn });
  }
  publishNotice(store, actor, { title: 'Revision timetable', body: 'Check the timetable for the latest revision sessions and classroom details.', audience: 'all' });
  publishNotice(store, actor, { title: 'Family accounts are ready', body: 'Linked schedules, attendance and receipts are available in the family portal.', audience: 'parent' });
  audit(store, actor, 'configured', 'institute', tenant, 'Fictional academy workspace initialised');
  store.db.exec(readFileSync(new URL('../migrations/007_demo_subject_batches.sql', import.meta.url), 'utf8'));
  return actor;
}
