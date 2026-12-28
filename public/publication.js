import {esc as e,field,button,table} from './ui.js';
import {toolNames,programmeTypes,resourceTypes} from './academy-options.js';

export function publishingDesk({programmes=[],bookings=[],enquiries=[]}){
 const panel=(title,content)=>'<section class="panel"><div class="panel-head"><h2>'+title+'</h2></div>'+content+'</section>';
 return panel('Demo bookings',table(['Family','Request','Preferred time','Decision','Action'],bookings.map(row=>{
   const q=enquiries.find(r=>r.id===row.id);
   return [
     e(row.student)+'<small>'+e(row.school)+' · '+e(row.board)+'</small>'+e(q?.name)+'<small>'+e(q?.phone)+' '+e(q?.email)+'</small>',
     e(row.level)+' · '+e(row.subject)+'<small>'+e(q?.message)+'</small>',
     e(row.preferred?.replace('T',' ')||'To arrange')+'<small>'+e(row.mode)+'</small>',
     e(row.decision)+'<small>'+e(row.scheduled?.replace('T',' '))+'</small>',
     row.decision!=='Cancelled'?button('Manage','editor-booking',{id:row.id}):'Closed'
   ];
 }),'Demo requests will appear here.'))+
 panel('Programme directory',table(['Active batch','Educator','Publication','Action'],programmes.map(p=>[
   e(p.name)+'<small>'+(p.starts_on&&p.ends_on?e(p.starts_on)+' to '+e(p.ends_on):'Dates undecided')+'</small>',e(p.educator||'Unassigned'),p.live?'Published':'Private',button('Configure','editor-programme',{id:p.id})
 ]),'Create a batch and assign an educator under Batches to offer a programme.'));
}
export function managePublication(action,id,{state,showDialog,api,notice}){
 const data=state.data;
 if(action==='editor-booking'){
  const r=data.bookings.find(x=>x.id===id);
  showDialog('Manage demonstration',r.student+' · '+r.subject,field('Decision','decision',{rows:['Approved','Rescheduled','Cancelled']})+field('Class time in academy time zone','scheduled',{type:'datetime-local',required:false,value:r.scheduled||r.preferred})+'<p>Confirm the arrangement with the family directly. No message is sent automatically.</p>',{submit:async b=>{
   await api('/api/demo-bookings/'+id,'POST',{...b,revision:r.revision});notice('Demo updated. Contact the family directly.');
  }});
 }else if(action==='editor-programme'){
  const p=data.programmes.find(x=>x.id===id);
  const form='<div class="form-grid">'+field('Programme','category',{rows:programmeTypes,value:p.category})+field('Mode','mode',{rows:['Online','Offline','Hybrid'],value:p.mode})+
    field('Monthly fee in rupees','fee',{required:false,value:p.fee_paise==null?'':(p.fee_paise/100).toFixed(2)})+field('Batch capacity','capacity',{type:'number',required:false,value:p.capacity})+
    field('Apply changed fee and capacity to the actual batch, even when saving privately. Existing invoices stay unchanged.','confirmTerms',{type:'checkbox'})+
    ['schedule','objectives','syllabus'].map((k,i)=>field(['Public schedule','Learning objectives','Course syllabus'][i],k,{type:'textarea',value:p[k],maxlength:k==='syllabus'?undefined:800,wide:true,required:false})).join('')+
    field('Publication','publication',{rows:[['private','Save privately / unpublish'],['public','Publish']],value:p.live?'public':'private'})+
    field('I confirm the programme, public fee and educator permission','consent',{type:'checkbox'})+'</div><details><summary>Preview programme</summary><p data-course-preview style="white-space:pre-line"></p></details>';
  showDialog('Publish a programme',p.name+' · '+(p.educator||'Assign an educator first'),form,{wide:true,submit:async(b,f)=>{
    await api('/api/programme-publications/'+id,'POST',{...b,confirmTerms:f.elements.confirmTerms.checked,revision:p.revision||0,live:b.publication==='public',consent:f.elements.consent.checked});notice('Programme settings saved.');
  }});
  const preview=document.querySelector('[data-course-preview]'),f=preview.closest('form');
  const refresh=()=>{preview.textContent=[p.name,p.educator,p.starts_on&&p.ends_on?p.starts_on+' to '+p.ends_on:'Dates undecided',f.elements.fee.value?'INR '+f.elements.fee.value+' per month':'Fee undecided',f.elements.capacity.value?Math.max(0,f.elements.capacity.value-p.enrolled)+' seats':'Open registration',...['category','mode','schedule','objectives','syllabus'].map(k=>f.elements[k].value)].join('\n')};
  f.addEventListener('input',refresh);refresh();
 }else{
  const r=data.settings;
  const fields=(xs,k)=>xs.map((x,i)=>field(x,k+i,{type:'checkbox',value:r[k].includes(x)})).join('');
  showDialog('Demo times and studio tools','Choose the learning modes you actually offer. With no slots, families can suggest a time.',field('Choose a demo time in the academy time zone','candidate',{type:'datetime-local',required:false})+'<button type="button" class="button secondary" data-add-slot>Add time</button><p role="status" data-slot-info></p>'+field('Available times · remove a line to withdraw that time','slots',{value:r.slots.join('\n'),type:'textarea',required:false,maxlength:6000})+fields(['Online','Offline'],'modes')+'<h3>Learning Studio</h3><div class="form-grid">'+fields(toolNames,'tools')+'</div>',{wide:true,submit:async(b,f)=>{
   const enabled=(xs,k)=>xs.filter((_,i)=>f.elements[k+i].checked);
   await api('/api/web-settings','POST',{slots:b.slots,revision:r.revision,modes:enabled(['Online','Offline'],'modes'),tools:enabled(toolNames,'tools')});notice('Website settings saved.');
  }});
  const add=document.querySelector('[data-add-slot]'),form=add.form;
  add.onclick=()=>{
   const {candidate,slots}=form.elements,info=form.querySelector('[data-slot-info]');
   if(!candidate.value){info.textContent='Choose a date and time first.';return}
   slots.value=[...new Set([...slots.value.split(/\s+/).filter(Boolean),candidate.value])].sort().join('\n');
   candidate.value='';info.textContent='Time added. Select Save to publish your changes.';
  };
 }
}
export function resourceForm(p){
 const x=p.extras||{};
 return '<details><summary>Library upload and publication rights</summary><p>Choose Knowledge Vault or Open Classroom. Upload an authorised PDF, DOC or DOCX up to 5 MB. Use Page photograph for images. Only publish files you have checked for safety and permission.</p><div class="form-grid">'+
  '<label class="field">Educational document<input type="file" data-resource accept=".pdf,.doc,.docx"></label>'+
  (x.fileId?field('Detach existing document','detach',{type:'checkbox'}):'')+
  field('Resource type','resourceType',{rows:resourceTypes,value:x.resourceType,placeholder:'Select type',required:false})+
  Object.entries({board:'Board',chapter:'Chapter',session:'Academic session',difficulty:'Difficulty',language:'Language',pages:'Page count if known',rights:'Rights, licence or source'}).map(([k,label])=>field(label,k,{required:false,value:x[k]})).join('')+'</div></details>';
}
export async function attachResource(f,b,p){
 const input=f.querySelector('[data-resource]'),file=input.files[0];
 b.fileId=b.detach?'':p.extras?.fileId;
 if(!file)return;
 if(file.size>5242880)throw Error('Choose a document up to 5 MB.');
 const type={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}[file.name.split('.').pop().toLowerCase()];
 if(!type)throw Error('Choose a PDF or Word document.');
 const response=await fetch('/api/resource-file',{method:'POST',headers:{'Content-Type':type},body:file});
 const result=await response.json();
 if(!response.ok)throw Error(result.error);
 b.fileId=result.id;
}
