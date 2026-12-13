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
const fixtureStudent=store.one("SELECT tenant,id,role FROM users WHERE email='student@vedzora.example'");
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
  const sectionArt = new Map();
  async function checkSectionArt() {
    const [page, image, position] = await evaluate(`(() => {
      const main=document.querySelector('#main-content'), heading=main.querySelector('.page-heading > div');
      const art=getComputedStyle(heading,'::after');
      return [main.dataset.section,art.backgroundImage,art.backgroundPosition];
    })()`);
    assert.ok(image.includes('workspace-watermarks.webp'),page+' section illustration');
    sectionArt.set(page,position);
  }
  const navigate = async (hash, title) => {
    await evaluate('location.hash=' + JSON.stringify(hash));
    await wait('document.querySelector(".page-heading h1")?.textContent === ' + JSON.stringify(title));
    await checkSectionArt();
  };
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.reviewPerf={lcp:0,cls:0};
    for(const type of ['largest-contentful-paint','layout-shift']){
      if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{for(const e of list.getEntries()){
       if(type==='layout-shift'){if(!e.hadRecentInput)window.reviewPerf.cls+=e.value;}else window.reviewPerf.lcp=e.startTime;
      }}).observe({type,buffered:true});
    }`});
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 950, deviceScaleFactor: 1, mobile: false });
  const navigation = await cdp('Page.navigate', { url: origin });
  assert.ok(!navigation.errorText, navigation.errorText);
  const atStudio = id => select('.lesson') + '?.dataset.studio === ' + JSON.stringify(id);
  await wait(select('.studio-nav')+'?.hidden === false');
  await wait('document.querySelector("#admissions-welcome[open] .counsellor")?.naturalWidth > 0');
  assert.equal(await evaluate('document.querySelector("#admissions-welcome .academy-phone").getAttribute("href")'),'tel:+918240777796');
  await wait('document.querySelector(".cover-controls")?.hidden === false');
  assert.equal(await evaluate('document.querySelectorAll(".cover-choice:not([hidden])").length'),3);
  const coverIs = image => select('.cover-pictures .showing') + '?.getAttribute("src") === ' + JSON.stringify('/' + image);
  assert.ok(await evaluate(coverIs('observatory.jpg')));
  await screenshot('new-admissions-desktop');
  const coverStarted = performance.now();
  await click('.welcome-close');
  await wait('!document.querySelector("#admissions-welcome").open');
  const headerIsAligned = `(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    const header = rect('.mast'), brand = rect('.mast .brand'), logo = rect('.mast .brand img');
    const registration = rect('.registration-link'), owner = rect('.mast .owner-link'), student = rect('.mast .student-link');
    const sameRow = (a, b) => Math.abs((a.top + a.bottom) - (b.top + b.bottom)) < 2;
    return registration.width > 0 && registration.left >= brand.right && sameRow(brand, registration)
      && student.left >= owner.right && sameRow(owner, student) && student.width > 0
      && (registration.bottom <= owner.top || registration.right <= owner.left)
      && logo.left > header.left && Math.abs((logo.left - header.left) - (header.right - student.right)) < 1;
  })()`;
  assert.ok(await evaluate(headerIsAligned), 'Desktop header alignment');
  assert.ok(await evaluate(atStudio('maths')));
  await screenshot('academy-home');
  console.log('Local Chromium homepage sample',await evaluate('JSON.stringify({...window.reviewPerf,loadMs:Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd)})'));
  await wait(atStudio('physics'), 60);
  await click('.rotation-toggle');
  await wait(coverIs('cover-lab.webp'), 55);
  assert.ok(performance.now() - coverStarted >= 3950, 'The first cover should stay for four seconds after dismissal');
  await click('.cover-toggle');
  await delay(4300);
  assert.ok(await evaluate(coverIs('cover-lab.webp')), 'Pause should hold the selected cover');
  await click('.cover-choice[title="Space exploration"]');
  assert.ok(await evaluate(coverIs('cover-space.webp')));
  await click('.cover-toggle');
  assert.ok(await evaluate(atStudio('physics')), 'Pause should hold the current studio');
  const tryChoice = async (choice, expected) => {
    const before = await evaluate(select('.lesson-plot') + '.innerHTML');
    await click('[data-choice="' + choice + '"]');
    assert.ok((await evaluate(select('#studio-result') + '.textContent')).includes(expected));
    assert.notEqual(await evaluate(select('.lesson-plot') + '.innerHTML'), before);
    assert.equal(await evaluate(select('.rotation-label') + '.textContent'), 'Play');
  };
  await tryChoice(2, '3 loops');
  const resumedAt = performance.now();
  await click('.rotation-toggle');
  await wait(atStudio('chemistry'), 60);
  assert.ok(performance.now() - resumedAt >= 3950, 'A resumed studio should remain visible for four seconds');
  await tryChoice(1, 'Carbon dioxide');
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  for (const [studio, choice, expected] of [['ai', 2, 'group B'], ['coding', 2, '3 checks'], ['maths', 0, 'sin(2t)']]) {
    await click('[aria-label="Next studio"]');
    assert.ok(await evaluate(atStudio(studio)));
    await tryChoice(choice, expected);
  }
  await click('[aria-label="Previous studio"]');
  assert.ok(await evaluate(atStudio('coding')));
  assert.equal(await evaluate(select('[data-choice="2"]') + '.getAttribute("aria-pressed")'), 'true');
  await screenshot('academy-mobile');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  assert.ok(await evaluate('!document.querySelector(".contact-options .academy-phone,footer .academy-phone")'));
  for (const width of [320, 600, 601, 768, 960, 961, 1920, 390]) {
    await cdp('Emulation.setDeviceMetricsOverride', {width,height:844,deviceScaleFactor:1,mobile:width<600});
    assert.ok(await evaluate(headerIsAligned), 'Header alignment at ' + width + 'px');
    if (await evaluate('document.querySelector(".mobile-menu").offsetWidth>0')) {
      await click('.mobile-menu>summary');
      for (const theme of ['dark','light']) {
        assert.ok(await evaluate(`(() => {
          document.documentElement.dataset.siteTheme='${theme}';
          const menu=document.querySelector('.mobile-menu nav'),box=menu.getBoundingClientRect();
          return box.width>0 && box.left>=0 && box.right<=innerWidth+1 && menu.scrollWidth<=menu.clientWidth+1
            && [...menu.querySelectorAll('summary')].every(el=>el.clientHeight>=44&&el.scrollWidth<=el.clientWidth+1);
        })()`),'Mobile menu '+theme+' at '+width);
      }
      await click('.mobile-menu .nav-group:nth-of-type(2)>summary');
      assert.ok(await evaluate('document.querySelector(".mobile-menu a[href$=admissions]")?.offsetWidth>0'));
      await click('.mobile-menu .nav-group:nth-of-type(2)>summary');
      await click('.mobile-menu>summary');
    }
  }
  await evaluate('sessionStorage.removeItem("vedzora-welcome-seen")');
  await cdp('Page.navigate',{url:origin+'/?mobile'});
  await wait('location.search==="?mobile" && document.querySelector("#admissions-welcome[open] .counsellor")?.naturalWidth>0');
  for (const width of [320,390]) {
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
    assert.ok(await evaluate('document.querySelector("#admissions-welcome").scrollWidth<=document.querySelector("#admissions-welcome").clientWidth'));
  }
  await screenshot('new-admissions-mobile');
  await click('#admissions-welcome .demo-link');
  await wait('location.pathname==="/book-a-demo" && document.querySelector("#enquiry-form button")?.disabled===false');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await screenshot('demo-booking-mobile');
  await evaluate(`{const f=document.querySelector('#enquiry-form'),e=f.elements;e.name.value='Fictional family';e.student.value='Example Student';e.school.value='Sample School';e.boardId.value='cbse';e.grade.value='viii';e.subject.value='Mathematics';e.phone.value='0000012345';e.message.value='Saturday at 4 pm';e.consent.checked=true;f.requestSubmit()}`);
  await wait('document.querySelector(".visit-received")?.textContent.includes("demo class request has been received successfully")');
  assert.ok(store.one("SELECT 1 FROM website_enquiries WHERE purpose='Book a demonstration' AND message LIKE '%Class VIII%Mathematics%Saturday%' AND status='New'"));
  await cdp('Page.navigate',{url:origin});
  await wait('location.pathname==="/" && document.querySelector(".studio-nav")?.hidden===false');
  assert.equal(await evaluate('document.querySelector("#admissions-welcome").open'),false);
  await click('.hero a[href="/request-callback"]');
  await wait('location.pathname==="/request-callback" && document.querySelector("#enquiry-form button")?.disabled===false');
  await evaluate(`{const f=document.querySelector('#enquiry-form'),e=f.elements;e.name.value='Fictional parent';e.phone.value='0000011111';e.consent.checked=true;f.requestSubmit()}`);
  await wait('document.querySelector(".visit-received")?.textContent.includes("Callback requested")');
  assert.ok(store.one("SELECT 1 FROM website_enquiries WHERE purpose='Request a callback' AND phone='0000011111'"));
  await click('footer a[href="/free-study-material"]');
  await wait('document.querySelector(".free-material [data-library-search]")!=null');
  assert.ok(await evaluate('document.querySelectorAll(".free-material article details summary").length >= 23'));
  assert.deepEqual(await evaluate('[...new Set([...document.querySelectorAll(".free-material article:has(details)")].map(a=>a.dataset.class))]'),['Class VI','Class VII','Class VIII','Class IX','Class X','Class XI','Class XII']);
  await evaluate(`{const f=document.querySelector('[data-library-filter=class]');f.value='Class VII';f.dispatchEvent(new Event('change'));const q=document.querySelector('[data-library-search]');q.value='percentage';q.dispatchEvent(new Event('input'))}`);
  await wait('document.querySelectorAll(".free-material article:not([hidden])").length===1');
  await click('.free-material article:not([hidden]) summary');
  assert.ok(await evaluate('document.querySelector(".free-material details[open]").innerText.includes("25%") && document.documentElement.scrollWidth<=innerWidth'));
  await screenshot('study-material-mobile');
  await cdp('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await cdp('Page.navigate', {url:origin});
  await wait(select('.rotation-toggle') + '?.dataset.playing === "false"');
  await wait(select('.cover-toggle') + '?.dataset.running === "false"');
  await click('[aria-label="Next studio"]');
  assert.ok(await evaluate(atStudio('physics')));
  await cdp('Emulation.setEmulatedMedia', {features:[]});
  await click('header a[href="/login/student"]');
  await wait('document.querySelector("#login-form") && document.querySelector(".login-form-inner h2").textContent === "Student login"');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:950,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:origin});
  await wait('document.readyState === "complete" && '+select('.syllabus-link')+' != null');
  assert.equal(await evaluate(select('header .owner-link') + '.textContent'), 'Educator login');
  const openClass = '.class-option[open]';
  const visibleSubjects = () => evaluate("Array.from(document.querySelectorAll('.class-option[open] .course:not([hidden])')).map(c=>c.dataset.subject)");
  const selectBoard = async board => evaluate("(() => {const b=document.querySelector('#board-filter'); b.value="+JSON.stringify(board)+"; b.dispatchEvent(new Event('change'));})()");
  const classNames = await evaluate("Array.from(document.querySelectorAll('.class-name')).map(el=>el.textContent)");
  assert.deepEqual(classNames,['VI','VII','VIII','IX','X','XI','XII'].map(n=>'Class '+n));
  assert.equal(await evaluate(select(openClass)),null);
  assert.ok(await evaluate("!document.querySelector('#courses').innerText.includes('Biology') && !document.querySelector('#courses [data-course-filter=subject]')"));
  assert.doesNotMatch(await evaluate(select('#courses') + '.textContent'), /₹|\bINR\b|\/ month|fees|payment|main campus|choose class/i);
  await click('.class-card');
  await wait('document.querySelector(".class-option[open] .class-subjects")?.getBoundingClientRect().width > 900');
  assert.ok(await evaluate("document.querySelector('.class-subjects').getBoundingClientRect().top>document.querySelector('.class-card').getBoundingClientRect().bottom"));
  assert.ok(await evaluate("document.querySelectorAll('.class-option[open] .syllabus-action').length > 0 && [...document.querySelectorAll('.syllabus-action')].every(s=>s.textContent==='Syllabus')"));
  await selectBoard('cbse');
  assert.deepEqual((await visibleSubjects()).sort(),['Computer','English','Mathematics','Science']);
  assert.ok(await evaluate("[...document.querySelectorAll('.course:not([hidden]) .syllabus-link')].every(a => a.href.includes('board=cbse') && a.origin===location.origin)"));
  await selectBoard('icse');
  assert.ok((await visibleSubjects()).includes('Physics'));
  await selectBoard('isc');
  assert.deepEqual(await visibleSubjects(),[]);
  assert.equal(await evaluate("document.querySelectorAll('.class-option:not([hidden])').length"),2);
  await selectBoard('');
  await click('.class-card');
  await click('.class-option:nth-child(2) .class-card');
  assert.equal(await evaluate("document.querySelectorAll('.class-option[open]').length"),1);
  assert.equal(await evaluate("document.querySelector('.class-option[open] .class-name').textContent"),'Class VII');
  await click('.class-option[open] .class-card');
  assert.deepEqual(await visibleSubjects(),[]);
  await cdp('Page.navigate',{url:origin+'/courses'});
  await wait('location.pathname==="/courses" && document.querySelectorAll(".class-option").length===7');
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await click('.class-card');
  await wait('document.querySelector(".class-option[open] .syllabus-link")?.getBoundingClientRect().width>200');
  assert.ok(await evaluate("document.querySelector('.class-subjects').getBoundingClientRect().bottom<=document.querySelector('.class-option:nth-child(2)').getBoundingClientRect().top"));
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth"));
  const mathCourse = await evaluate("document.querySelector('.class-option[open] [data-subject=Mathematics] .syllabus-link').getAttribute('href')");
  await click('.syllabus-link[href="' + mathCourse + '"]');
  await wait(select('#reading-title') + '?.textContent === "CBSE"');
  assert.ok(await evaluate("document.querySelectorAll('.syllabus-unit li').length") >= 5);
  const cbseText = await evaluate(select('.syllabus-reader') + '.innerText');
  await click('.board-picker a[href$="board=icse"]');
  await wait(select('#reading-title') + '?.textContent === "ICSE"');
  assert.notEqual(await evaluate(select('.syllabus-reader') + '.innerText'),cbseText);
  assert.ok(await evaluate("!document.querySelector('iframe,object,embed,a[href*=\u005c\u0022.pdf\u005c\u0022]')"));
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
  await screenshot('syllabus-mobile');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:950,deviceScaleFactor:1,mobile:false});
  await click('header .registration-link');
  await wait('new URLSearchParams(location.search).has("batch") && document.querySelector("#application-form")?.elements.batchId.value === new URLSearchParams(location.search).get("batch")');
  assert.equal(await evaluate(select('#application-form') + '.elements.boardId.value'),'icse');
  await click('header .registration-link');
  await wait('location.hash === "#registration" && document.querySelector(":target #application-form") != null');
  await wait(select('#application-form')+' != null');
  const watermarkVisible = selector => `(() => {
    const art = getComputedStyle(${select(selector)}, '::after');
    return art.display !== 'none' && art.backgroundImage.includes('study-desk.webp');
  })()`;
  await evaluate(`(async () => {const image = new Image(); image.src = '/study-desk.webp'; await image.decode();})()`);
  assert.ok(await evaluate(watermarkVisible('.application-intro')));
  await evaluate('scrollTo({top:0,behavior:"instant"})');
  await screenshot('admissions-desktop');
  await cdp('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate('document.querySelector("#registration").scrollIntoView({behavior:"instant"})');
  assert.ok(await evaluate(watermarkVisible('.form-card h2')));
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
  await screenshot('admissions-mobile');
  await cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:950,deviceScaleFactor:1,mobile:false});
  async function completeAdmission(selector, name, level, batchName) {
    const levels = await evaluate(select(selector) + '.elements.classId.options.length');
    assert.equal(levels, 8);
    const ready = await evaluate(`(() => {
      const f = ${select(selector)}, fields = f.elements;
      const change = (control, value) => { control.value = value; control.dispatchEvent(new Event('change')); };
      const names = () => [...fields.batchId.options].filter(option => option.value).map(option => option.text);
      change(fields.classId, 'x');
      change(fields.boardId, 'icse');
      if (names().length !== 7 || !['Physics','Chemistry','Biology'].every(subject => names().includes('X '+subject))) return false;
      fields.batchId.value = [...fields.batchId.options].find(option => option.text === 'X Physics').value;
      change(fields.boardId, 'cbse');
      if (fields.batchId.value || names().length !== 4 || !['Science','Mathematics','English','Computer'].every(subject => names().includes('X '+subject))) return false;
      change(fields.classId, 'xi');
      if (!names().includes('XI Physics')) return false;
      fields.name.value = ${JSON.stringify(name)};
      change(fields.classId, ${JSON.stringify(level)});
      change(fields.boardId, 'other-state');
      const batch = [...fields.batchId.options].find(option => option.text === ${JSON.stringify(batchName)});
      if (!batch) return false;
      change(fields.batchId,batch.value);
      fields.consent.checked = true;
      for (const [key, value] of [['schoolName','Fictional School'],['guardian','Fictional Parent'],['guardianPhone','0000011111']]) {
        if (fields[key].checkValidity()) return false;
        fields[key].value = value;
      }
      if (!f.checkValidity()) return false;
      f.requestSubmit();
      return true;
    })()`);
    assert.ok(ready, 'Complete school, parent and subject details in ' + selector);
  }
  await completeAdmission('#application-form','Web Applicant','vi','VI Science');
  await wait('document.querySelector("#application-feedback").innerText.includes("Thank you")');
  await evaluate(`{const f=document.querySelector('#track');f.elements.reference.value=document.querySelector('#application-feedback').innerText.split(' ').pop();f.requestSubmit()}`);
  await wait('document.querySelector("#track [role=status]").textContent==="Application received"');
  await click('.owner-link');
  await wait(select('#login-form') + ' != null');
  assert.equal(await evaluate(select('.login-form-inner h2') + '.textContent'), 'Educator login');
  await screenshot('login-desktop');
  await click('[data-action="demo"][data-id="owner"]');
  await wait(select('.chart') + ' != null');
  await screenshot('dashboard-desktop');
  await checkSectionArt();
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('.sidebar .nav-group > span')].map(el=>el.textContent)`),['Academic','Operations','Institute']);
  assert.equal(await evaluate(`document.querySelector('.sidebar nav > :first-child').getAttribute('href')`),'#dashboard');
  assert.ok(await evaluate(`parseFloat(getComputedStyle(document.querySelector('.page-heading p')).fontSize)>14`));
  assert.ok(await evaluate(`(async()=>{const art=new Image();art.src='/workspace-watermarks.webp';await art.decode();return art.naturalWidth===960 && art.naturalHeight===720;})()`));
  await click('[data-action="briefing"]');
  await click('[data-modal-form] button[type="submit"]');
  await wait('document.querySelector("dialog").innerText.includes("Database summary")');
  await click('[data-action="close"]');
  await click('[data-action="admission"]');
  await wait('document.querySelector("dialog").open');
  await completeAdmission('[data-modal-form]','UI Test Student','xii','XII Computer');
  await wait('!document.querySelector("dialog").open');
  await navigate('admissions', 'Admissions');
  await wait('document.body.innerText.includes("Web Applicant")');
  await wait('document.body.innerText.includes("UI Test Student")');
  await navigate('students', 'Students');
  await click('[data-action="student-profile"]');
  await wait('document.querySelector("dialog").open');
  await click('[data-action="student-card"]');
  await wait(select('.identity-card') + ' != null');
  await click('[data-action="close"]');
  await navigate('batches', 'Batches');
  await navigate('timetable', 'Timetable');
  await navigate('attendance', 'Attendance');
  await screenshot('attendance-desktop');
  await click('[data-action="theme"]');
  await screenshot('attendance-dark');
  await click('[data-action="theme"]');
  await click('[data-action="attendance-select"]');
  await wait(select('.roster-form') + ' != null');
  await navigate('fees', 'Fees & receipts');
  await click('[data-action="payment"]');
  await wait(select('[data-modal-form] select[name="studentId"]') + ' != null');
  await evaluate(`{const f=document.querySelector('[data-modal-form]'); f.elements.studentId.selectedIndex=1; f.elements.amount.value='123.45'; f.elements.reference.value='UI-FICTIONAL'; f.requestSubmit()}`);
  await wait(select('.receipt-document') + ' != null');
  assert.ok(await evaluate('document.querySelector(".receipt-total").innerText.includes("123.45")'));
  assert.ok(await evaluate(`getComputedStyle(document.querySelector('.receipt-document .receipt-brand'),'::after').backgroundImage.includes('study-desk.webp')`));
  await click('[data-action="close"]');
  await click('[data-action="fee-tab"][data-id="payments"]');
  await click('[data-action="receipt"]');
  await wait(select('.receipt-document') + ' != null');
  await evaluate(`window.print=()=>{}; document.querySelector('[data-action="print"]').click()`);
  const pdf = await cdp('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
  const pdfBytes = Buffer.from(pdf.data, 'base64');
  assert.ok(pdfBytes.subarray(0,5).toString() === '%PDF-' && pdfBytes.length > 7000);
  writeFileSync(join(work, 'receipt-smoke.pdf'), pdfBytes);
  await click('[data-action="close"]');
  await wait('document.querySelector("#modal").childElementCount === 0');
  await navigate('reports', 'Reports');
  await navigate('learning','Learning');
  await click('[data-action="learn-create"][data-id="exam"]');
  await wait(select('[data-modal-form] [name=prompt]')+' != null');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');for(const opt of f.elements.batchId.options) if(opt.textContent==='IX Mathematics') f.elements.batchId.value=opt.value;f.elements.title.value='Browser practice exam';f.elements.prompt.value='Two plus two?';f.elements.options.value='Four\\nFive';f.requestSubmit()}`);
  await wait('!document.querySelector("dialog").open');
  await wait('document.body.innerText.includes("Browser practice exam")');
  await navigate('classroom','Classroom notes');
  await click('[data-action="family-author"]');
  await wait(select('[name=session]')+' != null');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');f.elements.session.value=[...f.elements.session.options].find(o=>o.textContent.includes('IX Mathematics')&&o.textContent.startsWith(${JSON.stringify(store.one("SELECT date FROM class_sessions WHERE label='Algebra & equations' ORDER BY date LIMIT 1 OFFSET 1").date)})).value;f.requestSubmit()}`);
  await wait(select('[name=q_en]')+' != null');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');for(const lang of ['en','hi','bn']){f.elements['q_'+lang].value='Home question '+lang;f.elements['e_'+lang].value='Home explanation '+lang}f.requestSubmit()}`);
  await wait('!document.querySelector("dialog").open');
  await navigate('settings', 'Settings');
  await click('[data-action="publish-syllabus"]');
  const fileBytes=readFileSync(new URL('../test/fixtures/syllabus.docx',import.meta.url)).toString('base64');
  await evaluate(`(() => {
    const input=document.querySelector('[data-syllabus-upload]');
    const transfer=new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(${JSON.stringify(fileBytes)}),c=>c.charCodeAt(0))],'syllabus.docx'));
    input.files=transfer.files;input.dispatchEvent(new Event('change'));
  })()`);
  await wait('document.querySelector("[name=content]")?.value.includes("Fictional syllabus unit one")');
  const publishedBatch=await evaluate(`(() => {const f=document.querySelector('[data-modal-form]');
    f.elements.batchId.value=[...f.elements.batchId.options].find(o=>o.textContent==='IX Mathematics').value;
    f.elements.boardId.value='other-state';f.elements.boardId.dispatchEvent(new Event('change'));
    if(!f.elements.stateName.required) throw Error('A state board name is required');
    f.elements.stateName.value='Fictional Board';f.elements.content.value+=' — Edited by educator';
    const id=f.elements.batchId.value;f.requestSubmit();return id;})()`);
  await wait('!document.querySelector("dialog").open && document.body.textContent.includes("Fictional Board")');
  const published=await evaluate(`fetch('/syllabus?board=other-state&batch='+encodeURIComponent(${JSON.stringify(publishedBatch)})).then(r=>r.text())`);
  assert.match(published,/Fictional syllabus unit one/);
  assert.match(published,/Edited by educator/);
  await navigate('notices', 'Notifications');
  await navigate('dashboard', 'Command centre');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await screenshot('dashboard-mobile');
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.querySelector(".mobile-bottom")).display !== "none"'));
  assert.ok(await evaluate(`(() => {const b=document.querySelector('.header-signout'),r=b.getBoundingClientRect();
    return r.width>0 && r.left>=0 && r.right<=innerWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('button')===b;})()`));
  await click('.header-signout');
  await wait(select('#login-form') + ' != null');
  assert.ok(await evaluate(`fetch('/api/session').then(r=>r.json()).then(s=>!s.user)`));
  assert.ok(await evaluate('!document.querySelector("#modal").childElementCount && !document.querySelector("#print-area").childElementCount'));
  await cdp('Page.navigate',{url:origin+'/login/student'});
  await click('[data-action="demo"][data-id="student"]');
  await wait('document.querySelector(".page-heading h1")?.textContent === "Learning portal"');
  await wait('document.querySelector(".family-overview h2")?.textContent === "My Day"');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  const checkPhoneWidths=async()=>{
    for(const width of [320,430,390]){
      await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
      assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'),'Family dashboard fits '+width+' CSS pixels');
    }
  };
  await checkPhoneWidths();
  await screenshot('student-my-day-mobile');
  await click('[data-action=family-class]');
  await wait('document.querySelector("dialog[open]")?.innerText.includes("IX Mathematics")');
  await click('[data-action=close]');
  await click('[data-action=family-read]');
  await wait('document.querySelector("dialog[open]")?.textContent.includes("Read the fictional class notes.")');
  await click('[data-action=close]');
  await click('[data-action=family-work]');
  await wait(select('[data-modal-form] [name=body]')+' != null');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');f.elements.body.value='A synthetic answer.';f.requestSubmit()}`);
  await wait('!document.querySelector("dialog").open && !document.querySelector("[data-action=family-work]")');
  await cdp('Page.navigate',{url:origin+'/explore'});
  await wait(select('.lab-notebook [name=prediction]')+' != null');
  await evaluate(`document.querySelector('[name=prediction]').value='The period will increase.'`);
  await click('[data-lock]');
  await evaluate(`{const slider=document.querySelector('#parameters input');slider.value='4';slider.dispatchEvent(new Event('input',{bubbles:true}));const e=document.querySelector('[name=explanation]');e.value='The period doubled.';e.dispatchEvent(new Event('input',{bubbles:true}));}`);
  await click('[data-save]');
  await wait('document.querySelector(".lab-notebook [role=status]").textContent.includes("Reflection saved")');
  await click('.lab-notebook a');
  await wait('document.querySelector(".page-heading h1")?.textContent==="Learning Passport" && document.body.textContent.includes("The period doubled.")');
  await navigate('learning','Learning');
  await click('[data-action="learn-start"]');
  await click('[data-modal-form] button[type="submit"]');
  await wait(select('[name=q0]')+' != null');
  await click('[name=q0][value="0"]');
  await click('[name=confirmFinish]');
  await click('[data-modal-form] button[type="submit"]');
  await wait('!document.querySelector("dialog").open');
  await wait('document.querySelector("[data-action=learn-result]") != null');
  await click('.mobile-menu');
  await click('[data-action="logout"]');
  await wait(select('#login-form')+' != null');
  await click('[data-action="demo"][data-id="parent"]');
  await wait('document.querySelector(".page-heading h1")?.textContent === "Family portal"');
  assert.equal(await evaluate('document.querySelector("[data-change=child]").options.length'), 2);
  await wait('document.querySelector(".family-overview h2")?.textContent==="My Child This Week"');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth && document.body.textContent.includes("Home explanation bn")'));
  assert.ok(await evaluate('!document.body.textContent.includes("The period doubled.")'));
  await evaluate(`{const el=document.querySelector('[data-change=child]');el.selectedIndex=1;el.dispatchEvent(new Event('change',{bubbles:true}))}`);
  await wait('document.querySelector(".portal-hero h2")?.textContent==="Mira Sen" && document.body.textContent.includes("The period doubled.")');
  await checkPhoneWidths();
  await screenshot('parent-my-child-mobile');
  await click('[data-action=family-ask]');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');f.elements.content.value='What should we revise this weekend?';f.requestSubmit()}`);
  await wait('!document.querySelector("dialog").open');
  await navigate('classroom','Classroom notes');
  await wait('document.body.innerText.includes("What should we revise this weekend?")');
  await navigate('learning','Learning');
  await wait('document.body.innerText.includes("Browser practice exam")');
  assert.ok(await evaluate('document.querySelector(".learning-progress").textContent.includes("100%")'));
  await cdp('Emulation.setDeviceMetricsOverride',{width:768,height:1024,deviceScaleFactor:1,mobile:false});
  for (const [portal,account,landing] of [['teacher','faculty','Students'],['administrator','admin','Command centre'],['administrator','reception','Admissions'],['administrator','accounts','Fees & receipts']]) {
    await click('[data-action="logout"]');
    await wait(select('#login-form')+' != null');
    await cdp('Page.navigate',{url:origin+'/login/'+portal});
    await click('[data-action="demo"][data-id="'+account+'"]');
    await wait('document.querySelector(".page-heading h1")?.textContent === '+JSON.stringify(landing));
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'),'Tablet workspace width for '+account);
    if (account === 'faculty') {
      await navigate('timetable','Timetable');
      await navigate('attendance','Attendance');
      await navigate('learning','Learning');
      assert.ok(await evaluate(`![...document.querySelectorAll('.nav-link')].some(a=>a.hash==='#fees')`));
    }
  }
  // Complete the same public application submitted by the browser earlier.
  await click('[data-action="logout"]');
  await wait(select('#login-form')+' != null');
  await cdp('Page.navigate',{url:origin+'/login/owner'});
  await click('[data-action="demo"][data-id="owner"]');
  await wait(select('.chart')+' != null');
  await navigate('admissions','Admissions');
  const applicantRow='[...document.querySelectorAll("tbody tr")].find(r=>r.textContent.includes("Web Applicant"))';
  await evaluate(applicantRow+'.querySelector("[data-action=admission-detail]").click()');
  await wait(select('[name=status]')+'?.value === "Under review"');
  await evaluate("document.querySelector('[name=status]').value='approved'");
  await click('[data-modal-form] button[type="submit"]');
  await click('[data-action="student-login"]');
  assert.ok(await evaluate('document.querySelector("#modal").innerText.includes("Web Applicant") && document.querySelector("#modal").innerText.includes("Class VI")'));
  await evaluate(`{const f=document.querySelector('[data-modal-form]');f.elements.email.value='registered@example.test';f.elements.password.value='Synthetic-Student-018';f.requestSubmit()}`);
  await wait('!document.querySelector("dialog").open');
  await click('[data-action="logout"]');
  await wait(select('#login-form')+' != null');
  await cdp('Page.navigate',{url:origin+'/login/student'});
  await wait(select('#login-form')+' != null');
  await evaluate(`{const f=document.querySelector('#login-form');f.elements.email.value='registered@example.test';f.elements.password.value='Synthetic-Student-018';f.requestSubmit()}`);
  await wait('document.querySelector(".page-heading h1")?.textContent === "Learning portal"');
  assert.equal(await evaluate('document.querySelector(".portal-hero h2")?.textContent'),'Web Applicant');
  await checkSectionArt();
  assert.equal(new Set(sectionArt.values()).size,12,'Each workspace page has a distinct illustration');
  assert.match(await evaluate('document.querySelector(".portal-hero .eyebrow")?.textContent'),/Class VI · VZ-/);
  await navigate('learning','Learning');
  assert.ok(await evaluate('!document.body.innerText.includes("Browser practice exam")'));
  await evaluate("location.hash='passport'");
  await wait('document.querySelector(".page-heading h1")?.textContent === "Learning Passport"');
  await click('[data-action="passport-new"]');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');f.elements.title.value='Review fractions';f.elements.target.value='2027-01-15';f.requestSubmit()}`);
  await click('[data-action="passport-finish"]');
  await wait('document.body.innerText.includes("1 goal completed")');
  await click('.header-signout');
  await wait(select('#login-form')+' != null');
  await cdp('Page.navigate',{url:origin+'/login/owner'});
  await click('[data-action="demo"][data-id="owner"]');
  await wait(select('.chart')+' != null');
  await evaluate("location.hash='editorial'");
  await wait('document.querySelector(".page-heading h1")?.textContent === "Website editor"');
  for (const purpose of ['Book a demonstration', 'Request a callback']) {
    assert.ok(await evaluate('document.querySelector("#main-content").innerText.includes('+JSON.stringify(purpose)+')'), purpose+' missing from Website editor');
  }
  const submitEditor=async values=>{
    await wait("document.querySelector('#modal[open] [data-modal-form]')!=null");
    await evaluate(`{const f=document.querySelector('[data-modal-form]');for(const [k,v] of Object.entries(${JSON.stringify(values)})){const el=f.elements[k];if(el.type==='checkbox')el.checked=v;else el.value=v}if(!f.checkValidity())throw Error(f.querySelector(':invalid').name);f.requestSubmit()}`);
    await wait("!document.querySelector('#modal').open");
    await wait("document.querySelector('[data-action=editor-settings]')!=null");
  };
  await click('[data-action=editor-booking]');
  await submitEditor({decision:'Approved',scheduled:'2099-05-01T10:30'});
  await wait('document.body.innerText.includes("2099-05-01 10:30")');
  await click('[data-action=editor-booking]');
  await submitEditor({decision:'Rescheduled',scheduled:'2099-05-02T10:30'});
  await wait('document.body.innerText.includes("2099-05-02 10:30")');
  await click('[data-action=editor-booking]');
  await submitEditor({decision:'Cancelled'});
  await wait('!document.querySelector("[data-action=editor-booking]")');
  await click('[data-action=editor-settings]');
  await evaluate("document.querySelector('[name=candidate]').value='2099-05-01T10:30'");
  await click('[data-add-slot]');
  assert.equal(await evaluate("document.querySelector('[name=slots]').value"),'2099-05-01T10:30');
  await submitEditor({modes0:true});
  await click('[data-action=editor-programme][data-id="'+fixtureBatch+'"]');
  await submitEditor({mode:'Online',category:'Secondary Education',schedule:'Saturday at noon',objectives:'Angle practice',syllabus:'Angles in a triangle',publication:'public',consent:true});
  await wait('document.body.innerText.includes("Published")');
  await click('[data-action=editor-page][data-id="studio"]');
  await submitEditor({mode:'draft',title:'Private studio draft'});
  await wait('document.body.innerText.includes("Private studio draft")');
  await click('[data-action="editor-page"]');
  await evaluate(`{const f=document.querySelector('[data-modal-form]');f.elements.title.value='Fictional editorial lesson';f.elements.slug.value='fixture-lesson';f.elements.body.value='Read, reflect and practise.';f.elements.mode.value='publish';f.elements.body.dispatchEvent(new Event('input',{bubbles:true}));if(!f.querySelector('[data-preview]').textContent.includes('Read, reflect'))throw Error('Missing preview');f.requestSubmit()}`);
  await wait('!document.querySelector("dialog").open && document.body.textContent.includes("Fictional editorial lesson")');
  await cdp('Page.navigate',{url:origin+'/read/fixture-lesson'});
  await wait("document.querySelector('main h1')?.textContent === 'Fictional editorial lesson'");
  await cdp('Page.navigate',{url:origin+'/explore'});
  await wait("document.querySelector('output')?.textContent.includes('2.01 s')");
  await evaluate("document.querySelector('#experiment-name').value='binary'; document.querySelector('#experiment-name').dispatchEvent(new Event('change'))");
  await wait("document.querySelector('output')?.textContent.includes('00101010')");
  await click('#run-practice');await wait("document.querySelector('#practice-result').textContent === '12'");
  await cdp('Page.navigate',{url:origin+'/universe'});
  await wait("document.querySelector('#orbit-result')?.textContent.includes('Mercury')");
  await evaluate("const planets=document.querySelector('#orbit-lab select');planets.value='Neptune';planets.dispatchEvent(new Event('change',{bubbles:true}))");
  await wait("document.querySelector('#orbit-result')?.textContent.includes('30.07 AU')");
  await cdp('Page.navigate',{url:origin+'/contact'});
  await wait("document.querySelector('#enquiry-form button')?.disabled===false");
  await evaluate(`{const f=document.querySelector('#enquiry-form');f.elements.name.value='Fictional family';f.elements.email.value='sample@example.test';f.elements.message.value='Please share class details.';f.elements.consent.checked=true;f.requestSubmit()}`);
  await wait("document.querySelector('#enquiry-form [role=status]')?.textContent.includes('received')");
  const intakeStore=openStore(':memory:');
  const intakeApp=createApp(intakeStore);
  try {
    createInstitute(intakeStore,{name:'Fictional owner',email:'intake-owner@example.test',password:'Fictional-Intake-Password'});
    await new Promise(done=>intakeApp.listen(0,'127.0.0.1',done));
    const intakeOrigin='http://127.0.0.1:'+intakeApp.address().port;
    await cdp('Page.navigate',{url:intakeOrigin+'/admissions?class=Class%20VI&board=cbse&subject=science#registration'});
    await wait('document.querySelector("#application-form")?.elements.subjectId.value === "science"');
    assert.ok(await evaluate(`(() => {
      const f=document.querySelector('#application-form'), e=f.elements;
      if(!e.batchId.closest('label').hidden || !e.sessionId.closest('label').hidden || !e.subjectId.required) return false;
      if([...e.subjectId.options].some(option=>option.text==='Physics')) return false;
      e.name.value='Intake Applicant'; e.schoolName.value='Fictional School'; e.guardian.value='Fictional Parent';
      e.guardianPhone.value='0000012345'; e.consent.checked=true;
      if(!f.checkValidity()) return false;
      f.requestSubmit(); return true;
    })()`));
    await wait('document.querySelector("#application-feedback").textContent.includes("Thank you")');
    assert.deepEqual({...intakeStore.one('SELECT subject_id,batch_id,session_id,status FROM admissions')},
      {subject_id:'science',batch_id:null,session_id:null,status:'pending'});
  } finally {
    intakeApp.closeAllConnections();
    if(intakeApp.listening) await new Promise(done=>intakeApp.close(done));
    intakeStore.db.close();
  }
  await cdp('Page.navigate',{url:origin+'/universe'});
  await wait("document.querySelector('#orbit-motion output')?.textContent.includes('Day 0')");
  await evaluate("const time=document.querySelector('#orbit-motion input');time.value=365;time.dispatchEvent(new Event('input',{bubbles:true}))");
  await wait("document.querySelector('#orbit-motion output')?.textContent.includes('Earth 1.00')");
  await cdp('Page.navigate',{url:origin+'/contact?lang=hi'});
  await wait("document.querySelector('#enquiry-form button')?.disabled===false");
  assert.equal(await evaluate("document.querySelector('main').lang"),'hi');
  await evaluate("navigator.serviceWorker.ready.then(()=>true)");
  const cached=await evaluate("(async()=>{const all=[];for(const key of await caches.keys()){const cache=await caches.open(key);all.push(...(await cache.keys()).map(r=>new URL(r.url).pathname));}return all;})()");
  assert.ok(cached.includes('/offline.html'));
  assert.ok(!cached.some(path=>path.startsWith('/api/')||path.startsWith('/published-image/')));
  await experienceSmoke({origin,cdp,wait,evaluate,click,screenshot,select});
  assert.deepEqual(exceptions, []);
  console.log('Browser smoke passed. Board and class syllabus navigation, studios, mobile navigation, public admissions, role portals, exams, family results, fee receipts, publishing, private goals, experiments, astronomy and enquiries verified.');
} finally {
  socket?.close();
  browser.kill();
  app.closeAllConnections();
  await new Promise(done => app.close(done));
  store.db.close();
}
