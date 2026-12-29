import {button,esc as e,icon,field,shortTime} from './ui.js';
import {itemActions} from './learning.js';

const line=(...xs)=>xs.filter(Boolean).map(e).join(' · ');
const name=x=>x.subject||x.name||x.batch||'Subject pending';
const pct=(n,d)=>d?Math.round(n*100/d):null;
const display=n=>n==null?'—':n+'%';
const average=rows=>pct(rows.reduce((s,x)=>s+x.score,0),rows.reduce((s,x)=>s+x.max_marks,0));
const track=(v,label)=>`<progress aria-label="${e(label)}" value="${v??0}" max="100"></progress>`;
const nav=(to,title,symbol)=>`<a href="#${to}">${icon(symbol,21)}<span>${e(title)}</span></a>`;
const symbol=s=>/math/i.test(s)?'grid':/chem/i.test(s)?'beaker':/physics|science/i.test(s)?'atom':'book';
// Decorative flight scene. Keep all student information in the accessible text alongside it.
const flight = `<svg class="flight" viewBox="0 0 720 260" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="hull" x2="1" y2=".3"><stop stop-color="#abcfff"/><stop offset=".27" stop-color="#fff"/><stop offset=".6" stop-color="#fffdf5"/><stop offset="1" stop-color="#89abfa"/></linearGradient>
    <linearGradient id="fin"><stop stop-color="#ffbb61"/><stop offset=".38" stop-color="#ff8054"/><stop offset="1" stop-color="#e63e58"/></linearGradient>
    <linearGradient id="moon" x2=".5" y2="1"><stop stop-color="#ffe5a4"/><stop offset=".45" stop-color="#ffb54a"/><stop offset="1" stop-color="#f26562"/></linearGradient>
    <linearGradient id="port" x1="0" x2=".8" y2="1"><stop stop-color="#112057"/><stop offset=".6" stop-color="#1959a5"/><stop offset="1" stop-color="#56e1ff"/></linearGradient>
    <linearGradient id="mist" x2="0" y2="1"><stop stop-color="#a3cfff"/><stop offset="1" stop-color="#656cda"/></linearGradient>
    <path id="glint" d="M0-10Q1-2 9 0Q1 1 0 10Q-1 1-9 0Q-1-2 0-10"/>
  </defs>
  <path d="M0 200Q60 62 195 104T490 97Q689-12 776 32" fill="none" stroke="#bdd5ff" stroke-dasharray="4 8" opacity=".58"/>
  <g fill="#fff9d5">
    <circle cx="160" cy="160" r="2"/><circle cx="315" cy="25" r="1.5"/><circle cx="370" cy="130" r="2"/><circle cx="608" cy="39" r="2"/><circle cx="571" cy="98" r="1.8"/><circle cx="262" cy="186" r="2"/><circle cx="220" cy="34" r="2"/><circle cx="681" cy="66" r="1.5"/><circle cx="410" cy="49" r="1.6"/><circle cx="529" cy="195" r="2"/>
    <g class="flight-stars"><use href="#glint" x="190" y="71"/><use href="#glint" x="335" y="166"/><use href="#glint" x="575" y="164"/><use href="#glint" x="664" y="33"/>
      <g fill="#ffd679"><use href="#glint" transform="translate(373 64) scale(1.45)"/><use href="#glint" transform="translate(610 110) scale(1.2)"/><use href="#glint" transform="translate(238 141) scale(.65)"/></g>
    </g>
  </g>
  <g transform="translate(286 89) rotate(-24)">
    <g class="flight-planet">
      <ellipse rx="66" ry="11" fill="none" stroke="#ffcb90" stroke-width="5"/>
      <circle r="36" fill="url(#moon)"/>
      <path d="M-31-18Q0-7 31-18Q6-27-31-18M-32 16Q-7 24 32 16Q7 33-32 16" fill="#ffeb99" opacity=".48"/>
      <path d="M-66 0A66 11 0 0 0 66 0" fill="none" stroke="#ffedc4" stroke-width="5"/>
    </g>
  </g>
  <circle cx="658" cy="159" r="21" fill="url(#mist)"/><path d="M642 146q29 5 32 26a21 21 0 0 1-32-26" fill="#5861d8" opacity=".65"/>
  <path fill="#4d69cc" d="M215 260q25-29 53-26q10-33 52-28q34-39 83-15q55-42 97 12q40-12 56 16q22-42 65-25q35-30 58-15q12-30 51-34v115Z"/>
  <path fill="url(#mist)" d="M100 260Q152 231 206 248Q241 224 294 231Q338 184 378 201Q420 171 454 203Q503 186 532 231Q557 217 581 230Q605 190 650 210Q675 176 721 190V260Z"/>
  <path fill="#d6efff" d="M239 260Q265 228 313 240Q315 208 358 211Q352 185 386 181L437 152L450 164L421 199Q458 200 461 224Q506 219 522 260Z"/>
  <path fill="#fffdf6" d="M332 260q-6-24 35-24q-15-23 19-26q-3-21 19-28l30-24l9 9l-37 44q35 1 34 23q42-3 46 26Z"/>
  <path d="M468 260Q496 233 544 250Q574 222 626 242Q648 209 691 223Q699 207 721 207V260Z" fill="#badcff"/>
  <circle class="flight-halo" cx="487" cy="113" r="97" fill="#8acaff" opacity=".09"/>
  <g transform="translate(487 113) rotate(42) scale(.94)">
    <g class="flight-rocket">
      <path d="M-16 64Q-25 89 0 129Q23 90 16 64" fill="#ff8040"/><path d="M-10 64Q-16 92 0 114Q15 90 10 64" fill="#ffd44e"/><path d="M-6 63L0 98L7 63" fill="#fff8c1"/>
      <path d="M-19 50L-22 70Q0 78 22 70L19 50Z" fill="#152f6e"/><path d="M-21 65Q0 72 21 65" stroke="#5782c5" stroke-width="4" fill="none"/>
      <path d="M-26 2Q-67 21-54 79L-19 48H19L54 79Q67 21 26 2" fill="url(#fin)"/>
      <path d="M0-98C-41-67-43 11-25 54Q0 63 25 54C43 11 41-67 0-98" fill="url(#hull)"/>
      <path d="M0-98Q-18-83-26-55Q0-45 26-55Q17-84 0-98M-28 45Q0 53 28 45L25 55Q0 63-25 55" fill="url(#fin)"/>
      <path d="M-26-44Q-32-26-31-7" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3"/>
      <circle cy="-15" r="23" fill="#aec4ec"/><circle cy="-17" r="22" fill="#284489"/><circle cy="-17" r="17" fill="url(#port)"/>
      <path d="M-12-16Q-12-27-2-29" stroke="#bafaff" fill="none" stroke-width="4" stroke-linecap="round"/>
      <path d="M0 18Q-14 37 0 84Q14 37 0 18" fill="url(#fin)"/>
    </g>
  </g>
</svg>`;

export function welcome(data,student){
  const streak=data.insights?.streak;
  return `<section class="hero portal-hero student-welcome"><div class="hero-copy">
    <span class="eyebrow"><i></i><span>${line(student.class_name,student.batches)||'Student portal'}</span></span>
    <h2>Welcome, <bdi>${e(student.name)}</bdi>!</h2>
    ${streak?`<p class="flight-streak">${icon('fire',18)} ${e(streak)}-day learning streak</p>`:'<p>What would you like to explore today?</p>'}
    <div class="flight-links"><a class="button" href="#my-classroom">My Classroom ${icon('arrow',17)}</a>
      ${button('Student ID card','family-id',{id:student.id})}</div></div>${flight}</section>`;
}

const sketches = {
  materials: `<g transform="rotate(-12 38 38)">
    <rect x="13" y="15" width="49" height="53" rx="6" fill="#5231ac"/>
    <rect x="16" y="51" width="45" height="14" rx="5" fill="#fff"/><path d="M22 60H60" stroke="#cbb2ff" stroke-width="2"/>
    <path d="M13 58V17Q13 10 20 10H62V54H20Q15 54 13 58" fill="#9665fa"/>
    <path d="M20 10V54" stroke="#7143da" stroke-width="4"/>
    <path d="M29 22H53M29 29H44" stroke="white" stroke-width="3.5" stroke-linecap="round"/><path d="M45 51H55V69L50 64L45 69" fill="#ffae43"/></g>`,
  homework: `<g transform="rotate(9 38 38)"><rect x="12" y="10" width="50" height="59" rx="7" fill="#138677"/>
    <rect x="12" y="8" width="50" height="57" rx="7" fill="#29bea8"/><rect x="17" y="13" width="40" height="47" rx="3" fill="white"/>
    <path d="M26 18V9H32A5 5 0 0 1 42 9H48V18" fill="#155064"/><path d="M35 10H39" stroke="white" stroke-width="3"/>
    <path d="M23 28L26 31L31 25M23 39L26 42L31 36M23 50L26 53L31 47" fill="none" stroke="#14af87" stroke-width="3"/>
    <path d="M35 29H51M35 40H50M35 51H44" stroke="#aac9da" stroke-width="3"/></g>
    <g transform="translate(66 27) rotate(35)"><rect x="-5" width="10" height="34" fill="#ffbe49"/><path d="M-5 34L0 44L5 34" fill="#8f4126"/><path d="M-5 5H5" stroke="#ef6b42" stroke-width="10"/></g>`,
  practice: `<circle cx="35" cy="42" r="29" fill="#cf4232"/><circle cx="35" cy="39" r="29" fill="#ff754e"/>
    <circle cx="35" cy="39" r="23" fill="white"/><circle cx="35" cy="39" r="17" fill="#ff754e"/><circle cx="35" cy="39" r="11" fill="white"/><circle cx="35" cy="39" r="5" fill="#ff754e"/>
    <path d="M35 39L62 12" stroke="#343965" stroke-width="4" stroke-linecap="round"/><path d="M54 20V10L65 0V11H76L65 22Z" fill="#ffac20"/>`,
  questions: `<path d="M49 26Q71 26 71 46Q71 56 64 61L66 71L52 65Q27 67 27 46Z" fill="#1e5ac2"/>
    <path d="M30 7C-1 7-4 37 12 48L9 60L25 53C61 58 67 7 30 7" fill="#448cff"/>
    <path d="M23 23C23 14 40 13 40 23C40 30 31 28 31 35" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/><circle cx="31" cy="43" r="3" fill="#fff"/>
    <path d="M59 4Q60 12 68 13Q60 14 59 22Q58 14 50 13Q58 12 59 4" fill="#ffbc38"/>`
};
function shortcuts(i){
  const due=i.pending.length+i.overdue.length;
  return `<nav aria-label="Study shortcuts" class="jy-quick">${[
    ['materials','Study notes','Read & review'],['homework','Assignments',due?due+' to do':'View work'],
    ['practice','Practice','Build skills'],['questions','Ask a teacher','Get help']
  ].map(([to,label,description])=>`<a href="#${to}"><span><strong>${label}</strong><small>${description} ${icon('arrow',14)}</small></span>
    <svg viewBox="0 0 76 76" aria-hidden="true">${sketches[to]}</svg></a>`).join('')}</nav>`;
}

function week(day,schedule){
  // Use calendar dates from the institute, independent of the browser's time zone.
  const days=Array.from({length:7},(_,n)=>{
    const date=new Date(day+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate()+n);
    const iso=date.toISOString().slice(0,10);
    const classes=schedule.filter(row=>row.date===iso&&row.status==='scheduled');
    const format=options=>date.toLocaleDateString('en-GB',{timeZone:'UTC',...options});
    return {classes,weekday:format({weekday:'short'}),date:date.getUTCDate(),label:format({weekday:'long',day:'numeric',month:'long'})};
  });
  return `<section class="jy-card week"><div class="jy-between"><h2>My week</h2><a href="#routine">Timetable ${icon('right',14)}</a></div>
    <div class="week-picker">${days.map(({classes,weekday,date,label},n)=>`<button type="button" data-weekday="${n}" aria-pressed="${n===0}" aria-controls="lessons-${n}"
      aria-label="${n?'':'Today, '}${label}, ${classes.length} scheduled" class="${classes.length?'has-class':''}">${n?weekday:'Today'}<strong>${date}</strong></button>`).join('')}</div>
    <div aria-live="polite">${days.map(({classes,label},n)=>`<div id="lessons-${n}" ${n?'hidden':''}><span class="sr-only">${label}</span>${classes.map(r=>
      `<button class="jy-row" type="button" data-action="desk-day" data-id="${e(r.date)}"><i>${icon('school',23)}</i><span><strong>${line(r.subject||r.batch,r.label)||'Class'}</strong>
      <small>${line(shortTime(r.starts)+' – '+shortTime(r.ends),r.room)}</small></span>${icon('right',17)}</button>`).join('')||
      `<a class="jy-row week-free" href="#discovery"><i>${icon('beaker',24)}</i><div><strong>No classes scheduled</strong><small>Try an experiment in Discovery Lab</small></div>${icon('right',17)}</a>`}</div>`).join('')}</div>
  </section>`;
}

export function bindWeek(){
  const picker=document.querySelector('.week-picker');
  if(!picker)return;
  picker.addEventListener('click',event=>{
    const day=event.target.closest('[data-weekday]');
    if(!day)return;
    for(const item of picker.children){
      item.setAttribute('aria-pressed',String(item===day));
      document.getElementById(item.getAttribute('aria-controls')).hidden=item!==day;
    }
  });
}

function subjectList(student,i){
  return `<section class="jy-card home-courses"><div class="jy-between"><h2>My subjects</h2><a href="#subjects">View all ${icon('right',14)}</a></div>
    ${student.courses.slice(0,4).map((x,j)=>{
      const value=i.batchesCovered[x.id];
      const detail=line(x.name!==name(x)&&x.name,x.teacher);
      return `<button type="button" class="jy-row jy-color-${j%5}" data-action="desk-course" data-id="${e(x.id)}">
        <i>${icon(symbol(name(x)),25)}</i><span><strong>${e(name(x))}</strong>
        <small>${detail||'Open subject'}</small>
        ${value==null?'':track(value,name(x)+' syllabus')}</span>
        ${value==null?'':`<b>${display(value)}</b>`}${icon('right',18)}</button>`;
    }).join('')||`<a class="jy-row" href="#books"><i>${icon('book',22)}</i><div><strong>Explore the library</strong><small>Your subjects will appear here once you’re enrolled.</small></div>${icon('right',17)}</a>`}
  </section>`;
}

export function journey(data,student){
  const i=data.insights;if(!i)return '';
  const current=i.material,p=i.courseProgress?.[current?.batch_id];
  const score=average(i.results);
  return `<div class="jy-overview">
    ${shortcuts(i)}
    <div class="jy-columns">${week(i.day,student.schedule)}${subjectList(student,i)}</div>
    ${current?`<section class="jy-card home-reading"><h2>Continue learning</h2>
      <div class="jy-row"><i>${icon('book',24)}</i><div><strong>${line(current.batch,current.title)}</strong>
        ${p?track(pct(p.complete,p.total),current.title)+'<small>'+p.complete+' of '+p.total+' materials completed</small>':''}</div>
        ${button('Resume','family-read',{id:current.id,symbol:'play'})}</div>
    </section>`:''}
    <section class="jy-card home-more"><div class="jy-between"><h2>Explore more</h2>
      <a href="#insight">${line(student.rate!=null&&display(student.rate)+' attendance',score!=null&&display(score)+' average','My progress')} ${icon('right',14)}</a></div>
      <div class="home-tools">${nav('live','Live classes','video')}${nav('recordings','Recordings','play')}${nav('discovery','Discovery Lab','beaker')}${nav('exams','Tests','attendance')}
        ${nav('recall','Flashcards','layers')}${button('AI Guru','desk-mentor',{symbol:'spark'})}${nav('scholar','Study planner','clock')}${nav('presence','Attendance','check')}</div>
    </section>
  </div>`;
}
function guides(x){
  return x.syllabuses.map(g=>`<div class="dc-actions course-syllabus"><strong>${line(g.subject,g.board,g.state_name)}</strong>
    ${button('Read syllabus','desk-syllabus',{id:g.publication_id,symbol:'book'})}
    <a class="dc-link" download href="/syllabus-file/${encodeURIComponent(g.publication_id)}/pdf">Download PDF</a></div>`).join('')||
    (x.programme?button('Read course syllabus','desk-programme',{id:x.id}):'<p>No syllabus published yet.</p>');
}
export async function readGuide({state,api,showDialog},id,programme){
  const data=state.data,child=data.children.find(x=>x.id===data.selectedId);
  const course=child.courses.find(x=>programme?x.id===id:x.syllabuses.some(g=>g.publication_id===id));
  if(!course)return;
  const g=course.syllabuses.find(x=>x.publication_id===id);
  const doc=await api('/api/my-syllabus/'+encodeURIComponent(id)+'?'+new URLSearchParams({child:child.id,programme:programme?'1':'0'}));
  if(state.data!==data)return;
  const base='/syllabus-file/'+encodeURIComponent(id);
  showDialog((g?.subject||name(course))+' syllabus',[course.class_name,course.session,g?.board].filter(Boolean).join(' · '),
    `<article class="jy-reader learning-prose" tabindex="0">${e(doc.content)}</article>`,{wide:true,footer:
    (programme?'':`<a class="button primary" href="${base}/pdf" download>Download PDF</a>${doc.format&&doc.format!=='pdf'?`<a class="button secondary" href="${base}/original" download>Original file</a>`:''}`)+button('Close','close')});
}
function completed(x,d){
  if(x.lesson)return ['present','late'].includes(x.attendance);
  if(x.kind==='material')return !!x.personal?.completed;
  if(x.kind==='assignment')return d.submissions.some(r=>r.item_id===x.id)||d.homeworkHistory.find(r=>r.item_id===x.id)?.state==='Excused';
  return d.attempts.some(r=>r.item_id===x.id&&r.submitted_at);
}
function chapterBanner(title,list){
  const illustration=`<svg aria-hidden="true" viewBox="0 0 290 128">
    <g stroke="currentColor" fill="none"><ellipse cx="151" cy="62" rx="116" ry="42" transform="rotate(-16,151,62)"/>
    <ellipse cx="151" cy="62" rx="106" ry="38" transform="rotate(24,151,62)"/></g>
    <circle cx="55" cy="63" r="5" fill="#ffdc92"/><circle cx="218" cy="97" r="4" fill="#a5ffed"/>
    <path d="M110 42q22-6 41 7 19-13 41-7v48q-20-6-41 6-21-12-41-6Z" stroke="#ffdf95" stroke-width="3" fill="#15284a"/>
    <path d="M151 50v45m-31-40 20 5m-20 6 20 5m22-11 20-5m-20 16 20-5" stroke="white" fill="none" stroke-width="2.5"/></svg>`;
  return `<div class="jy-banner"><div><small>${line(name(list[0]),list[0].teacher)}</small><strong>${e(title)}</strong></div>${illustration}</div>`;
}
function chapter(title,list,d,role){
  const done=list.filter(x=>completed(x,d)).length,value=pct(done,list.length);
  const image=list.flatMap(x=>x.files||[]).find(f=>f.format==='png');
  const links=list.map((r,i)=>{
    const checked=completed(r,d);
    const detail=r.lesson?line(r.date,r.starts+' – '+r.ends,r.teacher):line(r.topic,r.kind,r.minutes?r.minutes+' min':'');
    return `<details class="jy-lesson"><summary><i class="${checked?'jy-done':''}">${icon(checked?'check':'play',17)}</i><span>
      ${i+1}. ${e(r.title)}<small>${detail}</small></span>${icon('down',16)}</summary>
      <div class="jy-body"><p class="learning-prose">${e(r.lesson?r.notes||r.instructions:r.body)}</p>
      <div class="dc-actions">${r.lesson?(r.recording&&role==='student'?button('Recording','desk-play',{id:r.id}):'')+(r.worksheet?`<a class="dc-link" href="${e(r.worksheet)}" target="_blank" rel="noopener noreferrer">Worksheet</a>`:''):itemActions(r,d,role)}</div></div>
    </details>`;
  }).join('');
  const counts=[['lesson','lessons'],['material','materials'],['assignment','assignments'],['exam','tests']].map(([k,label])=>{
    const n=list.filter(x=>x.kind===k).length;
    return n?n+' '+(n===1?label.slice(0,-1):label):'';
  });
  return `<details class="jy-chapter"><summary><span>${e(title)}<small>${line(...counts)}</small></span>${display(value)} ${icon('down',18)}</summary>
    ${image?`<img class="jy-cover" loading="lazy" src="/api/chapter-image/${e(image.id)}" alt="Chapter material for ${e(title)}">`:chapterBanner(title,list)}
    <div class="jy-between"><span>Chapter progress</span><strong>${done} / ${list.length}</strong></div>${track(value,title)}<small>Based on recorded attendance, completed materials and submitted or excused work.</small>${links}</details>`;
}
export function subjectsView(d,c,role,batch,matches){
  const cards=c.courses.flatMap((x,j)=>{
    if(batch&&x.id!==batch)return [];
    const rows=d.schedule.filter(r=>r.status==='scheduled'&&r.batch_id===x.id&&(r.chapter||r.topic||r.notes||r.recording)).map(r=>({...r,lesson:true,kind:'lesson',title:r.topic||r.label||r.date}));
    const list=[...rows,...d.items.filter(r=>r.batch_id===x.id).reverse()];
    const groups=[...Map.groupBy(list,r=>r.chapter||'General coursework')].sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true}));
    const done=groups.filter(([,l])=>l.every(r=>completed(r,d))).length;
    const v=pct(done,groups.length);
    const filtered=groups.filter(([title,l])=>matches(x.subject,x.name,x.teacher,title,...l.flatMap(r=>[r.title,r.topic])));
    if(!filtered.length&&!matches(x.subject,x.name,x.teacher,...x.syllabuses.map(g=>g.subject)))return [];
    return [`<details class="jy-subject jy-color-${j%5}" id="jy-${e(x.id)}"><summary><i>${icon(symbol(name(x)),25)}</i>
      <div><strong>${e(name(x))}</strong><small>${line(x.name,x.teacher,x.session)}</small>
      ${groups.length?`<small>${done} of ${groups.length} chapter groups completed</small>${track(v,name(x))}`:'<small>Awaiting chapter materials</small>'}</div>
      <span>${display(v)}</span>${icon('right',18)}</summary>
      <div class="jy-body">${guides(x)}${filtered.map(([t,l])=>chapter(t,l,d,role)).join('')||'<p>No matching chapters.</p>'}</div></details>`];
  });
  return `<section class="jy-card"><h2>${line(c.class_name,c.session)}</h2>${cards.join('')||'<p>No matching enrolments.</p>'}</section>`;
}
export function libraryView(d,c,matches){
  const list=(d.books||[]).filter(x=>matches(x.kind,x.summary,x.title,x.body));
  return `<section class="jy-card"><h2>Syllabus library</h2>${c.courses.map(guides).join('')||'<p>No enrolments yet.</p>'}</section>
    <section class="jy-card"><h2>Free materials</h2>${list.map(x=>`<details class="jy-lesson"><summary>${icon('book',19)}<span>${e(x.title)}<small>${e(x.kind)}</small></span>${icon('down',16)}</summary>
    <div class="jy-body"><p>${e(x.summary)}</p><p class="learning-prose">${e(x.body)}</p>${x.file?`<a class="dc-link" href="/study-file/${encodeURIComponent(x.file)}" download>Download material</a>`:''}</div></details>`).join('')||'<p>No matching resources.</p>'}</section>`;
}
export function labView(){
  return `<section class="jy-card jy-lab" id="experiment"><label>Experiment<select id="experiment-name"></select></label>
    <h2 id="lab-title"></h2><p id="lab-objective"></p><div id="parameters"></div>
    <canvas width="650" height="225" aria-label="Calculated model"></canvas><output aria-live="polite"></output><p id="lab-model"></p>
    <h3>In everyday life</h3><p id="lab-application"></p><h3>Check your understanding</h3><p id="lab-task"></p>
    <details><summary>Check your reasoning</summary><p id="lab-answer"></p></details>
    <div class="dc-actions"><button type="button" class="button secondary" id="reset-lab">Reset</button>
    <button type="button" class="button secondary" id="fullscreen-lab">Fullscreen</button></div></section>`;
}

export function monthly(scores,d,rate){
  const month=date=>new Intl.DateTimeFormat('en-CA',{timeZone:d.zone,month:'2-digit',year:'numeric'}).format(new Date(date));
  const points=[...Map.groupBy(scores, r=>month(r.when))].slice(0,12).reverse().map(([m,list],j,a)=>({
    month:m,value:average(list),x:a.length===1?296:55+495*j/(a.length-1),y:175-1.5*average(list)
  }));
  const selected=new Set(scores.map(r=>r.id));
  const objective=d.attempts.filter(x=>x.accuracy&&selected.has(x.item_id)).map(x=>x.accuracy);
  const total=objective.reduce((s,x)=>s+x.total,0),right=objective.reduce((s,x)=>s+x.correct,0);
  const duration=d.plan?.periods.find(p=>p.period==='monthly')?.total;
  return `<section class="jy-insight"><div class="jy-between"><span>Average score<strong>${display(average(scores))}</strong></span>
    <span>Attendance<strong>${e(rate)}</strong></span>${duration!=null?`<span>Study this month<strong>${Math.floor(duration/60)}h ${duration%60}m</strong></span>`:''}</div>
    ${total?`<p>Objective accuracy · ${right} of ${total} correct (${display(pct(right,total))}) across released, closed papers.</p>`:''}<h3>Monthly performance</h3>
    ${points.length?`<svg role="img" aria-label="Monthly weighted average marks" viewBox="0 0 600 210">
    ${[0,25,50,75,100].map(n=>`<path d="M50 ${175-n*1.5}H570" stroke="currentColor" stroke-dasharray="4 4" opacity=".15"/><text x="0" y="${180-n*1.5}">${n}%</text>`).join('')}
    <polyline fill="none" stroke="#24b172" stroke-width="2.5" points="${points.map(p=>p.x+','+p.y).join(' ')}"/>
    ${points.map((p,i)=>`<g><circle cx="${p.x}" cy="${p.y}" r="5" fill="#24b172"><title>${p.month} · ${p.value}%</title></circle>
    <text x="${p.x}" y="${p.y-10}" text-anchor="middle">${p.value}%</text>
    ${points.length<8||i%2===0?`<text x="${p.x}" y="201" text-anchor="middle">${p.month}</text>`:''}</g>`).join('')}</svg>
    <small>${points.map(p=>p.month+' · '+p.value+'%').join(' / ')}</small>`:'<p>Published grades will appear here.</p>'}</section>`;
}
export function practiceView(d,items,role){
  const papers=items.filter(r=>r.kind==='exam'&&(!r.closes_at||r.closes_at<=d.serverTime)&&d.attempts.some(x=>x.item_id===r.id&&x.score!=null));
  return `<section class="jy-card"><h2>Interactive practice</h2><div class="dc-actions">
    ${[['maths','Harmonic curves'],['physics','Standing waves'],['chemistry','Molecular shapes'],['ai','Nearest neighbour'],['coding','Binary search']].map(([id,title])=>button(title,'desk-studio',{id})).join('')}</div></section>
    <section class="jy-card"><h2>Revise by chapter</h2>
    <p>Practise with released papers after the exam closes. Practice leaves official results unchanged.</p>
    ${papers.map(x=>`<div class="jy-row"><i>${icon('play',20)}</i><div><strong>${e(x.title)}</strong><small>${line(name(x),x.chapter,x.topic,x.difficulty)}</small></div>
      ${role==='student'?button('Practise','desk-practice',{id:x.id}):''}</div>`).join('')||'<p>No released papers for this selection.</p>'}
    <div class="dc-actions">${nav('exams','Examination Centre','attendance')}${role==='student'?nav('recall','Flashcards','layers'):''}</div></section>`;
}
export async function practice({api,state,showDialog,notice},id){
  const item=state.data.items.find(r=>r.id===id),paper=await api('/api/exam-paper/'+encodeURIComponent(id));
  const list=paper.questions.toSorted((a,b)=>a.earned/a.marks-b.earned/b.marks);
  let index=0;
  function show(){
    const q=list[index],title=item.title+' · '+(index+1)+' / '+list.length;
    const correct=q.type==='written'?q.explanation||paper.feedback||'Compare your answer with your notes.':
      !q.options?String(q.correct):Array.isArray(q.correct)?q.correct.map((n,j)=>(q.left?q.left[j]+' → ':'')+q.options[n]).join(', '):q.options[q.correct];
    const answer=q.left?q.left.map((x,i)=>field(x,'pair'+i,{rows:q.options.map((o,j)=>[j,o]),placeholder:'Choose'})).join(''):
      q.options?field('Your response','answer',{rows:q.options.map((o,j)=>[j,o]),placeholder:q.type==='multiple'?undefined:'Choose',multiple:q.type==='multiple'}):
      field('Your response','answer',{type:q.type==='number'?'number':'textarea',step:'any'});
    const key=crypto.randomUUID();
    showDialog(title,'Lowest-scoring questions first',`<p>${e(q.prompt)}</p>${q.diagram?'<pre class="paper-figure">'+e(q.diagram)+'</pre>':''}${answer}`,
      {label:'Check answer',submit:async (b,form)=>{
        const selected=q.left?q.left.map((_,j)=>+b['pair'+j]):new FormData(form).getAll('answer').map(Number);
        const right=q.type==='written'?null:q.type==='blank'?b.answer.trim().toLowerCase()===correct.toLowerCase():
          q.type==='number'?Math.abs(Number(b.answer)-q.correct)<=q.tolerance:
          q.type==='multiple'?selected.length===q.correct.length&&selected.every(n=>q.correct.includes(n)):
          q.left?selected.every((n,i)=>n===q.correct[i]):selected[0]===q.correct;
        return ()=>showDialog(title,right==null?'Self-review':right?'Correct':'Review this concept',
          `<p>${e(correct)}</p>${q.type!=='written'&&q.explanation?'<p>'+e(q.explanation)+'</p>':''}`+field('Add to Aptilore Recall','recall',{type:'checkbox'}),
          {label:index+1<list.length?'Next question':'Finish',submit:async v=>{
            if(v.recall){
              await api('/api/study','POST',{action:'card',id:key,subject:name(item),prompt:q.prompt.slice(0,1000),answer:correct.slice(0,3000)});
              notice('Saved to Recall.');
            }
            if(++index<list.length)return show;
          }});
      }});
  }
  show();
}
