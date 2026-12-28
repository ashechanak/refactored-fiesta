import {button,esc,field,table} from './ui.js';
export function classroomView(state,data){
 const staff=state.session.user.role!=='parent',links=[];
 if(data.pairs.length)links.push(button('Family message','classnote-new',{id:'Family message'}));
 if(staff)links.push(button('At-home question','family-author'));
 if(staff&&data.batches.length)links.push(button('Lesson plan','classnote-new',{id:'Lesson plan'}));
 if(staff&&data.pairs.length)links.push(button('Remedial plan','classnote-new',{id:'Remedial plan'}));
 return '<div class="page-heading"><div><h1>Classroom notes</h1><p>'+ (staff?'Plan lessons and exchange academic feedback with families.':'Read and send feedback about your linked children.')+'</p></div><div>'+links.join(' ')+'</div></div><section class="panel">'+table(['Class','Student','Type','Message','From','Date'],data.notes.map(n=>[esc(n.batch),esc(n.student||'Class'),esc(n.kind),esc(n.content),esc(n.author),esc(n.created_at.slice(0,10))]),'No notes yet.')+'</section>';
}
export function classroomAction(kind,{state,api,showDialog,notice}){
 const data=state.data,id=crypto.randomUUID(),whole=kind==='Lesson plan';
 const rows=whole?data.batches:data.pairs.map(p=>[p.batch_id+'|'+p.id,p.name+' · '+data.batches.find(b=>b.id===p.batch_id).name]);
 showDialog(kind,whole?'Visible to authorised educators.':kind==='Family message'?'Visible to the linked family and authorised educators.':'Visible to authorised educators.',field(whole?'Class':'Student and class','target',{rows})+field('Note','content',{type:'textarea',maxlength:3000}),{pausable:true,submit:async b=>{const [batch,student]=b.target.split('|');await api('/api/classroom','POST',{id,batch,student,kind,content:b.content});notice('Note saved.');}});
}
