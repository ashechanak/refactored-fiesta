import {randomUUID} from 'node:crypto';
import {pixelsToPng} from './editorial-media.mjs';
import {importSyllabus} from './syllabus-import.mjs';
import {check,HttpError} from './validation.mjs';
import {audienceFilter,batchScope,learnerId,publishLearning,submitAssignment} from './learning.mjs';
const mb=1024*1024;
export const uploadBudget=13*mb;

export async function readFile(file){
  check(file instanceof File&&file.size>0&&file.size<=5*mb,'Choose a file up to 5 MB.',413);
  if(file.type==='application/octet-stream'){
    const raw=Buffer.from(await file.arrayBuffer());
    check(raw.length>=8,'Invalid image.');
    const w=raw.readUInt32BE(0),h=raw.readUInt32BE(4);
    check(w>=1&&h>=1&&w<=1200&&h<=1200&&raw.length===8+w*h*4,'Invalid dimensions.');
    return {format:'png',bytes:pixelsToPng(raw.subarray(8),w,h)};
  }
  check(['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(file.type),'Use PDF, DOCX or a photograph.',415);
  const stream=file.stream();
  stream.headers={'content-type':file.type,'content-length':file.size};
  const {bytes,format}=await importSyllabus(stream,true);
  return {bytes,format};
}

export async function coursework(s,a,itemId,bytes,contentType){
  let form,fields;
  try{
    form=await new Response(bytes,{headers:{'Content-Type':contentType}}).formData();
    fields=JSON.parse(form.get('fields'));
  }catch{throw new HttpError(400,'Choose the coursework files again.');}
  check(fields&&typeof fields==='object'&&!Array.isArray(fields),'Invalid coursework.');
  const student=itemId?learnerId(s,a):null;
  const batch=itemId?s.one("SELECT batch_id FROM learning_items WHERE tenant=? AND id=? AND kind='assignment'",a.tenant,itemId)?.batch_id:fields.batchId;
  check(batchScope(s,a).some(b=>b.id===batch),'Coursework unavailable.',404);
  if(!itemId)check(['material','assignment'].includes(fields.kind),'Attachments are supported on materials and assignments.');
  const files=form.getAll('attachment');
  check(files.length>0&&files.length<=4,'Choose one to four files.');
  const parsed=[];
  for(const file of files)parsed.push(await readFile(file));
  return s.transaction(()=>{
    const used=s.one('SELECT coalesce(sum(length(bytes)),0) AS n FROM coursework_files WHERE tenant=?',a.tenant).n;
    const copies=itemId||!Array.isArray(fields.extraBatches)?1:new Set([fields.batchId,...fields.extraBatches]).size;
    check(used+copies*parsed.reduce((n,x)=>n+x.bytes.length,0)<=64*mb,'The institute coursework file allowance is full. Please contact your educator.',413);
    if(itemId){
      check(!s.one('SELECT 1 FROM learning_submissions WHERE tenant=? AND item_id=? AND student_id=?',a.tenant,itemId,student),'Work already received.',409);
      if(!fields.body?.trim())fields.body='Submitted attached work.';
    }
    const result=itemId?submitAssignment(s,a,itemId,fields):publishLearning(s,a,fields);
    for(const target of result.ids||[result.id])for(const file of parsed)s.run('INSERT INTO coursework_files VALUES(?,?,?,?,?,?)',a.tenant,randomUUID(),target,student,file.format,file.bytes);
    return result;
  });
}
export function readCoursework(s,a,id){
  const row=s.one(`SELECT f.item_id,f.student_id,f.format,i.batch_id FROM coursework_files f
    JOIN learning_items i ON (i.tenant,i.id)=(f.tenant,f.item_id) WHERE f.tenant=? AND f.id=?`,a.tenant,id);
  check(row&&audienceFilter(s,a)(row)&&batchScope(s,a).some(b=>b.id===row.batch_id),'File unavailable.',404);
  if(row.student_id&&['parent','student'].includes(a.role)){
    check(s.one('SELECT 1 FROM student_access WHERE tenant=? AND user_id=? AND student_id=?',a.tenant,a.id,row.student_id),'File unavailable.',404);
  }
  return {format:row.format,bytes:Buffer.from(s.one('SELECT bytes FROM coursework_files WHERE tenant=? AND id=?',a.tenant,id).bytes)};
}
