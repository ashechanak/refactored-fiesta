import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';
import { openStore } from '../src/db.mjs';
import { createInstitute } from '../src/seed.mjs';
import {publishProgramme} from '../src/intake.mjs';
import { localDate, saveAccount, saveBatch, saveCatalogue, saveSession, saveAttendance } from '../src/core.mjs';
import { publishLearning } from '../src/learning.mjs';
import { addDays } from '../src/validation.mjs';

test('Public applicants become separate student logins, including classmates and same-name applicants', async t => {
  const store = openStore(':memory:');
  const password = 'Ridge!56-Carrot';
  const owner = createInstitute(store,{name:'Test educator',email:'educator@example.test',password});
  const day = localDate(store,owner);
  const branch = saveCatalogue(store,owner,{kind:'branch',name:'Test branch'}).id;
  const session = saveCatalogue(store,owner,{kind:'session',name:'Test year'}).id;
  const courses = {};
  for (const level of ['vi','vii']) {
    const teacherId=saveAccount(store,owner,{name:'Example faculty '+level,role:'faculty',email:level+'@example.test',password}).id;
    const id = saveBatch(store,owner,{teacherId,name:level+' maths',classId:level,subjectId:'math',sessionId:session,
      branchId:branch,fee:'200',capacity:6,startsOn:day,endsOn:addDays(day,45)}).id;
    publishProgramme(store,owner,id,{revision:0,live:true,mode:'Online',category:'Middle School',schedule:'Saturdays',objectives:'Practise fractions',syllabus:'Fractions and decimals',consent:true});
    courses[level] = {id,assignment:publishLearning(store,owner,{kind:'assignment',batchId:id,title:level+' exercise',
      body:'Solve the practice questions.',dueAt:new Date(Date.now()+86400000).toISOString(),maxMarks:10}).id,
      exam:publishLearning(store,owner,{kind:'exam',batchId:id,title:level+' exam',minutes:10,
        questions:[{prompt:'Two plus two?',options:['Four','Five'],correct:0,marks:2}]}).id};
  }

  const app = createApp(store);
  await new Promise(ok=>app.listen(0,'127.0.0.1',ok));
  t.after(async()=>{app.closeAllConnections();await new Promise(ok=>app.close(ok));store.db.close();});
  const origin='http://127.0.0.1:'+app.address().port;
  async function request(path,{cookie,body,status=200}={}) {
    const response=await fetch(origin+path,{method:body?'POST':'GET',
      headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},
      body:body ? JSON.stringify(body) : undefined});
    assert.equal(response.status,status,path);
    return response;
  }
  async function login(email,portal) {
    const r=await request('/api/login',{body:{email,password,portal}});
    return r.headers.get('set-cookie').split(';')[0];
  }
  const educator=await login(owner.email,'owner');
  const students=[];
  for (const [index,level] of ['vi','vii','vi'].entries()) {
    const name=index===2?'Test classmate':'Test namesake';
    const email='applicant'+index+'@example.test';
    const input={name,email,gender:'Female',schoolName:'Fictional school',guardian:'Test parent '+index,guardianPhone:'00000000'+(10+index),
      sessionId:session,classId:level,boardId:'cbse',batchId:courses[level].id,consent:true};
    await request('/api/public/applications',{body:input,status:202});
    await request('/api/public/applications',{body:input,status:202});
    const directory=await (await request('/api/directory',{cookie:educator})).json();
    const applications=directory.applications.filter(r=>r.email===email);
    assert.equal(applications.length,1);
    assert.equal(applications[0].status,'pending');
    const approval=await (await request('/api/admissions/'+applications[0].id+'/review',{cookie:educator,body:{status:'approved'}})).json();
    await request('/api/login',{body:{portal:'student',email,password},status:401});
    await request('/api/accounts',{cookie:educator,body:{name,email,password,role:'student',studentIds:[approval.studentId]}});
    const cookie=await login(email,'student');
    students.push({id:approval.studentId,cookie,level});
    await request('/api/learning/items/'+courses[level].assignment+'/submit',{cookie,body:{body:'Answer '+index}});
    const examPath='/api/learning/items/'+courses[level].exam;
    await request(examPath+'/start',{cookie,body:{}});
    await request(examPath+'/answers',{cookie,body:{answers:[index===2?1:0],finish:true}});
  }
  for (const [level,course] of Object.entries(courses)) {
    const lesson=saveSession(store,owner,{batchId:course.id,date:day,starts:'09:00',ends:'10:00',label:level+' timetable'}).ids[0];
    saveAttendance(store,owner,lesson,{marks:students.filter(s=>s.level===level).map(s=>({studentId:s.id,status:s===students[0]?'late':'present'}))});
  }
  await request('/api/fees/generate',{cookie:educator,body:{month:day.slice(0,7)}});
  for(const [index,student] of students.entries()) {
    const receipt=await (await request('/api/fees/payments',{cookie:educator,body:{studentId:student.id,amount:'10.00',
      method:'Cash',receivedOn:day,idempotencyKey:'test-payment-'+index}})).json();
    student.receiptId=receipt.id;
  }
  for(const [index,student] of students.entries()) {
    const {cookie,level,id}=student;
    const portal=await (await request('/api/portal',{cookie})).json();
    assert.deepEqual(portal.children.map(child=>child.id),[id]);
    const profile=portal.children[0];
    assert.deepEqual(profile.schedule.map(r=>r.label),[level+' timetable']);
    assert.deepEqual(profile.attendance.map(r=>r.status),[index===0?'late':'present']);
    assert.deepEqual(profile.invoices.map(r=>r.batch),[level+' maths']);
    assert.deepEqual(profile.payments.map(r=>r.id),[student.receiptId]);
    const board=await (await request('/api/learning',{cookie})).json();
    assert.deepEqual(board.batches.map(b=>b.id),[courses[level].id]);
    assert.deepEqual(new Set(board.items.map(item=>item.id)),new Set([courses[level].assignment,courses[level].exam]));
    assert.deepEqual(board.submissions.map(sub=>[sub.student_id,sub.body]),[[id,'Answer '+index]]);
    assert.deepEqual(board.attempts.map(a=>[a.student_id,a.score]),[[id,index===2?0:2]]);
    await request('/api/receipts/'+student.receiptId,{cookie});
    for(const other of students.filter(s=>s!==student)) await request('/api/receipts/'+other.receiptId,{cookie,status:404});
    await request('/api/directory',{cookie,status:403});
  }
  // Even if an old import contains a misplaced parent link, a student's
  // identity still resolves only to their own profile.
  const account=store.one('SELECT user_id FROM students WHERE tenant=? AND id=?',owner.tenant,students[0].id);
  store.run('INSERT INTO parent_links VALUES (?,?,?)',owner.tenant,account.user_id,students[1].id);
  const family=await (await request('/api/portal',{cookie:students[0].cookie})).json();
  assert.deepEqual(family.children.map(child=>child.id),[students[0].id]);
});
