import { studios } from './studios.js';
import { bindAdmissionForm } from './admission-form.js';

const legacyPages = ['dashboard','portal','admissions','students','batches','timetable','attendance','fees','reports','notices','settings','learning'];
if (location.pathname==='/' && legacyPages.includes(location.hash.slice(1))) location.replace('/portal'+location.hash);
const filter=document.querySelector('#course-filter');
const boardFilter=document.querySelector('#board-filter');
function filterCourses() {
  const board = boardFilter?.value;
  const cards = [...document.querySelectorAll('.course[data-boards]')];
  for (const card of cards) {
    card.hidden = Boolean((filter?.value && card.dataset.class !== filter.value) || (board && !JSON.parse(card.dataset.boards).includes(board)));
    const link = card.querySelector('.syllabus-link');
    const url = new URL(link.href);
    if (board) url.searchParams.set('board',board);
    else url.searchParams.delete('board');
    link.href = url.pathname + url.search;
  }
  const empty = document.querySelector('#courses-empty');
  if (empty) empty.hidden = cards.some(card => !card.hidden);
}
for (const control of [filter,boardFilter]) control?.addEventListener('change',filterCourses);
if (filter || boardFilter) window.addEventListener('pageshow',filterCourses);
const form=document.querySelector('#application-form');
if(form) {
  const params = new URLSearchParams(location.search);
  const batches = [...form.elements.batchId.options].filter(row => row.value).map(row => ({
    id: row.value, name: row.textContent, class_id: row.dataset.class, session_id: row.dataset.session,
    class_name: row.dataset.className, subject: row.dataset.subject,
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
      const payload={...Object.fromEntries(new FormData(form)),consent:form.elements.consent.checked};
      const response=await fetch('/api/public/applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error || 'Please try again.');
      feedback.textContent='Thank you. The admissions team will review your details. If you already applied, your original application remains on file.';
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
