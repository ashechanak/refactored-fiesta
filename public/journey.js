import {button,esc as e,icon,field} from './ui.js';
import {itemActions} from './learning.js';

const line=(...xs)=>xs.filter(Boolean).map(e).join(' · ');
const name=x=>x.subject||x.name||x.batch||'Subject pending';
const pct=(n,d)=>d?Math.round(n*100/d):null;
const display=n=>n==null?'—':n+'%';
const average=rows=>pct(rows.reduce((s,x)=>s+x.score,0),rows.reduce((s,x)=>s+x.max_marks,0));
const track=(v,label)=>`<progress aria-label="${e(label)}" value="${v??0}" max="100"></progress>`;
const nav=(to,title,symbol)=>`<a href="#${to}">${icon(symbol,21)}<span>${e(title)}</span></a>`;
const symbol=s=>/math/i.test(s)?'grid':/chem/i.test(s)?'beaker':/physics|science/i.test(s)?'atom':'book';
const stats=rows=>`<div class="jy-stats">${rows.map(([page,label,value,symbol,color])=>
  `<a class="jy-${color}" href="#${page}">${icon(symbol,21)}<span>${e(label)}</span><strong>${e(value)}</strong></a>`).join('')}</div>`;

export function journey(data,student){
  const i=data.insights;if(!i)return '';
  const coverage=Object.values(i.batchesCovered),progress=i.courseProgress||{};
  const covered=coverage.length?Math.round(coverage.reduce((a,b)=>a+b,0)/coverage.length):null;
  const coming=student.schedule.filter(r=>r.status==='scheduled'&&i.next&&(r.date+r.starts>=i.next.date+i.next.starts)).slice(0,3);
  const current=i.material,p=progress[current?.batch_id];
  const courses=student.courses.map((x,j)=>{
    const value=i.batchesCovered[x.id];
    return `<a class="jy-row jy-color-${j%5}" href="#subjects"><div><div class="jy-between"><strong>${e(name(x))}</strong>
      <span>${value==null?'Coverage pending':display(value)}</span></div>${value!=null?track(value,name(x)):''}</div></a>`;
  }).join('');
  return `<div class="jy-overview">
    ${stats([['subjects','Enrolled subjects',new Set(student.courses.map(name)).size,'book','blue'],
      ['presence','Attendance',display(student.rate),'check','green'],['subjects','Syllabus progress',display(covered),'layers','gold'],
      ['insight','Average test score',display(average(i.results)),'report','violet']])}
    <div class="jy-between jy-short"><button type="button" data-action="desk-search" class="jy-search">${icon('search',17)} Search</button><small>Local time <time data-clock></time></small><a href="#my-classroom">${icon('school',18)} My Classroom</a><a href="#homework">${i.pending.length+i.overdue.length} pending assignments ${icon('right',16)}</a></div>
    <div class="jy-columns"><section class="jy-card"><div class="jy-between"><h2>Upcoming classes</h2><a href="#routine">Timetable</a></div>
      ${coming.map(r=>`<a class="jy-row" href="#my-classroom"><i>${icon('video',20)}</i><div><strong>${line(name(r),r.label)}</strong>
       <small>${r.date===i.day?'Today':e(r.date)} · ${line(r.starts)} – ${e(r.ends)} · ${e(r.batch)}</small></div>${icon('right',16)}</a>`).join('')||'<p>No upcoming classes scheduled.</p>'}
    </section><section class="jy-card"><div class="jy-between"><h2>My learning progress</h2><a href="#subjects">Subjects</a></div>${courses||'<p>Your subjects will appear after enrolment.</p>'}</section></div>
    <section class="jy-card"><h2>Continue learning</h2>
      ${current?`<div class="jy-row"><i>${icon('book',24)}</i><div><strong>${line(current.batch,current.title)}</strong>
        ${p?track(pct(p.complete,p.total),current.title)+'<small>'+p.complete+' of '+p.total+' materials completed</small>':''}</div>
        ${button('Resume','family-read',{id:current.id,symbol:'play'})}</div>`:`<a href="#materials" class="jy-row"><i>${icon('book',22)}</i><div>Open your study materials<small>Return here to resume your most recent reading.</small></div>${icon('right',18)}</a>`}
    </section>
    <section class="jy-card"><h2>Quick access</h2><div class="jy-quick">
    ${nav('live','Live classes','video')}${nav('recordings','Recordings','play')}${nav('materials','Study notes','book')}${nav('exams','Tests','attendance')}
    ${nav('routine','Timetable','calendar')}${nav('questions','Ask teacher','chat')}${button('AI Guru','desk-mentor',{symbol:'spark'})}${nav('insight','Progress','report')}</div></section>
    <details class="jy-card"><summary>Learning tools</summary><div class="jy-tools">
    ${[['passport','AI Guru','Ask your configured tutor for guidance','spark'],['discovery','Discovery Lab','Experiment with interactive models','beaker'],
      ['insight','Insight','Track scores and find topics to revisit','report'],['recall','Recall','Review your private flashcards','layers'],['scholar','Scholar','Plan and track your study time','clock']]
      .map(([to,label,copy,s])=>`<a class="jy-row" href="#${to}"><i>${icon(s,26)}</i><div><strong>Aptilore ${label}</strong><small>${copy}</small></div>${icon('right',17)}</a>`).join('')}</div></details>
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
