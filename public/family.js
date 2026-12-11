import {button,esc,field} from './ui.js';

const languages={en:'English',hi:'हिन्दी',bn:'বাংলা'};
const prose=text=>'<p class="learning-prose">'+esc(text)+'</p>';
const details=(label,body)=>'<details><summary>'+esc(label)+'</summary>'+body+'</details>';
const card=(title,body)=>'<article class="family-card"><h3>'+esc(title)+'</h3>'+body+'</article>';
const link=(text,path)=>'<a class="button secondary" href="'+esc(path)+'">'+esc(text)+'</a>';
const dayLabel=value=>new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
const moment=(value,zone)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(new Date(value));
const itemDate=(i,zone)=>i.due_at?'Due '+moment(i.due_at,zone):i.opens_at?'Opens '+moment(i.opens_at,zone):'Available now';

function questionCard(q){
  const versions=Object.entries(q.translations).map(([lang,t])=>'<details lang="'+lang+'"><summary>'+languages[lang]+'</summary>'+prose(t.question)+details(({en:'See explanation',hi:'व्याख्या देखें',bn:'ব্যাখ্যা দেখুন'})[lang],prose(t.explanation))+'</details>').join('');
  return '<article><h4>'+esc(q.label||q.batch)+'</h4><small>'+esc(q.batch+' · '+q.date)+'</small>'+versions+'</article>';
}
function timelineList(rows){
  return rows.length?'<ol class="family-events">'+rows.map(row=>'<li><small>'+esc(row.kind)+(row.date?' · '+esc(row.date.slice(0,10)):'')+'</small>'+details(row.title,prose(row.detail))+'</li>').join('')+'</ol>':'<p>Completed goals, assessed work and experiments will appear here.</p>';
}
export function familyView(data,child,role){
  if(!data)return '';
  const parent=role==='parent',cards=[];
  if(parent){
    const marks=data.attendance;
    const statuses=['present','late','absent','excused'].map(s=>[s,marks.filter(r=>r.status===s).length]).filter(([,n])=>n);
    cards.push(card('Attendance',marks.length?prose(statuses.map(([s,n])=>n+' '+s).join(' · '))+details('View this week’s register',marks.map(m=>prose(m.date+' · '+m.batch+' · '+m.status)).join('')):'<p>No attendance marks this week.</p>'));
    cards.push(card('Assessments',data.exams.length?data.exams.map(i=>details(i.title,prose(i.batch+' · '+itemDate(i,data.zone))+prose(i.body))).join(''):'<p>No upcoming assessments this week.</p>'));
    const openWork=data.pending.map(i=>details(i.title,prose(i.batch+' · '+itemDate(i,data.zone))+prose(i.body)));
    const missed=data.overdue.map(i=>details(i.title+' · Deadline passed',prose(i.batch+' · '+itemDate(i,data.zone))+prose(i.body)));
    cards.push(card('Awaiting submission',[...openWork,...missed].join('')||'<p>No assignments awaiting submission this week.</p>'));
    cards.push(card('Latest teacher feedback',(data.feedback?'<strong>'+esc(data.feedback.title)+'</strong>'+prose(data.feedback.detail):'<p>No feedback yet.</p>')+(data.batches.length?button('Ask the teacher','family-ask',{id:child.id}):'')));
  }else{
    const lesson=data.next,work=data.pending[0],resource=data.material,goal=data.goal;
    cards.push(card('Next class',lesson?'<strong>'+esc(lesson.label||lesson.batch)+'</strong>'+prose(dayLabel(lesson.date)+' · '+lesson.starts)+button('Class details','family-class',{id:lesson.id}):'<p>No upcoming class on your timetable.</p>'));
    cards.push(card('Work due',work?'<strong>'+esc(work.title)+'</strong>'+prose(itemDate(work,data.zone))+button('Open assignment','family-work',{id:work.id}):'<p>Your assignments are up to date.</p>'));
    cards.push(card('Continue learning',resource?'<strong>'+esc(resource.title)+'</strong>'+prose(resource.batch)+button('Read material','family-read',{id:resource.id}):goal?'<strong>'+esc(goal.title)+'</strong>'+prose('Target '+goal.target_day)+button('Open study goal','family-goal',{id:goal.id}):'<p>Try an experiment and save what you discover.</p>'+link('Open Discovery Lab','/explore#experiment')));
  }
  return '<section class="panel family-overview"><h2>'+(parent?'My Child This Week':'My Day')+'</h2><p>'+(parent?esc(child.name+' · '+dayLabel(data.week.start)+' – '+dayLabel(data.week.end)):esc(dayLabel(data.day)))+'</p><div class="family-cards">'+cards.join('')+'</div></section>'+
    '<div class="dashboard-grid"><section class="panel family-section"><h2>One question to try at home</h2>'+(data.questions.length?data.questions.map(questionCard).join(''):'<p>Your teacher’s questions for this week will appear here.</p>')+'</section>'+
    '<section class="panel family-section"><h2>Personal progress timeline</h2>'+timelineList(data.timeline)+'</section></div>';
}

export async function familyAction(action,id,{state,api,showDialog,notice}){
  if(action==='family-author'){
    const lessons=await api('/api/home-questions');
    if(!lessons.length)return showDialog('At-home question','Schedule a lesson for this week or next week to attach a question.','');
    return showDialog('Choose a lesson','Questions appear in the family portal during the week of the lesson.',
      field('Lesson','session',{rows:lessons.map(l=>[l.id,l.date+' '+l.starts+' · '+l.batch+(l.label?' · '+l.label:'')+(l.revision?' (published)':'')])}),{label:'Continue',submit:async b=>{
        const lesson=lessons.find(l=>l.id===b.session);
        const inputs=Object.entries(languages).map(([lang,name])=>'<fieldset><legend>'+name+'</legend>'+field('Question','q_'+lang,{value:lesson.translations[lang]?.question,maxlength:600})+field('Explanation','e_'+lang,{type:'textarea',value:lesson.translations[lang]?.explanation,maxlength:1500})+'</fieldset>').join('');
        return ()=>showDialog('One question to try at home',lesson.date+' · '+lesson.batch,inputs,{label:'Publish question',submit:async values=>{
          const translations=Object.fromEntries(Object.keys(languages).map(lang=>[lang,{question:values['q_'+lang],explanation:values['e_'+lang]}]));
          await api('/api/home-questions','POST',{session:lesson.id,revision:lesson.revision,translations});notice('Question published for the lesson week.');
        }});
      }});
  }
  const {insights:d,selectedId}=state.data;
  if(!d)return;
  if(action==='family-class'&&d.next?.id===id){
    const l=d.next;
    return showDialog(l.label||l.batch,l.date+' · '+l.starts+'–'+l.ends,prose([l.batch,l.room].filter(Boolean).join(' · ')));
  }
  if(action==='family-goal'&&d.goal?.id===id)return showDialog(d.goal.title,'Learning Passport',prose('Target '+d.goal.target_day),{footer:link('Open planner','/portal#passport')+button('Close','close')});
  if(action==='family-work'){
    const item=d.pending.find(i=>i.id===id);
    if(item)return showDialog(item.title,item.batch+' · '+itemDate(item,d.zone),prose(item.body)+field('Your answer','body',{type:'textarea',maxlength:12000}),{label:'Submit assignment',submit:async b=>{
      await api('/api/learning/items/'+encodeURIComponent(id)+'/submit','POST',{body:b.body});notice('Assignment submitted.');
    }});
  }
  if(action==='family-read'&&d.material?.id===id){
    await api('/api/learning/items/'+encodeURIComponent(id)+'/shelf','POST',{action:'read'});
    return showDialog(d.material.title,d.material.batch,prose(d.material.body));
  }
  if(action==='family-ask'&&id===selectedId){
    const reference=crypto.randomUUID(),child=state.data.children.find(c=>c.id===id);
    return showDialog('Ask the teacher',child.name,field('Class','batch',{rows:d.batches})+field('Your question','content',{type:'textarea',maxlength:3000}),{label:'Send question',submit:async b=>{
      await api('/api/classroom','POST',{id:reference,kind:'Family message',student:id,batch:b.batch,content:b.content});notice('Question sent. Replies appear in Classroom notes.');
    }});
  }
}
