import {button,esc,field,table} from './ui.js';
export function projectsView(state,data){
 const role=state.session.user.role;
 return '<div class="page-heading"><div><h1>Innovation Showcase</h1><p>Submit a project to your educator or follow its review.</p></div>'+(role==='student'&&data.batches.length?button('Submit project','project-new'):'')+'</div><section class="panel">'+table(['Project','Batch','Review status','Action'],data.entries.map(p=>[esc(p.title),esc(p.batch),esc(p.status),button('Read project','project-read',{id:p.id})]),'No projects to review.')+'</section>';
}
export function projectAction(action,id,{state,api,showDialog,notice}){
 const role=state.session.user.role,p=state.data.entries.find(p=>p.id===id);
 if(action==='project-new')return showDialog('Submit a project','Your educator will review your work before it is considered for publication.',field('Batch','batch',{rows:state.data.batches})+field('Project title','title')+field('Project report','content',{type:'textarea',maxlength:12000}),{submit:async b=>{await api('/api/projects','POST',b);notice('Project submitted.');}});
 const body='<p class="learning-prose">'+esc(p.content)+'</p>'+(p.feedback?'<h3>Educator feedback</h3><p>'+esc(p.feedback)+'</p>':'');
 const decision=role!=='student'&&p.status==='Submitted'?['Reviewed','Returned']:['owner','administrator'].includes(role)&&p.status==='Reviewed'?['Draft for publication']:[];
 const review=decision.length>0;
 showDialog(p.title,p.status,body+(review?field('Decision','decision',{rows:decision})+(p.status==='Submitted'?field('Feedback','feedback',{type:'textarea'}):''):''),review?{submit:async b=>{await api('/api/projects/'+id,'POST',b);notice('Project updated.');}}:{});
}
