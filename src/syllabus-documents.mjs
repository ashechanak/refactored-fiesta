import {check, HttpError} from './validation.mjs';
import {importSyllabus, syllabusBudget} from './syllabus-import.mjs';
import {localDate} from './core.mjs';
import {Worker} from 'node:worker_threads';

const types={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};

// The draft stays in the owner's browser. Revalidate the actual bytes at publication.
export async function readSyllabusUpload(bytes,contentType) {
  let form;
  try{
    form=await new Response(bytes,{headers:{'Content-Type':contentType}}).formData();
  }catch{throw new HttpError(400,'Unable to read the file upload. Choose the document again.')}
  const file=form.get('document');
  check(file instanceof File && file.size && form.getAll('document').length===1,'Choose one syllabus document.');
  let fields;
  try{fields=JSON.parse(form.get('fields'))}catch{throw new HttpError(400,'Invalid syllabus details.')}
  check(fields && typeof fields==='object' && !Array.isArray(fields),'Invalid syllabus details.');
  const stream=file.stream();
  stream.headers={'content-type':file.type,'content-length':file.size};
  const parsed=await importSyllabus(stream,true,true);
  const filename=file.name.split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim();
  check(filename.length<=240 && filename.toLowerCase().endsWith('.'+parsed.format),'Choose a document with the matching file extension and a shorter name.');
  return {fields,document:{filename,bytes:parsed.bytes,format:parsed.format}};
}

let pending;
async function renderCopy(details){
  // Share a render only while the exact same published edition is being requested.
  if(pending && Object.keys(details).every(key=>details[key]===pending.details[key]))return pending.result;
  check(!pending,'A syllabus PDF is being prepared. Try again shortly.',503);
  check(Buffer.byteLength(details.content)<=syllabusBudget(),'Insufficient memory to prepare this PDF. Read the syllabus online.',503);
  const result=new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./syllabus-pdf.mjs',import.meta.url),{
      workerData:details,resourceLimits:{maxOldGenerationSizeMb:128},execArgv:[]
    });
    const fail=()=>reject(new HttpError(503,'Could not prepare a PDF. Read the syllabus online or try again later.'));
    const timer=setTimeout(()=>{worker.terminate();fail()},45000);
    worker.once('message',result=>resolve(Buffer.from(result)));
    worker.once('error',fail);
    worker.once('exit',()=>{clearTimeout(timer);fail()});
  });
  pending={details,result};
  try{return await result}finally{pending=null}
}

export async function downloadSyllabus(store,tenant,id,kind,res,head){
  const row=store.one(`SELECT p.id,coalesce(nullif(p.state_name,''),board.name) AS board,
      level.name AS className,subject.name AS subject,term.name AS session,d.format,d.filename
    FROM public_syllabuses p
    JOIN batches b ON (b.tenant,b.id)=(p.tenant,p.batch_id)
    JOIN catalogue level ON (level.tenant,level.id)=(b.tenant,b.class_id)
    JOIN catalogue subject ON (subject.tenant,subject.id)=(p.tenant,p.subject_id)
    JOIN catalogue board ON (board.tenant,board.id)=(p.tenant,p.board_id)
    LEFT JOIN catalogue term ON (term.tenant,term.id)=(b.tenant,b.session_id)
    LEFT JOIN syllabus_documents d ON (d.tenant,d.publication_id)=(p.tenant,p.id)
    WHERE p.tenant=? AND p.id=? AND b.active=1 AND (b.ends_on IS NULL OR b.ends_on>=?)`,
    tenant,id,localDate(store,{tenant}));
  check(row && (kind==='pdf'||row.format),'Syllabus document unavailable.',404);
  const original=kind==='original'||row.format==='pdf';
  const format=original?row.format:'pdf';
  const name=original?row.filename:'Aptilore - '+row.className+' - '+row.subject+'.pdf';
  const safe=encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
  let bytes;
  if(!head){
    if(original)bytes=store.one('SELECT content FROM syllabus_documents WHERE tenant=? AND publication_id=?',tenant,id).content;
    else{
      const {content}=store.one('SELECT content FROM public_syllabuses WHERE tenant=? AND id=?',tenant,id);
      bytes=await renderCopy({...row,content});
    }
  }
  res.writeHead(200,{'Content-Type':types[format],'X-Robots-Tag':'noindex, nofollow',
    'Content-Disposition':`attachment; filename="Aptilore-syllabus.${format}"; filename*=UTF-8''${safe}`,
    'Content-Security-Policy':"default-src 'none'; sandbox",
    ...(bytes?{'Content-Length':bytes.length}:{})});
  res.end(bytes);
}
