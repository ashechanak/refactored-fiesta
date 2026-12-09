import {batchScope} from './learning.mjs';
import {localDate} from './core.mjs';
import {check,str,choice} from './validation.mjs';

export function classroom(s,a){
 const staff=['faculty','owner','administrator'].includes(a.role);
 check(staff||a.role==='parent','Classroom access required.',403);
 const day=localDate(s,a),batches=batchScope(s,a),ids=JSON.stringify(batches.map(b=>b.id));
 const pairs=s.all(`SELECT DISTINCT st.id,st.name,e.batch_id FROM enrolments e JOIN students st ON (st.tenant,st.id)=(e.tenant,e.student_id)
 WHERE e.tenant=? AND e.batch_id IN (SELECT value FROM json_each(?)) AND st.status='active'
 AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?)
 ${staff?'':'AND EXISTS (SELECT 1 FROM parent_links p WHERE p.tenant=st.tenant AND p.student_id=st.id AND p.parent_id=?)'} ORDER BY st.name`,a.tenant,ids,day,day,...(staff?[]:[a.id]));
 const notes=s.all(`SELECT n.kind,n.content,n.created_at,b.name AS batch,st.name AS student,u.name AS author FROM classroom_notes n
 JOIN batches b ON (b.tenant,b.id)=(n.tenant,n.batch_id) JOIN users u ON (u.tenant,u.id)=(n.tenant,n.author_id)
 LEFT JOIN students st ON (st.tenant,st.id)=(n.tenant,n.student_id)
 WHERE n.tenant=? AND n.batch_id IN (SELECT value FROM json_each(?))
 ${staff?'':"AND n.kind='Family message' AND EXISTS (SELECT 1 FROM json_each(?) j WHERE json_extract(j.value,'$.id')=n.student_id AND json_extract(j.value,'$.batch_id')=n.batch_id)"}
 ORDER BY n.created_at DESC LIMIT 200`,a.tenant,ids,...(staff?[]:[JSON.stringify(pairs)]));
 return {batches,pairs,notes};
}
export function addNote(s,a,b){
 const {batches,pairs}=classroom(s,a),kind=choice(b.kind,['Family message','Lesson plan','Remedial plan'],'Note type');
 const staff=a.role!=='parent';
 check(staff||kind==='Family message','Educator access required.',403);
 const batch=str(b.batch,'Batch');check(batches.some(r=>r.id===batch),'Batch unavailable.',404);
 const student=kind==='Lesson plan'?null:str(b.student,'Student');
 if(student)check(pairs.some(r=>r.batch_id===batch&&r.id===student),'Student unavailable.',404);
 const id=str(b.id,'Request ID');check(/^[a-f0-9-]{36}$/.test(id),'Invalid reference.');
 const content=str(b.content,'Message',{max:3000});
 const existing=s.one('SELECT author_id,kind,batch_id,student_id,content FROM classroom_notes WHERE tenant=? AND id=?',a.tenant,id);
 if(existing){check(existing.author_id===a.id&&existing.kind===kind&&existing.batch_id===batch&&existing.student_id===student&&existing.content===content,'Request already used.',409);return {ok:true};}
 s.run('INSERT INTO classroom_notes VALUES(?,?,?,?,?,?,?,?)',a.tenant,id,batch,student,a.id,kind,content,new Date().toISOString());return {ok:true};
}
