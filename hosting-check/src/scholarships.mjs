import {learnerId} from './learning.mjs';
import {library} from './editorial.mjs';
import {check,choice,str} from './validation.mjs';
import {localDate,audit} from './core.mjs';

export function scholarships(s,a){
 const id=learnerId(s,a),day=localDate(s,a);
 return {programmes:library(s,a.tenant).filter(r=>r.kind==='Scholarships'&&(!r.extras?.deadline||r.extras.deadline>=day)).map(r=>({id:r.slug,name:r.title})),
   applications:s.all('SELECT slug,status,applied_at FROM scholarship_requests WHERE tenant=? AND student_id=? ORDER BY applied_at DESC',a.tenant,id)};
}
export function applyScholarship(s,a,b){
 const student=learnerId(s,a),slug=str(b.slug,'Programme'),statement=str(b.statement,'Application statement',{max:1800});
 if(s.one('SELECT 1 FROM scholarship_requests WHERE tenant=? AND student_id=? AND slug=?',a.tenant,student,slug))return {ok:true};
 check(scholarships(s,a).programmes.some(p=>p.id===slug),'This programme is unavailable.',404);
 s.run('INSERT INTO scholarship_requests(tenant,student_id,slug,statement,applied_at) VALUES(?,?,?,?,?)',a.tenant,student,slug,statement,new Date().toISOString());return {ok:true};
}
export function awardDesk(s,a){check(['owner','administrator'].includes(a.role),'Editorial access required.',403);
 return s.all('SELECT r.slug,r.student_id,r.statement,r.status,st.name FROM scholarship_requests r JOIN students st ON (st.tenant,st.id)=(r.tenant,r.student_id) WHERE r.tenant=? ORDER BY applied_at DESC',a.tenant);
}
export function decide(s,a,b){
 check(['owner','administrator'].includes(a.role),'Scholarship review access required.',403);
 const status=choice(b.status,['Submitted','Under review','Awarded','Declined'],'Application status');
 return s.transaction(()=>{check(s.run('UPDATE scholarship_requests SET status=? WHERE tenant=? AND student_id=? AND slug=?',status,a.tenant,b.studentId,b.slug).changes,'Application unavailable.',404);
 audit(s,a,'reviewed','scholarship',b.slug,'Scholarship review',{studentId:b.studentId,status});return {ok:true};});
}
