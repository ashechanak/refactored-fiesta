import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chapters} from '../src/academy-copy.mjs';
import {setTimeout as delay} from 'node:timers/promises';
export async function experienceSmoke({origin,cdp,wait,evaluate,click,screenshot,select}){
  const paths=chapters.map(x=>x.path);
  async function visit(path){
   const dest=new URL(path,origin);
   await cdp('Page.navigate',{url:dest.href});
   await wait('location.href==='+JSON.stringify(dest.href)+'&& document.readyState==="complete"&&!!document.querySelector("#main")');
  }
  const downloads=mkdtempSync(join(resolve('work'),'practice-downloads-'));
  await cdp('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  async function download(name){
    const path=join(downloads,name);
    for(let i=0;i<60&&!existsSync(path);i++)await delay(100);
    assert.ok(existsSync(path),name+' download');
    return readFileSync(path);
  }
  const issues=[];
  for(const width of [390,320,768,1440]){
   await cdp('Emulation.setDeviceMetricsOverride',{width,height:width===1440?940:852,deviceScaleFactor:1,mobile:width<=390});
   for(const path of paths){
    await visit(path+'?width='+width);
    const p=await evaluate(`(()=>{
      const w=document.documentElement.scrollWidth;
      const h=[...document.querySelectorAll('h1')].map(x=>x.textContent);
      const leaks=[...document.querySelectorAll('main *')].filter(el=>el.getBoundingClientRect().right>innerWidth+2 && !el.closest('svg,.page-crest,.class-art,.nav-group')).slice(0,4).map(el=>[el.localName,el.className]);
      return [innerWidth,w,h,leaks,document.querySelectorAll("main").length]})()`);
    if(p[0]!==width||p[1]>width+1||p[2].length!==1||p[4]!==1)issues.push([width,path,p]);
    if((width===390||width===1440)&&['/read/meaning','/read/vision','/library','/book-a-demo','/courses','/admissions','/read/overview'].includes(path)){
     if(path==='/read/meaning')await delay(2100);
     await screenshot('academy-'+width+'-'+path.split('/').pop());
    }
   }
   console.log('Layout',width,JSON.stringify(issues.filter(i=>i[0]===width)));
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:840,deviceScaleFactor:1,mobile:true});await visit('/studio#graphs');
  await wait("document.querySelector('#graphs').open&&document.querySelector('#graphs output').textContent.includes('f(0)')");
  const type=async(selector,value)=>evaluate(`{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}))}`);
  const content=selector=>evaluate(select(selector)+'.textContent');
  await type('#calculator input','2^3+sqrt(16)');assert.equal(await content('#calculator output'),'= 12');
  await type('#calculator input','1/0');assert.match(await content('#calculator output'),/Undefined/);
  await click('#circuits button');assert.match(await content('#circuits output'),/300.00/);
  await type('#circuits select','Parallel');assert.match(await content('#circuits output'),/33.33/);
  await click('#flashcards button');await click('#flashcards button:last-of-type');
  await click('#quiz button');await click('#quiz .problem button');assert.match(await content('#quiz output'),/joule/);
  await click('#challenge .problem button');assert.ok(await content('#challenge output'));
  await evaluate('document.querySelectorAll(".instrument").forEach(d=>d.open=true)');
  assert.equal(await evaluate('document.documentElement.scrollWidth'),320);
  await type('#graphs input','2*x+3');assert.match(await content('#graphs output'),/f\(0\) = 3/);
  await click('#circuits button:last-of-type');assert.match(await content('#circuits output'),/50\.00/);
  await click('#formulas summary');await click('#formulas summary');await click('#formulas details summary');
  await click('#quiz .problem button:last-child');
  await click('#quiz .problem button');await click('#quiz .problem button:last-child');
  await click('#quiz .problem button');assert.match(await content('#quiz output'),/Score/);
  const coords=await evaluate(`(async()=>{
    const canvas=document.querySelector('#whiteboard canvas');
    canvas.scrollIntoView({behavior:'instant',block:'center'});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const r=canvas.getBoundingClientRect(),x=r.left+35,y=r.top+35;
    if(document.elementFromPoint(x,y)!==canvas) throw Error('Whiteboard drawing area is obscured');
    return {x,y};
  })()`);
  const boardImage=()=>evaluate("document.querySelector('#whiteboard canvas').toDataURL()");
  const before=await boardImage();
  for(const [type,delta] of [['mousePressed',0],['mouseMoved',30],['mouseReleased',30]]){
   await cdp('Input.dispatchMouseEvent',{type,x:coords.x+delta,y:coords.y+delta,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
  }
  assert.ok((await boardImage())!==before,'The simulated stroke must change the whiteboard pixels');
  await click('#whiteboard button:last-of-type');
  assert.equal((await download('aptilore.png')).subarray(1,4).toString(),'PNG');
  await click('#whiteboard button');assert.ok((await boardImage())===before);
  await click('#whiteboard button:nth-of-type(2)');
  await visit('/universe');
  await wait("document.querySelector('#observatory output')?.textContent.includes('Earth')");
  await evaluate("document.querySelector('#observatory').scrollIntoView({behavior:'instant'})");
  await screenshot('academy-solar-phone');
  await click('#observatory button:nth-of-type(2)');assert.match(await content('#observatory output'),/Mars/);
  await click('#observatory button:nth-of-type(3)');await click('#observatory button:nth-of-type(4)');
  await click('#observatory button:nth-of-type(5)');await type('#atlas input','neutron');assert.equal(await evaluate('document.querySelectorAll("#atlas details").length'),1);
  await evaluate("document.querySelector('#night-sky select').selectedIndex=1;document.querySelector('#night-sky select').dispatchEvent(new Event('change'))");
  assert.match(await content('#night-sky output'),/Cassiopeia/);
  await visit('/explore?model=weather#experiment');
  await wait("document.querySelector('#lab-title')?.textContent.includes('Weather')");
  const n=await evaluate(`(()=>{
   const select=document.querySelector('#experiment-name');
   for(const option of select.options){
    select.value=option.value;select.dispatchEvent(new Event('change'));
    const result=document.querySelector('#experiment output').textContent;
    if(!result||/NaN|undefined|Infinity/.test(result)||!document.querySelector('#lab-application').textContent)throw Error(option.value+' '+result);
   }
   return select.options.length;
  })()`);
  console.log('Models',n);
  await visit('/library');await wait("!document.querySelector('[data-saved]').hidden");
  await click('#lesson-0 [data-preview-lesson]');
  await wait("document.querySelector('.worksheet-preview')?.open");
  await click('.worksheet-preview button');
  await click('#lesson-0 [data-save-text]');assert.ok((await download('lesson-0.txt')).length>80);
  await click('#lesson-0 [data-bookmark]');await wait("document.querySelector('#lesson-0 [data-bookmark]').textContent.includes('Remove')");
  await click('[data-saved]');assert.equal(await evaluate("document.querySelectorAll('.resource:not([hidden])').length"),1);await click('[data-clear]');
  await type('[data-library-search]','induxtion');assert.ok(await evaluate('Array.from(document.querySelectorAll(".resource:not([hidden]) h2")).some(h=>h.textContent.includes("induction"))'));
  await click('[data-clear]');assert.equal(await evaluate("document.querySelectorAll('.resource[hidden]').length"),0);
  await type('[data-library-search]','Mathematics');
  await click('[data-recent]');await wait('document.querySelector("[data-history] button")?.textContent==="Mathematics"');
  await click('[data-history] button:last-child');await wait('!document.querySelector("[data-history] button")');
  await click('[data-clear]');
  await evaluate("for(const field of document.querySelectorAll('[data-library-filter]')){if(field.options.length>1){field.selectedIndex=1;field.dispatchEvent(new Event('change',{bubbles:true}));const visible=[...document.querySelectorAll('.resource:not([hidden])')];if(!visible.length||visible.some(el=>el.dataset[field.dataset.libraryFilter]!==field.value))throw Error(field.dataset.libraryFilter);field.selectedIndex=0;field.dispatchEvent(new Event('change',{bubbles:true}))}}");
  await visit('/collection/faq');await type('[data-library-search]','admission');assert.ok(await evaluate("document.querySelectorAll('.questions details:not([hidden])').length>0"));
  await visit('/courses');await click('.more-filters summary');
  await evaluate("const mode=document.querySelector('[data-course-filter=mode]');mode.value='Online';mode.dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelectorAll('.class-option:not([hidden])').length"),1);
  await click('.class-option:not([hidden]) .class-card');
  assert.ok(await evaluate("document.querySelector('.class-option[open] .publication').textContent.includes('Angle practice')"));
  await click('.class-option[open] .publication .demo-link');
  await wait("document.querySelector('#enquiry-form [name=grade]')?.value==='ix'");
  assert.equal(await evaluate("document.querySelector('#enquiry-form [name=subject]').value"),'Mathematics');
  assert.equal(await evaluate("document.querySelector('#enquiry-form [name=slot]').options[1].value"),'2099-05-01T10:30');
  assert.equal(await evaluate('document.documentElement.scrollWidth'),320);
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:950,deviceScaleFactor:1,mobile:false});
  await visit('/universe#observatory');
  await wait("document.querySelector('#observatory output')?.textContent.includes('Earth')");
  await evaluate("document.querySelector('#observatory').scrollIntoView({behavior:'instant'})");
  await screenshot('academy-observatory');
  await visit('/read/about');
  const menus=await evaluate("document.querySelectorAll('.nav-links .nav-group').length");
  assert.ok(menus>=4);
  for(let i=0;i<menus;i++){
   await evaluate("document.querySelectorAll('.nav-links .nav-group summary')["+i+"].click()");
   await wait("document.querySelectorAll('.nav-links .nav-group')["+i+"].open");
  }
  await evaluate("document.querySelector('.nav-links .nav-group summary').focus()");
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown'});
  assert.equal(await evaluate("document.activeElement.closest('.nav-group')?.open"),true);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'});
  assert.equal(await evaluate("document.querySelector('.nav-links .nav-group').open"),false);
  await evaluate("document.documentElement.dataset.siteTheme='dark'");
  await delay(450);await screenshot('academy-about-dark');
  assert.deepEqual(issues,[]);
  console.log('Experience smoke passed.');

}
