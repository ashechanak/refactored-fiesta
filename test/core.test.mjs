import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync, crc32 } from 'node:zlib';
import { openStore } from '../src/db.mjs';
import { authenticate, getUser, logout } from '../src/auth.mjs';
import { createInstitute } from '../src/seed.mjs';
import { attendanceRate, cancelSession, creditInvoice, enrol, generateFees, listSchedule, localDate, recordPayment, reviewAdmission, reversePayment,
  saveAccount, saveAdmission, saveAttendance, saveBatch, saveSession, sessionRoster } from '../src/core.mjs';
import { directory, familyPortal, feeRegister } from '../src/read.mjs';
import { csv, ics, xlsx } from '../src/exports.mjs';
import { addDays, paise, shiftMonth } from '../src/validation.mjs';
import { copyDatabase } from '../src/backup.mjs';
import { briefing } from '../src/briefing.mjs';

const password = 'FictionalOnly!987';
function fixture(t, path = ':memory:') {
  const s = openStore(path);
  t.after(() => s.db.close());
  const o = createInstitute(s, { name: 'Owner', email: 'owner@example.test', password });
  const day = localDate(s, o);
  const month = day.slice(0,7);
  for (const kind of ['class','subject','board','room','session','branch']) s.run('INSERT INTO catalogue VALUES (?,?,?,?)', o.tenant, kind, kind, 'Test ' + kind);
  const f = saveAccount(s, o, { name: 'Faculty', email: 'faculty@example.test', role: 'faculty', password });
  const batch = (changes = {}) => saveBatch(s, o, { name: 'Batch ' + randomUUID(), classId: 'class', subjectId: 'subject', branchId: 'branch', sessionId: 'session',
    fee: '1450.25', startsOn: addDays(day, -30), endsOn: addDays(day, 100), capacity: 12, teacherId: f.id, ...changes }).id;
  const batchId = batch();
  const input = { name: 'মীরা সেন', schoolName: 'Fictional School', guardian: 'मीरा सेन', guardianPhone: '0000001234', classId: 'class', boardId: 'board',
    sessionId: 'session', batchId, email: 'mira@example.test', consent: true };
  const apply = (changes = {}) => saveAdmission(s, o, { ...input, ...changes }).id;
  const approve = id => reviewAdmission(s, o, id, { status: 'approved' }).studentId;
  const student = () => approve(apply());
  const pay = (studentId, amount, changes = {}) => recordPayment(s, o, { studentId, amount, receivedOn: day, method: 'Cash', idempotencyKey: randomUUID(), ...changes });
  const session = (changes = {}) => saveSession(s, o, { batchId, date: day, starts: '10:00', ends: '11:00', roomId: 'room', ...changes }).ids[0];
  return { s, o, f, day, month, batch, batchId, input, apply, approve, student, pay, session };
}

test('Authentication validates hashes, expires sessions and logs out', t => {
  const {s,o} = fixture(t);
  assert.throws(() => authenticate(s, {email:o.email,password:'wrong'}), /Invalid email or password/);
  const token = authenticate(s, {email:o.email.toUpperCase(),password});
  assert.equal(getUser(s, token).id, o.id);
  assert.notEqual(s.one('SELECT token_hash FROM auth_sessions').token_hash, token);
  logout(s, token);
  assert.equal(getUser(s, token), undefined);
  const token2 = authenticate(s, {email:o.email,password});
  s.run('UPDATE auth_sessions SET expires=0');
  assert.equal(getUser(s, token2), undefined);
});

test('Admissions support corrections, consent, duplicate checks and atomic approval', t => {
  const {s,o,input,apply,approve} = fixture(t);
  assert.throws(() => apply({consent:false}), /consent/);
  const id = apply();
  s.run('UPDATE admissions SET consent=0,school_name=NULL WHERE tenant=? AND id=?',o.tenant,id);
  assert.throws(() => approve(id), /consent/);
  s.run('UPDATE admissions SET consent=1 WHERE tenant=? AND id=?',o.tenant,id);
  assert.equal(s.one('SELECT school_name FROM admissions WHERE id=?',id).school_name,null);
  assert.throws(() => apply(), /matching student/);
  reviewAdmission(s,o,id,{status:'correction',note:'Confirm consent'});
  saveAdmission(s,o,input,id);
  const studentId = approve(id);
  assert.equal(directory(s,o).students[0].school_name,input.schoolName);
  assert.match(s.one('SELECT number FROM students WHERE id=?', studentId).number, /^AP-\d{4}-0001$/);
  assert.equal(directory(s,o).enrolments.length, 1);
  assert.throws(() => approve(id), /closed/);
  assert.throws(() => apply(), /matching student/);
});

test('Capacity failure rolls back admission; transfers retain one student identity', t => {
  const {s,o,student,batch,approve,apply,batchId} = fixture(t);
  const id = student();
  const limited = batch({capacity:1});
  enrol(s,o,id,{batchId:limited,fromBatchId:batchId});
  const pending = apply({name:'Fictional Peer',email:'p@example.test',batchId:limited});
  assert.throws(() => approve(pending), /full/);
  assert.equal(s.one('SELECT count(*) n FROM students').n, 1);
  assert.equal(s.one('SELECT status FROM admissions WHERE id=?',pending).status,'pending');
  assert.equal(s.one('SELECT batch_id FROM enrolments WHERE ends_on IS NULL').batch_id, limited);
});

test('Recurring schedule rolls back conflicting occurrences and permits adjacent sessions', t => {
  const {s,o,f,day,session,batch,batchId} = fixture(t);
  session({date:addDays(day,7)});
  assert.throws(() => session({repeats:2}), /Scheduling conflict/);
  assert.equal(listSchedule(s,o,day,addDays(day,8)).length,1);
  const other = batch();
  assert.throws(() => session({batchId:other,date:addDays(day,7),teacherId:f.id,roomId:null}), /Scheduling conflict/);
  const id = session({batchId,date:addDays(day,7),starts:'11:00',ends:'12:00'});
  cancelSession(s,o,id);
  assert.equal(s.one('SELECT status FROM class_sessions WHERE id=?',id).status,'cancelled');
});

test('Shared student or room prevents double booking across different teachers', t => {
  const {s,o,student,batch,session,day} = fixture(t);
  const id = student();
  const teacher = saveAccount(s,o,{role:'faculty',name:'Other',email:'other@example.test',password});
  const second = batch({teacherId:teacher.id});
  session();
  assert.throws(() => session({batchId:second}), /conflict/);
  const extra = session({batchId:second,roomId:null});
  assert.throws(() => enrol(s,o,id,{batchId:second}), /conflict/);
  cancelSession(s,o,extra);
  enrol(s,o,id,{batchId:second});
  assert.throws(() => session({batchId:second,roomId:null,date:day}), /conflict/);
});

test('Attendance checks roster and eligible sessions; corrections are audited', t => {
  const {s,o,f,student,session,day} = fixture(t);
  const id = student();
  const dated = session();
  const mark = status => saveAttendance(s,f,dated,{marks:[{studentId:id,status}]});
  mark('absent'); mark('late');
  const prior = JSON.parse(s.one("SELECT detail FROM audit WHERE action='corrected'").detail);
  assert.equal(prior.previous,'absent');
  assert.equal(sessionRoster(s,f,dated).roster[0].status,'late');
  assert.equal(attendanceRate(['present','late','excused','absent'].map(status=>({status}))),67);
  assert.equal(attendanceRate([{status:'excused'}]),null);
  assert.throws(() => cancelSession(s,o,dated), /Attendance exists/);
  const future = session({date:addDays(day,1)});
  assert.throws(() => saveAttendance(s,f,future,{marks:[{studentId:id,status:'present'}]}), /current and past/);
  assert.throws(() => saveAttendance(s,f,dated,{marks:[{studentId:'unrelated',status:'present'}]}), /roster/);
});

test('Invoices, discounts and partial payments use integer paise and stable receipt keys', t => {
  const {s,o,month,student,pay} = fixture(t);
  const id = student();
  assert.equal(generateFees(s,o,month).generated,1);
  assert.equal(generateFees(s,o,month).generated,0);
  const invoice = s.one('SELECT id FROM invoices').id;
  creditInvoice(s,o,invoice,{amount:'50.05',reason:'Scholarship'});
  const saved = pay(id,'400.20',{idempotencyKey:'one'});
  assert.deepEqual(pay(id,'400.20',{idempotencyKey:'one'}),saved);
  assert.throws(() => pay(id,'500',{idempotencyKey:'one'}), /different details/);
  assert.throws(() => pay(id,'400.20'), /matching payment/);
  const fee = feeRegister(s,o,month);
  assert.equal(fee.balances[0].outstanding,100000);
  assert.equal(fee.invoices[0].paid_paise,40020);
  assert.throws(() => creditInvoice(s,o,invoice,{amount:'1000.01',reason:'Correction'}), /exceed/);
  assert.throws(() => s.run('UPDATE payments SET method=?','Cash'), /immutable/);
  assert.throws(() => paise('0.001'), /decimal/);
});

test('Advance payment is allocated on later billing; full reversal reopens invoices', t => {
  const {s,o,month,student,pay} = fixture(t);
  const id = student();
  const payment = pay(id,'2000');
  assert.equal(feeRegister(s,o,month).balances[0].advance,200000);
  generateFees(s,o,month);
  assert.equal(feeRegister(s,o,month).balances[0].advance,54975);
  generateFees(s,o,shiftMonth(month,1));
  assert.equal(feeRegister(s,o,month).balances[0].outstanding,90050);
  reversePayment(s,o,payment.id,{reason:'Full collection reversed'});
  assert.equal(feeRegister(s,o,month).balances[0].outstanding,290050);
  assert.throws(() => reversePayment(s,o,payment.id,{reason:'Repeat'}), /not found/);
});

test('Family relationships restrict visible records and faculty directory uses assignments', t => {
  const {s,o,f,student,apply,approve,batch} = fixture(t);
  const child = student();
  const second = approve(apply({name:'Second Child',email:'two@example.test',batchId:batch({teacherId:null})}));
  const parent = saveAccount(s,o,{role:'parent',name:'Parent',email:'family@example.test',studentIds:[second],password});
  const learner = saveAccount(s,o,{role:'student',name:'Learner',email:'learner@example.test',studentIds:[child],password});
  assert.deepEqual(familyPortal(s,parent).children.map(row=>row.id),[second]);
  assert.deepEqual(familyPortal(s,learner).children.map(row=>row.id),[child]);
  assert.deepEqual(directory(s,f).students.map(row=>row.id),[child]);
  assert.equal(directory(s,f).students[0].guardian_phone,undefined);
});

test('Reversal reuses available credit even when the same payment already partly funded the invoice', t => {
  const {s,o,month,student,pay} = fixture(t);
  const id = student();
  generateFees(s,o,month);
  const first = pay(id,'400.00');
  pay(id,'2000.00');
  reversePayment(s,o,first.id,{reason:'Correction'});
  const balance = feeRegister(s,o,month).balances[0];
  assert.equal(balance.outstanding,0);
  assert.equal(balance.advance,54975);
});

test('Owner briefing always returns verifiable totals; disabled mode never calls a provider', async t => {
  const {s,o,f,student} = fixture(t);
  student();
  const sample = await briefing(s,o,{}, {}, () => assert.fail('Unconfigured provider called'));
  assert.equal(sample.source,'database');
  assert.equal(sample.facts.classes_today,0);
  assert.equal(sample.facts.applications_to_review,0);
  await assert.rejects(briefing(s,f,{},{}), /Owner access/);
});

test('Local AI adapter sends aggregate data, records tokens and enforces a persistent daily cap', async t => {
  const {s,o,student} = fixture(t);
  student();
  const config = {VEDZORA_AI_BASE:'http://127.0.0.1:11434/v1',VEDZORA_AI_MODEL:'test-local',VEDZORA_AI_DAILY_LIMIT:'1'};
  let called = 0;
  const fake = async (url, request) => {
    called++;
    assert.equal(url,config.VEDZORA_AI_BASE+'/chat/completions');
    const payload=JSON.parse(request.body);
    assert.ok(payload.messages[0].content.includes('Bengali'));
    assert.deepEqual(Object.keys(JSON.parse(payload.messages[1].content)).sort(),['applications_to_review','classes_today','date','month_invoice_balance_inr','month_receipts_inr']);
    return Response.json({choices:[{message:{content:'পর্যালোচনার জন্য খসড়া।'}}],usage:{prompt_tokens:80,completion_tokens:12}});
  };
  const result = await briefing(s,o,{language:'Bengali'},config,fake);
  assert.equal(result.source,'local-model');
  assert.equal(s.one('SELECT completion_tokens FROM ai_usage').completion_tokens,12);
  await assert.rejects(briefing(s,o,{},config,fake), /limit reached/);
  assert.equal(called,1);
});

test('Tenant foreign keys prevent a cross-institute enrolment', t => {
  const {s,student,batchId} = fixture(t);
  const id = student();
  assert.throws(() => s.run("INSERT INTO enrolments VALUES ('foreign',?,?,?,NULL)",id,batchId,'2026-01-01'), /FOREIGN KEY/);
});

test('CSV neutralises formula cells; workbook has a valid directory, sheet, numeric and Unicode cells', () => {
  assert.match(csv(['Name'],[['=1+1']]), /"'=1\+1"/);
  const bytes = xlsx(['Name','Amount'],[['বাংলা हिन्दी',10.25]]);
  const end = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(end),0x06054b50);
  let offset = bytes.readUInt32LE(end+16);
  const items = {};
  for (let i=0; i<bytes.readUInt16LE(end+10); i++) {
    assert.equal(bytes.readUInt32LE(offset),0x02014b50);
    const at = bytes.readUInt32LE(offset+42);
    const nameSize = bytes.readUInt16LE(offset+28);
    const filename = bytes.subarray(offset+46,offset+46+nameSize).toString();
    const start = at+30+bytes.readUInt16LE(at+26)+bytes.readUInt16LE(at+28);
    const compressed = bytes.subarray(start,start+bytes.readUInt32LE(offset+20));
    const raw = bytes.readUInt16LE(offset+10) ? inflateRawSync(compressed) : compressed;
    assert.equal(crc32(raw),bytes.readUInt32LE(offset+16));
    items[filename]=raw.toString();
    offset+=46+nameSize;
  }
  assert.ok(items['[Content_Types].xml']);
  assert.match(items['xl/worksheets/sheet1.xml'],/বাংলা हिन्दी/);
  assert.match(items['xl/worksheets/sheet1.xml'],/<v>10.25<\/v>/);
  assert.match(items['xl/worksheets/sheet1.xml'],/autoFilter ref="A1:B2"/);
});

test('Calendar export converts Kolkata time to UTC and escapes a multi-line label', () => {
  const file = ics([{id:'id',date:'2026-12-08',starts:'09:00',ends:'10:00',batch:'Class, IX',label:'Notes\nRevision',room:'Room 1',status:'scheduled'}],'Asia/Kolkata');
  assert.match(file,/DTSTART:20261208T033000Z/);
  assert.ok(file.includes('Class\\, IX') && file.includes('Notes\\nRevision'));
});

test('Backup and restore retain records, invalidate sessions and refuse overwrite', async () => {
  const folder = mkdtempSync(join(tmpdir(),'vedzora-test-'));
  const path = name => join(folder,name+'.sqlite');
  const s = openStore(path('source'));
  let restored;
  try {
    createInstitute(s,{name:'Backup Test',email:'backup@example.test',password});
    authenticate(s,{email:'backup@example.test',password});
    await copyDatabase(path('source'),path('snapshot'));
    await copyDatabase(path('snapshot'),path('restored'),{restore:true});
    restored = openStore(path('restored'));
    assert.equal(restored.one('SELECT name FROM users').name,'Backup Test');
    assert.equal(restored.one('SELECT count(*) n FROM auth_sessions').n,0);
    await assert.rejects(copyDatabase(path('source'),path('snapshot')), /EEXIST/);
  } finally {
    restored?.db.close();
    s.db.close();
    rmSync(folder,{recursive:true,force:true});
  }
});
