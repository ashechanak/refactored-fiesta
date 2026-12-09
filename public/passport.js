import {button,esc,field,table} from './ui.js';
export function passportView(state,data) {
  const {goals,completed,learningDays,streak,mentor}=data;
  const awards=data.scholarships;
  const funding=(awards.programmes.length||awards.applications.length)?'<section class="panel"><h2>Scholarships</h2>'+(awards.programmes.length?button('Apply for a scholarship','passport-award'):'')+table(['Programme','Status'],awards.applications.map(r=>[esc(r.slug),esc(r.status)]),'No applications yet.')+'</section>':'';
  const tutoring=mentor.enabled?button('Ask a schoolwork question','passport-ask'):'<p>Unavailable. The academy has yet to enable an approved tutoring provider.</p>';
  const history=mentor.history.map(r=>'<details><summary>'+esc(r.question)+'</summary><p class="learning-prose">'+esc(r.answer)+'</p></details>').join('');
  return '<div class="page-heading"><div><h1>Learning Passport</h1><p>Your private revision plan and milestones.</p></div>'+button('New study goal','passport-new')+'</div><section class="panel"><h2>Your progress</h2><p>'+completed+(completed===1?' goal':' goals')+' completed across '+learningDays+' learning days · '+streak+' day streak</p></section><section class="panel"><h2>Revision planner</h2>'+table(['Goal','Target date','Progress'],goals.map(g=>[esc(g.title),esc(g.target_day),g.completed_on?'Completed '+esc(g.completed_on):button('Mark complete','passport-finish',{id:g.id})]),'Add your first study goal.')+'</section><section class="panel"><h2>AI Mentor</h2>'+tutoring+history+'</section>'+funding;
}
export function passportAction(action,id,{state,api,showDialog,notice,render,bindSyllabusUpload}) {
  if(action==='passport-award')return showDialog('Scholarship application','Your application is visible to academy administrators.',field('Programme','slug',{rows:state.data.scholarships.programmes})+field('Application statement','statement',{type:'textarea',maxlength:1800}),{submit:async b=>{await api('/api/scholarships','POST',b);notice('Application recorded.');}});
  if(action==='passport-ask'){const m=state.data.mentor;showDialog('Ask AI Mentor','Use schoolwork only. Keep names, contact details and personal records out of the question. Review answers with your educator.',field('Subject','subject',{rows:m.subjects})+field('Language','language',{rows:m.languages})+field('Learning mode','mode',{rows:m.modes})+field('Question','question',{type:'textarea',maxlength:1400})+'<label class="field">Import question text (PDF, DOC or DOCX)<input type="file" data-syllabus-upload accept=".pdf,.doc,.docx"></label><p id="syllabus-import-status" role="status"></p>'+field('My question contains only schoolwork','consent',{type:'checkbox'}),{submit:async(b,f)=>{await api('/api/mentor','POST',{...b,consent:f.elements.consent.checked});notice('Tutor response received.');}});const f=document.querySelector('[data-modal-form]');bindSyllabusUpload(f,'/api/mentor-document',f.elements.question);return;}

  if(action==='passport-finish') return api('/api/passport/'+id,'POST',{}).then(()=>render());
  const reference=crypto.randomUUID();
  showDialog('New study goal','Choose a specific chapter, question or skill to revisit.',field('Study goal','title')+field('Target date','target',{type:'date'}),{submit:async b=>{await api('/api/passport','POST',{...b,id:reference});notice('Goal saved.');}});
}
