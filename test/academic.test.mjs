import {publishLearning,submitAssignment,gradeAssignment,startExam,saveExam} from '../src/learning.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../src/db.mjs';
import {createApp} from '../server.mjs';
import {seedDemo,demoPassword} from '../src/seed.mjs';
import {studentPasswordHash,authenticate,getUser} from '../src/auth.mjs';
import {issueReset,useReset} from '../src/registration.mjs';
import {saveSession,localDate,cancelSession} from '../src/core.mjs';
import {periodBounds,register,conducted} from '../src/academics.mjs';
import {addDays} from '../src/validation.mjs';
import {workbook} from '../src/exports.mjs';
import {readFileSync} from 'node:fs';

function fixture(t){
 const s=openStore(':memory:'),owner=seedDemo(s);
 t.after(()=>s.db.close());
 const user=role=>getUser(s,authenticate(s,{email:role+'@aptilore.example',password:demoPassword}));
 const student=user('student'),parent=user('parent'),faculty=user('faculty');
 const child=s.one('SELECT * FROM students WHERE user_id=?',student.id);
 return {s,owner,student,parent,faculty,child};
}
test('Student password bounds and strength checks apply to new and reset passwords. AP numbers work for student login',t=>{
 for(const v of ['G2#mc','pAssw0rd!','abcdefgh1#','ABCDEFGz#','123456Bb!','NoSymbol92','M#2a a','B4!freight-SunWayTide'])assert.throws(()=>studentPasswordHash(v));
 for(const v of ['G2#mcZ','K3-morningRain#649Ys'])assert.ok(studentPasswordHash(v));
 const {s,owner,child,student}=fixture(t);
 assert.match(child.number,/^AP-\d{4}-\d{4}$/);
 assert.equal(getUser(s,authenticate(s,{portal:'student',email:child.number,password:demoPassword})).id,student.id);
 const reset={...issueReset(s,owner,student.id),email:student.email};
 assert.throws(()=>useReset(s,{...reset,password:'Weak123'}));
 useReset(s,{...reset,password:'Quail#47Sky'});
 assert.ok(authenticate(s,{portal:'student',email:child.number,password:'Quail#47Sky'}));
 assert.throws(()=>authenticate(s,{portal:'owner',email:child.number,password:'Quail#47Sky'}));
});
test('Old visible IDs are rebranded with the sequence, relationship and historic lookup preserved',t=>{
 const {s,student,child}=fixture(t);
 const original=child.number.replace('AP-','VZ-');
 s.run('UPDATE students SET number=? WHERE id=?',original,child.id);
 const sql=readFileSync(new URL('../migrations/028_student_records.sql',import.meta.url),'utf8');
 s.db.exec(sql.slice(sql.indexOf('INSERT INTO student_number_history'),sql.indexOf('CREATE TABLE student_photos')));
 assert.equal(s.one('SELECT number FROM students WHERE user_id=?',student.id).number,child.number);
 assert.equal(s.one('SELECT student_id FROM student_number_history WHERE former_number=?',original).student_id,child.id);
 assert.equal(s.all('PRAGMA foreign_key_check').length,0);
});
test('Calendar periods handle leap dates, Monday weeks and calendar quarters',()=>{
 const at='2024-02-29';
 assert.deepEqual(periodBounds('daily',at),[at,at]);
 assert.deepEqual(periodBounds('weekly','2027-01-01'),['2026-12-28','2027-01-03']);
 assert.deepEqual(periodBounds('monthly',at),['2024-02-01',at]);
 assert.deepEqual(periodBounds('quarterly','2026-12-05'),['2026-10-01','2026-12-31']);
 assert.deepEqual(periodBounds('yearly',at),['2024-01-01','2024-12-31']);
 assert.throws(()=>periodBounds('custom','2026-02-01','2026-01-02'));
});
test('Register counts sessions once and keeps cancellation, future and conducted distinct',t=>{
 const {s,owner,child,faculty,student}=fixture(t);
 const batchId=s.one('SELECT batch_id FROM enrolments WHERE student_id=?',child.id).batch_id;
 const past=addDays(localDate(s,owner),-2);
 const session=(starts,ends)=>saveSession(s,owner,{date:past,starts,ends,batchId}).ids[0];
 const id=session('08:00','09:00'),cancelled=session('10:00','11:00');
 cancelSession(s,owner,cancelled);
 assert.throws(()=>conducted(s,student,id));
 assert.throws(()=>conducted(s,owner,cancelled));
 const future=s.one('SELECT id FROM class_sessions WHERE date>? LIMIT 1',localDate(s,owner)).id;
 assert.throws(()=>conducted(s,owner,future));
 conducted(s,owner,id);conducted(s,owner,id);
 assert.throws(()=>cancelSession(s,owner,id));
 const report=register(s,owner,new URLSearchParams({period:'daily',date:past,batch:batchId}));
 const summary=Object.fromEntries(report.sheets[0].rows);
 assert.equal(summary['Conducted classes'],1);assert.equal(summary['Cancelled'],1);
 assert.equal(summary['Timetabled minutes conducted'],60);
 assert.equal(report.sheets[4].rows.length,2);
 assert.equal(report.sheets[5].rows.filter(r=>r.at(-1)==='Unmarked').length,summary.Students);
 assert.throws(()=>register(s,faculty,new URLSearchParams({period:'all'})));
 const data=workbook(report.sheets);
 assert.ok(data.includes(Buffer.from('xl/worksheets/sheet7.xml')));
});
test('Weekly downloads and private photo permissions apply server-side to every linked child',async t=>{
 const {s,owner,child,parent,student,faculty}=fixture(t);
 const other=s.one('SELECT id FROM students WHERE id NOT IN (SELECT student_id FROM student_access WHERE user_id=?)',parent.id).id;
 const app=createApp(s);await new Promise(done=>app.listen(0,'127.0.0.1',done));
 t.after(()=>{app.closeAllConnections();app.close()});
 const origin='http://127.0.0.1:'+app.address().port;
 const send=(a,path,body,confirmed=true)=>fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{origin,'x-photo-consent':confirmed?'yes':'no','content-type':'application/octet-stream',cookie:a?'vz_session='+authenticate(s,{email:a.email,password:demoPassword}):''},body});
 const one='students/'+child.id+'/photo',pixels=Buffer.alloc(240*240*4,180);
 assert.equal((await send(null,one)).status,401);
 assert.equal((await send(student,one,pixels)).status,403);
 assert.equal((await send(owner,one,pixels.subarray(0,30))).status,400);
 assert.equal((await send(owner,one,pixels,false)).status,400);
 assert.equal((await send(owner,one,pixels)).status,200);
 for(const actor of [parent,student]){
   const img=await send(actor,one);assert.equal(img.status,200);
   assert.match(img.headers.get('cache-control'),/no-store/);assert.equal(img.headers.get('content-type'),'image/png');
   assert.equal((await send(actor,'students/'+other+'/photo')).status,403);
   for(const period of ['daily','monthly','quarterly','yearly','custom','all'])assert.throws(()=>register(s,actor,new URLSearchParams({student:child.id,period})));
   assert.equal((await send(actor,'academic-register.xlsx?period=weekly&student='+other)).status,403);
   const data=await send(actor,'academic-register.xlsx?period=weekly&student='+child.id);
   assert.equal(data.status,200);
   const bytes=Buffer.from(await data.arrayBuffer());
   assert.ok(bytes.includes(Buffer.from(child.number)));
   assert.ok(!bytes.includes(Buffer.from(s.one('SELECT number FROM students WHERE id=?',other).number)));
 }
 assert.equal((await send(faculty,'academic-register.xlsx?period=all')).status,403);
 assert.equal((await send(owner,'academic-register.csv?period=all')).status,200);
 assert.equal((await send(owner,'academic-register.xlsx?period=all')).status,200);
});

test('Student and owner totals agree on finished tests, grades and weighted percentages',t=>{
 const {s,owner,child,student,parent}=fixture(t);
 const batchId=s.one('SELECT batch_id FROM enrolments WHERE student_id=? AND ends_on IS NULL',child.id).batch_id;
 const assignment=publishLearning(s,owner,{kind:'assignment',title:'Linear equations',body:'Solve 2x = 6',batchId,maxMarks:10,dueAt:new Date(Date.now()+600000).toISOString()});
 submitAssignment(s,student,assignment.id,{body:'x = 3'});
 gradeAssignment(s,owner,assignment.id,{studentId:child.id,marks:8,feedback:'Correct. Show your steps.'});
 const exam=publishLearning(s,owner,{kind:'exam',title:'Coordinates',batchId,minutes:10,questions:[{prompt:'Which point is the origin?',options:['(1,1)','(0,0)'],correct:1,marks:3}]});
 startExam(s,student,exam.id);
 const report=a=>register(s,a,new URLSearchParams({period:'weekly',student:child.id})).sheets;
 assert.equal(report(parent)[6].rows.length,1);
 saveExam(s,student,exam.id,{answers:[1],finish:true});
 for(const a of [owner,student,parent]){
   const sheets=report(a);
   assert.equal(sheets[6].rows.length,2);
   assert.deepEqual(sheets[1].rows[0].slice(-4),[2,11,13,85]);
   assert.equal(sheets[6].rows.find(row=>row[5]==='Assignment').at(-1),'Correct. Show your steps.');
 }
});
