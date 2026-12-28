import assert from 'node:assert/strict';
import {experienceSmoke} from './experience-smoke.mjs';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {publishLearning,recordResource} from '../src/learning.mjs';
import { createApp } from '../server.mjs';
import { openStore } from '../src/db.mjs';
import { createInstitute, seedDemo } from '../src/seed.mjs';

const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const work = resolve('work');
mkdirSync(work, { recursive: true });
const profile = mkdtempSync(join(work, 'browser-'));
const store = openStore(':memory:');
const fixtureOwner=seedDemo(store);
const fixtureStudent=store.one("SELECT tenant,id,role FROM users WHERE email='student@aptilore.example'");
const fixtureBatch=store.one("SELECT id FROM batches WHERE tenant=? AND name='IX Mathematics'",fixtureOwner.tenant).id;
const reading=publishLearning(store,fixtureOwner,{kind:'material',batchId:fixtureBatch,title:'Notebook reading',body:'Read the fictional class notes.'});
recordResource(store,fixtureStudent,reading.id,{action:'bookmark',saved:true});
publishLearning(store,fixtureOwner,{kind:'assignment',batchId:fixtureBatch,title:'Notebook task',body:'Explain the shape.',dueAt:new Date(Date.now()+86400000).toISOString(),maxMarks:5});
const app = createApp(store);
await new Promise(resolveListen => app.listen(0, '127.0.0.1', resolveListen));
const origin = 'http://127.0.0.1:' + app.address().port;
// The isolated Windows shell can stall while JIT-compiling hot rendering loops.
// Keep the normal installed-browser path and application runtime unchanged.
const isolatedRunner = process.env.VEDZORA_ISOLATED_BROWSER === '1' ? ['--single-process','--js-flags=--jitless', '--no-sandbox', '--disable-gpu', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] : [];
const browser = spawn(chrome, [...isolatedRunner, '--headless=new', '--disable-background-networking', '--disable-sync', '--no-first-run',
  '--no-default-browser-check', '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
{ windowsHide: true, stdio: ['ignore','ignore','pipe'] });
let browserError = '';
browser.stderr.on('data', data => { browserError = (browserError + data).slice(-1500); });
let socket;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile) && i < 150 && browser.exitCode === null; i++) await delay(100);
  assert.ok(existsSync(portFile), 'Chrome could not start. ' + browserError);
  const port = readFileSync(portFile, 'utf8').trim().split(/\r?\n/)[0];
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { socket.onopen = res; socket.onerror = rej; });
  const tasks = new Map();
  const exceptions = [];
  let seq = 0;
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.exception?.description);
    const task = tasks.get(data.id);
    if (!task) return;
    tasks.delete(data.id);
    if (data.error) task.reject(new Error(data.error.message)); else task.resolve(data.result);
  };
  function cdp(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => { tasks.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  }
  async function evaluate(expression) {
    const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function wait(expression, attempts = 85) {
    for (let i = 0; i < attempts; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    throw new Error('Timed out waiting for ' + expression + '. Page: ' + (await evaluate('document.body.innerText')).slice(0, 400));
  }
  const screenshot = async name => writeFileSync(join(work, name + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64'));
  const select = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  const click = async selector => { await wait(select(selector) + ' != null'); await evaluate(select(selector) + '.click()'); };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  const size=async(width,height=940)=>{
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
    await delay(220);
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'Horizontal overflow at '+width);
  };
  async function visit(path,selector){
    await cdp('Page.navigate',{url:origin+path});
    await wait(select(selector)+' != null');
    await delay(180);
  }
  async function fill(sel,values){
    await evaluate(`{const f=document.querySelector(${JSON.stringify(sel)});for(const [k,v] of Object.entries(${JSON.stringify(values)})){
      const el=f.elements[k];if(el.type==='checkbox')el.checked=v;else el.value=v;
    }if(!f.checkValidity())throw Error('Invalid '+f.querySelector(':invalid')?.name);f.requestSubmit()}`);
  }
  const go=async(hash,selector)=>{await evaluate('location.hash='+JSON.stringify(hash));await wait(select(selector)+' != null');await delay(200)};
  const dialog='[data-modal-form]';
  const closed=()=>wait('!document.querySelector("dialog").open');
  const settle=()=>delay(320);
  const pin=async sel=>{await evaluate(select(sel)+'.scrollIntoView({block:"center"})');await settle()};
  const fixture={name:'Riya Example',gender:'Female',guardian:'Parent Example',guardianPhone:'0000001776',consent:true,email:'riya@fictional.example',password:'Cedar#Dawn!481'};
  await visit('/#main','[data-welcome][aria-haspopup]');
  assert.equal(await evaluate('document.querySelector("#admissions-welcome").open'),false);
  await visit('/?first-visit','#admissions-welcome[open]');
  await size(768,1024);await screenshot('welcome-tablet');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await wait('!document.querySelector("#admissions-welcome").open && document.activeElement.matches("[data-welcome]")');
  await cdp('Page.reload',{ignoreCache:true});
  await wait('document.querySelector("[data-welcome][aria-haspopup]") && performance.getEntriesByType("navigation")[0]?.type==="reload"');
  assert.equal(await evaluate('document.querySelector("#admissions-welcome").open'),false);
  await click('[data-welcome]');
  await wait('document.querySelector("#admissions-welcome[open]")');
  await click('#admissions-welcome .ink');
  await wait('location.pathname==="/admissions" && location.hash==="#registration" && document.querySelector("#application-form .subject-options")');
  assert.equal(await evaluate('document.querySelector("#admissions-welcome")'),null);
  console.log('First visit, section links, Escape, focus return, reload, manual reopen and registration link passed.');
  await visit('/admissions?class=Class%20XI&board=cbse#registration','.subject-options');
  await size(1440,1050);
  await click('[data-pick=all]');assert.ok(await evaluate('document.querySelectorAll(".subject-options :checked").length>1'));
  await click('[data-pick=none]');
  await click('.subject-options [value=physics]');await click('.subject-options [value=math]');
  await click('.subject-options [value=english]');await click('[aria-label="Remove English"]');
  assert.equal(await evaluate('document.querySelector(".pick-tools output").textContent'),'2 selected');
  await pin('.subject-pick');await screenshot('registration-desktop');
  await size(390,844);await pin('.subject-pick');await screenshot('registration-mobile');
  await size(320);await size(768);await pin('.subject-pick');await screenshot('registration-tablet');
  await fill('#application-form',fixture);
  await wait('document.querySelector("#application-feedback").textContent.includes("Thank you")');
  await visit('/login/owner','[data-action=demo]');
  await click('[data-action=demo][data-id=owner]');await wait(select('.chart')+' != null');
  await size(1440,1050);
  await go('students','[data-action=student-profile]');
  await click('#sidebar .academy strong');await wait('location.hash==="#dashboard" && !!document.querySelector(".chart")');
  await go('batches','[data-action=batch]');
  await click('#sidebar .brand strong');await wait('location.hash==="#dashboard" && !!document.querySelector(".chart")');
  await go('students','[data-action=student-profile]');
  await click('[data-action=student-profile]');
  await click('[data-action=student-photo]');
  await wait('!!document.querySelector(".portrait-editor input[type=file]")');
  const root=(await cdp('DOM.getDocument')).root;
  const file=await cdp('DOM.querySelector',{nodeId:root.nodeId,selector:'.portrait-editor input[type=file]'});
  await cdp('DOM.setFileInputFiles',{nodeId:file.nodeId,files:[resolve('public/counsellor.webp')]});
  await wait('!!document.querySelector(".portrait-editor canvas:not([hidden])")');
  await fill(dialog,{confirmed:true});
  await wait('document.querySelector(".profile-portrait img")?.naturalWidth===240');
  await settle();await screenshot('student-photo');
  await click('dialog [data-action=student-card]');
  await wait('document.querySelector(".identity-card img.student-picture")?.naturalWidth===240');
  await wait('document.querySelector(".id-seal")?.naturalWidth>0');
  assert.ok(await evaluate('document.querySelector(".identity-card").innerText.includes("AP-")'));
  await settle();await screenshot('academic-id');
  await size(390,844);await settle();await screenshot('academic-id-phone');await size(1440,1050);
  await click('dialog [data-action=close]');await closed();
  await go('reports','#academic-filter');
  await wait('!!document.querySelector(".academic-numbers")');
  await click('.academic-desk summary');await settle();await screenshot('owner-register');
  for(const period of ['daily','weekly','quarterly','yearly','custom','all']){
    await evaluate("document.querySelector('#academic-filter [name=period]').value="+JSON.stringify(period));
    await evaluate("document.querySelector('#academic-filter').dispatchEvent(new Event('change'))");
    await wait('document.querySelector(".academic-results a")?.href.includes('+JSON.stringify('period='+period)+')');
  }
  await size(390,844);await size(1440,1050);
  await go('dashboard','.chart');
  console.log('Both Overview links, private photo, watermarked ID, and register filters passed.');
  await click('.reg-shortcuts [data-action=admission]');
  await wait('!!document.querySelector("dialog [data-action=pause-work]")');
  await settle();await screenshot('optional-staff');
  await click('dialog [data-action=pause-work]');await closed();
  await click('[data-action=resume-work]');await wait('!!document.querySelector("dialog[open] [name=guardian]")');
  await click('dialog [data-action=close]');await closed();
  await click('.reg-shortcuts [data-id=pending]');
  await wait('document.querySelector("#reg-filter")?.value==="pending"');
  await click('[data-filter-reg=all]');
  await screenshot('student-accounts');
  await size(768);await screenshot('accounts-tablet');await size(320);await size(390,844);await screenshot('accounts-mobile');
  await size(1440,1050);
  await evaluate(`{const q=document.querySelector('#reg-search');q.value='Riya Example';q.dispatchEvent(new Event('input',{bubbles:true}))}`);
  const row='#reg-list article:not([hidden])';
  assert.equal(await evaluate(`document.querySelectorAll('${row}').length`),1);
  await click(row+' [data-action=admission-detail]');await evaluate("document.querySelector('[name=status]').value='account'");await settle();await screenshot('approval');
  assert.ok(await evaluate('["Mathematics","Physics"].every(s=>document.querySelector("dialog[open]").innerText.includes(s))'));
  await fill(dialog,{status:'account'});
  await wait('document.querySelector("dialog")?.innerText.includes("login has been created")');
  await click('dialog [data-action=close]');await closed();
  await click('#reg-list article:first-child [data-action=reg-subjects]');await wait(select('#approve-all')+' != null');await settle();await screenshot('subject-review');
  await click('#approve-all');await fill(dialog,{});await closed();
  await go('batches','[data-action=batch]');await click('[data-action=batch]');await settle();await screenshot('batch-draft');
  await evaluate("document.querySelector('dialog [name=name]').value='Evening science workshop'");
  await click('dialog [data-action=pause-work]');await closed();
  await go('registrations','#reg-list');
  await click('[data-action=resume-work]');
  await wait('document.querySelector("dialog[open] [name=name]")?.value==="Evening science workshop"');
  console.log('Optional blank admission, quick filter and cross-page batch resume passed.');
  await fill(dialog,{});await closed();await wait('document.body.innerText.includes("Evening science workshop")');
  await click('[data-action=batch]');await wait('document.querySelector("dialog").open');
  await fill(dialog,{classId:'xi',capacity:'23'});await closed();
  assert.equal(store.one("SELECT count(*) n FROM batches WHERE tenant=? AND name IS NULL AND capacity=23 AND class_id='xi' AND lifecycle='active'",fixtureOwner.tenant).n,1);
  console.log('Partially completed unnamed active batch saved through the form.');
  await go('settings','[data-action=reg-settings]');await click('[data-action=reg-settings]');await settle();await screenshot('requirements');
  await click('dialog [data-action=close]');await closed();await click('[data-action=logout]');await wait(select('#login-form')+' != null');
  await visit('/login/student','#login-form');await fill('#login-form',{email:fixture.email,password:fixture.password});
  await wait(select('[data-action=reg-request]')+' != null');
  await wait('document.querySelector(".academic-results a")?.href.includes("period=weekly")');
  assert.ok(await evaluate('!document.querySelector("#academic-filter select[name=period]")'));
  await size(390,844);await pin('.academic-desk');await screenshot('family-week');await pin('[data-action=reg-request]');await screenshot('student-portal');
  await click('[data-action=reg-request]');await click('[name=addSubject][value=english]');await fill(dialog,{});await closed();
  await wait('document.body.innerText.includes("English · Requested")');

  await click('[data-action=reg-personal]');
  const updated='Stone#56-river';
  await fill(dialog,{current:fixture.password,password:updated});
  await delay(800);
  await wait(select('#login-form')+' != null');
  await visit('/login/owner','[data-action=demo]');
  await click('[data-action=demo][data-id=owner]');await wait(select('.chart')+' != null');
  await go('registrations','#reg-list');
  await click('#reg-list article:first-child [data-action=reg-reset]');
  await fill(dialog,{verified:true});
  await wait('document.querySelector("dialog[open] code") != null');
  const code=await evaluate("document.querySelector('dialog code').textContent");
  assert.equal(code.length,32);
  await click('dialog [data-action=close]');await closed();
  await wait('!document.querySelector("dialog code")');
  await click('[data-action=logout]');await wait(select('#login-form')+' != null');
  await visit('/login/student','[data-action=reg-recover]');
  await click('[data-action=reg-recover]');
  const password='Dusk#92-Canopy';
  await fill(dialog,{email:fixture.email,code,password});await closed();
  await fill('#login-form',{email:fixture.email,password});
  await wait(select('[data-action=reg-request]')+' != null');
  assert.ok(await evaluate('document.body.innerText.includes("English · Requested")'));
  console.log('Password change, owner-issued recovery, student reset and renewed login passed.');
  assert.deepEqual(exceptions,[]);
  console.log('Registration, owner review, multi-select, draft, settings and no-batch student portal passed at 320 / 390 / 768 / 1440.');
} finally {
  socket?.close();
  browser.kill();
  app.closeAllConnections();
  await new Promise(done => app.close(done));
  store.db.close();
}
