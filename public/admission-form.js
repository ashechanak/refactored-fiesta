export const genderOptions = ['Female','Male','Non-binary','Other'];

export function offersBatchForBoard(board, batch) {
  const combinedScience = /^CBSE$/i.test(board) && /^(?:Class\s+)?(?:VI|VII|VIII|IX|X|[6-9]|10)$/i.test(batch.class_name);
  return !combinedScience || !/^(?:Physics|Chemistry|Biology)$/i.test(batch.subject);
}

const numerals = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export function gradeOf(name) {
  const level = name.trim().replace(/^class\s+/i, '').toUpperCase();
  return numerals.includes(level) ? numerals.indexOf(level) + 6 : Number(level);
}

export function offersSyllabusBoard(board, course) {
  const grade = gradeOf(course.class_name);
  return offersBatchForBoard(board, course)
    && !(board === 'ISC' && grade < 11) && !(board === 'ICSE' && grade > 10);
}

export function offersRequestedSubject(board, course) {
  if (/^(?:Class\s+)?(?:XI|XII|11|12)$/i.test(course.class_name) && /^Science$/i.test(course.subject)) return false;
  return offersBatchForBoard(board,course);
}

export function bindAdmissionForm(form,batches,initialBatch='',initialSubject='',existing=[],rules={}){
  const {classId,boardId,sessionId,batchId,subjectId,guardianPhone,consent}=form.elements;
  const catalogue=[...subjectId.options].filter(o=>o.value).map(o=>({id:o.value,name:o.textContent}));
  if(rules.batch)batchId.required=true;
  if(rules.session)sessionId.required=true;
  if(rules.email)form.elements.email.required=true;
  const multi=rules.multiple!==false&&form.dataset.multiple!=='false';
  const needed=rules.subject||form.dataset.subject==='true';
  const holder=subjectId.closest('label');
  holder.hidden=true;subjectId.required=false;subjectId.disabled=true;
  const group=document.createElement('fieldset');
  group.className='subject-pick wide';
  group.innerHTML='<legend>Subjects of interest</legend><div class="pick-tools"><output aria-live="polite"></output><button type="button" data-pick="all">Select all</button><button type="button" data-pick="none">Clear all</button></div><div class="subject-options"></div><label class="other-text" hidden>Other subject (optional)<input name="otherSubject" maxlength="100"></label><div class="chosen"></div>';
  holder.after(group);
  const panel=group.querySelector('.subject-options'),otherText=group.querySelector('.other-text'),counter=group.querySelector('output');
  group.querySelector('[data-pick=all]').hidden=!multi;
  let chosen=new Set(),other=false;
  function available(){
    return catalogue.filter(x=>offersRequestedSubject(boardId.selectedOptions[0]?.textContent||'',{class_name:classId.selectedOptions[0]?.textContent||'',subject:x.name}));
  }
  function sync(){
    const selected=available().filter(x=>chosen.has(x.id));
    subjectId.value=selected[0]?.id||'';
    otherText.hidden=!other;
    const count=selected.length+Number(other);
    counter.textContent=count+' selected';
    for(const box of panel.querySelectorAll('input')){
      box.checked=box.dataset.kind==='other'?other:box.dataset.kind==='later'?!count:chosen.has(box.value);
      box.setCustomValidity('');
    }
    const first=panel.querySelector('input');
    if(first&&needed&&!count)first.setCustomValidity('Select a subject.');
    const tags=group.querySelector('.chosen');tags.replaceChildren();
    for(const item of [...selected,...(other?[{name:'Other subject'}]:[])]){
      const chip=document.createElement('button');chip.type='button';chip.textContent=item.name+' ×';chip.setAttribute('aria-label','Remove '+item.name);
      chip.onclick=()=>{if(!item.id)other=false;else{chosen.delete(item.id);if(batches.find(b=>b.id===batchId.value)?.subject_id===item.id)batchId.value=''}sync()};
      tags.append(chip);
    }
  }
  function option(kind,label,id){
    const row=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.dataset.kind=kind;box.value=id||'';row.append(box,document.createTextNode(label));panel.append(row);
    box.onchange=()=>{
      if(!multi||kind==='later'){chosen.clear();other=false;batchId.value=''}
      if(kind==='other')other=box.checked;
      if(kind==='subject'){
        if(box.checked)chosen.add(id);else chosen.delete(id);
        if(!box.checked&&batches.find(x=>x.id===batchId.value)?.subject_id===id)batchId.value='';
      }
      sync();
    };
  }
  function refresh(preferred=batchId.value){
    const items=available();
    chosen=new Set([...chosen].filter(id=>items.some(x=>x.id===id)));
    const options=batches.filter(b=>(!b.class_id||!classId.value||b.class_id===classId.value)&&(!b.board_id||!boardId.value||b.board_id===boardId.value)&&(!sessionId.value||!b.session_id||b.session_id===sessionId.value)&&offersBatchForBoard(boardId.selectedOptions[0]?.textContent||'',b));
    batchId.closest('label').hidden=!options.length;
    batchId.replaceChildren(new Option('Assign later',''),...options.map(b=>new Option(b.name||('Untitled batch '+b.id),b.id)));
    if(options.some(b=>b.id===preferred))batchId.value=preferred;
    const linked=options.find(x=>x.id===batchId.value)?.subject_id;
    if(linked){if(!multi){chosen.clear();other=false}chosen.add(linked)}
    subjectId.replaceChildren(new Option('',''),...items.map(x=>new Option(x.name,x.id)));
    panel.replaceChildren();
    for(const item of items)option('subject',item.name,item.id);
    option('other','Other subject');
    if(!needed)option('later','Not decided yet');
    sync();
  }
  group.querySelector('[data-pick=all]').onclick=()=>{chosen=new Set(available().map(x=>x.id));sync()};
  group.querySelector('[data-pick=none]').onclick=()=>{chosen.clear();other=false;batchId.value='';sync()};
  const initialise=()=>{
    chosen=new Set(existing.length?existing.filter(x=>x.subject_id&&x.status!=='Withdrawn').map(x=>x.subject_id):[initialSubject].filter(Boolean));
    const extra=existing.find(x=>!x.subject_id&&x.status!=='Withdrawn');
    other=!!extra;form.elements.otherSubject.value=extra?.label||'';
    refresh(initialBatch);
  };
  form.selection=()=>({subjectIds:[...chosen],other,otherSubject:other?form.elements.otherSubject.value:''});
  for(const el of [classId,boardId,sessionId,batchId])el.addEventListener('change',()=>refresh());
  guardianPhone.pattern=String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[\d\s\(\)\-]+`;
  consent.required=true;
  if(form.elements.password)form.elements.password.addEventListener('input',()=>{form.elements.email.required=!!form.elements.password.value||form.dataset.email==='true'});
  form.addEventListener('reset',()=>queueMicrotask(()=>{if(form.elements.password)form.elements.email.required=form.dataset.email==='true';initialise()}));
  initialise();
}
