import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {openStore} from '../src/db.mjs';
import {saveBatch,saveAccount,saveCatalogue,localDate} from '../src/core.mjs';
import {savePublication} from '../src/published-syllabuses.mjs';
import {addDays} from '../src/validation.mjs';
import {seedDemo,demoPassword,createInstitute} from '../src/seed.mjs';
import {createApp} from '../server.mjs';
import {chapters} from '../src/academy-copy.mjs';
import {savePage,library} from '../src/editorial.mjs';
import {preferences,setupWeb,requestDemo,bookingDecision,programmes,publishProgramme,publicApplication,track,progress} from '../src/intake.mjs';
import {models} from '../public/lab-models.js';
import {expression,resistance} from '../public/studio-math.js';

async function fixture(t){
 const s=openStore(':memory:'),a=seedDemo(s),tenant=a.tenant;
 const app=createApp(s);
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));s.db.close()});
 const origin='http://127.0.0.1:'+app.address().port;
 const req=(path,body,cookie='',type='application/json')=>fetch(origin+path,{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':type,Cookie:cookie},body:body&&type==='application/json'?JSON.stringify(body):body});
 const login=async name=>{
  const response=await req('/api/login',{email:name+'@aptilore.example',password:demoPassword});
  assert.equal(response.status,200);return response.headers.get('set-cookie').split(';')[0];
 };
 return {s,a,tenant,req,login};
}
test('All 16 academy pages have one heading, discoverable navigation and canonical metadata',async t=>{
 const {req}=await fixture(t);
 const site=await (await req('/')).text(),map=await (await req('/sitemap.xml')).text();
 for(const c of chapters){
  const r=await req(c.path),html=await r.text();
  assert.equal(r.status,200,c.path);
  assert.ok(site.includes('href="'+c.path+'"'),c.path+' nav');
  assert.ok(map.includes(c.path+'</loc>'),c.path+' sitemap');
  assert.match(html,/<meta name="description" content="[^"]+"/);
  assert.match(html,/<link rel="canonical"/);
  assert.equal(html.match(/<h1\b/g)?.length,1,c.path);
  assert.ok(!html.includes('**Step '),c.path);
 }
 for(const [path,re,num] of [['/read/vision',/<svg viewBox="0 0 24/g,10],['/read/methodology',/name="journey"/g,8],['/admissions',/<li><strong>/g,6],['/read/about',/<li><strong>/g,5]]){
  assert.equal((await (await req(path)).text()).match(re)?.length,num,path);
 }
 assert.equal((await req('/read/studio')).status,404);
});
test('Demo requests respect consent, slot conflicts, role checks and retry identity',async t=>{
 const {s,a,tenant,req,login}=await fixture(t);
 const one='2099-05-20T11:00',two='2099-05-21T12:00';
 setupWeb(s,a,{revision:0,modes:['Online'],slots:one+'\n'+two,tools:['Quiz Arena']});
 const b={student:'Example Student',school:'Test Academy',boardId:'cbse',subject:'Physics',grade:'xi',name:'Example Family',phone:'0000000012',slot:one,mode:'Online',requestId:randomUUID(),consent:true};
 assert.equal((await req('/api/public/demo',{...b,consent:false})).status,400);
 assert.equal((await req('/api/public/demo',b)).status,202);
 requestDemo(s,tenant,b);
 assert.throws(()=>requestDemo(s,tenant,{...b,school:'Another'}));
 assert.equal(s.one('SELECT COUNT(*) n FROM demo_bookings WHERE tenant=?',tenant).n,1);
 const other=randomUUID();requestDemo(s,tenant,{...b,requestId:other});
 const decision={decision:'Approved',scheduled:one,revision:1};
 assert.equal((await req('/api/demo-bookings/'+b.requestId,decision,await login('student'))).status,403);
 bookingDecision(s,a,b.requestId,decision);
 bookingDecision(s,a,b.requestId,decision);
 assert.throws(()=>bookingDecision(s,a,other,decision),/already booked/);
 assert.deepEqual(preferences(s,tenant).slots,[two]);
 bookingDecision(s,a,b.requestId,{decision:'Rescheduled',scheduled:two,revision:2});
 bookingDecision(s,a,b.requestId,{decision:'Cancelled',revision:3});
 assert.deepEqual(preferences(s,tenant).slots,[one,two]);
 assert.throws(()=>bookingDecision(s,a,b.requestId,decision));
 const html=await (await req('/studio')).text();
 assert.ok(html.includes('id="quiz"')&&!html.includes('id="circuits"'));
 assert.ok(!(await (await req('/library')).text()).includes('href="/studio#circuits"'));
});
test('Publish a confirmed programme, revise future rates and protect application tracking',async t=>{
 const {s,a,tenant,req}=await fixture(t);
 const batch=programmes(s,tenant,false,true).find(b=>b.name==='IX Mathematics');
 const b={name:'Synthetic applicant',gender:'Female',guardian:'Synthetic family',guardianPhone:'0000000033',classId:'ix',schoolName:'Example School',boardId:'cbse',batchId:batch.id,consent:true,requirements:'Revision'};
 assert.equal(programmes(s,tenant,false).length,0);
 assert.throws(()=>publicApplication(s,tenant,b,false),/published batch/);
 const details={category:'Secondary Education',mode:'Online',schedule:'Saturdays',objectives:'Properties of triangles',syllabus:'Congruence '.repeat(4000).trim(),live:true,revision:0,consent:true,fee:'200.25',capacity:100};
 assert.throws(()=>publishProgramme(s,a,batch.id,details),/Confirm/);
 publishProgramme(s,a,batch.id,{...details,confirmTerms:true});
 const live=programmes(s,tenant,false)[0];assert.equal(live.syllabus,details.syllabus);assert.equal(live.fee_paise,20025);assert.equal(live.capacity,100);
 assert.throws(()=>publishProgramme(s,a,batch.id,details),/changed/);
 const {reference}=publicApplication(s,tenant,b,false);
 assert.match(reference,/^AP-[A-F0-9]{32}$/);
 const row=s.one('SELECT admission_id,digest FROM admission_tracking WHERE tenant=?',tenant);
 assert.ok(!row.digest.includes(reference));
 assert.throws(()=>track(s,'unrelated',{reference}));
 assert.deepEqual(track(s,tenant,{reference}),{status:'Application received',consultation:''});
 for(const status of ['Under review','Consultation scheduled','Waitlisted','Approved','Cancelled']){
  progress(s,a,row.admission_id,{status,consultation:'2099-05-20T11:00'});
  const reply=await req('/api/public/track',{reference});
  assert.equal(reply.status,200);
  assert.deepEqual(await reply.json(),{status,consultation:status==='Consultation scheduled'?'2099-05-20T11:00':''});
 }
 assert.throws(()=>progress(s,a,row.admission_id,{status:'Approved'}),/closed/);
 publishProgramme(s,a,batch.id,{...details,revision:1,live:false});
 assert.equal(programmes(s,tenant,false).length,0);
});
test('Authorised resource upload, publication, full-text matching and withdrawal',async t=>{
 const {s,a,tenant,req,login}=await fixture(t);
 const bytes=readFileSync(new URL('./fixtures/syllabus.pdf',import.meta.url));
 const student=await login('student'),owner=await login('owner');
 const upload=cookie=>req('/api/resource-file',bytes,cookie,'application/pdf');
 assert.equal((await upload(student)).status,403);
 const r=await upload(owner);assert.equal(r.status,201);
 const {id}=await r.json(),path='/study-file/'+id;
 const page={slug:'lesson-notes',kind:'Knowledge Vault',title:'Example notes',summary:'Example abstract',body:'Test material',position:800,mode:'draft',visible:true,revision:0,fileId:id};
 savePage(s,a,page);
 assert.equal((await req(path)).status,404);
 assert.throws(()=>savePage(s,a,{...page,mode:'publish',revision:1}),/rights/);
 savePage(s,a,{...page,revision:1,mode:'publish',rights:'Original',consent:true});
 const download=await req(path);assert.equal(download.status,200);assert.match(download.headers.get('content-disposition'),/attachment/);
 assert.deepEqual(Buffer.from(await download.arrayBuffer()),bytes);
 assert.match(await (await req('/library')).text(),/Fictional syllabus unit one/);
 savePage(s,a,{...page,revision:2,mode:'publish',visible:false});
 assert.equal((await req(path)).status,404);
 assert.ok(!library(s,tenant).some(p=>p.slug===page.slug));
 assert.doesNotMatch(await (await req('/library')).text(),/Fictional syllabus unit one/);
});
test('Library bookmarks and opt-in search history belong only to their signed-in user',async t=>{
 const {req,login}=await fixture(t);
 const user=await login('student'),other=await login('owner'),url='/api/library-activity';
 assert.equal((await req(url)).status,401);
 for(const [kind,item] of [['bookmark','lesson-2'],['search','Class X']]){
   const r=await req(url,{kind,item},user);assert.equal(r.status,200);
 }
 assert.equal((await (await req(url,undefined,user)).json()).length,2);
 assert.deepEqual(await (await req(url,undefined,other)).json(),[]);
 assert.deepEqual((await (await req(url,{kind:'search',item:'Class X',remove:true},user)).json()).map(x=>x.item),['lesson-2']);
});
test('Studio arithmetic, precedence, malformed expressions, resistance and model boundaries',()=>{
 assert.equal(expression('-2^2+2^3^2')(),508);
 assert.equal(expression('sin(pi/2)+sqrt(81)+x',true)(2),12);
 for(const source of ['sin(','x','3**3','a.b','1.2.3','alert(1)','('.repeat(200)])assert.throws(()=>expression(source));
 assert.equal(resistance([100,100],false),50);assert.equal(resistance([100,100],true),200);
 assert.equal(Object.keys(models).length,41);
 for(const [key,m] of Object.entries(models)){
  assert.ok(m.category&&m.application&&m.task&&m.answer&&m.formula&&m.objective,key);
  for(const i of [1,2,3]){
   const result=m.calc(...m.inputs.map(v=>v[i]));
   assert.doesNotMatch(result.result,/undefined|Infinity|NaN/,key);
   if(result.bar!==undefined)assert.ok(result.bar>=0&&result.bar<=1,key);
  }
 }
});
test('Existing published syllabuses remain readable without disclosing unpublished batch terms',async t=>{
 const store=openStore(':memory:');
 const owner=createInstitute(store,{name:'Example educator',email:'educator@example.test',password:'Example-local-Only456'});
 const start=localDate(store,owner);
 const branchId=saveCatalogue(store,owner,{name:'Example branch',kind:'branch'}).id;
 const sessionId=saveCatalogue(store,owner,{name:'Example session',kind:'session'}).id;
 const teacherId=saveAccount(store,owner,{name:'Example teacher',role:'faculty',email:'tutor@example.test',password:'Synthetic-Example-456'}).id;
 const batch=saveBatch(store,owner,{name:'Private batch name',teacherId,classId:'vi',subjectId:'math',sessionId,branchId,fee:'2000',capacity:5,startsOn:start,endsOn:addDays(start,60)});
 const app=createApp(store);
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{app.closeAllConnections();await new Promise(done=>app.close(done));store.db.close()});
 const page=path=>fetch('http://127.0.0.1:'+app.address().port+path);
 const path='/syllabus?batch='+batch.id+'&board=cbse';
 assert.equal((await page(path)).status,404);
 savePublication(store,owner,{batchId:batch.id,boardId:'cbse',content:'Previously published syllabus'});
 assert.match(await (await page(path)).text(),/Previously published syllabus/);
 for(const route of ['/courses','/library','/admissions']){
  const html=await (await page(route)).text();
  assert.doesNotMatch(html,/Private batch name|Example teacher/);
  if(route==='/admissions')assert.ok(!html.includes(batch.id));
 }
 publishProgramme(store,owner,batch.id,{mode:'Hybrid',category:'Middle School',live:true,consent:true,revision:0,objectives:'Learning ratios',schedule:'Friday evening',syllabus:'New course outline'});
 const live=await (await page('/courses')).text();
 assert.match(live,/Private batch name/);assert.match(live,/New course outline/);
 assert.match(live,/Class XII/);assert.match(live,/Example teacher/);
 assert.match(await (await page(path)).text(),/Previously published syllabus/);
 assert.ok((await (await page('/admissions')).text()).includes(batch.id));
});
