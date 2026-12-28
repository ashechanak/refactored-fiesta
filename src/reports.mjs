import { attendanceRegister } from './core.mjs';
import { directory, feeRegister } from './read.mjs';
import { check } from './validation.mjs';

const rupees = paise => paise / 100;
export const reportNames = { students: 'Student register', batches: 'Batch register', attendance: 'Attendance register',
  fees: 'Monthly fee register', annual: 'Academic-year fee register', outstanding: 'Outstanding and advance balances', payments: 'Payment register',
  expenses: 'Expense register' };

export function report(store, actor, kind, month) {
  const financial = ['fees', 'annual', 'outstanding', 'payments', 'expenses'].includes(kind);
  const allowed = financial ? ['owner', 'accountant'] : kind === 'attendance' ? ['owner', 'faculty'] : ['owner', 'faculty', 'receptionist'];
  check(Object.hasOwn(reportNames, kind), 'Report not found.', 404);
  check(actor.role==='administrator' || allowed.includes(actor.role), 'You do not have access to this report.', 403);
  const make = (headers, rows) => ({ name: reportNames[kind], headers, rows });
  if (kind === 'attendance') {
    const rows = attendanceRegister(store, actor, month);
    return make(['Student ID', 'Name', 'Batch', 'Subject', 'Date', 'Status'], rows.map(r => [r.number,r.name,r.batch,r.subject,r.date,r.status]));
  }
  if (kind === 'students') {
    const { students } = directory(store, actor);
    return make(['Student ID', 'Name', 'Class', 'Board', 'Session', 'Batches', 'Status', 'Admitted on'],
      students.map(r => [r.number,r.name,r.class_name,r.board,r.session,r.batches,r.status,r.admitted_on]));
  }
  if (kind === 'batches') {
    const { batches } = directory(store, actor);
    return make(['Batch', 'Class', 'Subject', 'Faculty', 'Branch', 'Session', 'Enrolled', 'Capacity','Status'],
      batches.map(r => [r.name,r.class_name,r.subject,r.teacher,r.branch,r.session,r.enrolled,r.capacity,r.lifecycle]));
  }
  const fees = feeRegister(store, actor, month);
  if (kind === 'fees') return make(['Student ID', 'Name', 'Batch', 'Period', 'Invoiced (INR)', 'Credit (INR)', 'Allocated (INR)', 'Outstanding (INR)'],
    fees.invoices.map(r => [r.number,r.student,r.batch,r.period,rupees(r.amount_paise),rupees(r.credit_paise),rupees(r.paid_paise),rupees(r.amount_paise-r.credit_paise-r.paid_paise)]));
  if (kind === 'annual') {
    const lookup = new Map(fees.annual.map(r => [r.student_id + r.period, r]));
    return make(['Student ID', 'Name', 'Class', ...fees.months, 'Expected (INR)', 'Allocated (INR)', 'Credit (INR)', 'Outstanding (INR)', 'Advance (INR)'],
      fees.balances.map(student => {
        const months = fees.months.map(key => lookup.get(student.id + key));
        const total = key => rupees(months.reduce((sum, row) => sum + (row?.[key] ?? 0), 0));
        return [student.number,student.name,student.class_name,...months.map(row => row ? rupees(row.paid_paise) : null),
          total('amount_paise'), total('paid_paise'), total('credit_paise'), rupees(student.outstanding), rupees(student.advance)];
      }));
  }
  if (kind === 'outstanding') return make(['Student ID', 'Name', 'Class', 'Outstanding (INR)', 'Advance (INR)'],
    fees.balances.map(r => [r.number,r.name,r.class_name,rupees(r.outstanding),rupees(r.advance)]));
  if (kind === 'payments') return make(['Receipt', 'Student ID', 'Name', 'Date', 'Method', 'Received (INR)', 'Status'],
    fees.payments.map(r => [r.receipt_number,r.number,r.student,r.received_on,r.method,rupees(r.amount_paise),r.reversed_at ? 'Reversed' : 'Recorded']));
  return make(['Category', 'Description', 'Paid on', 'Amount (INR)'],
    fees.expenses.map(r => [r.category,r.description,r.paid_on,rupees(r.amount_paise)]));
}
