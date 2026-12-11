import { button, empty, esc, field, icon, person, table } from './ui.js';

const itemTypes = {
  material: { title: 'Study materials', singular: 'Study material', symbol: 'layers' },
  assignment: { title: 'Assignments', singular: 'Assignment', symbol: 'attendance' },
  exam: { title: 'Examinations', singular: 'Examination', symbol: 'school' },
};
const isEducator = role => ['owner', 'administrator', 'faculty'].includes(role);
const endpoint = id => '/api/learning/items/' + encodeURIComponent(id);
const action = (label, name, id, type = 'secondary') => button(label, 'learn-' + name, { type, id });
const grid = (...parts) => '<div class="form-grid">' + parts.join('') + '</div>';
const score = (value, maximum) => value == null ? 'Awaiting assessment' : esc(value) + ' / ' + esc(maximum);
const textBlock = value => '<div class="learning-prose">' + esc(value) + '</div>';

function localTime(value) {
  if (!value) return '';
  const stamp = new Date(value);
  return Number.isFinite(stamp.getTime()) ? new Intl.DateTimeFormat(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(stamp) : '';
}

function itemActions(item, data, role) {
  if (item.kind === 'material') return action('Read material', 'read', item.id)+(role==='student'?action(data.resources.some(r=>r.item_id===item.id&&r.saved)?'Remove bookmark':'Bookmark','bookmark',item.id):'');
  if (item.kind === 'assignment') {
    const submission = role === 'student' && data.submissions.find(row => row.item_id === item.id);
    const closed = item.due_at && new Date(item.due_at).getTime() <= Date.now();
    const canSubmit = role === 'student' && !closed && !submission;
    if (!closed && submission?.marks!=null && submission.feedback) return action('Revise after feedback','revise',item.id);
    return action(canSubmit ? 'Submit work' : 'View instructions', canSubmit ? 'submit' : 'read', item.id);
  }
  if (role !== 'student') return action('View details', 'read', item.id);
  const attempt = data.attempts.find(row => row.item_id === item.id);
  if (attempt?.submitted_at) return action('View result', 'result', item.id);
  if(item.challenge && (Date.now()<Date.parse(item.opens_at)||Date.now()>=Date.parse(item.closes_at)))return action('View schedule','read',item.id);
  return action(attempt ? 'Resume exam' : 'Start exam', attempt ? 'resume' : 'start', item.id, 'primary');
}

function itemSection(kind, data, role) {
  const type = itemTypes[kind];
  const items = data.items.filter(item => item.kind === kind);
  const available = items.length ? '<div class="learning-list">' + items.map(item => {
    const meta = [item.batch];
    if (kind === 'exam') meta.push(item.minutes + ' minutes');
    if (kind !== 'material') meta.push(item.max_marks + ' marks');
    if (item.due_at) meta.push('Due ' + localTime(item.due_at));
    return '<article class="learning-item"><div><h3>' + esc(item.title) + '</h3><p>' + meta.map(esc).join(' · ')
      + '</p></div>' + itemActions(item, data, role) + '</article>';
  }).join('') + '</div>' : empty('No ' + type.title.toLowerCase() + ' published for your batches yet.', type.symbol);
  const publish = isEducator(role) && data.batches.length ? button('Publish', 'learn-create', { id: kind, symbol: 'plus' }) : '';
  return '<section class="panel"><div class="panel-head"><div><h2>' + type.title + '</h2></div>' + publish + '</div>' + available + '</section>';
}

function activitySection(data, role) {
  const lookup = new Map(data.items.map(item => [item.id, item]));
  const rows = [];
  const progress = new Map();
  function addResult(row, kind, earned, maximum, submitted, controls) {
    const title = lookup.get(row.item_id)?.title || itemTypes[kind].singular;
    const complete = submitted && earned != null;
    if (complete && Number(maximum) > 0) {
      const current = progress.get(row.student_id) || { name: row.student, earned: 0, maximum: 0, count: 0 };
      current.earned += Number(earned);
      current.maximum += Number(maximum);
      current.count += 1;
      progress.set(row.student_id, current);
    }
    rows.push([person(row.student, '', rows.length), '<strong>' + esc(title) + '</strong><small>' + itemTypes[kind].singular
      + '</small>', submitted ? esc(localTime(submitted)) : 'In progress', submitted ? score(earned, maximum) : '—', controls || '—']);
  }
  for (const row of data.submissions) {
    const id = JSON.stringify([row.item_id, row.student_id]);
    addResult(row, 'assignment', row.marks, lookup.get(row.item_id)?.max_marks, row.submitted_at,
      action(isEducator(role) ? 'Review work' : 'View feedback', 'submission', id));
  }
  for (const row of data.attempts) addResult(row, 'exam', row.score, row.max_marks, row.submitted_at);
  const performance = [...progress.values()].map(row => '<span><strong>' + esc(row.name) + '</strong> · '
    + Math.round(100 * row.earned / row.maximum) + '% · ' + row.earned + '/' + row.maximum + ' marks across '
    + row.count + (row.count === 1 ? ' assessment' : ' assessments') + '</span>').join('');
  return '<section class="panel"><div class="panel-head"><div><h2>Work and results</h2></div></div>'
    + table(['Student', 'Activity', 'Submitted', 'Marks', 'Review'], rows, 'Submitted work and examination results will appear here.')
    + (performance ? '<details class="learning-progress"><summary>Performance by student</summary><div>' + performance + '</div></details>' : '') + '</section>';
}

export function challengeView(state,data) {
  const role=state.session.user.role, items=data.items.filter(i=>i.challenge);
  const create=isEducator(role)&&data.batches.length?button('Schedule challenge','learn-challenge-create'):'';
  return '<div class="page-heading"><div><h1>Challenge Arena</h1><p>Scheduled quizzes and competitions for your batches.</p></div>'+create+'</div><section class="panel">'+table(['Challenge','Batch','Opens','Closes','Action'],items.map(i=>[esc(i.title)+'<small>'+esc(i.challenge)+'</small>',esc(i.batch),esc(localTime(i.opens_at)),esc(localTime(i.closes_at)),itemActions(i,data,role)]),'No challenges scheduled.')+'</section>'+activitySection({...data,items,attempts:data.attempts.filter(a=>items.some(i=>i.id===a.item_id)),submissions:[]},role);
}

export function learningView(state, data) {
  const role = state.session.user.role;
  const copy = isEducator(role) ? 'Publish batch resources, set examinations and review submitted work.'
    : role === 'parent' ? 'Follow assigned learning activities and results for your linked children.'
      : 'Read your study materials, complete assignments and take examinations.';
  const shelf=role==='student'?'<section class="panel"><h2>Your resources</h2>'+table(['Material','Bookmark','Last opened'],data.resources.map(r=>[action(data.items.find(i=>i.id===r.item_id)?.title||'Study material','read',r.item_id),r.saved?'Saved':'',r.last_seen?esc(localTime(r.last_seen)):'']), 'Read or bookmark an assigned material to add it here.')+'</section>':'';
  return '<div class="page-heading"><div><h1>Learning</h1><p>' + copy + '</p></div></div>'
    + shelf + Object.keys(itemTypes).map(kind => itemSection(kind, data, role)).join('') + activitySection(data, role);
}

function questionEditor(number) {
  return '<fieldset class="learning-question" data-editor-question><legend>Question ' + number + '</legend>'
    + field('Question text', 'prompt', { type: 'textarea', maxlength: 1500 })
    + field('Answer choices (one per line, 2–6 choices)', 'options', { type: 'textarea', maxlength: 3000 })
    + grid(field('Correct choice number', 'correct', { type: 'number', value: 1, min: 1, max: 6, step: 1 }),
      field('Marks', 'marks', { type: 'number', value: 1, min: 1, max: 100, step: 1 }))
    + action('Remove question', 'remove-question', number) + '</fieldset>';
}

function readQuestions(form) {
  return [...form.querySelectorAll('[data-editor-question]')].map((group, index) => {
    const prompt = group.querySelector('[name=prompt]').value.trim();
    const choices = group.querySelector('[name=options]').value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    const correct = Number(group.querySelector('[name=correct]').value) - 1;
    const marks = Number(group.querySelector('[name=marks]').value);
    if (!prompt || choices.length < 2 || choices.length > 6 || !Number.isInteger(correct) || correct < 0 || correct >= choices.length)
      throw new Error('Check the question, choices and correct choice number for Question ' + (index + 1) + '.');
    return { prompt, options: choices, correct, marks };
  });
}

function createDialog(kind, data, { showDialog, api, notice }, challenge=false) {
  const type = itemTypes[kind];
  const fields = [field('Batch', 'batchId', { rows: data.batches, placeholder: 'Choose batch', wide: true }),
    field('Title', 'title', { wide: true, maxlength: 120 }),
    field(kind === 'material' ? 'Study text' : 'Instructions', 'body', { type: 'textarea', maxlength: 12000, wide: true, required: kind !== 'exam' })];
  if (kind === 'assignment') fields.push(
    field('Deadline (your local time)', 'dueAt', { type: 'datetime-local' }),
    field('Maximum marks', 'maxMarks', { type: 'number', min: 1, max: 1000, value: 10, step: 1 }));
  if (kind === 'exam') fields.push(field('Duration (minutes)', 'minutes', { type: 'number', min: 1, max: 240, value: 30, step: 1 }));
  if(challenge)fields.push(field('Challenge type','challenge',{rows:['Daily quiz','Weekly challenge','Monthly competition']}),field('Opens (your local time)','opens',{type:'datetime-local'}),field('Closes (your local time)','closes',{type:'datetime-local'}));
  const questions = kind === 'exam' ? '<div class="learning-editor" data-editor-list>' + questionEditor(1) + '</div>'
    + action('Add question', 'add-question') : '';
  showDialog('Publish ' + type.singular.toLowerCase(), '', grid(...fields) + questions, {
    wide: kind === 'exam', label: 'Publish to batch', submit: async (values, form) => {
      const payload = { kind, title: values.title, body: values.body, batchId: values.batchId };
      if (kind === 'assignment') Object.assign(payload, { dueAt: new Date(values.dueAt).toISOString(), maxMarks: Number(values.maxMarks) });
      if (kind === 'exam') Object.assign(payload, { minutes: Number(values.minutes), questions: readQuestions(form) });
      if(challenge)Object.assign(payload,{challenge:values.challenge,opensAt:new Date(values.opens).toISOString(),closesAt:new Date(values.closes).toISOString()});
      await api('/api/learning/items', 'POST', payload);
      notice(type.singular + ' published.');
    },
  });
}

function submissionDialog(row, item, role, ctx) {
  const reviewed = row.marks != null;
  const editable = isEducator(role);
  const body = '<h3>Submitted answer</h3>' + textBlock(row.body) + (editable ? grid(
    field('Marks out of ' + item.max_marks, 'marks', { type: 'number', min: 0, max: item.max_marks, step: 1, value: row.marks ?? '' }),
    field('Feedback', 'feedback', { type: 'textarea', value: row.feedback ?? '', wide: true, required: false, maxlength: 2000 }))
    : '<h3>Assessment</h3><p>' + (reviewed ? score(row.marks, item.max_marks) : 'Awaiting assessment') + '</p>' + textBlock(row.feedback ?? ''));
  const config = editable ? { label: 'Save assessment', submit: async values => {
    await ctx.api(endpoint(item.id) + '/grade', 'POST', { studentId: row.student_id, marks: Number(values.marks), feedback: values.feedback });
    ctx.notice('Assessment saved.');
  } } : {};
  ctx.showDialog(item.title, row.student + ' · ' + localTime(row.submitted_at), body, config);
}

function takeExam(item, attempt, ctx) {
  if (attempt.submitted_at) {
    ctx.notice('This examination has already ended.');
    return ctx.render();
  }
  const answers = attempt.answers || [];
  const questions = attempt.questions.map((question, index) => {
    const choices = question.options.map((value, option) => '<label class="learning-option"><input type="radio" name="q' + index
      + '" value="' + option + '"' + (answers[index] === option ? ' checked' : '') + '><span>' + esc(value) + '</span></label>').join('');
    return '<fieldset class="learning-question"><legend>Question ' + (index + 1) + ' · ' + esc(question.marks) + ' marks</legend>'
      + textBlock(question.prompt) + choices + '</fieldset>';
  }).join('');
  let queue = Promise.resolve();
  let finishing = false;
  let deadlineFired = false;
  const selected = form => attempt.questions.map((_, index) => {
    const checked = form.querySelector('input[name="q' + index + '"]:checked');
    return checked ? Number(checked.value) : null;
  });
  ctx.showDialog(item.title, item.batch, '<div class="learning-clock">' + icon('clock', 17)
    + '<strong data-exam-clock></strong><span data-exam-saved aria-live="polite">Answers save as you work.</span></div>'
    + questions + '<label class="checkbox"><input name="confirmFinish" type="checkbox">I am ready to submit my final answers.</label>', {
    label: 'Submit examination', wide: true, submit: async (_, form) => {
      if (!form.elements.confirmFinish.checked && !deadlineFired) throw new Error('Confirm that you are ready to submit.');
      finishing = true;
      try {
        await queue;
        const result = await ctx.api(endpoint(item.id) + '/answers', 'POST', { answers: selected(form), finish: true });
        ctx.notice('Examination submitted. Score ' + result.score + '/' + result.max_marks + '.');
      } finally { finishing = false; }
    },
  });
  const dialog = document.querySelector('#modal');
  const form = dialog.querySelector('[data-modal-form]');
  const feedback = form.querySelector('[data-exam-saved]');
  const clock = form.querySelector('[data-exam-clock]');
  const deadline = new Date(attempt.expires_at).getTime();
  let version = 0;
  function save() {
    if (finishing || deadlineFired || !dialog.open) return;
    const snapshot = selected(form);
    const revision = ++version;
    feedback.textContent = 'Saving answers…';
    queue = queue.then(async () => {
      if (revision !== version) return;
      const saved = await ctx.api(endpoint(item.id) + '/answers', 'POST', { answers: snapshot, finish: false });
      if (revision === version) feedback.textContent = saved.submitted ? 'Examination ended.' : 'Answers saved.';
    }).catch(() => { if (revision === version) feedback.textContent = 'Save failed. Reconnect and retry before time expires.'; });
  }
  form.addEventListener('change', event => { if (event.target.matches('input[type=radio]')) save(); });
  window.addEventListener('online', save);
  function tick() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + ' remaining';
    if (seconds === 0 && !deadlineFired) {
      deadlineFired = true;
      if (!finishing) form.requestSubmit();
    }
  }
  const interval = setInterval(tick, 500);
  dialog.addEventListener('close', () => {
    clearInterval(interval);
    window.removeEventListener('online', save);
  }, { once: true });
  tick();
}

export async function learningAction(actionName, id, ctx) {
  if (!actionName?.startsWith('learn-')) return false;
  const { state, api, showDialog, notice } = ctx;
  const data = state.data;
  if (!data?.items) return true;
  const role = state.session.user.role;
  const item = data.items.find(row => row.id === id);
  if(actionName==='learn-challenge-create'&&isEducator(role))createDialog('exam',data,ctx,true);
  if (actionName === 'learn-create' && isEducator(role) && Object.hasOwn(itemTypes, id)) createDialog(id, data, ctx);
  if (actionName === 'learn-add-question' || actionName === 'learn-remove-question') {
    const list = document.querySelector('#modal [data-editor-list]');
    if (!list) return true;
    if (actionName === 'learn-add-question') {
      if (list.children.length >= 50) return notice('An examination can contain up to 50 questions.'), true;
      list.insertAdjacentHTML('beforeend', questionEditor(list.children.length + 1));
      list.lastElementChild.querySelector('textarea').focus();
    } else if (list.children.length > 1) {
      list.children[Number(id) - 1]?.remove();
      [...list.children].forEach((group, index) => {
        group.querySelector('legend').textContent = 'Question ' + (index + 1);
        group.querySelector('[data-action="learn-remove-question"]').dataset.id = index + 1;
      });
    } else notice('Keep at least one question in the examination.');
  }
  if (actionName === 'learn-submission') {
    const [itemId, studentId] = JSON.parse(id);
    const submission = data.submissions.find(row => row.item_id === itemId && row.student_id === studentId);
    const assignment = data.items.find(row => row.id === itemId);
    if (submission && assignment) submissionDialog(submission, assignment, role, ctx);
  }
  if (!item) return true;
  if(actionName==='learn-bookmark'){
    const saved=!data.resources.some(r=>r.item_id===id&&r.saved);
    await api(endpoint(id)+'/shelf','POST',{action:'bookmark',saved});await ctx.render();return true;
  }
  if(actionName==='learn-read'&&role==='student'&&item.kind==='material'){
    await api(endpoint(id)+'/shelf','POST',{action:'read'});await ctx.render();
  }
  if (actionName === 'learn-read') showDialog(item.title, item.batch,
    textBlock(item.body || 'Multiple-choice examination.') + (item.challenge?'<p>'+esc(item.challenge)+' · '+esc(localTime(item.opens_at))+' – '+esc(localTime(item.closes_at))+'</p>':'') + (item.due_at ? '<p>Deadline · ' + esc(localTime(item.due_at)) + '</p>' : '')
    + (item.kind === 'exam' ? '<p>' + esc(item.minutes) + ' minutes · ' + esc(item.max_marks) + ' marks</p>' : ''));
  if (actionName === 'learn-revise' && role==='student') {
    const row=data.submissions.find(r=>r.item_id===id),ref=crypto.randomUUID();
    if(row) showDialog(item.title,'Revise your answer using your teacher’s feedback.',textBlock(row.feedback)+field('Revised answer','body',{type:'textarea',value:row.body,maxlength:12000}),{
      label:'Submit revision',submit:async b=>{await api(endpoint(id)+'/revise','POST',{body:b.body,id:ref,gradedAt:row.graded_at});notice('Revision sent for assessment.');}
    });
  }
  if (actionName === 'learn-submit' && role === 'student') showDialog(item.title, item.batch,
    textBlock(item.body) + field('Your answer', 'body', { type: 'textarea', maxlength: 12000 }), {
      label: 'Submit assignment', submit: async values => {
        await api(endpoint(id) + '/submit', 'POST', { body: values.body });
        notice('Assignment submitted.');
      },
    });
  const openExam = async () => takeExam(item, await api(endpoint(id) + '/start', 'POST', {}), ctx);
  if (actionName === 'learn-resume' && role === 'student') await openExam();
  if (actionName === 'learn-start' && role === 'student') showDialog(item.title, item.batch,
    '<p>Your timer starts when you begin. You have ' + esc(item.minutes) + ' minutes to complete the examination.</p>' + textBlock(item.body), {
      label: 'Begin examination', submit: async () => {
        const attempt = await api(endpoint(id) + '/start', 'POST', {});
        return () => takeExam(item, attempt, ctx);
      },
    });
  if (actionName === 'learn-result' && role === 'student') {
    const attempt = data.attempts.find(row => row.item_id === id && row.submitted_at);
    if (attempt) showDialog(item.title, item.batch, '<h3>Examination score</h3><p>' + score(attempt.score, attempt.max_marks)
      + '</p><p>Submitted ' + esc(localTime(attempt.submitted_at)) + '</p>');
  }
  return true;
}
