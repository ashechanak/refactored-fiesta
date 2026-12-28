import {esc,field,initials,table} from './ui.js';

export const photoLimitMB=15;
export const photoPath=id=>'/api/students/'+encodeURIComponent(id)+'/photo';
export const portrait=p=>p.has_photo
  ? `<img class="student-picture" src="${photoPath(p.id)}" alt="Student photo" width="96" height="96">`
  : `<span class="student-picture portrait-initials" aria-label="Photo not supplied">${esc(initials(p.name))}</span>`;

export function idCard(p,institute){
  const logo=esc(institute.logo_url||'/icon.svg');
  return `<article class="print-document identity-card scholar-card">
    <header><img src="${logo}" width="42" height="42" alt=""><div><h2>${esc(institute.name)}</h2><span>Student identity card</span></div></header>
    <div class="scholar-body">
      <img src="${logo}" class="id-seal" aria-hidden="true" alt="">
      <div class="scholar-name">${portrait(p)}<div><h3>${esc(p.name)}</h3>
        <small>Enrolled batches</small><strong>${esc(p.batches||'Awaiting assignment')}</strong></div></div>
      <div class="scholar-facts"><div><small>Class</small>${esc(p.class_name||'Unassigned')}</div>
        <div><small>Academic session</small>${esc(p.session||'Unassigned')}</div></div>
    </div>
    <footer><span>aptilore.com</span><strong>${esc(p.status)}</strong></footer>
  </article>`;
}

export function photoEditor(p,showDialog,notice,reopen){
  showDialog('Student photo',p.name+' · '+p.number,`<div class="portrait-editor">
    <canvas width="240" height="240" hidden aria-label="Square photo preview"></canvas>
    <label class="field">Choose a portrait<input type="file" accept="image/png,image/jpeg,image/webp" required></label>
    <p>The centre square is saved. Choose a clear portrait up to ${photoLimitMB} MB. This photo stays private and appears on the ID card.</p>
    <label class="checkbox"><input type="checkbox" name="confirmed" required> I have permission to use this student’s photo.</label>
    <p role="status" class="photo-result"></p></div>`,{
    label:'Save photo',submit:async(_,form)=>{
      const canvas=form.querySelector('canvas');
      if(!form.elements.confirmed.checked||canvas.hidden)throw Error('Choose a photo and confirm permission.');
      const data=canvas.getContext('2d').getImageData(0,0,240,240).data;
      const r=await fetch(photoPath(p.id),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Photo-Consent':'yes'},body:data});
      if(!r.ok)throw Error((await r.json()).error||'Photo upload failed.');
      notice('Profile photo updated.');
      return reopen;
    }});
  bindPortrait(document.querySelector('.portrait-editor'));
}

export function bindPortrait(box){
  const input=box.querySelector('[type=file]'),canvas=box.querySelector('canvas'),msg=box.querySelector('.photo-result');
  input.onchange=async()=>{
    const file=input.files[0];
    canvas.hidden=true;msg.textContent='';
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>photoLimitMB*1024*1024){
      input.value='';
      msg.textContent=`Select a PNG, JPEG or WebP file up to ${photoLimitMB} MB.`;
      return;
    }
    try{
      const bitmap=await createImageBitmap(file);
      try{
        if(file!==input.files[0])return;
        const side=Math.min(bitmap.width,bitmap.height);
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white';ctx.fillRect(0,0,240,240);
        ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,240,240);
        canvas.hidden=false;
      }finally{bitmap.close()}
    }catch{if(file===input.files[0]){input.value='';msg.textContent='This image could not be opened.'}}
  };
}

export function registerPanel(state,child){
  const owner=state.session.user.role==='owner';
  if(!owner&&!child)return '';
  const periods=[['daily','Daily'],['weekly','Weekly'],['monthly','Monthly'],['quarterly','Quarterly'],['yearly','Yearly'],['custom','Custom dates'],['all','All records']];
  return `<section class="panel academic-desk">
    <header><div><h2>${owner?'Academic register':'Weekly progress'}</h2>
    <p>${owner?'Review the institute or choose a student and batch. The workbook includes attendance, classes and assessment results.':'Choose any date to see the Monday–Sunday week for '+esc(child.name)+'.'}</p></div>
    ${owner?'<a class="button secondary" href="/api/academic-register.xlsx?period=all">Full academic report ↓</a>':''}</header>
    <form id="academic-filter">
    ${owner?field('Period','period',{rows:periods,value:'monthly'}):'<input type="hidden" name="period" value="weekly"><input type="hidden" name="student" value="'+esc(child.id)+'">'}
    ${field(owner?'Date in period':'Date in week','date',{type:'date',value:state.session.today})}
    ${owner?field('End date','end',{type:'date',value:state.session.today,required:false})+
      field('Student','student',{rows:state.directory.students.map(p=>[p.id,p.name+' · '+p.number]),placeholder:'All students',required:false})+
      field('Batch','batch',{rows:state.directory.batches,placeholder:'All batches',required:false}):''}
    </form>
    <div class="academic-results" aria-live="polite"></div></section>`;
}

export function bindRegister(api){
  const form=document.querySelector('#academic-filter');
  if(!form)return;
  const result=form.nextElementSibling,fields=form.elements;
  let current=0;
  async function refresh(){
    const key=++current,mode=fields.period.value;
    if(fields.end){
      fields.end.closest('label').hidden=fields.end.disabled=mode!=='custom';
      fields.date.closest('label').hidden=fields.date.disabled=mode==='all';
      fields.date.closest('label').querySelector('span').textContent=mode==='custom'?'Start date':'Date in period';
    }
    result.textContent='Loading report…';
    try{
      if((mode!=='all'&&!fields.date.value)||(mode==='custom'&&!fields.end.value))throw Error('Choose the report dates.');
      const query=new URLSearchParams(new FormData(form)).toString();
      const d=await api('/api/academic-register?'+query);
      if(key!==current||!form.isConnected)return;
      const summary=d.summary,person=d.progress.length===1?d.progress[0]:null;
      const metrics=[['Conducted',summary['Conducted classes']],['Scheduled only',summary['Scheduled only']],['Cancelled',summary.Cancelled],['Class hours',+(summary['Timetabled minutes conducted']/60).toFixed(2)]];
      if(person)metrics.push(['Attendance',person[15]==null?'—':person[15]+'%'],['Score',person[19]==null?'—':person[19]+'%']);
      const link=ext=>'/api/academic-register.'+ext+'?'+esc(query);
      result.innerHTML=`<div class="academic-dates"><strong>${mode==='all'?'All records':esc(d.from)+' – '+esc(d.to)}</strong> · ${esc(summary['Time zone'])}</div>
        <div class="academic-numbers">${metrics.map(([label,v])=>'<div><strong>'+esc(v)+'</strong><small>'+label+'</small></div>').join('')}</div>
        <div class="reg-tools"><a class="button primary" href="${link('xlsx')}">Download Excel report</a><a class="action-link" href="${link('csv')}">Class register CSV</a></div>
        <details><summary>Classes and timings · first 25</summary>
        ${table(['Date','Time','Batch','Class','Subject','Session','Faculty','Room','Topic','Status'],d.classes.map(x=>[x[0],x[1]+'–'+x[2],...x.slice(4)].map(v=>esc(v||'—'))),'No classes in this period.')}</details>
        <small>Conducted means attendance was recorded or staff confirmed the class. Hours use scheduled durations. Unmarked classes are excluded from attendance percentages.</small>`;
    }catch(e){if(key===current)result.textContent=e.message;}
  }
  form.onsubmit=e=>{e.preventDefault();refresh()};
  form.onchange=refresh;refresh();
}
