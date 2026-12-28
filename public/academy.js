import { studios } from './studios.js';
import { bindAdmissionForm } from './admission-form.js';

const legacyPages = ['dashboard','portal','admissions','students','batches','timetable','attendance','fees','reports','notices','settings','learning'];
if (location.pathname==='/' && legacyPages.includes(location.hash.slice(1))) location.replace('/portal'+location.hash);
const welcome=document.querySelector('#admissions-welcome');
const welcomeLink=document.querySelector('[data-welcome]');
if (welcome && typeof welcome.showModal==='function') {
  const key='aptilore-welcome-seen';
  const openWelcome=()=>{
    if (welcome.open) return;
    welcome.showModal();
    welcome.dispatchEvent(new Event('opened'));
    try { sessionStorage.setItem(key,'yes'); } catch { /* Storage may be disabled. */ }
  };
  welcomeLink?.setAttribute('aria-haspopup','dialog');
  welcomeLink?.addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openWelcome();
  });
  welcome.querySelector('.welcome-close').addEventListener('click',()=>welcome.close());
  welcome.addEventListener('click',event=>{
    if(event.target!==welcome)return;
    const box=welcome.getBoundingClientRect();
    if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom)welcome.close();
  });
  welcome.addEventListener('close',()=>welcomeLink?.focus({preventScroll:true}));
  window.addEventListener('pagehide',()=>welcome.close());
  // Preserve direct links to page sections and never interrupt a return visit.
  if (!location.hash && welcome.dataset.auto==='true') {
    let seen=false;
    try { seen=sessionStorage.getItem(key)==='yes'; }
    catch { seen=performance.getEntriesByType('navigation')[0]?.type!=='navigate'; }
    if (!seen) openWelcome();
  }
}
const coverControls = document.querySelector('.cover-controls');
if (coverControls) {
  const photos = [...document.querySelectorAll('.cover-pictures img')];
  const choices = [...coverControls.querySelectorAll('.cover-choice')];
  const toggle = coverControls.querySelector('.cover-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dwellMs = 4000;
  let available = [];
  let current = 0;
  let playing = !motion.matches;
  let timer;

  function showCover(index) {
    if (index === current) return;
    photos.forEach((photo, i) => {
      // Keep the outgoing picture opaque beneath the incoming one throughout the fade.
      photo.classList.toggle('beneath', i === current);
      photo.classList.toggle('showing', i === index);
      choices[i].setAttribute('aria-pressed', String(i === index));
    });
    current = index;
  }

  function scheduleCover() {
    clearInterval(timer);
    toggle.dataset.running = String(playing);
    toggle.title = playing ? 'Pause slideshow' : 'Play slideshow';
    toggle.setAttribute('aria-label', toggle.title);
    if (!playing || document.hidden || welcome?.open || available.length < 2) return;
    timer = setInterval(() => {
      const next = (available.indexOf(current) + 1) % available.length;
      showCover(available[next]);
    }, dwellMs);
  }

  toggle.addEventListener('click', () => {
    playing = !playing;
    scheduleCover();
  });
  choices.forEach((button, i) => button.addEventListener('click', () => {
    showCover(i);
    scheduleCover();
  }));
  welcome?.addEventListener('close', scheduleCover);
  welcome?.addEventListener('opened', scheduleCover);
  document.addEventListener('visibilitychange', scheduleCover);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      playing = false;
      scheduleCover();
    }
  });

  // Only offer controls for pictures that loaded successfully.
  Promise.allSettled(photos.map(photo => photo.decode())).then(results => {
    results.forEach((result, i) => { choices[i].hidden = result.status === 'rejected'; });
    available = choices.map((button, i) => i).filter(i => !choices[i].hidden);
    if (available.length) showCover(available[0]);
    coverControls.hidden = available.length < 2;
    scheduleCover();
  });
}

const directory = document.querySelector('#courses .class-picker');
if (directory) {
  const boardFilter = document.querySelector('#board-filter');
  const facets = [...document.querySelectorAll('[data-course-filter]')];
  const classes = [...directory.querySelectorAll('.class-option')];

  function filterCourses() {
    const board = boardFilter?.value;
    for (const group of classes) {
      for (const course of group.querySelectorAll('.course')) {
        const matches = facets.every(field => !field.value || course.dataset[field.dataset.courseFilter] === field.value);
        course.hidden = !matches || Boolean(board && !JSON.parse(course.dataset.boards).includes(board));
        const link = course.querySelector('.syllabus-link');
        const url = new URL(link.href);
        if (board) url.searchParams.set('board', board);
        else url.searchParams.delete('board');
        link.href = url.pathname + url.search;
      }
      group.hidden = !group.querySelector('.course:not([hidden])');
      if (group.hidden) group.open = false;
    }
    document.querySelector('#courses-empty').hidden = classes.some(group => !group.hidden);
  }

  for (const field of [boardFilter, ...facets]) field?.addEventListener('change', filterCourses);
  window.addEventListener('pageshow', filterCourses);

  for (const group of classes) {
    group.addEventListener('toggle', () => {
      if (!group.open) return;
      // Keep older browsers without exclusive named details in sync.
      for (const other of classes) if (other !== group) other.open = false;
      const bounds = group.getBoundingClientRect();
      if (bounds.height && (bounds.top < 0 || bounds.bottom > innerHeight)) {
        group.scrollIntoView({block:'start'});
      }
    });
  }
  directory.addEventListener('keydown', event => {
    const group = event.target.closest('.class-option[open]');
    if (event.key === 'Escape' && group) {
      group.open = false;
      group.querySelector('summary').focus();
    }
  });
}

const mobileMenu = document.querySelector('.mobile-menu');
if (mobileMenu) {
  document.addEventListener('click', event => {
    if (!mobileMenu.contains(event.target) || event.target.closest('a')) mobileMenu.open = false;
  });
  mobileMenu.addEventListener('focusout', event => {
    if (event.relatedTarget && !mobileMenu.contains(event.relatedTarget)) mobileMenu.open = false;
  });
}

const form=document.querySelector('#application-form');
if(form) {
  const params = new URLSearchParams(location.search);
  const batches = [...form.elements.batchId.options].filter(row => row.value).map(row => ({
    id: row.value, name: row.textContent, class_id: row.dataset.class, session_id: row.dataset.session,
    class_name: row.dataset.className, subject: row.dataset.subject,subject_id:row.dataset.subjectId,board_id:row.dataset.board,
  }));
  const preferred = batches.find(batch => batch.id === params.get('batch'));
  const level = [...form.elements.classId.options].find(row => row.textContent === params.get('class'));
  if (preferred) {
    form.elements.classId.value = preferred.class_id;
    form.elements.sessionId.value = preferred.session_id;
  } else if (level) form.elements.classId.value = level.value;
  const board = [...form.elements.boardId.options].find(option => option.value === params.get('board'));
  if (board) form.elements.boardId.value = board.value;
  bindAdmissionForm(form, batches, preferred?.id, params.get('subject'));
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const feedback=document.querySelector('#application-feedback');
    const submit=form.querySelector('button[type=submit]');
    if(submit.disabled) return;
    submit.disabled=true;
    feedback.hidden=false;feedback.textContent='Submitting your application…';
    try {
      const payload={...Object.fromEntries(new FormData(form)),...form.selection(),consent:form.elements.consent.checked};
      const response=await fetch('/api/public/applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error || 'Please try again.');
      feedback.textContent=result.reference?'Thank you. Save this private reference to track your application. '+result.reference:'If you have already applied, use the reference from your first application or contact admissions.';
      if (result.reference && payload.signup) {
        form.querySelector('[name=signup]')?.remove();
        document.querySelector('.provider-connected')?.remove();
        feedback.textContent+=' You can also check your status with the same account on the admissions page.';
      }
      form.reset();
    } catch(error) { feedback.textContent=error.message || 'The application could not be submitted.'; }
    finally {submit.disabled=false;feedback.focus();}
  });
}

const card = document.querySelector('.lesson');
if (card) {
  const diagram = card.querySelector('.lesson-plot');
  const buttons = [...card.querySelectorAll('[data-choice]')];
  const toggle = card.querySelector('.rotation-toggle');
  const status = card.querySelector('.studio-status');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const selections = studios.map(studio => studio.initial);
  const dwellMs = 4000;
  let index = 0;
  let playing = !motion.matches;
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (playing && !document.hidden) timer = setTimeout(() => changeStudio(1), dwellMs);
  }

  function setPlaying(value) {
    playing = value;
    const action = playing ? 'Pause' : 'Play';
    toggle.dataset.playing = String(playing);
    toggle.querySelector('.rotation-label').textContent = action;
    toggle.setAttribute('aria-label', action + ' studio rotation');
    schedule();
  }

  function render(announce) {
    const studio = studios[index];
    const choice = selections[index];
    const { result, description, drawing } = studio.lesson(choice);
    card.dataset.studio = studio.id;
    card.querySelector('.eyebrow').textContent = studio.name;
    card.querySelector('h2').textContent = studio.title;
    card.querySelector('#studio-prompt').textContent = studio.label;
    card.querySelector('#studio-result').textContent = result;
    card.querySelector('.studio-position').textContent = `Studio ${index + 1} of ${studios.length}`;
    diagram.setAttribute('aria-label', description);
    diagram.innerHTML = drawing;
    buttons.forEach((button, i) => {
      button.textContent = studio.options[i];
      button.setAttribute('aria-pressed', String(i === choice));
    });
    if (announce) status.textContent = `${studio.name}. ${studio.title}. ${result}.`;
  }

  function changeStudio(step, announce = false) {
    index = (index + step + studios.length) % studios.length;
    render(announce);
    if (!motion.matches) diagram.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 320 });
    schedule();
  }

  toggle.addEventListener('click', () => setPlaying(!playing));
  card.addEventListener('focusin', event => {
    if (event.target !== toggle) setPlaying(false);
  });
  for (const button of card.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      setPlaying(false);
      changeStudio(Number(button.dataset.step), true);
    });
  }
  buttons.forEach((button, choice) => button.addEventListener('click', () => {
    setPlaying(false);
    selections[index] = choice;
    render(true);
  }));
  motion.addEventListener('change', () => { if (motion.matches) setPlaying(false); });
  document.addEventListener('visibilitychange', schedule);
  card.querySelector('.lesson-options').hidden = false;
  card.querySelector('.studio-nav').hidden = false;
  setPlaying(playing);
}

import './pwa.js';
const copyPage=document.querySelector('[data-copy-page]');
if(copyPage)copyPage.onclick=async()=>{const status=document.querySelector('[data-copy-status]');try{await navigator.clipboard.writeText(location.href);status.textContent='Link copied.';}catch{status.textContent=location.href;}};
const fontSize=document.querySelector('#reading-size');
if(fontSize){const allowed=['100','112','125'];const saved=(localStorage.getItem('aptilore-reading-size')||localStorage.getItem('vedzora-reading-size'));fontSize.value=allowed.includes(saved)?saved:'100';const applySize=()=>{document.documentElement.style.fontSize=fontSize.value+'%';};fontSize.onchange=()=>{localStorage.setItem('aptilore-reading-size',fontSize.value);applySize();};applySize();}
const appearance=document.querySelector('#site-theme');
if(appearance){const preference=matchMedia('(prefers-color-scheme: dark)');appearance.value=(localStorage.getItem('aptilore-public-theme')||localStorage.getItem('vedzora-public-theme'))||'system';const paint=()=>{document.documentElement.dataset.siteTheme=appearance.value==='system'?(preference.matches?'dark':'light'):appearance.value;};appearance.onchange=()=>{localStorage.setItem('aptilore-public-theme',appearance.value);paint();};preference.addEventListener('change',paint);paint();}
const finder=document.querySelector('[data-library-search]');
if(finder&&!finder.closest('[data-index]')){
 const filters=[...document.querySelectorAll('[data-library-filter]')];
 const entries=[...document.querySelectorAll('[data-searchable]')];
 function filter(){const term=finder.value.trim().toLowerCase();for(const el of entries){
   const text=[el.textContent,el.dataset.tags,el.dataset.subject,el.dataset.class].join(' ').toLowerCase();
   el.hidden=!text.includes(term)||filters.some(f=>f.value&&f.value!==el.dataset[f.dataset.libraryFilter]);}
   document.querySelector('[data-search-empty]').hidden=entries.some(el=>!el.hidden);
 }
 finder.addEventListener('input',filter);for(const f of filters)f.addEventListener('change',filter);
}
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const panel=document.activeElement?.closest('details[open]');if(panel){panel.open=false;panel.querySelector('summary')?.focus();}}});
for(const group of document.querySelectorAll('.nav-group'))group.addEventListener('toggle',()=>{if(group.open)for(const peer of group.parentNode.querySelectorAll('.nav-group'))if(peer!==group)peer.open=false;});
document.addEventListener('click',event=>{for(const group of document.querySelectorAll('.nav-group[open]'))if(!group.contains(event.target))group.open=false;});
const readerFeedback=document.querySelector('#reader-feedback');
if(readerFeedback){
 const submit=readerFeedback.querySelector('button'),status=readerFeedback.querySelector('[role=status]');submit.disabled=false;
 readerFeedback.onsubmit=async event=>{event.preventDefault();if(submit.disabled)return;submit.disabled=true;try{
  const response=await fetch(readerFeedback.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(readerFeedback)),consent:readerFeedback.elements.consent.checked})});
  const data=await response.json();if(!response.ok)throw Error(data.error);readerFeedback.reset();status.textContent='Your feedback was received.';
 }catch(error){status.textContent=error.message;}finally{submit.disabled=false;}};
}
const enquiry=document.querySelector('#enquiry-form');
if (enquiry) {
  const send=enquiry.querySelector('button'), status=enquiry.querySelector('[role=status]');
  const visit=enquiry.hasAttribute('data-visit');
  let requestId;
  const updatePhone=()=>{
    enquiry.elements.phone.required=['Request a callback','Book a demonstration'].includes(enquiry.elements.purpose.value);
  };
  updatePhone();
  enquiry.elements.purpose.addEventListener('change',updatePhone);
  send.disabled=false;
  enquiry.onsubmit=async event=>{
    event.preventDefault();
    if (send.disabled) return;
    send.disabled=true;
    status.textContent='Sending…';
    try {
      requestId??=crypto.randomUUID();
      const values=Object.fromEntries(new FormData(enquiry));
      const res=await fetch(enquiry.action,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...values,consent:enquiry.elements.consent.checked,visit,requestId})});
      const data=await res.json();
      if(!res.ok) throw Error(data.error);
      enquiry.reset();
      updatePhone();
      requestId=undefined;
      status.textContent=enquiry.dataset.ok;
      if(visit){
        enquiry.replaceChildren(status);
        enquiry.classList.add('visit-received');
        status.focus();
      }
    } catch(error) {
      status.textContent=enquiry.closest('[lang]')?.lang==='en' ? error.message : enquiry.dataset.error;
    } finally { send.disabled=false; }
  };
}
