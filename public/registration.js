import {profileDate} from './student-profile.js';
import {button,esc,field,dt,status} from './ui.js';
import {genderOptions,offersRequestedSubject} from './admission-form.js';

const owner=s=>s.session.user.role==='owner';
const flag=(text,name,value=false)=>field(text,name,{type:'checkbox',value,required:false});
const ref=(label,key,rows,value,placeholder='Assign later')=>field(label,key,{rows,value,placeholder,required:false});
const nav=(text,hash)=>`<a class="action-link" href="#${hash}">${text}</a>`;
const reqs=(s,r)=>s.reg.requests.filter(x=>r.app&&r.app.id===x.application||r.student&&r.student.id===x.student_id);
const heading=(title,copy,actions='')=>`<div class="page-heading"><div><h1>${title}</h1><p>${copy}</p></div><div class="reg-tools">${actions}</div></div>`;
const counts=s=>{
  const open=s.directory.applications.filter(x=>['pending','correction'].includes(x.status)).length;
  const asks=s.reg.requests.filter(x=>x.status==='Requested'&&x.student_id).length;
  return {open,asks};
};
export function shortcuts(s){
  const {open,asks}=counts(s);
  return `<section class="panel reg-shortcuts"><div class="reg-tools">
    ${nav('Student Accounts','registrations')}${button('New admission','admission')}${button('Create batch','batch')}
    ${button('Pending approvals','student-quick',{id:'pending'})}${button('Subject requests','student-quick',{id:'requests'})}
    ${owner(s)?button('Create student login','student-quick',{id:'needs login'}):''}${button('Assign batch','student-quick',{id:'students'})}${button('Student activity','student-quick',{id:'activity'})}
    ${nav('Manage fees','fees')}${owner(s)?nav('Manage faculty','settings'):''}${nav('Courses','editorial')}${nav('Learning materials','learning')}
    </div>${owner(s)&&s.reg.profileRequests?.length?'<p>'+nav('Profile requests awaiting review ('+s.reg.profileRequests.length+')','registrations')+'</p>':''}${s.reg.rules.notifications&&(open||asks)?`<p role="status">${open} open registration${open===1?'':'s'} · ${asks} new subject request${asks===1?'':'s'} · ${nav('Review requests','registrations')}</p>`:''}</section>`;
}
function entries(s){
  const d=s.directory,apps=new Map(d.applications.filter(x=>x.student_id).map(x=>[x.student_id,x]));
  return [...d.applications.filter(x=>!x.student_id).map(app=>({app})),...d.students.map(student=>({student,app:apps.get(student.id)}))].map(r=>{
    const st=r.student,a=r.app,login=st&&d.accounts.find(x=>x.id===st.user_id);
    const courses=st?d.enrolments.filter(x=>x.student_id===st.id).map(x=>d.batches.find(b=>b.id===x.batch_id)).filter(Boolean):[];
    const items=reqs(s,r).filter(x=>x.status!=='Withdrawn');
    return {...r,items,courses,login,id:st?.id||a.id,name:st?.name||a.name,when:a?.created_at||st?.admitted_on,
      email:st?(st.email||login?.email||''):(a?.email||''),label:!st?a.status:(login?(login.active?'active':'suspended'):!owner(s)?'approved':st.has_login?'approved':'needs login'),
      multi:new Set(courses.map(x=>x.subject_id)).size>1};
  });
}
function cards(s){
  const all=entries(s),rows=all.filter(x=>x.student),{open,asks}=counts(s);
  const metrics=[['All registrations',all.length,'all'],['Pending',open,'pending'],['Approved profiles',rows.length,'students'],
    ...(owner(s)?[['Active logins',rows.filter(x=>x.login?.active).length,'active'],['Suspended',rows.filter(x=>x.login&&!x.login.active).length,'suspended']]:[]),
    ['Rejected',all.filter(x=>x.label==='rejected').length,'rejected'],['No batch',rows.filter(x=>!x.courses.length).length,'unassigned'],['Multiple subjects',rows.filter(x=>x.multi).length,'multi'],['New requests',asks,'requests']];
  return `<div class="reg-metrics">${metrics.map(([title,n,filter])=>`<button type="button" data-filter-reg="${filter}"><strong>${n}</strong>${title}</button>`).join('')}</div>`;
}
export function accountsView(s){
  const isOwner=owner(s);
  const rows=entries(s).sort((a,b)=>b.when.localeCompare(a.when));
  return heading('Student Accounts','Review applications, manage access and assign subjects independently.',button('New registration','admission',{type:'primary',symbol:'plus'}))+
    (isOwner&&s.reg.profileRequests?.length?`<section class="panel reg-section review-queue">
      <h2>Profile requests · ${s.reg.profileRequests.length}</h2>
      ${s.reg.profileRequests.map(r=>`<div><span><strong>${esc(r.name)}</strong><small>${esc(r.number)} · ${profileDate(r.created_at,s.session)}</small></span>${button('Review changes','profile-review',{id:r.id,type:'primary'})}</div>`).join('')}
    </section>`:'')+
    cards(s)+`<section class="panel reg-section"><div class="reg-tools">
    <label>Search<input type="search" id="reg-search" placeholder="Name, email or subject"></label>
    <label>Show<select id="reg-filter">${[['all','All records'],['pending','Pending applications'],['students','Approved accounts'],['requests','New subject requests'],['unassigned','Without batches'],['multi','Multiple subjects'],['rejected','Rejected'],...(isOwner?[['active','Active'],['suspended','Suspended'],['needs login','Needs login']]:[])].map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>
    <label>Sort<select id="reg-sort"><option value="recent">Most recent</option><option value="name">Name A–Z</option><option value="old">Oldest first</option></select></label></div>
    <div class="reg-tools reg-bulk"><span id="reg-count" role="status">${rows.length} records</span>${isOwner?button('Approve selected','reg-bulk-account')+button('Assign batch','reg-bulk-enrol'):''}${nav('All admissions','admissions')}</div>
    <div id="reg-list">${rows.map(r=>{
      const a=r.app,st=r.student,open=!st&&a.status!=='rejected';
      const tags=[r.label,st?'students':'',st&&!r.courses.length?'unassigned':'',r.multi?'multi':'',open?'pending':'',st&&r.items.some(x=>x.status==='Requested')?'requests':''];
      return `<article class="reg-row" data-tags="${tags.join('|')}" data-name="${esc(r.name)}" data-when="${esc(r.when)}">
        <div class="reg-title">${isOwner&&(open||st)?`<input type="checkbox" data-kind="${open?'account':'enrol'}" aria-label="Select ${esc(r.name)}" value="${esc(r.id)}">`:''}
        <div class="reg-student"><small>Student name</small><strong>${esc(r.name)}</strong><small>${esc(r.email||'No email yet')} · ${dt(r.when)}</small></div>
        <div class="reg-gender"><small>Gender</small><strong>${esc((st||a).gender||'Not recorded')}</strong></div>
        ${status(r.label)}</div>
        ${st?`<div class="reg-tools">${button('Edit name & gender','reg-profile',{id:st.id,type:'primary'})}
          ${button(st.has_photo?'Change photo':'Add photo','student-photo',{id:st.id,symbol:'camera'})}</div>`:open?button('Edit name & gender','admission',{id:a.id,type:'primary'}):''}
        ${r.login?.email&&r.login.email!==r.email?'<small>Sign-in email · '+esc(r.login.email)+'</small>':''}
        <small>Academic session · ${esc(st?.session||a?.session||'To be confirmed')}</small>
        <div class="reg-pills">${r.items.map(x=>`<span>${esc(x.name)} · ${esc(x.status)}</span>`).join('')||'<small>No subject selected</small>'}</div>
        ${st?`<small>${esc(r.courses.map(b=>b.name||('Unnamed batch #'+b.id)).join(' · ')||'No batch assigned')}</small>`:''}
        <div class="reg-tools">
        ${a?button(open?'Review & approve':'Details','admission-detail',{id:a.id}):''}
        ${open||st?button('Subjects','reg-subjects',{id:r.id}):''}
        ${st?button('Assign batch','enrol',{id:st.id})+button('Photo & ID','student-profile',{id:st.id}):''}
        ${st&&isOwner?(r.login?button(r.login.active?'Suspend':'Reactivate','account-access',{id:r.login.id})+(r.login.active?button('Reset access','reg-reset',{id:r.login.id}):''):button('Create student login','student-login',{id:st.id,type:'primary'})):''}</div></article>`;
    }).join('')}</div></section>
    <div class="reg-history"><section class="panel"><h2>Recent registrations</h2>${s.directory.applications.slice(0,6).map(x=>`<p>${esc(s.directory.students.find(st=>st.id===x.student_id)?.name||x.name)} · ${dt(x.created_at)}</p>`).join('')||'No registrations yet.'}</section>
    <section class="panel"><h2>Account activity</h2>${s.reg.activity.slice(0,10).map(x=>`<p><strong>${esc(x.name||'Academy')}</strong> · ${esc(x.event)}<small>${esc(new Date(x.created_at).toLocaleString('en-IN'))}</small></p>`).join('')||'No changes yet.'}</section></div>`;
}
export function filterRecords(which){
  const list=document.querySelector('#reg-list');if(!list)return;
  const q=document.querySelector('#reg-search').value.trim().toLowerCase(),select=document.querySelector('#reg-filter'),sort=document.querySelector('#reg-sort').value;
  if(which)select.value=which;
  const rows=[...list.children].sort((a,b)=>sort==='name'?a.dataset.name.localeCompare(b.dataset.name):a.dataset.when.localeCompare(b.dataset.when)*(sort==='recent'?-1:1));
  let count=0;
  for(const row of rows){
    row.hidden=!(select.value==='all'||row.dataset.tags.split('|').includes(select.value))||!row.textContent.toLowerCase().includes(q);
    if(row.hidden&&row.querySelector('input'))row.querySelector('input').checked=false;
    if(!row.hidden)count++;
    list.append(row);
  }
  document.querySelector('#reg-count').textContent=count+' matching records';
}
const requirements={school:'Require school name',email:'Require email',level:'Require class',board:'Require board',subject:'Require a subject',batch:'Require a preferred batch at registration',branch:'Require a branch for active batches',session:'Require an academic session',consultation:'Confirm consultation before approval',documents:'Confirm document review before approval',profile:'Require email, school, class and board for approval',free:'Allow free public registration',multiple:'Allow multiple subjects per request',notifications:'Show in-app registration alerts',automatic:'Automatically approve eligible free accounts'};
export const settingsPanel=()=>`<section class="panel reg-section"><h2>Registration and Administrative Requirements</h2><p>Choose what families must provide and how applications are approved.</p>${button('Edit requirements','reg-settings')}</section>`;
export function personal(s){
  const d=s.personal;
  return `<section class="panel reg-section"><h2>My registration</h2><p>${esc(d.profile.stage||'Account approved')} · ${esc(d.profile.name)} · ${esc(s.session.user.email)}</p>
  <p>${esc([d.profile.school_name,...d.catalogue.filter(c=>[d.profile.class_id,d.profile.board_id,d.profile.session_id].includes(c.id)).map(x=>x.name)].filter(Boolean).join(' · ')||'Academic details can be added later.')}</p><div class="reg-pills">${d.requests.map(x=>`<span>${esc(x.name)} · ${esc(x.status)}</span>`).join('')||'Choose subjects when you’re ready.'}</div>
  <div class="reg-tools">${button('Request subjects','reg-request',{type:'primary'})}<a href="#subjects">Courses</a><a href="#books">Syllabus library</a><a href="#books">Free materials</a>${nav('Announcements','notices')}${button('My profile','my-profile')}${button('Account settings','reg-personal')}</div>
  <details><summary>Recent updates</summary>${d.updates.map(x=>`<p>${esc(x.event)} · ${dt(x.created_at)}</p>`).join('')}</details></section>`;
}

const checkList=(rows,multiple)=>`<fieldset class="subject-pick wide"><legend>Available subjects</legend><div class="subject-options">${rows.map(x=>`<label><input type="${multiple?'checkbox':'radio'}" name="addSubject" value="${esc(x.id)}">${esc(x.name)}</label>`).join('')}</div></fieldset>`;
export function action(action,id,{state:s,api,showDialog,notice}){
  const d=s.directory,grid=(...items)=>'<div class="form-grid">'+items.join('')+'</div>';
  const cat=k=>d.catalogue.filter(x=>x.kind===k);
  const checked=(form,k)=>!!form.elements[k]?.checked;
  if(action==='reg-recover')return showDialog('Reset student password','Ask the academy owner to verify your identity and give you a one-time code. It expires in 15 minutes.',grid(
    field('Sign-in email','email',{type:'email'}),field('One-time code','code'),field('New student password · 6–20 characters, upper and lower case, number and symbol, no spaces','password',{type:'password',maxlength:20,wide:true})),{
    label:'Set password',submit:async data=>{await api('/api/reset-student','POST',data);notice('Password updated. Sign in again.')}});
  if(action==='reg-personal')return showDialog('Account settings',s.session.user.email+' · Changing your password signs out all sessions.',
    grid(field('Current password','current',{type:'password'}),field('New student password · 6–20 characters, upper and lower case, number and symbol, no spaces','password',{type:'password',maxlength:20}))+
    '<p>Forgot your password? Ask the owner for a private reset code.</p><details><summary>Privacy and account removal</summary><p>To request removal of a sign-up link, contact the institute or ask a parent to contact the owner. Specify Google or Facebook and whether you want the admission application reviewed for deletion. Never send passwords, verification codes or identity documents.</p></details>',{
      label:'Change password',submit:async data=>{await api('/api/student-password','POST',data);location.replace('/login/student')}
    });
  if(action==='reg-reset')return showDialog('Reset student access','Verify the student or guardian privately before sharing a code.',flag('I verified the recipient’s identity','verified'),{
    label:'Generate one-time code',submit:async(_,f)=>{
      if(!checked(f,'verified'))throw Error('Confirm that you verified the recipient.');
      const {code}=await api('/api/accounts/'+id+'/reset','POST');
      return ()=>showDialog('One-time reset code','Valid for 15 minutes. Share privately, then close this window.',`<code style="overflow-wrap:anywhere">${esc(code)}</code><p>Open Student login → Reset password. After the reset all old sessions expire.</p>`);
    }});
  if(action==='reg-settings')return showDialog('Registration and Administrative Requirements','Registration fields apply to families. Staff can fill academic details later. Guardian consent and authorization checks always apply. Automatic approval only activates accounts with an email and password. Document checks are confirmed by staff offline.',grid(
    ...Object.entries(requirements).map(([k,v])=>flag(v,k,s.reg.rules[k]))),{wide:true,label:'Save requirements',submit:async(_,f)=>{
      await api('/api/registration-settings','POST',Object.fromEntries(Object.keys(requirements).map(k=>[k,checked(f,k)])));
      notice('Registration requirements saved.');
    }});
  if(action.startsWith('reg-bulk-')){
    const mode=action.slice('reg-bulk-'.length);
    const selected=[...document.querySelectorAll('#reg-list input:checked')];
    if(!selected.length||selected.some(x=>x.dataset.kind!==mode))return notice(mode==='account'?'Select only pending applications.':'Select only approved profiles.',true);
    return showDialog(mode==='account'?'Approve accounts only':'Assign a batch',selected.length+' selected · Changes are saved together. No automatic invoices.',
      '<p>'+selected.map(x=>esc(x.closest('article').querySelector('strong').textContent)).join(', ')+'</p>'+
      (mode==='enrol'?field('Destination batch','batchId',{rows:d.batches.filter(x=>x.active),placeholder:'Choose a batch'}):confirmChecks(s.reg.rules))+
      flag('Confirm this action for all selected students','confirm'),{label:'Confirm changes',submit:async(b,f)=>{
        await api('/api/registrations/bulk','POST',{mode,batchId:b.batchId,confirm:checked(f,'confirm'),consulted:checked(f,'consulted'),documents:checked(f,'documents'),ids:selected.map(x=>x.value)});
        notice('Updated '+selected.length+' records.');
      }});
  }
  if(action==='reg-profile'){
    const p=d.students.find(x=>x.id===id);
    return showDialog('Edit student profile','The student number and sign-in email stay the same.',grid(
      field('Student name','name',{value:p.name,maxlength:150}),
      ref('Gender','gender',genderOptions,p.gender,'Not recorded'),
      field('Date of birth','dob',{type:'date',value:p.dob||'',max:s.session.today,required:false}),
      field('Student phone','phone',{type:'tel',value:p.phone,required:false,maxlength:25}),
      field('Contact email','email',{type:'email',value:p.email,required:false,maxlength:180}),
      field('Parent or guardian name','guardian',{value:p.guardian,required:false,maxlength:150}),
      field('Parent or guardian phone','guardianPhone',{type:'tel',value:p.guardian_phone,required:false,maxlength:25}),
      field('School','schoolName',{value:p.school_name,required:false}),
      ref('Class','classId',cat('class'),p.class_id),ref('Board','boardId',cat('board'),p.board_id),ref('Academic session','sessionId',cat('session'),p.session_id)),{
        wide:true,label:'Save changes',submit:async b=>{await api('/api/students/'+id,'PATCH',b);notice('Student profile updated.')}});
  }
  if(action==='reg-batch'){
    const p=d.batches.find(x=>x.id===id)||{};
    return showDialog(p.id?'Edit batch':'Create batch','All fields are optional. Unnamed batches are shown by ID. Editing a published batch takes it off the public list until reviewed. Filling an unset class applies it to all batch history; conflicting student classes are blocked. Subject is locked once enrolled.',grid(
      field('Batch name','name',{value:p.name,required:false}),field('Status','lifecycle',{rows:[['draft','Draft'],['active','Active'],['suspended','Suspended'],['archived','Archived']],value:p.lifecycle||'active',required:false}),
      ref('Class','classId',cat('class'),p.class_id),ref('Subject','subjectId',cat('subject'),p.subject_id),
      ref('Board','boardId',cat('board'),p.board_id),ref('Faculty','teacherId',d.accounts.filter(x=>x.role==='faculty'),p.teacher_id),
      ref('Branch','branchId',cat('branch'),p.branch_id),ref('Academic session','sessionId',cat('session'),p.session_id),
      field('Capacity','capacity',{type:'number',min:1,required:false,value:p.capacity,placeholder:'No limit set'}),
      field('Monthly fee (INR)','fee',{type:'number',min:0,step:'.01',value:p.fee_paise==null?'':p.fee_paise/100,placeholder:'0 for free or leave blank',required:false}),
      field('Starts on','startsOn',{type:'date',required:false,value:p.starts_on}),field('Ends on','endsOn',{type:'date',required:false,value:p.ends_on}),
      p.enrolled?flag('Confirm fee change for future invoices','confirmFee'):''
    ),{pausable:!p.id,wide:true,label:'Save batch',submit:async (b,f)=>{
      await api('/api/batches'+(id?'/'+id:''),id?'PATCH':'POST',{...b,confirmFee:checked(f,'confirmFee')});notice('Batch saved.');
    }});
  }
  if(action==='reg-subjects'||action==='reg-request'){
    const self=action==='reg-request',entry=self?null:entries(s).find(x=>x.id===id);
    const current=self?s.personal.requests:reqs(s,entry);
    const person=self?s.personal.profile:entry.student||entry.app;
    const pool=self?s.personal.catalogue:d.catalogue;
    const lookup=k=>pool.find(x=>x.id===person[k+'_id'])?.name||'';
    const available=pool.filter(x=>x.kind==='subject'&&!current.some(r=>r.subject_id===x.id&&r.status!=='Withdrawn')&&offersRequestedSubject(lookup('board'),{class_name:lookup('class'),subject:x.name}));
    const editable=current.filter(x=>x.status!=='Withdrawn');
    const list=self?'':grid(...editable.map(r=>field(r.name,'review-'+r.id,{rows:r.status==='Enrolled'?['Enrolled','Completed','Withdrawn']:['Requested','Approved','Pending','Rejected','Completed',['Withdrawn','Remove request']],value:r.status})));
    showDialog(self?'Request more subjects':'Manage subject requests',self?'New requests go to the academy for review.':'Approval does not enrol a student. Use Assign batch separately for each subject.',
      (!self&&editable.length?'<button type="button" class="button" id="approve-all">Approve all requests</button>':'')+list+
      (!self&&current.some(x=>x.status==='Enrolled')?flag('End all linked batches for subjects changed from Enrolled to Completed or Withdrawn','confirmEnd'):'')+
      checkList(available,!self||s.personal.multiple)+flag('Other subject','other')+field('Other subject name (optional)','otherSubject',{required:false,maxlength:100}),{
      label:self?'Send request':'Save subject decisions',wide:true,submit:async(b,f)=>{
        const decisions=self?[]:editable.filter(x=>b['review-'+x.id]!==x.status).map(x=>({id:x.id,status:b['review-'+x.id],version:x.updated_at}));
        await api('/api/subject-requests','POST',{student:entry?.student?.id,application:entry?.app?.id,subjectIds:new FormData(f).getAll('addSubject'),other:checked(f,'other'),otherSubject:b.otherSubject,confirmEnd:checked(f,'confirmEnd'),decisions});
        notice(self?'Request sent.':'Subject decisions saved.');
      }});
    const all=document.querySelector('#approve-all');
    if(all)all.onclick=()=>document.querySelectorAll('select[name^=review-]').forEach(x=>{if(['Requested','Pending'].includes(x.value))x.value='Approved'});
  }
}
export function confirmChecks(r){
  return (r.documents?flag('Documents reviewed offline','documents'):'')+(r.consultation?flag('Consultation completed','consulted'):'');
}
