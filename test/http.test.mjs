import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';
import { openStore } from '../src/db.mjs';
import { demoPassword, seedDemo } from '../src/seed.mjs';

let app, store, url;
const sessions = new Map();
const connect = (path, { method = 'GET', payload, cookie, origin = url } = {}) => fetch(url + path, {
  method, headers: { Origin: origin, 'Content-Type':'application/json', ...(cookie ? {Cookie:cookie} : {}) },
  ...(payload === undefined ? {} : {body:JSON.stringify(payload)}),
});
async function as(role, path, options = {}) {
  if (!sessions.has(role)) {
    const login = await connect('/api/login', {method:'POST',payload:{email: role+'@aptilore.example',password:demoPassword}});
    assert.equal(login.status,200);
    const cookie = login.headers.get('set-cookie');
    assert.match(cookie,/HttpOnly/);
    assert.match(cookie,/SameSite=Strict/);
    sessions.set(role,cookie.split(';')[0]);
  }
  return connect(path,{...options,cookie:sessions.get(role)});
}
before(async () => {
  store = openStore(':memory:');
  seedDemo(store);
  app = createApp(store);
  await new Promise(ready => app.listen(0,'127.0.0.1',ready));
  url = 'http://127.0.0.1:' + app.address().port;
});
after(async () => {
  app.closeAllConnections();
  await new Promise(done => app.close(done));
  store.db.close();
});

test('Private endpoints require authentication and public session omits personal records', async () => {
  assert.equal((await connect('/api/dashboard')).status,401);
  const session = await (await connect('/api/session')).json();
  assert.equal(session.user,null);
  assert.equal(session.demo,true);
  assert.equal(session.institute.address,undefined);
});
test('Family overview returns details for the selected linked child only',async()=>{
  const list=await (await as('parent','/api/portal')).json();
  for(const child of list.children){
    const result=await as('parent','/api/portal?child='+child.id);
    assert.equal(result.status,200);
    const data=await result.json();
    assert.equal(data.selectedId,child.id);
    assert.ok(data.insights.week.start);
    assert.ok(data.children.every(c=>c.id===child.id||(!c.invoices&&!c.schedule&&!c.attendance)));
  }
  const other=store.all('SELECT id FROM students').find(c=>!list.children.some(link=>link.id===c.id));
  assert.equal((await as('parent','/api/portal?child='+other.id)).status,404);
  assert.equal((await as('student','/api/portal?child='+other.id)).status,404);
  assert.equal((await as('parent','/api/home-questions')).status,403);
  assert.equal((await connect('/api/portal?child='+list.selectedId)).status,401);
});
test('Student and parent direct receipt URLs enforce child ownership', async () => {
  for (const role of ['student','parent']) {
    const data = await (await as(role,'/api/portal')).json();
    assert.equal(data.children.length,role==='student'?1:2);
    const child = data.children[0];
    const other = store.all('SELECT id,student_id FROM payments').find(row => !data.children.some(k => k.id===row.student_id));
    assert.equal((await as(role,'/api/receipts/'+other.id)).status,404);
    assert.equal((await as(role,'/api/receipts/'+child.payments[0].id)).status,200);
    assert.equal((await as(role,'/api/fees')).status,403);
    assert.equal((await as(role,'/api/directory')).status,403);
  }
});
test('Faculty can access only assigned rosters and academic exports', async () => {
  const directory = await (await as('faculty','/api/directory')).json();
  assert.ok(directory.students.length>0 && directory.students.length<32);
  assert.ok(directory.batches.every(row=>row.teacher==='Ananya Rao'));
  const denied = store.all('SELECT id,batch_id FROM class_sessions').find(row => !directory.batches.some(b=>b.id===row.batch_id));
  assert.equal((await as('faculty','/api/attendance/'+denied.id)).status,404);
  assert.equal((await as('faculty','/api/reports/fees.xlsx')).status,403);
  assert.equal((await as('faculty','/api/reports/students.xlsx')).status,200);
});
test('Reception and accounts have separate admission and finance permissions', async () => {
  assert.equal((await as('accounts','/api/fees')).status,200);
  assert.equal((await as('accounts','/api/admissions',{method:'POST',payload:{}})).status,403);
  assert.equal((await as('reception','/api/fees')).status,403);
  assert.equal((await as('reception','/api/admissions/missing/review',{method:'POST',payload:{}})).status,403);
  assert.equal((await as('accounts','/api/settings',{method:'POST',payload:{}})).status,403);
});
test('Owner metrics, filters and standard export headers reflect database records', async () => {
  const dashboard = await (await as('owner','/api/dashboard')).json();
  assert.equal(dashboard.metrics.students,32);
  assert.equal(dashboard.metrics.pending,4);
  const filtered = await (await as('owner','/api/dashboard?classId=ix')).json();
  assert.ok(filtered.metrics.students>0 && filtered.metrics.students<32);
  const exported = await as('owner','/api/reports/annual.xlsx');
  assert.match(exported.headers.get('content-disposition'),/attachment/);
  assert.equal(Buffer.from(await exported.arrayBuffer()).subarray(0,2).toString(),'PK');
  assert.match(await (await as('owner','/api/reports/students.csv')).text(),/Mira Sen/);
});
test('Only an approved photo is available to the student navigation',async()=>{
  const session=async role=>(await (await as(role,'/api/session')).json());
  const {profile}=await (await as('student','/api/my-profile')).json();
  assert.equal((await session('student')).portraitId,undefined);
  const request=await as('student','/api/my-profile',{method:'POST',
    payload:{pixels:Buffer.alloc(240*240*4,127).toString('base64'),consent:true}});
  assert.equal(request.status,200);
  const {id}=await request.json();
  const path='/api/students/'+profile.id+'/photo';
  assert.equal((await session('student')).portraitId,undefined);
  assert.equal((await as('student',path)).status,404);
  const approval=await as('owner','/api/profile-requests/'+id,{method:'POST',payload:{status:'approved'}});
  assert.equal(approval.status,200);
  assert.equal((await session('student')).portraitId,profile.id);
  const photo=await as('student',path);
  assert.equal(photo.status,200);
  assert.match(photo.headers.get('cache-control'),/no-store/);
  assert.equal((await session('parent')).portraitId,undefined);
  assert.equal((await session('owner')).portraitId,undefined);
  assert.equal((await connect(path)).status,401);
});
test('In-app notices filter the audience; logout invalidates an existing session', async () => {
  await as('owner','/api/notices',{method:'POST',payload:{title:'Parent-only test',body:'Fictional message',audience:'parent'}});
  assert.ok((await (await as('parent','/api/notices')).json()).some(r=>r.title==='Parent-only test'));
  assert.ok(!(await (await as('student','/api/notices')).json()).some(r=>r.title==='Parent-only test'));
  const cookie=sessions.get('student');
  assert.equal((await connect('/api/logout',{method:'POST',cookie,payload:{}})).status,200);
  assert.equal((await connect('/api/portal',{cookie})).status,401);
  sessions.delete('student');
});
test('Mutations require a same-origin request and JSON; private responses forbid caching', async () => {
  assert.equal((await as('owner','/api/catalogue',{method:'POST',payload:{kind:'room',name:'Demo'},origin:'https://unrelated.example'})).status,403);
  const res = await as('owner','/api/directory');
  assert.match(res.headers.get('cache-control'),/no-store/);
  assert.match(res.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  const invalid = await fetch(url+'/api/catalogue',{method:'POST',headers:{Origin:url,Cookie:sessions.get('owner'),'Content-Type':'text/plain'},body:'sample'});
  assert.equal(invalid.status,415);
});
