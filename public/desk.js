import {esc as e,icon,dt,button,field,options,heroArt,table} from './ui.js';
import {bindWeek,subjectsView,labView,libraryView,practiceView,monthly,readGuide,practice} from './journey.js';
import {itemActions,fileLinks} from './learning.js';
import {portrait} from './academics.js';

export const deskPages=[
  ['my-classroom','My Classroom','school',null],
  ['subjects','My Subjects','layers','Academic'],['live','Live Classes','clock','Academic'],
  ['recordings','Recorded Classes','report','Academic'],['routine','Class Timetable','calendar','Academic'],
  ['books','Digital Library','book','Academic'],['discovery','Discovery Lab','beaker','Academic'],
  ['materials','Study Materials','layers','Academic'],['homework','Assignments','attendance','Academic'],
  ['practice','Practice Zone','play','Assessment'],['exams','Examination Centre','school','Assessment'],['insight','Academic Performance','report','Assessment'],
  ['presence','Attendance','attendance','Assessment'],['scholar','Aptilore Scholar','calendar','Innovation'],
].map(([id,title,symbol,group])=>[id,title,symbol,id==='scholar'?'student':'parent student',group]);
export const isDesk=page=>deskPages.some(r=>r[0]===page);
export function sideExtras(group){
  const entries={
    Academic:[],
    Assessment:[],
    Innovation:[['desk-mentor','AI Guru','spark']],
    Institute:[['#notices','Announcements','bell'],['desk-registration','My Registration','admissions'],
      ['desk-fees','Fees & Payments','wallet'],['desk-id','Student ID Card','school'],['my-profile','My Profile','users'],['reg-personal','Account Settings','settings']]
  };
  return entries[group].map(([target,title,symbol])=>{
    const content=icon(symbol,17)+e(title);
    return /^[#/]/.test(target)?`<a class="nav-link" href="${target}">${content}</a>`:`<button class="nav-link" type="button" data-action="${target}">${content}</button>`;
  }).join('');
}

let expandedSubject='',expandedChapter='';
let assignedFrom='',assignedUntil='',anchor='',mode='week',batch='',search='',filter='',from='',until='',collapsed=false,jump='',generation=0;
let pulse,refresh,syncing=false,listeners;
export function stopSync(){
  generation++;clearInterval(pulse);clearInterval(refresh);listeners?.abort();
}
export function reset(){
  stopSync();
  expandedSubject=expandedChapter=assignedFrom=assignedUntil=anchor=batch=search=filter=from=until=jump='';mode='week';collapsed=false;
}
const plus=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const monday=day=>plus(day,-((new Date(day+'T00:00Z').getUTCDay()+6)%7));
const fmt=day=>day?.slice(0,10).split('-').reverse().join('/');
function span(day,period=mode,startMonth=4){
  if(period==='day')return [day,day];
  if(period==='week')return [monday(day),plus(monday(day),6)];
  const y=+day.slice(0,4),m=+day.slice(5,7);
  if(period==='month')return [day.slice(0,7)+'-01',new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)];
  const yr=y-Number(m<startMonth),suffix='-'+String(startMonth).padStart(2,'0')+'-01';
  return [yr+suffix,plus((yr+1)+suffix,-1)];
}
function query(state){
  const [start,end]=span(anchor||state.session.today,mode,state.session.institute.session_start);
  return new URLSearchParams({start,end,child:state.childId||'',batch});
}
export const path=state=>'/api/desk?'+query(state)+(state.page==='books'?'&library=1':'');
const select=(name,values,current,hint)=>`<label><span class="sr-only">${e(hint)}</span><select data-desk="${name}">${options(values,current,hint)}</select></label>`;
const line=(...values)=>values.filter(Boolean).map(e).join(' · ');
const msg=text=>`<p class="dc-empty">${e(text)}</p>`;
const link=(href,title)=>href?`<a class="dc-link" target="_blank" rel="noopener noreferrer" href="${e(href)}">${e(title)}${icon('upRight',14)}</a>`:'';
const nav=(href,title)=>`<a class="dc-link" href="#${href}">${e(title)}${icon('arrow',15)}</a>`;
const idx=id=>[...String(id)].reduce((a,x)=>a+x.charCodeAt(0),0)%5;
const subject=r=>r.subject||r.batch||'Class';
const chip=(text,type='')=>`<span class="dc-chip ${type}">${e(text)}</span>`;
const time=(v,zone)=>v?new Date(v).toLocaleString('en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'';
function local(now,zone) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
  return [parts.year+'-'+parts.month+'-'+parts.day,parts.hour+':'+parts.minute+':'+parts.second];
}
const classTime=(r,end=false)=>Date.parse(r.date+'T'+(end?r.ends:r.starts)+':00Z');
const clock=(date,t)=>Date.parse(date+'T'+t+'Z');
const timer=(ms,local=false)=>`<time data-due="${ms}" ${local?'data-local':''}></time>`;
function duration(ms){
  const n=Math.max(0,Math.ceil(ms/1000));
  return (n>=86400?Math.floor(n/86400)+'d ':'')+[Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');
}
function phase(r,now){
  if(r.status==='cancelled')return 'Cancelled';
  if(r.conducted)return 'Completed';
  if(now>=classTime(r,true))return 'Ended';
  if(now>=classTime(r))return 'Ongoing';
  if(classTime(r)-now<=900000)return 'Starting soon';
  return r.moved?'Rescheduled':'Scheduled';
}
function section(id,title,symbol,inner,aside='',open=true){
  return `<details class="dc-box" id="dc-${id}" ${open?'open':''}><summary>${icon(symbol,19)}<span>${e(title)}</span>${aside}${icon('down',16)}</summary><div class="dc-inside">${inner}</div></details>`;
}
function metric(symbol,name,value,href){
  return `<a class="dc-metric" href="#${href}">${icon(symbol,21)}<span>${e(name)}<strong>${e(value)}</strong></span>${icon('right',14)}</a>`;
}
function rate(rows){
  const marked=rows.filter(x=>x.status!=='excused');
  return marked.length?Math.round(100*marked.filter(x=>['present','late'].includes(x.status)).length/marked.length)+'%':'—';
}
function overall(rows,field){
  const graded=rows.filter(r=>r[field]!=null);
  return graded.length?Math.round(100*graded.reduce((n,r)=>n+r[field],0)/graded.reduce((n,r)=>n+r.max_marks,0))+'%':'—';
}
export function overviewStrip(d,c){
  if(!d.insights)return '';
  const {pending,overdue,exams,day,results=[],batchesCovered={},streak}=d.insights;
  const all=Object.values(batchesCovered);
  const coverage=all.length?Math.round(all.reduce((x,y)=>x+y,0)/all.length)+'%':'—';
  const now=clock(...local(new Date(),d.insights.zone)),next=c.schedule.find(x=>x.status==='scheduled'&&classTime(x)>now);
  const coming=exams.filter(x=>x.opens_at&&Date.parse(x.opens_at)>Date.now());
  return `<div class="dc-overview"><div class="dc-flex"><a class="dc-link" href="#my-classroom">${icon('school',19)} My Classroom ${icon('arrow',16)}</a><span>${dt(day,{weekday:'long'})} · ${fmt(day)} · <time data-clock></time></span></div>
  <div class="dc-metrics">${metric('calendar','Classes today',c.schedule.filter(x=>x.date===day&&x.status==='scheduled').length,'my-classroom')}
  ${metric('attendance','Homework due',pending.length,'homework')}${metric('clock','Overdue this week',overdue.length,'homework')}${metric('school','Exams this week',exams.length,'exams')}</div>
    ${next?`<div class="dc-next">${icon('clock',16)}<strong>Next class</strong> ${line(subject(next),fmt(next.date),next.starts)} ${timer(classTime(next),true)}</div>`:''}
    <details class="dc-box"><summary>${icon('report',18)}Academic overview ${icon('down',15)}</summary><div class="dc-inside">
      <div class="dc-flex">${nav('insight','Exam average · '+overall(results,'score'))}${nav('scholar','Goal streak · '+streak+' days')}${nav('subjects','Syllabus · '+coverage)}</div>
      <small>Average of the latest coverage reports for ${all.length} active batches. Exam averages use total marks earned out of marks available.</small>
      ${c.courses.map(x=>`<p>${line(x.subject,x.teacher,batchesCovered[x.id]!=null?batchesCovered[x.id]+'% covered':'Coverage pending')}</p>`).join('')}
      ${results.slice(0,3).map(r=>`<p>${line(r.title,r.score+' / '+r.max_marks)}</p>`).join('')}
      ${coming.map(r=>`<p>${e(r.title)} · starts in ${timer(Date.parse(r.opens_at))}</p>`).join('')}
    </div></details></div>`;
}
function classCard(r,d,now){
  const status=phase(r,now),off=r.status==='cancelled';
  const refs=d.items.filter(x=>x.kind==='material'&&x.batch_id===r.batch_id);
  const details=line(r.chapter,r.topic||r.label);
  return `<article class="dc-session tint-${idx(r.batch_id)}"><div class="dc-flex"><strong>${e(r.starts)} – ${e(r.ends)}</strong>${chip(status,status==='Ongoing'?'positive':off?'negative':'')}</div>
  <h3>${e(subject(r))}</h3>${details?'<p>'+details+'</p>':''}
  <small>${line(r.teacher||(r.substitute?'Substitute pending':'Teacher pending'),r.substitute?'Substitute':'',r.batch)}</small>
  <small>${line((classTime(r,true)-classTime(r))/60000+' min',r.kind!=='Regular'&&r.kind,r.mode||(r.room?'Offline':''),r.room)}</small>
  ${off?'':`<div class="dc-actions">${!['Completed','Ended'].includes(status)&&r.mode!=='Offline'?link(r.meeting,'Join class'):''}${link(r.recording,'Recording') }${link(r.worksheet,'Notes') }${refs.length?button('Materials ('+refs.length+')','desk-materials',{id:r.batch_id}):''}</div>${r.instructions?'<small>'+e(r.instructions)+'</small>':''}`}</article>`;
}
function calendar(state,d,c,print=false){
  const [start,end]=span(anchor||d.day,mode,state.session.institute.session_start);
  const rows=(d.calendar||d.schedule).filter(r=>(!batch||batch===r.batch_id)&&matches(r.subject,r.teacher,r.label,r.topic,r.batch,r.chapter,r.room,r.date));
  const dates=new Map();
  const add=(day,html)=>{if(day>=start&&day<=end)dates.set(day,(dates.get(day)||'')+html);};
  for(const r of rows)add(r.date,`<div class="dc-period tint-${idx(r.batch_id)}"><b>${e(r.starts)} – ${e(r.ends)}</b><div><strong>${e(subject(r))}</strong>
    ${r.status==='cancelled'?chip('Cancelled','negative'):r.moved?chip('Rescheduled'):''}
    <small>${line(r.chapter,r.topic||r.label,r.teacher,r.substitute?'Substitute':'',r.room,r.mode,r.kind!=='Regular'&&r.kind,(classTime(r,true)-classTime(r))/60000+' min')}</small></div></div>`);
  for(const r of d.events)add(r.day,chip(r.kind+' · '+r.title));
  for(const r of d.items.filter(i=>i.kind==='exam'&&i.opens_at&&(!batch||batch===i.batch_id)&&matches(i.title,i.batch,i.teacher,i.subject,i.topic))){
    const [day,t]=local(new Date(r.opens_at),d.zone);
    add(day,chip('Exam · '+t.slice(0,5)+' · '+r.title));
  }
  if(mode!=='year')for(let day=start;day<=end;day=plus(day,1))if(!dates.has(day))dates.set(day,msg('No classes'));
  const list=[...dates.keys()].sort().map(day=>`<div class="dc-day ${day===d.day?'dc-today':''}"><div><b>${dt(day,{weekday:'short'})}</b><span>${dt(day,{day:'numeric',month:'short'})}</span></div><div>${dates.get(day)}</div></div>`).join('');
  if(print)return `<h2>${line(c.name,'Class timetable',fmt(start),fmt(end))}</h2>${list}`;
  const params=query(state);params.set('child',c.id);
  return section('routine',mode==='week'?'Weekly routine':'Class timetable','calendar',`<div class="dc-flex dc-tools">
    <label><span class="sr-only">Routine view</span><select data-desk="mode">${options([['day','Day'],['week','Week'],['month','Month'],['year','Academic year']],mode)}</select></label>
    <input type="date" aria-label="Routine date" data-desk="date" min="1901-01-01" max="9998-12-31" value="${anchor||d.day}">
    ${button('Today','desk-today')}</div>
    <div class="dc-flex dc-range">${button('','desk-prev',{symbol:'left',title:'Previous period'})}<strong>${fmt(start)} – ${fmt(end)}</strong>${button('','desk-next',{symbol:'right',title:'Next period'})}</div>
    ${list||msg('No entries for this period.')}<div class="dc-actions">${button('Print / PDF','desk-print',{symbol:'print'})}<a class="dc-link" href="/api/desk.ics?${e(params)}">Classes · ICS ${icon('download',15)}</a></div>`);
}
function homeworkState(r,d){
  const last=d.homeworkHistory.find(x=>x.item_id===r.id);
  if(['Excused','Returned for correction'].includes(last?.state))return last.state;
  const sub=d.submissions.find(x=>x.item_id===r.id);
  return sub?sub.marks!=null?'Evaluated':sub.submitted_at>r.due_at?'Submitted late':'Submitted':
    r.due_at<=d.serverTime?'Overdue':d.drafts.some(x=>x.item_id===r.id)?'Draft':'Pending';
}
function homework(d,items,role,c){
  const rows=items.filter(x=>x.kind==='assignment').filter(x=>{
    const day=local(new Date(x.due_at),d.zone)[0];
    const assigned=local(new Date(x.created_at),d.zone)[0];
    return (!assignedFrom||assigned>=assignedFrom)&&(!assignedUntil||assigned<=assignedUntil)&&(!filter||filter===homeworkState(x,d))&&(!from||day>=from)&&(!until||day<=until);
  }).sort((a,b)=>a.due_at.localeCompare(b.due_at));
  const grouped=Map.groupBy(rows,r=>r.batch_id);
  const entries=[...grouped.values()].map(list=>`<h3 class="dc-subject tint-${idx(list[0].batch_id)}">${e(subject(list[0]))} <small>${e(list[0].batch)}</small></h3>`+list.map(r=>{
    const sub=d.submissions.find(x=>x.item_id===r.id),status=homeworkState(r,d),left=Date.parse(r.due_at)-Date.parse(d.serverTime);
    return `<article class="dc-entry"><div class="dc-flex"><strong>${e(r.title)}</strong>${chip(status,status==='Overdue'?'negative':sub?'positive':'')}</div>
      <small>${line(r.teacher,r.chapter,r.topic)}</small>
      <div class="dc-due ${!sub&&left<86400000?'warn':''}">${icon('clock',14)} Due ${time(r.due_at,d.zone)} ${!sub&&left>0?' · '+timer(Date.parse(r.due_at))+' left':''}</div>
      <details><summary>Instructions &amp; feedback</summary><p>${line(c.class_name,'Assigned '+time(r.created_at,d.zone),r.max_marks+' marks',r.late?'Late work accepted':'')}</p>
      <p class="learning-prose">${e(r.body)}</p>${link(r.reference,'Worksheet')}${fileLinks(r)}
      ${sub?`<p>Submitted ${time(sub.submitted_at,d.zone)}</p><p class="learning-prose">${e(sub.body)}</p><strong>${sub.marks==null?'Awaiting review':sub.marks+' / '+r.max_marks}</strong><p>${e(sub.feedback)}</p>${fileLinks(sub)}`:''}</details>
      ${d.homeworkHistory.some(h=>h.item_id===r.id)?`<details><summary>Activity history</summary>${d.homeworkHistory.filter(h=>h.item_id===r.id).map(h=>`<p>${line(time(h.recorded_at,d.zone),h.state,h.marks!=null?h.marks+' / '+r.max_marks:'',h.message)}</p>`).join('')}</details>`:''}
      <div class="dc-actions">${itemActions(r,d,role)}</div></article>`;
  }).join('')).join('');
  return section('homework','Homework diary','attendance',`<div class="dc-tools dc-flex">${select('filter',['Pending','Draft','Overdue','Submitted','Submitted late','Evaluated','Excused','Returned for correction'],filter,'All statuses')}
    <details><summary>Assigned dates</summary><div class="dc-actions"><label>From <input type="date" data-desk="assignedFrom" value="${assignedFrom}"></label><label>To <input type="date" data-desk="assignedUntil" value="${assignedUntil}"></label></div></details>
    <details><summary>Due dates</summary><div class="dc-actions"><label>From <input type="date" data-desk="from" value="${from}"></label><label>To <input type="date" data-desk="until" value="${until}"></label></div></details></div>
    ${entries||msg('No homework matches this selection.') }`,chip(rows.length));
}

function attendance(d,marks,rows){
  const today=rows.filter(r=>r.date===d.day&&r.status==='scheduled');
  const summary=rows=>line(rate(rows),rows.filter(m=>['present','late'].includes(m.status)).length+' attended',rows.filter(m=>m.status==='absent').length+' absent',rows.filter(m=>m.status==='late').length+' late',rows.filter(m=>m.status==='excused').length+' excused');
  return section('attendance','Attendance','attendance',
    (today.map(x=>`<p>${e(subject(x))} · ${e(x.attendance||'Not yet recorded')}</p>`).join('')||msg('No scheduled classes today.'))+
    (marks.length?`<p>This week · ${summary(marks.filter(r=>r.date>=monday(d.day)&&r.date<=d.day))}</p>
    <p>This month · ${summary(marks.filter(r=>r.date.startsWith(d.day.slice(0,7))))}</p>
    <p>All records · ${summary(marks)}</p>
    ${[...Map.groupBy(marks,r=>subject(r))].map(([title,group])=>`<div class="dc-flex"><b>${e(title)}</b>${chip(rate(group))}</div>`).join('')}
    <details><summary>View history</summary>${table(['Date','Subject','Attendance'],marks.map(r=>[fmt(r.date),e(subject(r)),e(r.status)]))}</details>`:msg('Your teacher has not recorded attendance yet.'))+
    '<small>Present and late count as attended. Excused, unmarked and cancelled classes are excluded.</small>',chip(rate(marks)));
}
function exams(d,items,role){
  const list=items.filter(x=>x.kind==='exam').sort((x,y)=>(x.opens_at||'').localeCompare(y.opens_at||''));
  return section('exams','Upcoming examinations','school',list.map(r=>{
    const attempt=d.attempts.find(x=>x.item_id===r.id);
    const status=attempt?.submitted_at?(attempt.score==null?'Awaiting assessment':'Result available'):r.opens_at>d.serverTime?'Scheduled':r.closes_at&&r.closes_at<=d.serverTime?'Closed':attempt?'In progress':'Open';
    return `<article class="dc-entry"><div class="dc-flex"><strong>${e(r.title)}</strong>${chip(status)}</div>
    <small>${line(subject(r),r.chapter,r.topic,r.minutes+' min',r.max_marks+' marks',r.mode||'Online',r.category,r.difficulty,r.location)}</small>
    ${r.report_at?'<p>Report by '+time(r.report_at,d.zone)+'</p>':''}${r.syllabus?'<p>Syllabus · '+e(r.syllabus)+'</p>':''}
    ${r.opens_at?`<p>${time(r.opens_at,d.zone)} – ${time(r.closes_at,d.zone)}</p>`:''}
    ${status==='Scheduled'?timer(Date.parse(r.opens_at)):''}<p>${e(r.body)}</p>
    ${attempt?.score!=null?chip(attempt.score+' / '+attempt.max_marks,'positive'):''}<div class="dc-actions">${itemActions(r,d,role)}</div></article>`;
  }).join('')||msg('No examinations published for your batches.'));
}
function scoreHistory(scores,zone){
  if(!scores.length)return '';
  const pct=r=>Math.round(100*r.score/r.max_marks);
  const recent=scores.slice(0,12).reverse();
  const dots=recent.map((r,i)=>[24+i*492/Math.max(1,recent.length-1),126-pct(r)]);
  const chart=recent.length<2?'':`<figure class="dc-trend"><figcaption>Progress across the last ${recent.length} assessments</figcaption>
    <svg viewBox="0 0 540 159" aria-label="Percentage scores from oldest to newest. Exact values appear below." role="img">
      <path d="M12 26H528 M12 76H528 M12 126H528" stroke="currentColor" opacity=".18"/>
      <polyline points="${dots.map(p=>p.join(',')).join(' ')}" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
      ${dots.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="5" fill="currentColor"><title>${line(recent[i].title,pct(recent[i])+'%',time(recent[i].when,zone))}</title></circle>
      <text x="${x}" y="${y-10}" text-anchor="middle" fill="currentColor" font-size="12">${pct(recent[i])}%</text>`).join('')}
    </svg><small>Oldest to newest by submission time. Each point is the percentage earned on one assessment.</small></figure>`;
  const chapters=[...Map.groupBy(scores.filter(r=>r.chapter||r.topic),r=>[subject(r),r.chapter,r.topic].filter(Boolean).join(' · '))]
    .map(([topic,list])=>({topic,list,score:parseInt(overall(list,'score'))})).sort((a,b)=>a.score-b.score);
  return chart+(chapters.length?`<h3>Topic review</h3>
    ${chapters.map(({topic,list,score})=>`<details class="dc-topic"><summary>${e(topic)} · ${score}%</summary>
      ${list.map(r=>`<p>${line(r.title,r.score+' / '+r.max_marks)}</p>`).join('')}</details>`).join('')}
    ${chapters[0].score<100?`<p>Suggested revision · ${e(chapters[0].topic)}</p><small>Based on the lowest weighted percentage in this selection. Topic rankings reflect only recorded assessments.</small>`:''}`:'' );
}
function report(d,items,marks,c){
  const scores=items.flatMap(r=>{
    const sub=d.submissions.find(x=>x.item_id===r.id),exam=d.attempts.find(x=>x.item_id===r.id);
    const score=sub?.marks??exam?.score;
    return score==null?[]:[{...r,score,when:(sub||exam).submitted_at}];
  }).sort((x,y)=>y.when.localeCompare(x.when));
  const breakdown=[...Map.groupBy(scores,subject)].map(([name,group])=>`<div class="dc-insight"><strong>${e(name)}</strong><progress max="100" value="${parseInt(overall(group,'score'))}"></progress><b>${overall(group,'score')}</b></div>`).join('');
  const covered=c.courses.map(course=>{
    const lesson=d.schedule.findLast(r=>r.batch_id===course.id&&r.coverage!=null);
    return `<div class="dc-flex"><span>${e(course.subject||course.name)}</span><strong>${lesson?lesson.coverage+'%':'Not reported'}</strong></div>`;
  }).join('');
  return `<h2>Aptilore Insight</h2>${monthly(scores,d,rate(marks))}<p>${line(c.name,c.number,c.class_name,c.session)}</p>
    <p>Attendance · ${rate(marks)} &nbsp; Exams · ${overall(scores.filter(x=>x.kind==='exam'),'score')} &nbsp; Assignments · ${overall(scores.filter(x=>x.kind==='assignment'),'score')}</p>
    <small>Scores use total earned marks divided by total possible marks across graded activities in this selection.</small>${breakdown}${scoreHistory(scores,d.zone)}
    ${table(['Submitted','Subject','Activity','Score'],scores.map(r=>[time(r.when,d.zone),e(subject(r)),e(r.title),r.score+' / '+r.max_marks]),'No published scores yet.')}
    <h3>Teacher-reported syllabus coverage</h3>${covered||msg('No active batches.')}
    ${d.personal?`<h3>My completed study materials</h3>${[...Map.groupBy(items.filter(r=>r.kind==='material'),subject)].map(([name,list])=>`<p>${e(name)} · ${list.filter(x=>x.personal?.completed).length} of ${list.length} marked complete</p>`).join('')||msg('No assigned materials.') }`:''}
    <p>Coverage uses each teacher’s latest report in the past 180 days.</p>`;
}
const matches=(...parts)=>!search||parts.join(' ').toLowerCase().includes(search.toLowerCase());
function visible(d){
  const fits=r=>(!batch||r.batch_id===batch)&&matches(r.subject,r.teacher,r.batch,r.chapter,r.topic,r.title,r.body,r.notes,r.label,r.room,r.date,r.created_at);
  return {items:d.items.filter(fits),rows:d.schedule.filter(fits),marks:d.marks.filter(r=>!batch||r.batch_id===batch)};
}
function contents(state,d,c){
  const {page}=state,role=state.session.user.role;
  const {items,rows,marks}=visible(d),now=clock(...local(new Date(d.serverTime),d.zone));
  const today=rows.filter(x=>x.date===d.day),active=rows.filter(x=>x.status==='scheduled'&&!x.conducted);
  const next=active.find(x=>classTime(x)>now);

  const diary=(recordings=false)=>section('diary',recordings?'Recorded classes':'Recent class diary','report',rows.filter(x=>recordings?x.recording:x.conducted&&(x.notes||x.recording||x.next||x.coverage!=null)).reverse().map(x=>`<article class="dc-entry">
    <strong>${line(subject(x),x.chapter,x.topic||x.label)}</strong><small>${line(fmt(x.date),x.teacher,x.coverage!=null?x.coverage+'% covered':'')}</small>
    <p class="learning-prose">${e(x.notes)}</p>${x.next?'<p>Next · '+e(x.next)+'</p>':''}<div class="dc-actions">${link(x.worksheet,'Worksheet') }${x.recording&&role==='student'?button((x.playback?.bookmark?'★ ':'')+(x.playback?.seconds?'Resume · '+x.playback.seconds+' s':'Watch recording'),'desk-play',{id:x.id}):link(x.recording,'Watch recording')}</div></article>`).join('')||msg(recordings?'No recordings shared for these classes.':'Your teacher’s notes will appear after class.'));
  const materials=()=>section('materials','Study materials','layers',items.filter(x=>x.kind==='material').map(item=>`<article class="dc-entry"><strong>${e(item.title)}</strong>${item.personal?.completed?chip('Completed','positive'):''}<small>${line(subject(item),item.teacher,item.chapter,item.topic)}</small>
    <div class="dc-actions">${itemActions(item,d,role)}${link(item.reference,'Reference')}</div></article>`).join('')||msg('No materials shared for these subjects.'));
  if(page==='books')return libraryView(d,c,matches)+materials();
  if(page==='discovery')return labView();
  if(page==='practice')return practiceView(d,items,role);
  if(page==='live')return section('live','Online & hybrid classes','clock',active.filter(r=>r.mode&&r.mode!=='Offline'&&classTime(r,true)>now).map(r=>'<h3>'+fmt(r.date)+'</h3>'+classCard(r,d,now)).join('')||msg('No upcoming online classes.'));
  if(page==='recordings')return diary(true);
  if(page==='materials')return materials();
  if(page==='presence')return attendance(d,marks,rows);
  if(page==='routine')return calendar(state,d,c);
  if(page==='homework')return homework(d,items,role,c);
  if(page==='exams')return exams(d,items,role);
  if(page==='insight')return section('insight','Academic report','report',button('Print / Save as PDF','desk-report',{symbol:'print'})+report(d,items,marks,c))+attendance(d,marks,rows)+section('history','Previous sessions','layers',
    table(['Session','Class','Batch','Until'],d.history.map(r=>[e(r.session),e(r.grade),e(r.batch),fmt(plus(r.ends_on,-1))]),'No prior enrolments.')+
    table(['Batch','Activity','Score','Feedback'],d.results.map(r=>[e(r.batch),e(r.title),r.score==null?'Awaiting review':r.score+' / '+r.max_marks,e(r.feedback)]),'No previous results.'));
  if(page==='subjects')return subjectsView(d,c,role,batch,matches);
  if(page==='scholar')return studyTime(d)+section('plan','Personal study targets','check',nav('passport','Manage goals')+
    (d.personal?.goals.map(g=>`<p>${line(fmt(g.target_day),g.title,g.completed_on?'Completed':'Open')}</p>`).join('')||msg('Create your first goal in Learning Passport.'))+`<p>Study streak · ${d.personal?.streak??0} days</p>`)
    +`<div class="dc-columns">${calendar(state,d,c)}${homework(d,items,role,c)}</div>`+exams(d,items,role);
  const assignments=items.filter(r=>r.kind==='assignment'),pending=assignments.filter(r=>['Draft','Pending','Overdue','Returned for correction'].includes(homeworkState(r,d)));
  const upcoming=items.filter(x=>x.kind==='exam'&&(!x.closes_at||x.closes_at>d.serverTime)&&!d.attempts.some(a=>a.item_id===x.id&&a.submitted_at));
  const notices=section('notices','Teacher announcements','bell',d.notices.map(n=>`<article class="dc-entry"><strong>${e(n.title)}</strong><p>${e(n.body)}</p></article>`).join('')||msg('No recent announcements.'));
  return `<div class="dc-metrics">${metric('calendar','Today’s classes',today.filter(x=>x.status==='scheduled').length,'routine')}
    ${metric('attendance','Homework due',pending.length,'homework')}${metric('check','Attendance',rate(marks),'presence')}${metric('school','Upcoming exams',upcoming.length,'exams')}</div>
    ${section('today','Today’s classes','clock',d.events.filter(x=>x.day===d.day).map(r=>chip(r.kind+' · '+r.title)).join('')+
    `<div class="dc-sessions">${today.map(r=>classCard(r,d,now)).join('')||msg('No classes scheduled for today.')}</div>`+
    (next?`<div class="dc-next">${icon('clock',16)}<strong>Up next</strong> ${line(subject(next),next.date===d.day?'Today':fmt(next.date),next.starts)} ${timer(classTime(next),true)}</div>`:msg('No further classes scheduled in this period.')),chip(dt(d.day,{weekday:'long'})))}
    <div class="dc-columns">${calendar(state,d,c)}${homework(d,items,role,c)}</div>
    <div class="dc-columns">${diary()}${attendance(d,marks,rows)}</div>
    <div class="dc-columns">${exams(d,items,role)}${notices}</div>${materials()}`;
}
export function view(state,d){
  const c=d.children.find(x=>x.id===d.selectedId);
  if(!c)return msg('Your institute has not linked a student profile yet.');
  const name=deskPages.find(r=>r[0]===state.page)[1], room=state.page==='my-classroom';
  const groups=new Map([...d.schedule,...d.items,...d.marks].map(r=>[r.batch_id,[r.subject,r.batch].filter(Boolean).join(' · ')]));
  c.courses.forEach(x=>groups.set(x.id,[x.subject,x.name].filter(Boolean).join(' · ')));
  if(!groups.has(batch))batch='';
  const level=(c.class_name||'').replace(/^Class\s+/i,'').toUpperCase();
  const foundation=['III','IV','V','3','4','5'].includes(level);
  const explore=['VI','VII','VIII','6','7','8'].includes(level);
  const senior=['XI','XII','11','12'].includes(level);
  const studyLink=foundation?nav('materials','Read and learn'):explore?'<a class="dc-link" href="#discovery">Explore an experiment</a>':
    senior?nav('recall','Review formulas and concepts'):nav('insight','Review your progress');
  return `<div class="dc-wrap ${d.preferences?.large?'dc-large ':''}${foundation?'dc-foundation':''}">
    <div class="dc-title"><h1>${e(name)}</h1>
    ${d.children.length>1?`<label>Student <select data-change="child">${options(d.children,c.id)}</select></label>`:''}
    <div class="dc-date">${icon('calendar',17)} ${dt(d.day,{weekday:'short'})}, ${fmt(d.day)} · <time data-clock></time><small>${e(d.zone)}</small></div></div>
    ${room?`<section class="hero portal-hero student-welcome dc-hero"><div class="hero-copy"><span class="eyebrow"><i></i> ${line(c.class_name,c.batches||'Batch pending')}</span>
      <div class="dc-name">${portrait(c)}<h2>${e(c.name)}</h2></div><p>${line(c.number,d.board,c.session)}</p>
      <div class="dc-actions">${button('Weekly routine','desk-jump',{id:'routine',symbol:'calendar'})}${button('Homework','desk-jump',{id:'homework',symbol:'attendance'})}${button('My subjects','desk-jump',{id:'subjects',symbol:'layers'})}</div>
      </div>${heroArt()}</section>`:' '}
    ${state.page==='discovery'?'':`<div class="dc-flex dc-tools">${select('batch',[...groups],batch,'All subjects')}
      <label class="dc-find">${icon('search',16)}<input type="search" data-desk="search" aria-label="Search academic records" placeholder="Subject, teacher, topic…" value="${e(search)}"></label>
      <small data-sync role="status"></small></div>`}
    ${room?`<details id="dc-subjects" class="dc-courses"><summary>Subjects &amp; teachers · ${c.courses.length}</summary>${c.courses.map(x=>`<p>${line(x.subject,x.name,x.teacher||'Teacher pending')} ${x.syllabuses.map(g=>button('Read '+g.subject+' syllabus','desk-syllabus',{id:g.publication_id})).join('')|| (x.programme?button('Read syllabus','desk-programme',{id:x.id}):'')}</p>`).join('')}${nav('subjects','Subjects & syllabuses')}</details>`:''}
    <div class="dc-content">${contents(state,d,c)}</div>
    ${room&&state.session.user.role==='student'?`<div class="dc-flex">${studyLink}${nav('scholar','Plan your study')}</div>`:''}</div>`;
}

function focusSection(id){
  const target=document.getElementById('dc-'+id);
  if(!target)return;
  target.open=true;
  target.querySelector('summary')?.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
}
function setRail(){
  const layout=document.querySelector('.learner-layout');
  layout?.classList.toggle('rail-hidden',collapsed);
  layout?.querySelector('.collapse-rail')?.setAttribute('aria-expanded',String(!collapsed));
}
let redraw=()=>{};
export function bind(ctx){
  const {state,render,api}=ctx,d=state.data,root=document.querySelector('.dc-wrap');
  stopSync();
  const token=generation;
  listeners=new AbortController();
  setRail();
  if(state.page==='portal')bindWeek();
  if(state.page==='subjects'&&root&&expandedSubject){
    const subjectNode=document.getElementById(expandedSubject);
    if(subjectNode){
      subjectNode.open=true;
      const chapter=Array.from(subjectNode.querySelectorAll('.jy-chapter')).find(x=>x.querySelector('summary span')?.firstChild.textContent===expandedChapter);
      if(chapter)chapter.open=true;
    }
  }
  if(state.page==='discovery'){
    const box=root?.querySelector('#experiment');
    if(box)import('./discovery.js').then(m=>{if(box.isConnected)m.bindExperiment(box);});
    return;
  }
  if(jump){
    const target=document.querySelector(jump);jump='';
    requestAnimationFrame(()=>{if(target){target.tabIndex=-1;target.focus();target.scrollIntoView();}});
  }
  if(!root&&!document.querySelector('[data-clock]'))return;
  const zone=d.zone||d.insights?.zone||'Asia/Kolkata';
  let last=Date.now(),base=d.serverTime?Date.parse(d.serverTime):last;
  const sync=root?.querySelector('[data-sync]');
  const update=message=>{if(sync)sync.textContent=message+' · '+local(new Date(base),zone)[1];};
  const c=()=>state.data.children.find(x=>x.id===state.data.selectedId);
  function tick(){
    const now=new Date(base+Date.now()-last),[day,t]=local(now,zone);
    document.querySelectorAll('[data-clock]').forEach(x=>x.textContent=t);
    document.querySelectorAll('[data-due]').forEach(x=>{
      const ms=Number(x.dataset.due)-(x.hasAttribute('data-local')?clock(day,t):+now);
      if(ms<=0&&x.textContent&&x.textContent!=='00:00:00')void syncData();
      x.textContent=duration(ms);
    });
  }
  redraw=()=>{
    const body=root.querySelector('.dc-content');
    const details=[...body.querySelectorAll('.dc-box')].map(node=>[node.id,node.open]);
    body.innerHTML=contents(state,state.data,c());
    for(const [id,open] of details){const el=document.getElementById(id);if(el)el.open=open;}
    tick();
  };
  async function syncData(){
    if(token!==generation||document.hidden||document.querySelector('dialog[open]')||syncing)return;
    if(!navigator.onLine){update('Offline · last sync');return;}
    syncing=true;
    try{
      const current=state.data;
      const data=await api(root?path(state):'/api/portal?child='+encodeURIComponent(state.childId||''));
      if(token!==generation||state.data!==current||document.querySelector('dialog[open]'))return;
      if(data.selectedId!==current.selectedId||data.day!==current.day){if(data.day!==current.day){state.session.today=data.day;anchor='';}await render();return;}
      last=Date.now();base=data.serverTime?Date.parse(data.serverTime):last;
      if(!root){
        if(JSON.stringify(data)!==JSON.stringify(current)&&!document.querySelector('main :focus'))await render();
        return;
      }
      const different=JSON.stringify({...data,serverTime:null})!==JSON.stringify({...current,serverTime:null});
      if(different&&!root.querySelector('input:focus,select:focus')){
        const focusId=root.querySelector('summary:focus')?.parentElement.id;
        const expanded=[...root.querySelectorAll('.dc-box,.jy-subject')].map(n=>[n.id,n.open]);
        state.data=data;
        const open=root.querySelector('#dc-subjects')?.open;
        root.outerHTML=view(state,data);
        const subjects=document.getElementById('dc-subjects');if(subjects)subjects.open=!!open;
        for(const [id,open] of expanded){const node=document.getElementById(id);if(node)node.open=open;}
        if(focusId)document.getElementById(focusId)?.querySelector('summary')?.focus({preventScroll:true});
        bind(ctx);return;
      }
      if(different){
        update('Updates pending · last check');
        document.activeElement?.addEventListener('blur',()=>setTimeout(syncData,50),{once:true,signal:listeners.signal});
        return;
      }
      state.data=data;
      if(!root.contains(document.activeElement)&&!root.querySelector('.dc-entry details[open],.jy-card details[open]'))redraw();
      update('Synced');
    }catch(error){
      if(token!==generation)return;
      if([401,403,404].includes(error.status)){await render();return;}
      update('Offline · last sync');
    }finally{syncing=false;}
  }
  tick();pulse=setInterval(tick,1000);
  refresh=setInterval(syncData,60000);
  const signal=listeners.signal;
  window.addEventListener('offline',()=>update('Offline · last sync'),{signal});
  window.addEventListener('online',syncData,{signal});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>30000)void syncData();},{signal});
  if(!root)return;
  update(navigator.onLine?'Synced':'Offline · last sync');
  root.addEventListener('toggle',event=>{
    const target=event.target;
    if(target.matches('.jy-subject')){
      if(target.open)expandedSubject=target.id;
      else if(expandedSubject===target.id)expandedSubject=expandedChapter='';
    }
    if(target.matches('.jy-chapter')){
      const name=target.querySelector('summary span')?.firstChild.textContent;
      if(target.open){expandedSubject=target.closest('.jy-subject').id;expandedChapter=name;}
      else if(expandedChapter===name)expandedChapter='';
    }
  },{capture:true,signal});
  root.oninput=event=>{
    if(event.target.dataset.desk==='search'){search=event.target.value;redraw();}
  };
  root.onchange=event=>{
    const {value,dataset:{desk:key}}=event.target;
    if(!key||key==='search')return;
    if(key==='mode'||key==='date'){
      if(key==='mode')mode=value;
      if(key==='date'&&value&&event.target.validity.valid)anchor=value;
      return render();
    }
    if(key==='batch')batch=value;
    if(key==='filter')filter=value;
    if(key==='from')from=value;
    if(key==='until')until=value;
    if(key==='assignedFrom')assignedFrom=value;
    if(key==='assignedUntil')assignedUntil=value;
    redraw();
    root.querySelector('[data-desk="'+key+'"]')?.focus({preventScroll:true});
  };
}
function lessonDialog(row,{showDialog,api,notice}){
  const d=JSON.parse(row.details||'{}');
  const input=(label,name,config={})=>field(label,name,{value:d[name],required:false,...config});
  const text={wide:true,type:'textarea'};
  const fields=[input('Class type','kind',{rows:['Regular','Revision','Special','Practical']}),input('Mode','mode',{rows:['Offline','Online','Hybrid']}),
    input('Chapter','chapter'),input('Topic','topic'),input('Meeting link (HTTPS)','meeting',{type:'url',wide:true}),
    input('Joining instructions','instructions',{wide:true,maxlength:500}),input('Notes or worksheet link (HTTPS)','worksheet',{type:'url',wide:true})];
  if(row.conducted)fields.push(input('Class diary · concepts, objectives, activities, outcomes and homework','notes',{...text,maxlength:5000}),
    input('Next lesson','next',{...text,maxlength:500}),input('Recording (HTTPS)','recording',{type:'url'}),input('Syllabus covered to date (%)','coverage',{type:'number',min:0,max:100}));
  showDialog(row.conducted?'Class diary':'Lesson details',row.batch+' · '+fmt(row.date)+' · Visible to enrolled families. Use access-controlled links.',
    '<div class="form-grid">'+fields.join('')+'</div>',{wide:true,label:'Publish to class',submit:async b=>{
      await api('/api/lesson/'+row.id,'POST',{...b,revision:row.revision||0});notice('Lesson updated.');
    }});
}
export async function action(name,id,ctx){
  const {state,api,render,notice,showDialog,printDocument}=ctx,d=state.data;
  const c=d?.children?.find(x=>x.id===d.selectedId);
  if(name==='desk-day'){
    anchor=id;mode='day';search=batch='';
    location.hash='routine';
    return;
  }
  if(name==='desk-course'){
    expandedSubject='jy-'+id;
    jump='#'+CSS.escape(expandedSubject);
    expandedChapter=search=batch=filter=from=until='';
    location.hash='subjects';
    return;
  }
  if(name==='desk-syllabus'||name==='desk-programme')return readGuide(ctx,id,name==='desk-programme');
  if(name==='desk-search'){
    const dataset=isDesk(state.page)?d:await api(path(state));
    if(!dataset?.items)return notice('No active classroom linked.');
    const child=dataset.children.find(x=>x.id===dataset.selectedId);
    const entries=[
      ...child.courses.map(x=>['subjects',x.subject||x.name,[x.name,x.teacher,x.session,...x.syllabuses.map(g=>g.subject)]]),
      ...dataset.items.map(r=>[({exam:'exams',material:'materials',assignment:'homework'})[r.kind],r.title,[r.subject,r.batch,r.chapter,r.topic,r.teacher],r.body]),
      ...dataset.schedule.map(r=>['routine',r.topic||r.label||r.batch,[r.date,r.starts,r.teacher,r.chapter,r.subject,r.batch],r.notes])
    ];
    showDialog('Search academic records','Find subjects, lessons, study materials, exams and homework.',
      field('Search','findRecord',{type:'search',required:false})+'<div data-hits class="jy-card"></div>');
    const control=document.querySelector('#modal [name=findRecord]'),out=document.querySelector('#modal [data-hits]');
    control.oninput=()=>{
      const term=control.value.trim().toLowerCase();
      const hits=entries.filter(([,title,labels,body])=>[title,...labels,body].join(' ').toLowerCase().includes(term));
      out.innerHTML=`<small>${hits.length} results · showing up to 40</small>`+hits.slice(0,40).map(([dest,title,labels],i)=>
        `<a class="jy-row" data-hit="${i}" href="#${dest}"><div><strong>${e(title)}</strong><small>${line(...labels)}</small></div>${icon('right',16)}</a>`).join('');
      out.querySelectorAll('a').forEach((el,i)=>el.onclick=ev=>{
        ev.preventDefault();document.querySelector('#modal').close();
        const [page,title,labels]=hits[i];batch=filter=from=until=assignedFrom=assignedUntil='';
        search=page==='routine'?'':title;
        if(page==='routine'){anchor=labels[0];mode='day';}
        if(state.page===page)render();else location.hash=page;
      });
    };
    control.oninput();control.focus();return;
  }
  if(name==='desk-studio'){
    const {studios}=await import('./studios.js');
    const model=studios.find(x=>x.id===id);
    showDialog(model.name,model.title,field(model.label,'setting',{rows:model.options.map((x,i)=>[i,x]),value:model.initial})+'<div class="jy-plot" aria-live="polite"></div>');
    const slider=document.querySelector('#modal [name=setting]');
    slider.onchange=()=>{
      const r=model.lesson(slider.selectedIndex);
      document.querySelector('.jy-plot').innerHTML=`<svg viewBox="0 0 480 200" role="img" aria-label="${e(r.description)}">${r.drawing}</svg><strong>${e(r.result)}</strong><p>${e(r.description)}</p>`;
    };
    slider.onchange();return;
  }
  if(name==='desk-practice')return practice(ctx,id);
  if(name==='desk-tutor-controls'){
    const p=await api('/api/mentor-controls');
    return showDialog('AI Guru controls',p.configured?'Local model configured.':'No model configured. These controls cannot activate a provider.',
      field('Pause tutoring','paused',{type:'checkbox',value:p.paused})+field('Daily questions per student','daily',{value:p.daily,type:'number',min:1,max:5})+
      '<p>Tutoring pauses during active tests. The institute limit also applies.</p>',{submit:async b=>{
        await api('/api/mentor-controls','POST',{daily:b.daily,paused:!!b.paused});
      }});
  }
  if(name==='desk-events')return eventAdmin(id,ctx);
  if(name==='desk-preferences')return preferences(ctx);
  if(['desk-target','desk-log','desk-timer'].includes(name))return studyDialog(name,d,ctx);
  if(name==='desk-play')return playbackDialog(d.schedule.find(r=>r.id===id),ctx);
  if(name==='desk-promote'){
    const st=state.directory.students.find(r=>r.id===id),request=crypto.randomUUID();
    const eligible=state.directory.batches.filter(b=>b.active&&b.session_id&&b.class_id&&b.session_id!==st.session_id);
    if(!eligible.length)return notice('Create a batch in the next academic session first.');
    return showDialog('Approve promotion · '+st.name,'This ends all current enrolments today. Earlier results and attendance stay in the academic history.',
      field('New batches in one class and session','batches',{multiple:true,rows:eligible.map(b=>[b.id,[b.session,b.class_name,b.name,b.subject].filter(Boolean).join(' · ')])})+
      field('I approve this session change','approve',{type:'checkbox'}),{label:'Promote student',submit:async (_,form)=>{
        await api('/api/promote/'+id,'POST',{request,previous:st.session_id,approve:form.elements.approve.checked,batches:new FormData(form).getAll('batches')});
        notice('Academic session updated.');
      }});
  }
  if(name==='desk-read'){await api('/api/notice-read','POST',{id});return render();}
  if(name==='desk-collapse'){collapsed=!collapsed;setRail();return;}
  if(name==='desk-jump')return focusSection(id);
  if(name==='desk-lesson')return lessonDialog(d.find(x=>x.id===id),ctx);
  if(name==='desk-event')return showDialog('Calendar event','Holidays require a clear timetable.',field('Title','title')+field('Date','day',{type:'date',value:state.calendarDate})+field('Type','kind',{rows:['Event','Holiday']}),{label:'Publish',submit:async b=>{
    await api('/api/calendar-event','POST',b);notice('Added to the academic calendar.');
  }});
  if(['desk-registration','desk-fees','desk-mentor'].includes(name)){
    jump={'desk-registration':'.reg-section','desk-fees':'#desk-fees','desk-mentor':'#mentor-panel'}[name];
    const dest=name==='desk-mentor'?'passport':'portal';
    if(state.page===dest)return render();
    location.hash=dest;return;
  }
  if(name==='desk-id'){
    const data=await api('/api/portal'),child=data.children.find(x=>x.id===data.selectedId);
    if(child)ctx.openCard(child);
    else notice('No student profile linked.');
    return;
  }
  if(!c)return;
  if(name==='desk-report'){
    const {items,marks}=visible(d);
    return printDocument(report(d,items,marks,c));
  }
  if(name==='desk-print')return printDocument(calendar(state,d,c,true));
  if(name==='desk-materials')return showDialog('Class materials',c.name,d.items.filter(r=>r.kind==='material'&&r.batch_id===id).map(r=>`<details><summary>${e(r.title)}</summary><p class="learning-prose">${e(r.body)}</p>${link(r.reference,'Reference')}${fileLinks(r)}</details>`).join(''));
  if(name==='desk-today'){anchor=d.day;mode='week';}
  if(name==='desk-prev'||name==='desk-next'){
    const [start,end]=span(anchor||d.day,mode,state.session.institute.session_start);
    anchor=name==='desk-prev'?plus(start,-1):plus(end,1);
  }
  await render();focusSection('routine');
}

function studyTime(d){
  const p=d.plan;
  if(!p)return '';
  const due=d.items.filter(x=>x.kind==='assignment'&&['Pending','Overdue','Draft','Returned for correction'].includes(homeworkState(x,d))).sort((a,b)=>a.due_at.localeCompare(b.due_at));
  const today=p.periods[0],left=Math.max(0,(today.minutes||0)-today.total);
  const tasks=[...new Set(due.map(subject))];
  const blocks=tasks.map((name,i)=>`<p>${e(name)} · ${due.filter(x=>subject(x)===name).length} pending${left?' · '+(Math.floor(left/tasks.length)+Number(i<left%tasks.length))+' min':''}</p>`).join('');
  return section('time','Study time','clock',`<div class="dc-actions">${button('Log study','desk-log',{type:'primary'})}${button('Start timer','desk-timer')}${button('Set target','desk-target')}</div>
    ${p.periods.map(r=>`<div class="dc-insight"><strong>${e(r.period)}</strong>${r.minutes?`<progress aria-label="${r.period} progress" value="${Math.min(r.total,r.minutes)}" max="${r.minutes}"></progress>`:'<span>Open target</span>'}<b>${r.total}${r.minutes?' / '+r.minutes:''} min</b></div>`).join('')}
    <h3>Suggested plan</h3>${blocks||msg('No pending assignments. Use your study time for revision.')}
    <p>${nav('recall',p.due+' cards due for review')}</p>${due.length?nav('homework','Next deadline · '+due[0].title):''}
    <details><summary>Recent activity</summary>${table(['Date','Subject','Minutes','Notes'],p.logs.map(x=>[fmt(x.day),e(x.subject),x.minutes,e(x.notes)]))}</details>`);
}
function studyDialog(name,d,{api,showDialog}){
  const target=name==='desk-target',timer=name==='desk-timer',id=crypto.randomUUID(),start=Date.now();
  const form=target?field('Target period','period',{rows:['daily','weekly','monthly']}):
    field('Subject','subject')+field('Study date','day',{type:'date',max:d.plan.day,value:d.plan.day})+field('Notes','notes',{required:false,type:'textarea',maxlength:2000});
  showDialog(target?'Study target':timer?'Focus timer':'Log study','Private to your account.',form+
    (timer?'<p data-study-timer>Study time · 0 s</p>':field('Minutes','minutes',{type:'number',min:1,max:target?44640:1440})),
    {label:timer?'Stop and save':'Save',submit:async b=>{
      if(timer)b.minutes=Math.floor((Date.now()-start)/60000);
      if(timer&&b.minutes<1)throw Error('Study for at least one minute before saving.');
      await api('/api/study-log','POST',{...b,id});
    }});
  if(timer){
    const modal=document.querySelector('#modal'),clock=modal.querySelector('[data-study-timer]');
    const interval=setInterval(()=>{clock.textContent='Study time · '+Math.floor((Date.now()-start)/1000)+' s';},1000);
    modal.addEventListener('close',()=>clearInterval(interval),{once:true});
  }
}
function playbackDialog(row,{showDialog,api}){
  const direct=/\.(mp4|webm|ogv)(?:[?#]|$)/i.test(row.recording);
  const start=row.playback?.seconds||0;
  showDialog(row.topic||row.batch,'Saved positions are private to your account.',
    (direct?`<video controls preload="metadata" playsinline aria-label="Class recording" src="${e(row.recording)}"></video>`:'')+
    link(row.recording,'Open original recording')+field('Resume position in seconds','seconds',{type:'number',min:0,max:86400,value:start})+
    field('Bookmark recording','bookmark',{type:'checkbox',value:row.playback?.bookmark}),{label:'Save position',submit:async b=>{
      await api('/api/playback/'+row.id,'POST',{day:row.date,recording:row.recording,seconds:b.seconds,bookmark:!!b.bookmark});
    }});
  if(direct){
    const form=document.querySelector('#modal form'),video=form.querySelector('video'),seconds=form.elements.seconds;
    video.onloadedmetadata=()=>{if(start<video.duration)video.currentTime=start;};
    video.ontimeupdate=()=>{if(document.activeElement!==seconds)seconds.value=Math.floor(video.currentTime);};
    seconds.onchange=()=>{video.currentTime=Number(seconds.value);};
    document.querySelector('#modal').addEventListener('close',()=>{video.pause();video.removeAttribute('src');video.load();},{once:true});
  }
}
async function eventAdmin(id,{api,showDialog}){
  const {events,history,sessions}=await api('/api/calendar-admin');
  if(!id)return showDialog('Calendar history','Changes are recorded whenever an event or class is edited.',
    table(['Day','Event','Status',''],events.map(x=>[fmt(x.day),line(x.kind,x.title),x.hidden?'Withdrawn':'Published',button('Edit','desk-events',{id:x.id})]))+
    '<h3>Previous event details</h3>'+table(['Updated','Prior details'],history.map(x=>[e(dt(x.updated_at)),line(x.previous.day,x.previous.kind,x.previous.title)]))+
    '<h3>Previous class timings</h3>'+table(['Updated','Prior class'],sessions.map(x=>[e(dt(x.updated_at)),line(x.previous.date,x.previous.starts,x.previous.ends,x.previous.label)])));
  const x=events.find(r=>r.id===id);
  showDialog('Edit calendar','Withdraw an event to remove it from family calendars while retaining its history.',
    field('Title','title',{value:x.title})+field('Day','day',{type:'date',value:x.day})+field('Type','kind',{rows:['Event','Holiday'],value:x.kind})+
    field('Withdraw from calendar','hidden',{type:'checkbox',value:x.hidden}),{submit:async b=>{
      await api('/api/calendar-admin','POST',{...b,id,hidden:!!b.hidden,revision:x.revision});
    }});
}
async function preferences({api,showDialog}){
  const p=await api('/api/academic-settings');
  const switches=[['materials','New materials'],['attendance','Attendance updates'],['fees','Outstanding fees'],['large','Larger classroom text']];
  showDialog('Learning preferences','These settings apply to in-app notices and classroom pages on your account.',
    field('Homework and exam reminder lead (hours)','hours',{type:'number',min:1,max:168,value:p.hours})+
    field('Days of class reminders','days',{type:'number',min:0,max:7,value:p.days})+
    switches.map(([name,label])=>field(label,name,{type:'checkbox',value:p[name]})).join(''),{submit:async b=>{
      for(const [k] of switches)b[k]=!!b[k];
      await api('/api/academic-settings','POST',b);
    }});
}
