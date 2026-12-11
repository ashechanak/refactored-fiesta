import {randomUUID} from 'node:crypto';
import {learnerId,batchScope} from './learning.mjs';
import {savePage} from './editorial.mjs';
import {choice,str,check} from './validation.mjs';

export function projects(s,a){
  const batches=batchScope(s,a);
  const student=a.role==='student'?learnerId(s,a):null;
  check(student||['owner','administrator','faculty'].includes(a.role),'Project access required.',403);
  const entries=s.all(`SELECT p.id,p.title,p.content,p.status,p.feedback,b.name AS batch FROM contributions p JOIN batches b ON (p.tenant,p.batch_id)=(b.tenant,b.id)
    WHERE p.tenant=? AND p.batch_id IN (SELECT value FROM json_each(?)) AND (? IS NULL OR p.student_id=?) ORDER BY created_at DESC`,a.tenant,JSON.stringify(batches.map(b=>b.id)),student,student);
  return {entries,batches};
}
export function sendProject(s,a,b){
  const student=learnerId(s,a),batch=str(b.batch,'Batch'),title=str(b.title,'Project title'),content=str(b.content,'Project report',{max:12000});
  check(batchScope(s,a).some(r=>r.id===batch),'Choose an assigned batch.',403);
  const id=randomUUID();s.run("INSERT INTO contributions(tenant,id,student_id,batch_id,title,content,created_at,status) VALUES(?,?,?,?,?,?,?,'Submitted')",a.tenant,id,student,batch,title,content,new Date().toISOString());
  return {id};
}
export function reviewProject(s,a,id,b){
  check(['faculty','owner','administrator'].includes(a.role),'Educator access required.',403);
  const project=projects(s,a).entries.find(p=>p.id===id);check(project,'Project unavailable.',404);
  return s.transaction(()=>{
    if(b.decision==='Draft for publication'){
      check(['owner','administrator'].includes(a.role)&&project.status==='Reviewed','Review the project before preparing a public draft.',403);
      savePage(s,a,{slug:'project-'+id,kind:'Innovation Showcase',title:project.title,body:project.content,summary:'',position:100,visible:true,revision:0,mode:'draft'});
      s.run("UPDATE contributions SET status='In editorial review' WHERE tenant=? AND id=?",a.tenant,id);
    }else{
      check(project.status==='Submitted','This project has already been reviewed.',409);
      const status=choice(b.decision,['Returned','Reviewed'],'Decision'),feedback=str(b.feedback,'Feedback',{max:1500});
      s.run('UPDATE contributions SET status=?,feedback=?,reviewed_at=? WHERE tenant=? AND id=?',status,feedback,new Date().toISOString(),a.tenant,id);
    }
    return {ok:true};
  });
}
