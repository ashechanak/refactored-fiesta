import {button,esc,field} from './ui.js';
import {portrait,bindPortrait,photoLimitMB} from './academics.js';
import {genderOptions} from './admission-form.js';

const labels={name:'Student name',loginEmail:'Sign-in email',email:'Contact email',phone:'Student phone',schoolName:'School',gender:'Gender',dob:'Date of birth'};
const display=x=>esc(x||'Not recorded');
export const profileDate=(value,session)=>new Intl.DateTimeFormat('en-IN',{
  day:'numeric',month:'short',year:'numeric',timeZone:session.institute.timezone
}).format(new Date(value));
const byId=id=>'/api/profile-requests/'+encodeURIComponent(id);

function identity(p,photoControl=''){
  return `<div class="my-identity">${portrait(p)}<div><small>Student · ${esc(p.number)}</small>
    <div class="profile-name"><h3>${esc(p.name)}</h3>${photoControl}</div><span>Sign-in email · ${esc(p.loginEmail)}</span></div></div>`;
}
function comparison(p,r){
  const line=(label,before,after)=>`<div><strong>${label}</strong>
    <div><small>Current</small>${before}</div><div><small>Requested</small>${after}</div></div>`;
  return '<div class="profile-compare">'+Object.entries(r.changes).map(([k,v])=>line(labels[k],display(p[k]),display(v))).join('')+
    (r.photo?line('Profile picture',portrait(p),`<img class="student-picture" alt="Requested photo" src="data:image/png;base64,${r.photo}">`):'')+'</div>';
}

function profileView({profile:p,request:r},{showDialog,session}){
  const pending=r?.status==='pending';
  const decision=r?`<section class="profile-status"><strong>${pending?'Awaiting owner approval':'Request '+esc(r.status)} · ${profileDate(r.decided_at||r.created_at,session)}</strong>
    ${r.note?'<p>'+esc(r.note)+'</p>':''}${pending?comparison(p,r):''}</section>`:'';
  const details=['className','schoolName','email','phone','gender','dob'].map(k=>`<div><dt>${k==='className'?'Class':labels[k]}</dt><dd>${display(p[k])}</dd></div>`).join('');
  showDialog('My profile','Your profile picture also appears on your student ID card.',
    identity(p,pending?'':button(p.has_photo?'Change photo':'Add photo','profile-photo',{symbol:'camera'}))+decision+`<dl class="detail-grid my-fields">${details}</dl>
    <p class="profile-help"><a href="#passport" class="action-link" data-action="close">Learning Passport</a> · Your current details stay in place until the institute owner approves your request.</p>`,
    {wide:true,footer:button('Account settings','reg-personal')+
      (pending?button('Withdraw request','profile-withdraw',{id:r.id}):button('Edit profile & photo','profile-edit',{type:'primary'}))});
}

function edit(p,ctx,photoOnly=false){
  const {showDialog,api,notice,session}=ctx;
  const text=(k,options={})=>field(labels[k],k,{value:p[k]||'',maxlength:150,required:false,...options});
  const upload=`<div class="portrait-editor my-upload${photoOnly?' photo-only':''}">${portrait(p)}<canvas width="240" height="240" hidden aria-label="New profile picture preview"></canvas>
    <div><label class="field"><span>${photoOnly?'Choose a profile picture':'New profile picture (optional)'}</span><input type="file" accept="image/png,image/jpeg,image/webp" ${photoOnly?'required':''}></label>
    <p class="photo-result" role="status">PNG, JPEG or WebP up to ${photoLimitMB} MB. Preview the square crop before sending.</p>
    <label class="checkbox" hidden><input type="checkbox" name="photoConsent">I have permission to use this picture on my profile and ID card.</label></div></div>`;
  const fields=photoOnly?'':`<div class="form-grid">${text('name',{required:true})}${text('gender',{rows:genderOptions,placeholder:'Not recorded',required:!!p.gender})}
    ${text('loginEmail',{type:'email',required:true,maxlength:180})}${text('email',{type:'email',maxlength:180})}
    <p class="wide profile-help">A new sign-in email will sign you out on approval. Use the new email or your student number with your existing password. Contact email is separate.</p>
    ${text('phone',{type:'tel',maxlength:25})}${text('dob',{type:'date',max:session.today})}${text('schoolName',{wide:true})}</div>`;
  showDialog(photoOnly?(p.has_photo?'Change profile picture':'Add profile picture'):'Request profile changes',
    photoOnly?p.name+' · Your picture will appear on your profile and ID card after owner approval.':'Only the details you change will be sent to the owner.',
    upload+fields,
    {wide:!photoOnly,label:'Send for owner approval',submit:async(data,f)=>{
      const changes={};
      if(!photoOnly)for(const k of Object.keys(labels)){
        if(data[k].trim()!==(p[k]||''))changes[k]=data[k].trim();
      }
      const canvas=f.querySelector('canvas');
      if(f.querySelector('input[type=file]').files.length){
        if(canvas.hidden||!f.elements.photoConsent.checked)throw Error('Preview the picture and confirm permission first.');
        const pixels=canvas.getContext('2d').getImageData(0,0,240,240).data;
        let binary='';
        for(let i=0;i<pixels.length;i+=8192)binary+=String.fromCharCode(...pixels.subarray(i,i+8192));
        changes.pixels=btoa(binary);
        changes.consent=true;
      }
      if(!Object.keys(changes).length)throw Error('Change a detail or choose a new picture first.');
      await api('/api/my-profile','POST',changes);
      notice('Request sent to the owner.');
      return ()=>profileAction('my-profile',null,ctx);
    }});
  const box=document.querySelector('.my-upload');
  bindPortrait(box);
  const consent=box.querySelector('.checkbox'),input=box.querySelector('input[type=file]');
  input.addEventListener('change',()=>{
    const needed=!!input.files.length;
    consent.hidden=!needed;
    const check=consent.querySelector('input');
    check.checked=false;check.required=needed;
  });
}

export async function profileAction(action,id,ctx){
  const {api,showDialog,notice}=ctx;
  if(action==='my-profile')return profileView(await api('/api/my-profile'),ctx);
  if(action==='profile-photo'||action==='profile-edit'){
    const info=await api('/api/my-profile');
    if(info.request?.status==='pending'){
      notice('A request is pending. Wait for review or withdraw it to submit a new photo.');
      return profileView(info,ctx);
    }
    return edit(info.profile,ctx,action==='profile-photo');
  }
  if(action==='profile-withdraw')return showDialog('Withdraw this request?','Your current details and profile picture will stay the same.','',{
    label:'Withdraw request',submit:async()=>{
      await api(byId(id),'POST',{status:'withdrawn'});
      notice('Profile request withdrawn.');
      return ()=>profileAction('my-profile',null,ctx);
    }});
  if(action==='profile-review'){
    const {request:r,profile:p,stale}=await api(byId(id));
    const emailChange=!!r.changes.loginEmail;
    const decisions=stale?[['declined','Decline request']]:[['approved','Approve changes'],['declined','Decline request']];
    return showDialog('Review profile changes','Requested on '+profileDate(r.created_at,ctx.session),
      (p?identity(p)+comparison(p,r):'')+
      (stale?'<p class="profile-help">The profile changed or is no longer active. Decline this request and ask the student to submit again.</p>':'')+
      (emailChange&&!stale?'<label class="checkbox verify-address"><input type="checkbox" name="verified">I verified the new sign-in email with the student or guardian. Approval signs the student out.</label>':'')+
      field('Decision','status',{rows:decisions,placeholder:'Choose a decision'})+
      field('Note to student (optional)','note',{required:false,maxlength:300}),
      {wide:true,label:'Save decision',submit:async(b,f)=>{
        await api(byId(id),'POST',{status:b.status,note:b.note,verified:!!f.elements.verified?.checked});
        notice(b.status==='approved'?'Changes approved and applied.':'Request declined. Current details kept.');
      }});
  }
}
