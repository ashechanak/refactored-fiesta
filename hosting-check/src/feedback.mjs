import {randomUUID} from 'node:crypto';
import {check,str,choice} from './validation.mjs';
import {savePage} from './editorial.mjs';
export function acceptFeedback(s,tenant,b){
 check(!b.website,'Unable to process feedback.');
 const id=randomUUID();
 s.run('INSERT INTO public_feedback(tenant,id,source,feedback,display_name,consent,created_at) VALUES(?,?,?,?,?,?,?)',tenant,id,choice(b.source,['Student','Parent','Educator'],'Feedback source'),str(b.feedback,'Feedback',{max:1800}),str(b.displayName,'Public display name',{max:70,optional:true}),b.consent===true?1:0,new Date().toISOString());
 return {received:true};
}
export function feedbackDesk(s,a){check(['owner','administrator'].includes(a.role),'Editorial access required.',403);
 return s.all('SELECT id,source,feedback,display_name,consent,status FROM public_feedback WHERE tenant=? ORDER BY created_at DESC',a.tenant);
}
export function moderate(s,a,id,b){check(['owner','administrator'].includes(a.role),'Editorial access required.',403);
 const q=s.one('SELECT * FROM public_feedback WHERE tenant=? AND id=?',a.tenant,id);check(q,'Feedback unavailable.',404);
 return s.transaction(()=>{
  if(b.action==='Archive'){s.run("UPDATE public_feedback SET status='Archived' WHERE tenant=? AND id=?",a.tenant,id);return {ok:true};}
  check(b.action==='Prepare draft'&&q.consent&&q.status==='Received','Publication consent is required.');
  savePage(s,a,{slug:'voice-'+id,kind:'Voices of Aptilore',title:q.display_name||'A '+q.source.toLowerCase()+'’s perspective',summary:'',body:q.feedback,position:100,mode:'draft',revision:0,visible:true});
  s.run("UPDATE public_feedback SET status='In editorial review' WHERE tenant=? AND id=?",a.tenant,id);return {ok:true};
 });
}
