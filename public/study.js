import {button,esc,field} from './ui.js';
export function studyView(state,d){
  if(state.page==='awards')return awardsView(d);
  const student=state.session.user.role==='student',recall=state.page==='recall';
  const due=d.cards.filter(x=>x.due<=d.day);
  const title=recall?'Aptilore Recall':'Doubt Resolution';
  const add=recall?button('New flashcard','study-card',{symbol:'plus',type:'primary'}):student&&d.batches.length?button('Ask a question','study-ask',{type:'primary'}):'';
  const header=`<div class="page-heading"><div><h1>${title}</h1><p>${recall?due.length+' due for review · '+d.cards.length+' private cards':'Private academic questions for assigned educators and institute administrators.'}</p></div>${add}</div>`;
  const cards=d.cards.map(r=>`<article class="dc-box dc-study"><small>${esc(r.subject)} · ${r.due<=d.day?'Review now':'Next review '+esc(r.due)} · ${r.reviews} review${r.reviews===1?'':'s'}</small>
   <h2>${esc(r.prompt)}</h2><details><summary>Reveal answer</summary><p class="learning-prose">${esc(r.answer)}</p>
   <div class="dc-actions">${button('Review tomorrow','study-repeat',{id:r.id})}${button('Remembered','study-remember',{id:r.id,type:'primary'})}</div></details></article>`).join('');
  const questions=d.questions.map(r=>`<article class="dc-box dc-study"><small>${esc(r.batch)} · ${esc(r.student)} · ${esc(r.status)}</small>
    <p class="learning-prose">${esc(r.question)}</p>${r.response?'<h3>Educator response</h3><p class="learning-prose">'+esc(r.response)+'</p>':''}
    ${student?button(r.status==='Resolved'?'Reopen':'Mark resolved',r.status==='Resolved'?'study-reopen':'study-resolve',{id:r.id}):button('Reply','study-reply',{id:r.id})}</article>`).join('');
  return header+(recall?cards||'<p>Save your first formula, definition or concept to start reviewing.</p>':questions||'<p>No questions in your active batches.</p>');
}
export async function studyAction(name,id,{state,api,showDialog,render,notice,printDocument}){
  const d=state.data,ref=crypto.randomUUID(),save=async payload=>{await api('/api/study','POST',payload);};
  if(name==='study-award')return issueDialog(d,ref,showDialog,api);
  if(name==='study-certificate')return printDocument(certificate(d.awards.find(x=>x.id===id),state.session.institute));
  if(name==='study-card')return showDialog('New flashcard','Only you can see this card.',field('Subject','subject')+field('Question','prompt',{type:'textarea',maxlength:1000})+field('Answer','answer',{type:'textarea',maxlength:3000}),{label:'Save card',submit:values=>save({...values,id:ref,action:'card'})});
  if(name==='study-ask')return showDialog('Ask an educator','Keep personal contact details out of academic questions.',field('Batch','batch',{rows:d.batches})+field('Question','question',{type:'textarea',maxlength:2000}),{label:'Send question',submit:values=>save({...values,id:ref,action:'ask'})});
  const q=d.questions.find(x=>x.id===id);
  if(name==='study-reply')return showDialog('Reply to '+q.student,q.question,field('Response','answer',{type:'textarea',maxlength:3000,value:q.response})+field('Status','action',{rows:['Answered','Awaiting clarification','Resolved']}),{label:'Send response',submit:values=>save({...values,id,revision:q.revision})});
  if(q)await save({id,action:name==='study-reopen'?'Reopened':'Resolved',revision:q.revision});
  else await save({id,action:'review',remembered:name==='study-remember',revision:d.cards.find(x=>x.id===id).reviews});
  notice('Saved.');await render();
}

function awardsView(d){
  const issue=d.students.length?button('Issue certificate','study-award',{type:'primary'}):'';
  return `<div class="page-heading"><div><h1>Certificates</h1><p>Academic achievements and institute recognition.</p></div>${issue}</div>`+
    (d.awards.map(x=>`<article class="dc-box dc-study"><small>${esc(x.awarded_on)} · ${esc(x.batch)}</small>
      <h2>${esc(x.title)}</h2><p>${esc(x.recipient)} · ${esc(x.description)}</p>${button('Print / Save as PDF','study-certificate',{id:x.id,symbol:'print'})}</article>`).join('')||'<p>No certificates issued yet.</p>');
}
function issueDialog(d,id,showDialog,api){
  const rows=d.students.map(r=>[JSON.stringify([r.id,r.batch_id]),r.name+' · '+r.number+' · '+d.batches.find(b=>b.id===r.batch_id).name]);
  return showDialog('Issue certificate','The student and linked guardians will be able to print this certificate.',
    field('Student and batch','recipient',{rows,placeholder:'Choose a student'})+field('Achievement','title',{maxlength:150})+
    field('Description','description',{required:false,type:'textarea',maxlength:1000}),{label:'Issue certificate',submit:async values=>{
      const [student,batch]=JSON.parse(values.recipient);
      await api('/api/awards','POST',{...values,student,batch,id});
    }});
}
function certificate(x,institute){
  return `<section style="border:5px double #b78e50;text-align:center;padding:65px 32px;overflow-wrap:anywhere">
    <img src="/icon.svg" alt="" width="72" height="72"><h2>${esc(institute.name)}</h2><p>Certificate of achievement</p>
    <h1 style="font:38px Georgia,serif;color:#132547;margin:35px 0">${esc(x.recipient)}</h1>
    <h2>${esc(x.title)}</h2><p>${esc(x.description)}</p><p>${esc(x.batch)}</p>
    <p style="margin-top:60px">${esc(x.author)} · ${esc(x.awarded_on)}</p><small>Reference · ${esc(x.id)}</small></section>`;
}
