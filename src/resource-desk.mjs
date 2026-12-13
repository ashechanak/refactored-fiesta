import {randomUUID} from 'node:crypto';
import {importSyllabus} from './syllabus-import.mjs';
import {library} from './editorial.mjs';
import {check,str,choice} from './validation.mjs';

export async function storeFile(s,a,req){
 check(['owner','administrator'].includes(a.role),'Editorial access required.',403);
 const {bytes,text,format}=await importSyllabus(req,true);
 const id=randomUUID();
 s.run('INSERT INTO public_files VALUES(?,?,?,?,?,?)',a.tenant,id,format,bytes,text,new Date().toISOString());
 return {id,text,format,bytes:bytes.length};
}
export function serveResource(s,t,id,res,head){
 const page=library(s,t).find(p=>p.extras?.fileId===id);
 check(page,'Document not available.',404);
 const file=s.one('SELECT kind,content FROM public_files WHERE tenant=? AND id=?',t,id);
 check(file,'Document not available.',404);
 res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+page.slug+'.'+file.kind+'"','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Length':file.content.length});
 res.end(head?undefined:file.content);
}
export function publishedResources(s,t,pages){
 const out={};
 for(const p of pages){
   if(!['Knowledge Vault','Open Classroom'].includes(p.kind))continue;
   const x=p.extras||{};
   const file=x.fileId?s.one('SELECT search_text FROM public_files WHERE tenant=? AND id=?',t,x.fileId):null;
   const image=x.image?s.one('SELECT length(content) AS bytes FROM editorial_images WHERE tenant=? AND id=?',t,x.image):null;
   out[p.slug]={text:file?.search_text||'',imageBytes:image?.bytes};
 }
 return out;
}
export function notebook(s,a,b){
 if(b){
  const kind=choice(b.kind,['bookmark','search'],'record');
  const item=str(b.item,'Item',{max:120});
  check(kind==='search'||/^(?:lesson-\d+|page-[a-z0-9-]+)$/.test(item),'Invalid resource.');
  s.transaction(()=>{
   if(b.remove===true)s.run('DELETE FROM library_activity WHERE tenant=? AND user_id=? AND kind=? AND item=?',a.tenant,a.id,kind,item);
   else {
    s.run('INSERT OR REPLACE INTO library_activity VALUES(?,?,?,?,?)',a.tenant,a.id,kind,item,new Date().toISOString());
    s.run('DELETE FROM library_activity WHERE rowid IN (SELECT rowid FROM library_activity WHERE tenant=? AND user_id=? AND kind=? ORDER BY modified DESC,rowid DESC LIMIT -1 OFFSET ?)',a.tenant,a.id,kind,kind==='search'?10:500);
   }
  });
 }
 return s.all('SELECT kind,item FROM library_activity WHERE tenant=? AND user_id=? ORDER BY modified DESC',a.tenant,a.id);
}
