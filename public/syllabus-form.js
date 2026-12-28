import {esc, field, options} from './ui.js';
import {offersRequestedSubject, offersSyllabusBoard} from './admission-form.js';

export function syllabusFields(catalogue, current) {
  return [
    field('Class','classId',{rows:catalogue('class'),value:current?.class_id,placeholder:'Select class'}),
    field('Subject','subjectId',{rows:catalogue('subject'),value:current?.subject_id,placeholder:'Select subject'}),
    field('Educational board','boardId',{rows:catalogue('board'),value:current?.board_id,placeholder:'Select board'}),
    field('Batch','batchId',{rows:[],placeholder:'Select batch'}),
    field('State board name','stateName',{value:current?.state_name,required:false,maxlength:100,wide:true}),
    current ? '' : `<details class="wide syllabus-batches">
      <summary>Add another batch</summary>
      <div role="group" aria-label="Additional batches"></div>
    </details>`,
    '<p class="wide info-line" id="course-hint" role="status"></p>',
  ];
}

export function bindSyllabusFields(form, directory, today, current) {
  const {classId,subjectId,boardId,batchId,stateName}=form.elements;
  const batches=directory.batches.filter(b=>b.id===current?.batch_id || (b.active && (!b.ends_on || b.ends_on>=today)));
  const byId=new Map(batches.map(b=>[b.id,b]));
  const extra=form.querySelector('.syllabus-batches');
  const hint=form.querySelector('#course-hint');
  const label=b=>[b.name || 'Unnamed #'+b.id.slice(0,8),b.session,b.branch].filter(Boolean).join(' · ');
  const selectedText=select=>select.value ? select.selectedOptions[0].textContent : '';
  const additions=()=>[...form.querySelectorAll('[name=extraBatch]:checked')].map(box=>box.value);
  let autoSubject=!current;

  function showSelection() {
    const chosen=[batchId.value,...additions()].map(id=>byId.get(id)).filter(Boolean);
    const course={class_name:selectedText(classId),subject:selectedText(subjectId)};
    const board=selectedText(boardId);
    const invalidSubject=!offersRequestedSubject(board,course);
    const invalidBoard=board && course.class_name && !offersSyllabusBoard(board,{...course,subject:''});
    const subjectError=invalidSubject?'Choose a subject offered for this class and board.':'';
    const boardError=invalidBoard?'Choose a board offered for this class.':'';
    subjectId.setCustomValidity(subjectError);
    boardId.setCustomValidity(boardError);
    stateName.required=board==='Other state boards';
    stateName.closest('label').hidden=!stateName.required;
    stateName.disabled=!stateName.required;
    const messages=[];
    if(batchId.options.length===1) messages.push('No matching batches. Change the class or board, or create a batch in Batches.');
    else if(!chosen.length) messages.push('Select a batch. Its class and board must match your choices.');
    if(subjectError || boardError) messages.push(subjectError || boardError);
    if(chosen.length>1) {
      const names=chosen.map(b=>b.name || label(b)).join(', ');
      messages.push(`Publish to ${chosen.length} batches (${names}). You can edit each copy separately.`);
    }
    if(current && chosen.length && batchId.value!==current.batch_id) messages.push('Saving moves this syllabus and its document to the selected batch.');
    if(chosen.some(b=>!b.class_id || !b.subject_id)) messages.push('Publishing fills missing class or subject details for the selected batches and their enrolled students.');
    else if(chosen.some(b=>b.subject_id!==subjectId.value)) messages.push('The syllabus subject can differ from the batch subject. Enrolments stay unchanged.');
    hint.textContent=messages.join(' ');
    hint.hidden=!messages.length;
  }

  function refresh(preferred=batchId.value) {
    const matching=batches.filter(b=>(!classId.value || !b.class_id || b.class_id===classId.value)
      && (!boardId.value || !b.board_id || b.board_id===boardId.value));
    batchId.innerHTML=options(matching.map(b=>[b.id,label(b)]),preferred,'Select batch');
    if(extra){
      const checked=new Set(additions());
      const others=matching.filter(b=>b.id!==batchId.value)
        .sort((a,b)=>Number(b.subject_id===subjectId.value)-Number(a.subject_id===subjectId.value));
      extra.hidden=!batchId.value || !others.length || !classId.value || !boardId.value;
      extra.querySelector('div').innerHTML=extra.hidden?'':others.map(b=>
        `<label class="checkbox"><input type="checkbox" name="extraBatch" value="${esc(b.id)}"${checked.has(b.id)?' checked':''}><span>${esc(label(b))}</span></label>`
      ).join('');
    }
    showSelection();
  }
  batchId.addEventListener('change',()=>{
    const batch=byId.get(batchId.value);
    if(batch?.class_id) classId.value=batch.class_id;
    if(batch?.board_id) boardId.value=batch.board_id;
    if(autoSubject || !subjectId.value) subjectId.value=batch?.subject_id || '';
    refresh();
  });
  classId.addEventListener('change',()=>refresh());
  boardId.addEventListener('change',()=>refresh());
  subjectId.addEventListener('change',()=>{autoSubject=!subjectId.value;refresh()});
  extra?.addEventListener('change',showSelection);
  refresh(current?.batch_id || '');
}
