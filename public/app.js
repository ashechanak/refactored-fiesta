import * as desk from './desk.js';
import {studyView,studyAction} from './study.js';
import {profileAction} from './student-profile.js';
import * as registration from './registration.js';
import {familyAction} from './family.js';
import {classroomView,classroomAction} from './classroom.js';
import {projectsView,projectAction} from './projects.js';
import {passportView,passportAction} from './passport.js';
import {editorView,editorAction} from './editor.js';
import { button, cap, currency, dt, empty, esc, field, icon, monthLabel, options, status, table } from './ui.js';
import { bindAdmissionForm, genderOptions, offersBatchForBoard } from './admission-form.js';
import { admissionsView, attendanceView, batchesView, dashboardView, feesView, loginView, notificationsView,
  pagesFor, portalView, reportsView, settingsView, shell, studentsView, timetableView } from './views.js';

const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const printArea = document.querySelector('#print-area');
const state = { session: null, page: '', directory: null, data: null, month: '', filters: {},
  calendarMode: 'week', calendarDate: '', feeTab: 'invoices', rosterId: '', childId: '' };
const endpoint = (path, query) => path + '?' + new URLSearchParams(query);
const office = () => ['owner','administrator'].includes(state.session?.user?.role);
const roleEntry = () => location.pathname.startsWith('/login/') ? location.pathname.split('/').at(-1) : '';
const matchesEntry = (role,entry) => !entry || ({owner:['owner'],administrator:['administrator','accountant','receptionist'],teacher:['faculty'],student:['student'],parent:['parent']})[entry]?.includes(role);
let renderId = 0;
let welcomePending = false;
let modalHandler;
// Unsubmitted staff work stays in this tab's memory. Never retain passwords, recovery codes or payment forms.
const pausedForms=new Map();
const canPause=()=>['owner','administrator','faculty'].includes(state.session?.user?.role);
function renderPaused(){
  const main=app.querySelector('#main-content');
  main?.querySelector('.paused-work')?.remove();
  if (!main||!canPause()||!pausedForms.size) return;
  const area=document.createElement('aside');
  area.className='panel reg-tools paused-work';
  area.innerHTML='<strong>Saved in this tab</strong>'+[...pausedForms].map(([id,x])=>button('Resume '+x.title,'resume-work',{id})).join('');
  main.prepend(area);
}
function pauseForm(){
  const form=modal.querySelector('form[data-pausable]');
  if(!canPause()||!form||form.dataset.pending||form.querySelector('input[type=password],input[type=file]'))return;
  const id=crypto.randomUUID(),title=modal.getAttribute('aria-label');
  pausedForms.set(id,{title,page:state.page,owner:state.session.user.id,wide:modal.className,submit:modalHandler,children:[...modal.childNodes]});
  modal.close();
  modal.replaceChildren();
  renderPaused();
  notice('Saved in this tab until you reload or sign out.');
}
async function resumeForm(id){
  const job=pausedForms.get(id);
  if(!canPause()||!job||modal.open)return;
  await refreshSession();
  if(!canPause()||state.session.user.id!==job.owner||!pausedForms.has(id))return render();
  if(state.page!==job.page){
    history.replaceState(null,'','#'+job.page);
    await render();
  }
  if(!pausedForms.has(id)||state.page!==job.page||modal.open)return;
  pausedForms.delete(id);
  modalHandler=job.submit;
  modal.className=job.wide;
  modal.setAttribute('aria-label',job.title);
  modal.replaceChildren(...job.children);
  renderPaused();
  modal.showModal();
}
let toastTimer;

class RequestError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function api(path, method = 'GET', payload = {}) {
  let res;
  try {
    res = await fetch(path, method === 'GET' ? {} : {
      method, ...(payload instanceof FormData?{body:payload}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),
    });
  } catch { throw new RequestError('The local server is unavailable. Check the connection and try again.', 0); }
  const data = await res.json();
  if (!res.ok) throw new RequestError(data.error, res.status);
  return data;
}

function theme(value) {
  document.documentElement.dataset.theme = value;
  document.querySelector('meta[name=theme-color]').content = '#101b35';
  localStorage.setItem('aptilore-theme', value);
}
theme(localStorage.getItem('aptilore-theme') || localStorage.getItem('vedzora-theme') || 'light');

function notice(message, error = false) {
  clearTimeout(toastTimer);
  toast.classList.toggle('error', error);
  toast.innerHTML = icon(error ? 'info' : 'check', 20) + `<span>${esc(message)}</span>`;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4300);
}

function errorMessage(form, error) {
  const place = form.querySelector('.form-error');
  place.textContent = error.message;
  place.hidden = false;
}

function shift(value, days) {
  const date = new Date(value + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthRange(month) {
  const start = month + '-01';
  const date = new Date(start + 'T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return { start, end: date.toISOString().slice(0, 10) };
}

function calendarRange() {
  const date = state.calendarDate;
  if (state.calendarMode === 'month') return monthRange(date.slice(0, 7));
  if (state.calendarMode === 'day') return { start: date, end: date };
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
  const start = shift(date, -(weekday + 6) % 7);
  return { start, end: shift(start, 6) };
}

async function refreshSession() {
  const next = await api('/api/session');
  if (state.session?.user && state.session.user.id !== next.user?.id) clearWorkspace();
  state.session = next;
  document.documentElement.style.setProperty('--accent', state.session.institute?.accent || '#3759d7');
  if (state.session.user) {
    state.month ||= state.session.today.slice(0, 7);
    state.calendarDate ||= state.session.today;
  }
}

function clearWorkspace() {
  desk.reset();
  welcomePending = false;
  pausedForms.clear();state.quickView='';
  ++renderId;
  Object.assign(state,{session:null,directory:null,reg:null,personal:null,data:null,page:'',month:'',filters:{},calendarDate:'',rosterId:'',childId:''});
  if (modal.open) modal.close();
  modal.replaceChildren();
  modalHandler = undefined;
  delete modal.dataset.printable;
  printArea.replaceChildren();
  toast.replaceChildren();
  toast.hidden = true;
}

async function render() {
  const sequence = ++renderId;
  if (!state.session) await refreshSession();
  const entry=roleEntry();
  if (!state.session.user || !matchesEntry(state.session.user.role,entry)) {
    document.title=(entry ? (entry==='owner'?'Educator':entry[0].toUpperCase()+entry.slice(1))+' login' : 'Sign in')+' · Aptilore';
    app.innerHTML = loginView(state.session,entry);
    return;
  }
  if(entry) history.replaceState(null,'','/portal'+location.hash);
  const permitted = pagesFor(state.session.user.role);
  const page = permitted.some(row => row[0] === location.hash.slice(1)) ? location.hash.slice(1) : permitted[0][0];
  const changed = state.page !== page;
  if(changed)desk.stopSync();
  state.page = page;
  if (changed || !app.querySelector('.workspace')) app.innerHTML = shell(state, '<div class="loading" role="status">Loading workspace…</div>');
  let content;
  try {
    const needDirectory = ['admissions','registrations','dashboard','students','batches','settings'].includes(page)||(page==='reports'&&state.session.user.role==='owner');
    if (needDirectory) {
      const data = await api('/api/directory');
      if (sequence !== renderId) return;
      state.directory = data;
    }
    if(office()&&['registrations','admissions','dashboard','settings'].includes(page)){
      const reg=await api('/api/registrations');
      if(sequence!==renderId)return;
      state.reg=reg;
    }
    if(page==='portal'&&state.session.user.role==='student'){
      const personal=await api('/api/my-registration');
      if(sequence!==renderId)return;
      state.personal=personal;
    }
    let data;
    let auxiliary;
    const inDesk=desk.isDesk(page);
    if(inDesk)data=await api(desk.path(state));
    if(page==='awards')data=await api('/api/awards');
    if(page==='questions'||page==='recall')data=await api('/api/study');
    if (page === 'dashboard') data = await api(endpoint('/api/dashboard', { month: state.month, ...state.filters }));
    if (page === 'fees') data = await api(endpoint('/api/fees', { month: state.month }));
    if (page === 'notices') data = await api('/api/notices');
    if (page === 'portal') data = await api(endpoint('/api/portal',{child:state.childId}));
    if (page === 'learning'||page==='arena') data = await api('/api/learning');
    if(page==='classroom')data=await api('/api/classroom');
    if(page==='projects')data=await api('/api/projects');
    if (page === 'passport') data=await api('/api/passport');
    if (page === 'editorial') data=await api('/api/editorial');
    if (page === 'settings') data = await api('/api/syllabuses?summary');
    if(page==='reports' && ['owner','administrator','accountant'].includes(state.session.user.role)) data=await api('/api/finance-archives');
    if (page === 'timetable' || page === 'attendance') {
      auxiliary = page === 'attendance' ? monthRange(state.month) : calendarRange();
      data = await api(endpoint('/api/schedule', auxiliary));
    }
    let roster;
    if (page === 'attendance' && state.rosterId && data.some(row => row.id === state.rosterId)) roster = await api('/api/attendance/' + state.rosterId);
    if (sequence !== renderId) return;
    if((inDesk||page==='portal') && state.session.user.role==='student'){
      const student=data.children.find(row=>row.id===data.selectedId)||data.children[0];
      state.session.portraitId=student?.has_photo?student.id:null;
    }
    state.data = data;
    const views = { awards:studyView,questions:studyView,recall:studyView, registrations: registration.accountsView, dashboard: dashboardView, admissions: admissionsView, students: studentsView, batches: batchesView,
      timetable: timetableView, attendance: attendanceView, fees: feesView, reports: reportsView,
      notices: notificationsView, settings: settingsView, portal: portalView, learning:learningView,arena:challengeView,projects:projectsView,classroom:classroomView,editorial:editorView,passport:passportView };
    content = inDesk?desk.view(state,data):views[page](state, data, auxiliary, roster);
    if(page==='dashboard') content=registration.shortcuts(state)+content;
    if(page==='settings')content=registration.settingsPanel()+content;
    if(page==='portal'&&state.session.user.role==='student')content=content.replace('</section>',()=>'</section>'+registration.personal(state));
  } catch (error) {
    if (sequence !== renderId) return;
    if (error.status === 401) {
      await refreshSession();
      return render();
    }
    content = `<section class="panel retry-panel">${empty(error.message, 'info')}${button('Retry', 'retry', { type: 'primary' })}</section>`;
  }
  app.innerHTML = shell(state, content);
  if (welcomePending && page === 'portal') {
    const banner = app.querySelector('.student-welcome');
    if (banner) {
      welcomePending = false;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) banner.classList.add('welcome-arrival');
    }
  }
  desk.bind({state,api,render,notice,showDialog});
  renderPaused();
  bindRegister(api);
  if(page==='registrations'&&state.quickView){
    const view=state.quickView;state.quickView='';
    if(view==='activity')document.querySelector('.reg-history')?.scrollIntoView();
    else registration.filterRecords(view);
    if(view!=='activity')window.scrollTo(0,0);
    document.title='Student Accounts · Aptilore';
    return;
  }
  document.title = `${permitted.find(row => row[0] === page)[1]} · Aptilore`;
  if (changed) window.scrollTo(0, 0);
}

function showDialog(title, copy, contents, { label, submit, wide = false, footer = '', pausable=false } = {}) {
  modalHandler = submit;
  modal.className = wide ? 'modal-wide' : '';
  modal.innerHTML = `<div class="modal-head"><div><h2>${esc(title)}</h2>${copy ? `<p>${esc(copy)}</p>` : ''}</div>
    <button type="button" class="icon-button" data-action="close" aria-label="Close dialog">${icon('close', 21)}</button></div>
    ${submit ? `<form data-modal-form><div class="modal-body">${contents}<p class="form-error" role="alert" hidden></p></div>
      <div class="modal-foot">${button('Cancel', 'close')}<button type="submit" class="button primary">${esc(label || 'Save')}</button></div></form>`
      : `<div class="modal-body">${contents}</div><div class="modal-foot">${footer || button('Close', 'close')}</div>`}`;
  if(pausable&&submit&&canPause()){
    const form=modal.querySelector('form');
    form.dataset.pausable='yes';
    form.querySelector('.modal-body').insertAdjacentHTML('afterbegin','<p class="info-line draft-hint">All fields are optional for now. Save for later keeps this form in this tab until you reload or sign out. Complete the required details before submitting.</p>');
    form.querySelector('.modal-foot').insertAdjacentHTML('afterbegin',button('Save for later','pause-work'));
  }
  modal.setAttribute('aria-label', title);
  if (!modal.open) modal.showModal();
}

const formGrid = (...rows) => `<div class="form-grid">${rows.join('')}</div>`;
const dataOf = form => Object.fromEntries(new FormData(form));
const dir = async () => {
  state.directory = await api('/api/directory');
  return state.directory;
};
const catalogue = kind => state.directory.catalogue.filter(row => row.kind === kind);
const selected = (list, id) => list.find(row => row.id === id);

async function admissionDialog(id) {
  const records = await dir();
  const row = selected(records.applications, id);
  showDialog(row ? 'Edit application' : 'New admission', 'Add guardian details and consent. Academic information can be completed later.',
    formGrid(field('Student name', 'name', { value: row?.name, maxlength: 150 }),
      field('Gender','gender',{rows:genderOptions,value:row?.gender,required:false,placeholder:'Not recorded'}),
      field('School name', 'schoolName', { value: row?.school_name, required:false, maxlength: 150 }),
      field('Date of birth (optional)', 'dob', { type: 'date', value: row?.dob ?? '', required: false }),
      field('Student email (optional)', 'email', { type: 'email', value: row?.email ?? '', required: false }), field('Student phone (optional)', 'phone', { type: 'tel', value: row?.phone, required: false }),
      field('Parent’s name', 'guardian', { value: row?.guardian, maxlength: 150 }), field('Parent’s phone number', 'guardianPhone', { type: 'tel', value: row?.guardian_phone, maxlength: 25 }),
      field('Class', 'classId', { rows: catalogue('class'), value: row?.class_id, required:false, placeholder: 'Select class' }),
      field('Educational board', 'boardId', { rows: catalogue('board'), value: row?.board_id, required:false, placeholder: 'Select board' }),
      field('Academic session', 'sessionId', { rows: catalogue('session'), value: row?.session_id, required:false, placeholder: 'To be confirmed' }),
      office()?field('Or add a new academic session','newSession',{required:false,placeholder:'e.g. 2028–2029',maxlength:80}):'',
      field('Subject batch', 'batchId', { rows: [], required:false, placeholder: 'Choose a scheduled batch' }),
      field('Requested subject','subjectId',{rows:catalogue('subject'),value:row?.subject_id,placeholder:'Select subject'}),
      field('Parent consent recorded', 'consent', { type: 'checkbox', value: row?.consent, wide: true })),
    { pausable:!row, label: row ? 'Save application' : 'Submit application', submit: async (data, form) => {
      await api('/api/admissions' + (row ? '/' + row.id : ''), row ? 'PATCH' : 'POST', { ...data,...form.selection(), consent: form.elements.consent.checked });
      notice(row ? 'Application updated.' : 'Admission application recorded.');
    } });
  const batches = records.batches.filter(batch => batch.active && (!batch.ends_on||batch.ends_on >= state.session.today));
  bindAdmissionForm(modal.querySelector('form'), batches, row?.batch_id, row?.subject_id,row?.requests||[],office()?{multiple:true}:state.reg?.rules);
}

function admissionDetail(id) {
  const row = selected(state.directory.applications, id);
  const asks=row.requests||[];
  const student = row.status === 'approved' && selected(state.directory.students,row.student_id);
  const editIdentity=office() && student ? button('Edit name & gender','reg-profile',{id:student.id}) :
    office() && ['pending','correction'].includes(row.status) ? button('Edit name & gender','admission',{id:row.id}) : '';
  const detail = `<div class="reg-pills">${asks.map(x=>'<span>'+esc(x.name)+' · '+esc(x.status)+'</span>').join('')||'No subject selected'}</div>${office()&&row.status!=='rejected'?button('Manage subjects','reg-subjects',{id:row.student_id||row.id}):''}${editIdentity}<dl class="detail-grid">
    <div><dt>Student name</dt><dd>${esc(student?.name||row.name)}</dd></div>
    <div><dt>Gender</dt><dd>${esc((student||row).gender||'Not recorded')}</dd></div>
    <div><dt>School name</dt><dd>${esc(row.school_name || 'Not recorded')}</dd></div>
    <div><dt>Parent’s name</dt><dd>${esc(row.guardian)}</dd></div><div><dt>Parent’s phone number</dt><dd>${esc(row.guardian_phone)}</dd></div>
    <div><dt>Class and board</dt><dd>${esc(row.class_name||'Class undecided')} · ${esc(row.board||'Board undecided')}</dd></div><div><dt>Account</dt><dd>${row.prepared?'Sign-in details supplied':row.status==='approved'?'Approved':'Login can be set up later'}</dd></div>
    <div><dt>Academic session</dt><dd>${esc(row.session||'To be confirmed')}</dd></div>
    <div><dt>Batch</dt><dd>${esc(row.batch || 'Awaiting assignment')}</dd></div>
    <div><dt>Consent</dt><dd>${row.consent ? 'Recorded' : 'Pending'}</dd></div><div><dt>Status</dt><dd>${esc(row.stage||row.status)}</dd></div><div><dt>Academic requirements</dt><dd>${esc(row.requirements||'None supplied')}</dd></div><div><dt>Consultation</dt><dd>${esc(row.consultation?.replace('T',' ')||'Unscheduled')}</dd></div></dl>
    ${row.note ? `<p class="info-line">${esc(row.note)}</p>` : ''}`;
  if (!office() || !['pending', 'correction'].includes(row.status)) {
    const canProvision = student && state.session.user.role === 'owner';
    const identity = student ? `<p>Admission number: <strong>${esc(student.number)}</strong></p>` : '';
    const access = canProvision && student.has_login ? '<p>A student login has been created.</p>' : '';
    const footer = canProvision && !student.has_login
      ? button('Close','close') + button('Create student login','student-login',{id:student.id,type:'primary'})
      : button('Close','close');
    showDialog(student?.name||row.name, 'Admission application', detail + identity + access,{footer});
    return;
  }
  const eligible = state.directory.batches.filter(batch=>batch.active&&(!batch.ends_on||batch.ends_on>=state.session.today)&&(batch.capacity==null||batch.enrolled<batch.capacity)
    &&(!row.class_id||batch.class_id===row.class_id)&&(!row.session_id||!batch.session_id||batch.session_id===row.session_id)
    &&(!asks.some(x=>x.subject_id)||asks.some(x=>x.subject_id===batch.subject_id&&!['Withdrawn','Rejected','Completed'].includes(x.status)))&&offersBatchForBoard(row.board,batch));
  const assignment=eligible.length?field('Batch · only for enrolment','batchId',{rows:eligible,placeholder:'Assign later',value:row.batch_id,required:false,wide:true}):'<p class="info-line wide">You can approve this account without a batch.</p>';
  showDialog(row.name,'Review admission application',detail + formGrid(field('Academic session','sessionId',{rows:catalogue('session'),value:row.session_id,required:false,placeholder:'Use existing or batch session'}),assignment,registration.confirmChecks(state.reg.rules),
    field('Decision', 'status', { rows: [['pending','Keep pending'],['account','Approve account only'],['approved','Approve and enrol in batch'],['correction','Request corrections'],['rejected','Reject application'],['Consultation scheduled','Schedule consultation'],['Waitlisted','Waitlist']], wide: true }),
    !row.prepared&&state.session.user.role==='owner'?'<details class="wide"><summary>Set up sign-in now (optional)</summary><p>For approval only. Leave blank to create access later.</p>'+field('Sign-in email','email',{type:'email',value:row.email,required:false})+field('Initial password · 6–20 characters, upper and lower case, number and symbol, no spaces','password',{type:'password',required:false,maxlength:20})+'</details>':'',
    field('Consultation time in academy time zone','consultation',{type:'datetime-local',value:row.consultation,required:false,wide:true}),
    field('Review note', 'note', { type: 'textarea', value:row.note,required: false, wide: true, placeholder: 'Optional note' })),
  { label: 'Save decision', submit: async (data,form) => {
      if(!['account','approved'].includes(data.status)){delete data.password;delete data.email}
      data.consulted=!!form.elements.consulted?.checked;data.documents=!!form.elements.documents?.checked;
      await api('/api/admissions/' + id + '/review', 'POST', data);
    notice(data.status === 'approved' ? 'Application approved. Student record created.' : 'Application decision saved.');
    if (['approved','account'].includes(data.status)) return () => admissionDetail(id);
  } });
}

function accountDialog(student) {
  const identity = student
    ? `<p><strong>${esc(student.name)}</strong> · ${esc(student.number)} · ${esc(student.class_name||'General account')}</p>`
    : field('Full name','name');
  const role = student ? '' : field('Role','role',{rows:['administrator','faculty','student','parent','accountant','receptionist'],placeholder:'Select role'});
  const links = student ? '' : field('Linked students for parent or student account','studentIds',{
    rows:state.directory.students.map(row=>[row.id,`${row.name} · ${row.number} · ${row.class_name||'General account'}`]),
    multiple:true,required:false,wide:true,
  });
  showDialog(student ? 'Create student login' : 'Create user account',
    'Use a unique sign-in email. Share the login details privately after creating the account.',
    formGrid(identity,field('Email','email',{type:'email',value:student?.email || ''}),role,
      field(student?'Student password · 6–20 characters, upper and lower case, number and symbol, no spaces':'Password · for students use 6–20 characters with mixed case, number and symbol. Other roles require 12–128 characters.','password',{type:'password',maxlength:student?20:128}),links),{
      label:student ? 'Create student login' : 'Create account',
      submit:async (data,form) => {
        const link = student ? {name:student.name,role:'student',studentIds:[student.id]}
          : {studentIds:new FormData(form).getAll('studentIds')};
        await api('/api/accounts','POST',{...data,...link});
        notice(student ? 'Student login created. Give the email and password to the family privately.' : 'User account created.');
      },
    });
}

async function enrolDialog(id) {
  const records = await dir();
  const row = selected(records.students, id);
  const current = new Set(records.enrolments.filter(link => link.student_id === id).map(link => link.batch_id));
  const suitable = records.batches.filter(batch => (!row.class_id||batch.class_id===row.class_id)&&(!batch.session_id||!row.session_id||batch.session_id===row.session_id)&&(!batch.board_id||!row.board_id||batch.board_id===row.board_id)&&batch.active);
  showDialog('Enrol or transfer', row.name, formGrid(
    field('Destination batch', 'batchId', { rows: suitable.filter(batch => !current.has(batch.id) && offersBatchForBoard(row.board, batch)), placeholder: 'Select batch', wide: true }),
    field('Transfer from', 'fromBatchId', { rows: suitable.filter(batch => current.has(batch.id)), placeholder: 'Keep current enrolments', required: false, wide: true })),
  { label: 'Save enrolment', submit: async data => {
    await api('/api/students/' + id + '/enrol', 'POST', data);
    notice('Student enrolment saved.');
  } });
}


async function scheduleDialog(id) {
  const row = id ? selected(state.data, id) : null;
  const records = await dir();
  showDialog(row ? 'Reschedule class' : 'Schedule class', 'Teacher, room and enrolled student availability is checked on save.', formGrid(
    field('Batch', 'batchId', { rows: records.batches.filter(batch => batch.active), value: row?.batch_id, placeholder: 'Select batch', wide: true }),
    field('Class topic or label', 'label', { value: row?.label, required: false, wide: true }),
    field('Date', 'date', { type: 'date', value: row?.date || state.calendarDate }),
    field('Room', 'roomId', { rows: catalogue('room'), value: row?.room_id, placeholder: 'Unassigned', required: false }),
    field('Starts at', 'starts', { type: 'time', value: row?.starts }), field('Ends at', 'ends', { type: 'time', value: row?.ends }),
    field('Faculty or substitute', 'teacherId', { rows: records.accounts.filter(account => account.role === 'faculty'), value: row?.teacher_id, required: false, placeholder: 'Use batch faculty' }),
    ...(row ? [] : [field('Weekly occurrences', 'repeats', { type: 'number', value: 1, min: 1, max: 24, required:false })])),
  { pausable:!row, label: row ? 'Save schedule' : 'Schedule class', submit: async data => {
    const result = await api('/api/schedule' + (row ? '/' + id : ''), row ? 'PATCH' : 'POST', data);
    state.calendarDate = data.date;
    notice(`${result.ids.length} ${result.ids.length === 1 ? 'session' : 'sessions'} saved.`);
  } });
}

async function paymentDialog() {
  const { students } = await dir();
  const idempotencyKey = crypto.randomUUID();
  showDialog('Record payment', 'Log a payment already received by the institute.', formGrid(
    field('Student', 'studentId', { rows: students.map(row => [row.id, row.name + ' · ' + row.number]), placeholder: 'Select student', wide: true }),
    field('Amount received (INR)', 'amount', { type: 'number', min: '.01', step: '.01' }),
    field('Payment date', 'receivedOn', { type: 'date', value: state.session.today, max: state.session.today }),
    field('Payment method', 'method', { rows: ['Cash', 'UPI', 'Bank transfer', 'Debit card', 'Credit card', 'Cheque', 'Other'] }),
    field('Transaction reference', 'reference', { required: false }),
    field('I verified this is a separate collection if a matching payment exists', 'confirmDuplicate', { type: 'checkbox', wide: true })),
  { label: 'Save payment', submit: async (data, form) => {
    const saved = await api('/api/fees/payments', 'POST', { ...data, idempotencyKey, confirmDuplicate: form.elements.confirmDuplicate.checked });
    notice(`Payment saved · ${saved.number}`);
    return () => receiptDialog(saved.id);
  } });
}

function printDocument(contents) {
  printArea.innerHTML = contents;
  window.print();
}

async function receiptDialog(id) {
  const row = await api('/api/receipts/' + id);
  const institute = state.session.institute;
  const contents = `<article class="print-document receipt-document"><div class="receipt-brand"><img src="${esc(institute.logo_url || '/icon.svg')}" height="52" width="52" alt="">
    <div><h2>${esc(institute.name)}</h2>${[institute.address, institute.contact].filter(Boolean).map(value => `<p>${esc(value)}</p>`).join('')}</div>
    ${row.reversed_at ? status('reversed') : ''}</div>
    <h3>Payment receipt</h3><dl class="detail-grid">
    <div><dt>Receipt number</dt><dd>${esc(row.receipt_number)}</dd></div><div><dt>Payment date</dt><dd>${dt(row.received_on)}</dd></div>
    <div><dt>Student</dt><dd>${esc(row.student)} · ${esc(row.number)}</dd></div><div><dt>Method</dt><dd>${esc(row.method)}</dd></div>
    <div><dt>Outstanding after payment</dt><dd>${currency(row.balance_after_paise)}</dd></div><div><dt>Verification reference</dt><dd>${esc(row.verification)}</dd></div></dl>
    ${table(['Fee period', 'Batch', 'Allocated'], row.allocations.map(item => [esc(monthLabel(item.period)), esc(item.batch), currency(item.amount_paise)]), 'No fee allocations yet.')}
    <div class="receipt-total"><span>Amount received</span><strong>${currency(row.amount_paise)}</strong></div>
    ${row.advance_paise ? `<p>Unallocated advance: ${currency(row.advance_paise)}</p>` : ''}
    <div class="signature">Authorised signature</div></article>`;
  showDialog(row.receipt_number, 'Receipt preview', contents, {
    wide: true, footer: button('Close', 'close') + button('Print / Save as PDF', 'print', { symbol: 'print', type: 'primary' }),
  });
  modal.dataset.printable = 'true';
}

function confirmAction(title, copy, label, run) {
  showDialog(title, copy, '', { label, submit: run });
}

function bindSyllabusUpload(form,path='/api/syllabuses/import',content=form.elements.content) {
  const isSyllabus=path==='/api/syllabuses/import';
  const picker = form.querySelector('[data-syllabus-upload]');
  const status = form.querySelector('#syllabus-import-status');
  const publish = form.querySelector('button[type=submit]');
  const types = {pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  picker.addEventListener('change',async () => {
    const file = picker.files[0];
    if (!file) return;
    const extension = file.name.split('.').pop().toLowerCase();
    const controller = new AbortController();
    const abort = () => controller.abort();
    modal.addEventListener('close',abort,{once:true});
    try {
      if (!Object.hasOwn(types,extension)) throw new Error('Choose a PDF, DOC or DOCX file.');
      if (!file.size) throw new Error('Choose a non-empty document.');
      if (path!=='/api/syllabuses/import' && file.size > 5 * 1024 * 1024) throw new Error('Choose a non-empty document of 5 MB or less.');
      form.dataset.importing = 'true';
      picker.disabled = publish.disabled = true;
      status.textContent = 'Reading the document…';
      const response = await fetch(path,{method:'POST',headers:{'Content-Type':types[extension]},body:file,signal:controller.signal});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Document import failed.');
      if (!form.isConnected) return;
      if(isSyllabus){
        // Only the most recently accepted file belongs to the draft. A failed import leaves it alone.
        const revert=form.querySelector('[data-undo-document]');
        const attached=form.querySelector('[data-attached-document]');
        if(!form.syllabusFile){
          const previous=content.value,previousLabel=attached.textContent;
          revert.onclick=()=>{
            if(form.dataset.importing)return;
            form.syllabusFile=null;
            picker.value='';
            content.value=previous;
            attached.textContent=previousLabel;
            status.textContent='Previous text and document selection restored.';
            revert.hidden=true;
          };
        }
        form.syllabusFile=new File([file],file.name,{type:types[extension]});
        attached.textContent='Selected original · '+file.name;
        if(result.text)content.value=result.text;
        content.dispatchEvent(new Event('input',{bubbles:true}));
        status.textContent=result.text?'Review the online text below. Edits do not change the original file.':'This PDF has no selectable text. Enter or review the online text before publishing.';
        revert.hidden=false;
        return;
      }
      const draft = content.value ? content.value.trimEnd() + '\n\n' + result.text : result.text;
      if (content.maxLength >= 0 && draft.length > content.maxLength) throw new Error('The combined draft exceeds the field limit. Shorten it and upload again.');
      content.value = draft;
      content.dispatchEvent(new Event('input',{bubbles:true}));
      status.textContent = 'Text imported. Review your draft before publishing.';
    } catch (error) {
      if (!controller.signal.aborted) status.textContent = error.message;
    } finally {
      modal.removeEventListener('close',abort);
      delete form.dataset.importing;
      if(!form.syllabusFile) picker.value = '';
      else if(picker.files[0]!==form.syllabusFile){
        const selection=new DataTransfer();
        selection.items.add(form.syllabusFile);
        picker.files=selection.files;
      }
      picker.disabled = publish.disabled = false;
    }
  });
}

function openCard(child){
  showDialog('Student identity card',child.name,idCard(child,state.session.institute),{footer:button('Close','close')+button('Print / Save as PDF','print',{type:'primary'})});
  modal.dataset.printable='true';
}
async function handle(action, id) {
  if(action.startsWith('desk-'))return desk.action(action,id,{state,api,showDialog,notice,render,printDocument,openCard});
  if(action.startsWith('study-'))return studyAction(action,id,{state,api,showDialog,notice,render,printDocument});
  if(action==='my-profile'||action.startsWith('profile-'))return profileAction(action,id,{api,showDialog,notice,session:state.session});
  if(action==='pause-work')return pauseForm();
  if(action==='resume-work')return resumeForm(id);
  if(action==='student-quick'&&office()){
    state.quickView=id;
    if(location.hash==='#registrations')return render();
    location.hash='registrations';return;
  }
  if(action.startsWith('reg-'))return registration.action(action,id,{state,api,notice,showDialog});
  if(action!=='family-id' && action.startsWith('family-'))return familyAction(action,id,{state,api,showDialog,notice,render});
  if(action==='classnote-new')return classroomAction(id,{state,api,showDialog,notice});
  if(action.startsWith('project-'))return projectAction(action,id,{state,api,showDialog,notice});
  if(action.startsWith('passport-')) return passportAction(action,id,{state,api,showDialog,notice,render,bindSyllabusUpload});
  if(action.startsWith('editor-')) return editorAction(action,id,{state,api,showDialog,notice,render,bindSyllabusUpload});
  if(action.startsWith('learn-')) return learningAction(action,id,{state,api,showDialog,notice,render});
  if(action==='account-access') {
    const row=state.directory.accounts.find(user=>user.id===id);
    if(!row) return;
    const verb=row.active?'Disable':'Enable';
    return confirmAction(verb+' account',row.name+' · '+row.email,verb,async()=>{
      await api('/api/accounts/'+id+'/access','POST',{active:!row.active});notice('Account access updated.');
    });
  }
  if (action === 'close') return modal.close();
  if (action === 'retry') return render();
  if (action === 'logout') {
    await api('/api/logout', 'POST');
    clearWorkspace();
    history.replaceState(null, '', '/portal');
    document.title = 'Aptilore';
    return render();
  }
  if (action === 'demo') {
    const form = app.querySelector('#login-form');
    form.elements.email.value = id + state.session.demoDomain;
    form.elements.password.value = state.session.demoPassword;
    form.requestSubmit();
    return;
  }
  if (action === 'theme') {
    theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    const control = app.querySelector('[data-action=theme]');
    if (control) control.innerHTML = icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 18);
    return;
  }
  if (action === 'menu') {
    const enabled = app.querySelector('.layout').classList.toggle('menu-open');
    app.querySelector('.mobile-menu').setAttribute('aria-expanded', enabled);
    return;
  }
  if (action === 'admission') return admissionDialog(id);
  if (action === 'briefing') return showDialog('Daily briefing', 'View institute totals for today and this month. A configured local model can draft a summary.', field('Summary language', 'language', { rows: ['English','Bengali','Hindi'] }), {
    label: 'Open briefing', submit: async data => {
      const result = await api('/api/briefing','POST',data);
      const f = result.facts;
      const figures = table(['Measure','Value'], [['Classes today',esc(f.classes_today)],['Applications to review',esc(f.applications_to_review)],
        ['Receipts this month',currency(Math.round(f.month_receipts_inr*100))],['Open balance on this month’s invoices',currency(Math.round(f.month_invoice_balance_inr*100))]]);
      return () => showDialog('Daily briefing', dt(f.date), figures + (result.source === 'local-model'
        ? `<p class="info-line"><strong>AI draft · ${esc(result.model)}</strong></p><p>${esc(result.summary)}</p>`
        : '<p class="info-line">Database summary. Local AI is unconfigured.</p>'));
    },
  });
  if (action === 'admission-detail') return admissionDetail(id);
  if (action === 'enrol') return enrolDialog(id);
  if(action==='held-class')return confirmAction('Mark class conducted','Confirm that this session took place. Its schedule will be locked. Attendance can still be recorded.','Mark conducted',async()=>{
    await api('/api/schedule/'+id+'/conducted','POST');notice('Class marked conducted.');
  });
  if(action==='show-routine'){
    const routine=document.querySelector('#class-routine');
    routine?.focus({preventScroll:true});
    routine?.scrollIntoView({block:'start'});return;
  }
  if(action==='family-id'){
    const child=state.data.children.find(p=>p.id===id);
    if(!child)return;
    return openCard(child);
  }
  if(action==='student-photo'&&office())return photoEditor(selected(state.directory.students,id),showDialog,notice,()=>handle('student-profile',id));
  if (action === 'student-profile' || action === 'student-card') {
    const student = selected(state.directory.students,id);
    if (!student) return;
    const institute = state.session.institute;
    const card = action === 'student-card';
    const details = [['Student ID',student.number],['Admitted on',dt(student.admitted_on)],['Class',student.class_name],['Board',student.board],
        ['Academic session',student.session],['Batches',student.batches],['Status',cap(student.status)],
        ...('phone' in student ? [['Student name',student.name],['Gender',student.gender||'Not recorded'],['Student phone',student.phone],['Date of birth',student.dob?dt(student.dob):'']] : []),
        ...('guardian' in student ? [['School name',student.school_name],['Parent’s name',student.guardian],['Parent’s phone number',student.guardian_phone],['Email',student.email]] : [])];
    const doc = card?idCard(student,institute):`<article class="print-document"><div class="receipt-brand">
      <img src="${esc(institute.logo_url || '/icon.svg')}" width="44" height="44" alt=""><div><h2>${esc(institute.name)}</h2>
      <p>Student admission profile</p></div></div><div class="scholar-name profile-portrait">${state.session.user.role==='receptionist'?'':portrait(student)}<h3>${esc(student.name)}</h3></div><dl class="detail-grid">
      ${details.map(([key,value])=>`<div><dt>${esc(key)}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl></article>`;
    showDialog(card ? 'Student identity card' : 'Student profile', card ? student.name : student.number, doc, {wide:!card,footer:
      (!card&&office()?button('Edit profile','reg-profile',{id})+button(student.has_photo?'Replace photo':'Upload photo','student-photo',{id}):'')+
      button(card ? 'Profile' : 'ID card',card ? 'student-profile' : 'student-card',{id}) +
      button('Print / Save as PDF','print',{symbol:'print',type:'primary'})});
    modal.dataset.printable='true';
    return;
  }
  if (action === 'student-status') {
    const row = selected(state.directory.students, id);
    return showDialog('Student status', row.name, field('Status', 'status', { rows: ['active', 'suspended', 'withdrawn', 'completed'], value: row.status }),
      { submit: async data => { await api('/api/students/' + id + '/status', 'POST', data); notice('Student status updated.'); } });
  }
  if (action === 'batch') return handle('reg-batch');
  if (action === 'schedule') return scheduleDialog(id);
  if (action === 'schedule-cancel') return confirmAction('Cancel class', 'Cancel this occurrence and keep its entry in the timetable.', 'Cancel class', async () => {
    await api('/api/schedule/' + id + '/cancel', 'POST');
    notice('Class cancelled.');
  });
  if (action === 'attendance-open') {
    const row = selected(state.data, id);
    state.rosterId = id;
    state.month = row.date.slice(0, 7);
    location.hash = 'attendance';
    return;
  }
  if (action === 'attendance-select') {
    state.rosterId = id;
    return render();
  }
  if (action === 'mark-all') {
    for (const control of app.querySelectorAll('select[data-student]:enabled')) control.value = 'present';
    return;
  }
  if (action === 'fee-tab') {
    state.feeTab = id;
    return render();
  }
  if (action === 'payment') return paymentDialog();
  if (action === 'generate') return confirmAction('Generate monthly invoices', `Create missing invoices for eligible enrolments in ${monthLabel(state.month)}.`, 'Generate invoices', async () => {
    const result = await api('/api/fees/generate', 'POST', { month: state.month });
    notice(result.generated ? `${result.generated} invoices generated.` : 'No missing invoices for this month.');
  });
  if (action === 'receipt') return receiptDialog(id);
  if (action === 'reverse' || action === 'credit') {
    const reverse = action === 'reverse';
    return showDialog(reverse ? 'Reverse payment' : 'Apply invoice credit', reverse ? 'A full reversal reopens the allocated invoice balances.' : 'Apply a discount or waiver to the open balance.',
      formGrid(...(reverse ? [] : [field('Amount (INR)', 'amount', { type: 'number', min: '.01', step: '.01', wide: true })]),
        field('Reason', 'reason', { type: 'textarea', wide: true })),
      { label: reverse ? 'Reverse payment' : 'Apply credit', submit: async data => {
        await api(reverse ? '/api/fees/payments/' + id + '/reverse' : '/api/fees/invoices/' + id + '/credit', 'POST', data);
        notice(reverse ? 'Payment reversed.' : 'Invoice credit applied.');
      } });
  }
  if (action === 'expense') return showDialog('Record expense', 'Add an operating expense to the institute ledger.', formGrid(
    field('Category', 'category'), field('Amount (INR)', 'amount', { type: 'number', min: '.01', step: '.01' }),
    field('Paid on', 'paidOn', { type: 'date', value: state.session.today }), field('Description (optional)', 'description', { wide: true, required:false })),
  { submit: async data => { await api('/api/fees/expenses', 'POST', data); notice('Expense recorded.'); } });
  if (action === 'notice') return showDialog('Publish notice', 'The selected audience will see this announcement in Aptilore.', formGrid(
    field('Title', 'title', { wide: true }), field('Audience', 'audience', { rows: [['all','Everyone'],['student','Students'],['parent','Parents'],['faculty','Faculty']], wide: true }),
    field('Message', 'body', { type: 'textarea', wide: true })),
  { pausable:true, label: 'Publish notice', submit: async data => { await api('/api/notices', 'POST', data); notice('In-app notice published.'); } });
  if (action === 'publish-syllabus') {
    const current = state.data?.find(p => p.id === id);
    if(id && !current)throw Error('Publication unavailable.');
    const draft=current?await api('/api/syllabuses/'+encodeURIComponent(current.id)):null;
    const subjectField=field('Subject','subjectId',{rows:catalogue('subject'),placeholder:'Select subject',value:current?.subject_id});
    const selection = current ? [subjectField,'<p class="wide info-line">Changing the syllabus subject keeps the batch and its enrolments unchanged.</p>'] : [
      field('Subject batch','batchId',{rows:state.directory.batches.filter(b=>b.active&&(!b.ends_on||b.ends_on>=state.session.today)),placeholder:'Select batch'}),
      field('Class','classId',{rows:catalogue('class'),placeholder:'Select class'}),
      subjectField,
      field('Educational board','boardId',{rows:catalogue('board'),placeholder:'Select board'}),
      '<p class="wide info-line" id="course-hint" role="status"></p>',
      field('State board name','stateName',{required:false,maxlength:100,wide:true}),
    ];
    showDialog(current ? 'Edit public syllabus' : 'Publish a syllabus',current ? [current.batch,current.class_name,current.board,current.state_name].filter(Boolean).join(' · ') : 'Students will see this syllabus in Find your class.',
      formGrid(...selection,
        '<div class="wide syllabus-file-box"><label class="field"><span>'+(draft?.filename?'Replace syllabus document':'Upload syllabus document')+'</span><input type="file" data-syllabus-upload accept=".pdf,.doc,.docx" aria-describedby="syllabus-import-status"></label>'+
        '<strong data-attached-document>'+esc(draft?.filename?'Current original · '+draft.filename:current?'Text only · Attach the original to preserve its layout.':'')+'</strong>'+
        '<button type="button" class="button secondary" data-undo-document hidden>Undo file selection</button>'+
        '<p>Publishing shares the entire original file publicly, including its metadata. PDF, DOC and DOCX are supported.</p>'+
        '<p id="syllabus-import-status" role="status">Students can read the text online and download a PDF. Without an original PDF, the download uses the text below.</p></div>',
        field('Full syllabus · online text','content',{type:'textarea',wide:true,value:draft?.content || ''})),
      {wide:true,label:'Publish syllabus',submit:async (data,form) => {
        if(!current){
          const fields=modal.querySelector('form').elements;
          data.classId=fields.classId.value;data.subjectId=fields.subjectId.value;
        }
        let payload=data;
        if(form.syllabusFile){
          payload=new FormData();
          payload.set('fields',JSON.stringify(data));
          payload.set('document',form.syllabusFile);
        }
        await api('/api/syllabuses' + (current ? '/' + current.id : ''),current ? 'PATCH' : 'POST',payload);
        notice('Course syllabus published.');
      }});
    bindSyllabusUpload(modal.querySelector('form'));
    if (!current) {
      const {boardId,stateName,batchId,classId,subjectId} = modal.querySelector('form').elements;
      const updateCourse=()=>{
        const batch=state.directory.batches.find(b=>b.id===batchId.value);
        classId.value=batch?.class_id||'';
        classId.disabled=!!batch?.class_id;
        subjectId.value=batch?.subject_id||'';
        modal.querySelector('#course-hint').textContent=!batch?'Choose a batch to see its class and subject.':
          !batch.class_id||!batch.subject_id?'Publishing will save the missing details to this batch and its enrolled students.':
          [batch.session,'You can change the subject for this syllabus without changing batch enrolments.'].filter(Boolean).join(' · ');
        if(batch?.board_id) boardId.value=batch.board_id;
        updateState();
      };
      batchId.addEventListener('change',updateCourse);
      const updateState = () => {
        stateName.required = boardId.selectedOptions[0]?.textContent === 'Other state boards';
        stateName.closest('label').hidden = !stateName.required;
      };
      boardId.addEventListener('change',updateState);
      updateCourse();
    }
    return;
  }
  if (action === 'withdraw-syllabus') return confirmAction('Withdraw public syllabus','Remove this academy publication from the course page?','Withdraw',async () => {
    await api('/api/syllabuses/' + id + '/withdraw','POST',{});
    notice('Syllabus withdrawn.');
  });
  if (action === 'catalogue') return showDialog('Add catalogue item', 'Use catalogue items in admissions, batches and schedules.', formGrid(
    field('Type', 'kind', { rows: ['class', 'board', 'subject', 'session', 'branch', 'room'] }), field('Name', 'name')),
  { label: 'Add item', submit: async data => { await api('/api/catalogue', 'POST', data); notice('Catalogue item added.'); } });
  if (action === 'account') return accountDialog();
  if (action === 'student-login') {
    const student = selected(state.directory.students,id);
    if (student && !student.has_login && state.session.user.role === 'owner') return accountDialog(student);
  }
  if (action === 'filters') {
    const records = await dir();
    const filterPairs = [
      ['Class', 'classId', catalogue('class')], ['Educational board', 'boardId', catalogue('board')],
      ['Academic session', 'sessionId', catalogue('session')], ['Branch', 'branchId', catalogue('branch')],
      ['Subject', 'subjectId', catalogue('subject')], ['Batch', 'batchId', records.batches],
      ['Teacher', 'teacherId', records.accounts.filter(row => row.role === 'faculty')],
      ['Student status', 'status', ['active', 'suspended', 'withdrawn', 'completed']],
    ];
    return showDialog('Dashboard filters', 'Choose a segment for student, class and collections data.', formGrid(...filterPairs.map(([label, name, rows]) =>
      field(label, name, { rows, value: state.filters[name] || '', placeholder: 'All', required: false }))),
    { label: 'Apply filters', submit: async data => { state.filters = data; } });
  }
  if (action === 'report') {
    const report = await api(endpoint('/api/reports/' + id, { month: state.month }));
    const contents = `<article class="print-document"><h2>${esc(state.session.institute.name)}</h2><h3>${esc(report.name)}</h3>
      <p>${esc(monthLabel(state.month))}</p>${table(report.headers, report.rows.map(row => row.map(value => value == null ? '—' : esc(value))))}</article>`;
    showDialog(report.name, 'Report preview', contents, { wide: true,
      footer: button('Close', 'close') + button('Print / Save as PDF', 'print', { symbol: 'print', type: 'primary' }) });
    modal.dataset.printable = 'true';
  }
  if (action === 'print' && modal.dataset.printable) {
    const doc=modal.querySelector('.print-document');
    printArea.innerHTML=doc.outerHTML;
    await Promise.allSettled([...printArea.querySelectorAll('img')].map(img=>img.decode()));
    if(modal.open&&modal.contains(doc))window.print();
  }
}

async function onSubmit(event) {
  const form = event.target;
  if (!form.matches('#login-form, [data-modal-form], .roster-form, [data-save-settings]')) return;
  event.preventDefault();
  if (form.dataset.pending || form.dataset.importing) return;
  const submit = form.querySelector('button[type=submit]');
  form.dataset.pending = 'true';
  submit.disabled = true;
  form.querySelector('.form-error').hidden = true;
  try {
    if (form.id === 'login-form') {
      await api('/api/login', 'POST', {...dataOf(form),portal:roleEntry()});
      await refreshSession();
      welcomePending = state.session.user?.role === 'student';
    } else if (form.matches('[data-modal-form]')) {
      const after = await modalHandler(dataOf(form), form);
      modal.close();
      await render();
      if (after) await after();
      return;
    } else if (form.matches('.roster-form')) {
      const marks = [...form.querySelectorAll('[data-student]')].filter(control => control.value)
        .map(control => ({ studentId: control.dataset.student, status: control.value }));
      await api('/api/attendance/' + form.dataset.roster, 'POST', { marks });
      notice('Attendance saved.');
    } else {
      await api('/api/settings', 'POST', dataOf(form));
      await refreshSession();
      notice('Institute settings saved.');
    }
    await render();
  } catch (error) {
    if (form.isConnected) errorMessage(form, error);
    else notice(error.message, true);
  } finally {
    delete form.dataset.pending;
    submit.disabled = false;
  }
}

document.addEventListener('input',e=>{if(e.target.id==='reg-search')registration.filterRecords()});
document.addEventListener('change',e=>{if(['reg-filter','reg-sort'].includes(e.target.id))registration.filterRecords()});
document.addEventListener('click', event => {
  const metric=event.target.closest('[data-filter-reg]');if(metric)registration.filterRecords(metric.dataset.filterReg);
  const control = event.target.closest('[data-action]');
  if (control) handle(control.dataset.action, control.dataset.id).catch(error => notice(error.message, true));
  if (event.target.closest('.sidebar .nav-link,.sidebar .portal-home,.student-profile-link,.sidebar .photo-shortcut')) {
    app.querySelector('.layout')?.classList.remove('menu-open');
    app.querySelector('.mobile-menu')?.setAttribute('aria-expanded', false);
  }
});
document.addEventListener('submit', onSubmit);
document.addEventListener('change', event => {
  const control = event.target;
  const key = { month: 'month', 'calendar-date': 'calendarDate', 'calendar-mode': 'calendarMode', child: 'childId' }[control.dataset.change];
  if (!key || !control.value) return;
  state[key] = control.value;
  if (key === 'month') state.rosterId = '';
  render();
});
document.addEventListener('input', event => {
  const field = event.target;
  if (!field.matches('[data-search]')) return;
  const panel = field.closest('.searchable');
  const keyword = field.value.trim().toLocaleLowerCase();
  const rows = [...panel.querySelectorAll('tbody tr')];
  for (const row of rows) row.hidden = !row.textContent.toLocaleLowerCase().includes(keyword);
  if (rows.length) panel.querySelector('.search-empty').hidden = rows.some(row => !row.hidden);
});
modal.addEventListener('close', () => {
  if (modal.open) return;
  delete modal.dataset.printable;
  modal.replaceChildren();
  modalHandler = undefined;
});
window.addEventListener('afterprint', () => { printArea.replaceChildren(); });
window.addEventListener('hashchange', render);
window.addEventListener('offline', () => notice('Offline. Reconnect to open institute records.', true));

render().catch(error => {
  app.innerHTML = `<main class="splash"><img src="/icon.svg" width="56" height="56" alt=""><h1>Aptilore</h1><p>${esc(error.message)}</p><a class="button primary" href="/">Try again</a></main>`;
});
import './pwa.js';
import {bindRegister,idCard,photoEditor,portrait} from './academics.js';
import {learningView,learningAction,challengeView} from './learning.js';