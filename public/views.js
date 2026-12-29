import {journey,welcome} from './journey.js';
import {deskPages,overviewStrip,sideExtras} from './desk.js';
import {registerPanel,portrait,photoPath} from './academics.js';
import { brand, button, cap, currency, dt, empty, esc, field, heroArt, icon, initials, linkButton, monthLabel, number, options, person, shortTime, status, table } from './ui.js';

const definitions = [
  ['dashboard', 'Overview', 'grid', 'owner', null],
  ['portal', 'Overview', 'grid', 'parent student', null],
  ...deskPages,
  ['recall','Aptilore Recall','layers','student','Innovation'],
  ['registrations','Student Accounts','users','owner administrator','Operations'],
  ['admissions', 'Admissions', 'admissions', 'owner receptionist', 'Operations'],
  ['students', 'Students', 'users', 'owner faculty receptionist', 'Academic'],
  ['batches', 'Batches', 'layers', 'owner faculty receptionist', 'Academic'],
  ['timetable', 'Timetable', 'calendar', 'owner faculty', 'Academic'],
  ['attendance', 'Attendance', 'attendance', 'owner faculty', 'Academic'],
  ['fees', 'Fees & receipts', 'wallet', 'owner accountant', 'Operations'],
  ['reports', 'Reports', 'report', 'owner accountant faculty receptionist', 'Institute'],
  ['notices', 'Notifications', 'bell', 'owner student parent faculty receptionist accountant', 'Institute'],
  ['editorial','Website editor','report','owner administrator','Institute'],
  ['settings', 'Settings', 'settings', 'owner', 'Institute'],
  ['awards','Certificates','school','owner administrator faculty parent student','Academic'],
  ['questions','Doubt Resolution','users','owner administrator faculty student','Innovation'],
  ['classroom','Classroom notes','report','owner administrator faculty parent','Academic'],
  ['projects','Innovation Showcase','layers','owner administrator faculty student','Academic'],
  ['arena','Challenge Arena','school','owner administrator faculty student parent','Academic'],
  ['passport','Learning Passport','school','student','Academic'],
  ['learning','Learning','school','owner administrator faculty student parent','Academic'],
];
export const pagesFor = role => definitions.filter(row => row[3].split(' ').includes(role) || (role==='administrator' && row[0]!=='settings' && row[3].split(' ').includes('owner')));
const roleLabel = role => role === 'owner' ? 'Institute owner' : cap(role);

export function loginView(session,entry='') {
  const entryLabel = entry === 'owner' ? 'Educator' : cap(entry);
  const demoEntries={owner:[['Educator','owner']],teacher:[['Teacher','faculty']],parent:[['Parent','parent']],student:[['Student','student']],administrator:[['Administrator','admin'],['Reception','reception'],['Accounts','accounts']]};
  const demoOptions=demoEntries[entry] || Object.values(demoEntries).flat();
  const institute = session.institute;
  return `<main class="login-layout">
    <section class="login-story">${brand(institute, entry ? entryLabel + " portal" : "Institute workspace")}${heroArt()}
      <div class="login-headline"><span class="eyebrow"><i></i> APTILORE</span><h1>Your learning workspace.</h1>
        <p>${esc(institute?.tagline || 'Your classes, assignments and progress in one place.')}</p></div>
      <div class="login-foot"><span>${icon('school', 18)} Aptilore</span><span>Institute workspace</span></div>
    </section>
    <section class="login-form-wrap">
      <div class="login-form-inner">${brand(institute, 'Institute workspace')}
      <div class="login-symbol">${icon('lock', 23)}</div>
      <h2>${entry ? esc(entryLabel)+' login' : 'Sign in to Aptilore'}</h2><p>Use the account provided by your institute. <a class="action-link" href="/">Academy home</a></p>
      ${entry==='student'?'<p><a class="action-link" href="/admissions#registration">New student? Sign up for admission</a></p>':''}
      <form id="login-form">
        <label class="field"><span>${entry==='student'?'Email address or student ID':'Email address'}</span><input type="${entry==='student'?'text':'email'}" name="email" autocomplete="username" placeholder="${entry==='student'?'Email or AP-2026-0001':'you@example.com'}" required></label>
        <label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label>
        <p class="form-error" role="alert" hidden></p>
        <button class="button primary sign-in" type="submit">Sign in ${icon('arrow', 18)}</button>
      </form>
      ${entry==='student'?button('Reset password','reg-recover'):''}
      ${session.demo ? `<div class="demo-login"><p>Fictional demo academy</p><div>
        ${demoOptions.map(([label,id])=>button(label,'demo',{id})).join('')}
      </div></div>` : !institute ? '<p class="setup-hint">Initialise the institute using the local setup commands in README.md.</p>' : ''}
      </div>
    </section>
  </main>`;
}

export function shell(state, content) {
  const { session, page } = state;
  const { user, institute } = session;
  const pages = pagesFor(user.role);
  const student=user.role==='student';
  const avatar=student && session.portraitId
    ? `<img src="${photoPath(session.portraitId)}" alt="">`
    : esc(initials(user.name));
  const camera=student?`<button class="photo-shortcut" type="button" data-action="profile-photo" aria-haspopup="dialog"
    title="Upload profile picture" aria-label="Upload profile picture">${icon('camera',18)}</button>`:'';
  const identity=`<span class="profile-avatar">${avatar}</span><span><strong>${esc(user.name)}</strong><small>${student?'My profile':esc(roleLabel(user.role))}</small></span>`;
  const home=(pages.find(row=>row[1]==='Overview')||pages[0])[0];
  const active = pages.find(row => row[0] === page);
  const navigate = row => `<a href="#${row[0]}" class="nav-link${row[0] === page ? ' active' : ''}"${row[0] === page ? ' aria-current="page"' : ''}>${icon(row[2], 18)}<span>${row[1]}</span></a>`;
  const groupOf=row=>!student&&row[4]==='Innovation'?'Academic':student?({projects:'Innovation',arena:'Assessment',passport:'Assessment',awards:'Assessment'}[row[0]]||row[4]):row[4];
  const groups = ['Academic','Assessment','Innovation','Operations','Institute'].filter(group => pages.some(row => groupOf(row) === group));
  const mobile = pages.filter(row => ['dashboard', 'portal','my-classroom','homework', 'students', 'admissions', 'timetable', 'fees', 'attendance'].includes(row[0])).slice(0, 4);
  const groupNav=group=>{
    const links=pages.filter(row=>groupOf(row)===group).map(navigate).join('');
    if(!student)return `<div class="nav-group"><span>${esc(group)}</span>${links}</div>`;
    const expanded=true;
    return `<details class="desk-nav" ${expanded?'open':''}><summary>${group}${icon('down',14)}</summary>${links}${sideExtras(group)}</details>`;
  };
  return `<div class="layout${student?' learner-layout':''}">
    <aside class="sidebar" id="sidebar"><a href="#${home}" class="portal-home" aria-label="Aptilore home">${brand(institute,student?'Student portal':undefined)}</a>
      <a href="#${home}" class="academy portal-home" aria-label="Institute home"><span class="academy-icon">${icon('school', 19)}</span><div><strong>${esc(institute.name)}</strong><small>${esc(roleLabel(user.role))}</small></div></a>
      <nav aria-label="Main navigation">${pages.filter(row => !row[4]).map(navigate).join('')}${groups.map(groupNav).join('')}</nav>
      <div class="sidebar-bottom">${session.demo ? '<div class="environment"><i></i> Demo workspace</div>' : ''}<div class="profile">
        ${student?'<button type="button" class="student-profile-link" data-action="my-profile" aria-haspopup="dialog">'+identity+'</button>'+camera:identity}
        <button class="icon-button" data-action="logout" title="Sign out" aria-label="Sign out">${icon('logout', 17)}</button></div>
      </div>
    </aside><div class="mobile-scrim" data-action="menu"></div>
    <div class="workspace"><header class="topbar"><div class="crumb"><button class="icon-button mobile-menu" data-action="menu" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>${student?'<button type="button" data-action="desk-collapse" aria-label="Toggle sidebar" aria-expanded="true" class="icon-button collapse-rail">'+icon('menu',17)+'</button>':''}<span>Workspace</span>${icon('right', 14)}<strong>${esc(active?.[1])}</strong></div>
    <div class="top-actions"><span class="top-date">${icon('calendar', 16)} ${dt(session.today, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
      <span class="top-divider"></span><button class="icon-button" data-action="theme" aria-label="Toggle light or dark theme" title="Toggle theme">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 18)}</button>
      <a href="#notices" class="icon-button bell" aria-label="Notifications" title="Notifications">${icon('bell', 18)}</a>${student?`<button class="top-avatar" type="button" data-action="my-profile" aria-haspopup="dialog" aria-label="My profile" title="My profile">${avatar}</button>${camera}`:`<span class="top-avatar" title="${esc(user.name)}">${esc(initials(user.name))}</span>`}
      <button type="button" class="header-signout" data-action="logout">${icon('logout',16)}Sign out</button>
    </div></header>
    <main class="main-content" id="main-content" data-section="${esc(page)}">${content}</main></div>
    <nav class="mobile-bottom" aria-label="Quick navigation">${student?[['portal','Home','grid'],['subjects','Courses','book'],['exams','Exams','attendance'],['insight','Progress','report']].map(navigate).join('')+'<button type="button" class="nav-link" data-action="my-profile">'+icon('users',19)+'<span>Profile</span></button>':mobile.map(navigate).join('')+'<button type="button" class="nav-link" data-action="menu">'+icon('menu', 19)+'<span>Menu</span></button>'}</nav>
  </div>`;
}

const heading = (title, copy, actions = '') => `<div class="page-heading"><div><h1>${esc(title)}</h1>${copy ? `<p>${esc(copy)}</p>` : ''}</div><div class="page-actions">${actions}</div></div>`;
const subhead = (title, copy, actions = '') => `<div class="panel-head"><div><h2>${esc(title)}</h2>${copy ? `<p>${esc(copy)}</p>` : ''}</div><div class="inline-actions">${actions}</div></div>`;
const monthInput = value => `<label class="month-control" title="Reporting month">${icon('calendar', 17)}<span class="sr-only">Reporting month</span><input type="month" value="${esc(value)}" data-change="month"></label>`;
const search = (name = 'Search records') => `<label class="search-control">${icon('search', 17)}<span class="sr-only">${esc(name)}</span><input type="search" data-search placeholder="${esc(name)}"></label>`;
const actionLink = (name, href) => `<a class="action-link" href="#${href}">${name}${icon('arrow', 16)}</a>`;
const action = (label, name, id) => button(label, name, { id, type: 'ghost' });
const text = value => esc(value || '—');

function kpi(title, value, note, symbol, tone, link) {
  return `<article class="kpi"><div class="kpi-top"><span class="tile-icon ${tone}">${icon(symbol, 20)}</span>
    ${link ? `<a href="#${link}" aria-label="Open ${esc(title)}">${icon('upRight', 18)}</a>` : ''}</div>
    <div class="kpi-label">${esc(title)}</div><strong>${esc(value)}</strong><p>${esc(note)}</p></article>`;
}

function chart(series) {
  const ceiling = Math.max(100000, ...series.flatMap(row => [row.expected, row.collected]));
  const stepBase = 10 ** Math.floor(Math.log10(ceiling / 4));
  const step = [1, 2, 2.5, 5, 10].map(n => n * stepBase).find(n => n >= ceiling / 4);
  const top = step * 4;
  const scale = value => value >= 10000000 ? `₹${Number((value / 10000000).toFixed(2))}L` : value >= 100000 ? `₹${Number((value / 100000).toFixed(2))}k` : currency(value);
  return `<div class="chart-key"><span><i class="key-collected"></i> Collected</span><span><i class="key-expected"></i> Expected</span></div>
    <div class="chart" aria-label="Six-month fee collection chart">
    <div class="chart-axis">${[4, 3, 2, 1, 0].map(mark => `<span>${scale(mark * step)}</span>`).join('')}</div>
    <div class="chart-plot"><div class="grid-lines"><i></i><i></i><i></i><i></i><i></i></div><div class="chart-columns">
      ${series.map((row, index) => `<div class="chart-group${index === series.length - 1 ? ' current' : ''}" tabindex="0" aria-label="${esc(monthLabel(row.month))}, collected ${currency(row.collected)}, expected ${currency(row.expected)}">
        <div class="chart-bars"><span class="collected" style="--bar:${100 * row.collected / top}%"></span><span class="expected" style="--bar:${100 * row.expected / top}%"></span></div>
        <span class="chart-month">${monthLabel(row.month, true)}</span><span class="chart-tooltip"><strong>${monthLabel(row.month)}</strong><span>Collected ${currency(row.collected)}</span><span>Expected ${currency(row.expected)}</span><span>${number(row.admissions)} admissions</span></span></div>`).join('')}
    </div></div></div>`;
}

function scheduleItems(sessions) {
  if (!sessions.length) return empty('No classes scheduled for this day.', 'calendar');
  return `<div class="schedule-list">${sessions.map((row, index) => `<div class="schedule-item">
    <span class="schedule-time">${esc(shortTime(row.starts))}<small>${esc(shortTime(row.ends))}</small></span>
    <div class="schedule-info shade-${index % 4}"><strong>${esc(row.batch)}</strong><span>${esc([row.label, row.room].filter(Boolean).join(' · ') || row.teacher || 'Class session')}</span></div>
    ${row.status === 'cancelled' ? status('cancelled') : ''}</div>`).join('')}</div>`;
}

export function dashboardView(state, data) {
  const m = data.metrics;
  const activeFilters = Object.values(state.filters).some(Boolean);
  const previous = data.series.at(-2).collected;
  const delta = previous ? Math.round((m.collected - previous) * 100 / previous) : null;
  return `${heading('Command centre', 'Admissions, classes and fees at a glance.', monthInput(state.month) + button(activeFilters ? 'Filters applied' : 'Filters', 'filters', { symbol: 'filter' }))}
  <section class="hero">
    <div class="hero-copy"><span class="eyebrow"><i></i> ${esc(state.session.institute.name)}</span>
      <h2>Welcome, ${esc(state.session.user.name.split(' ')[0])}.</h2>
      <p>${m.classes ? `${number(m.classes)} classes on the timetable today.` : 'No classes on the timetable today.'} ${m.pending ? `${number(m.pending)} applications to review.` : ''}</p>
      <div class="hero-actions">${button('New admission', 'admission', { symbol: 'plus', type: 'gold' })}${button('Record payment', 'payment', { symbol: 'wallet', type: 'on-dark' })}</div>
    </div>${heroArt()}
  </section>
  <section class="kpis" aria-label="Institute metrics">
    ${kpi('Enrolled students', number(m.students), `${number(m.active)} active · ${number(m.admissions)} admissions this month`, 'users', 'blue', 'students')}
    ${kpi('Fees collected', currency(m.collected), delta === null ? 'Confirmed receipts this month' : `${delta > 0 ? '+' : ''}${delta}% vs. previous month`, 'wallet', 'green', 'fees')}
    ${kpi('Outstanding fees', currency(m.outstanding), `of ${currency(m.expected)} expected this month`, 'report', 'amber', 'fees')}
    ${kpi('Active batches', number(m.batches), `${number(m.faculty)} faculty · ${m.attendance === null ? 'attendance pending' : m.attendance + '% attendance today'}`, 'layers', 'purple', 'batches')}
  </section>
  <div class="dashboard-grid">
    <section class="panel chart-panel">${subhead('Fee collection', 'Monthly invoices and confirmed collections', '<span class="period-pill">Last 6 months</span>')}
      ${chart(data.series)}
      <div class="chart-footer"><div><small>Operating cash surplus</small><strong>${currency(m.surplus)}</strong></div><div><small>Monthly expenses</small><strong>${currency(m.expenses)}</strong></div><div><small>Unallocated receipts</small><strong>${currency(m.advance)}</strong></div></div>
    </section>
    <section class="panel schedule-panel">${subhead('Today’s timetable', dt(data.day, { weekday: 'long', day: 'numeric', month: 'long' }), `<span class="date-badge">${icon('calendar', 20)}</span>`)}
      ${scheduleItems(data.schedule.slice(0, 4))}<div class="panel-foot">${actionLink('Open timetable', 'timetable')}</div>
    </section>
  </div>
  <div class="dashboard-grid lower-grid">
    <section class="panel">${subhead('Recent collections', '', actionLink('Fee register', 'fees'))}
      ${table(['Student', 'Receipt', 'Method', 'Amount'], data.payments.map((row, i) => [person(row.student, dt(row.received_on), i),
        action(row.receipt_number, 'receipt', row.id), esc(row.method), `<strong>${currency(row.filtered_paise)}</strong>`]), 'No payments recorded for this period.')}
    </section>
    <section class="panel">${subhead('Recent activity', 'Latest institute changes', (state.session.user.role==='owner' ? button('Daily briefing', 'briefing', { symbol: 'spark' }) : ''))}
      ${data.recent.length ? `<div class="activity-list">${data.recent.slice(0, 5).map(row => `<div>${icon(row.entity === 'payment' ? 'wallet' : row.entity === 'notice' ? 'bell' : 'clock', 17)}<span>${esc(row.message)}<small>${esc(dt(row.created_at))}</small></span></div>`).join('')}</div>` : empty('Activity will appear here.')}
    </section>
  </div>`;
}

export function admissionsView(state) {
  const rows = state.directory.applications;
  const isOpen = row => ['pending', 'correction'].includes(row.status);
  return `${heading('Admissions', 'Manage applications and approve new enrolments.', button('New admission', 'admission', { symbol: 'plus', type: 'primary' }))}
    <div class="panel searchable">${subhead('Applications', `${rows.filter(isOpen).length} open · ${rows.length} total`, search('Search applications'))}
    ${table(['Applicant', 'Class & batch', 'Parent', 'Status', 'Actions'], rows.map((row, i) => [
      person(row.name, dt(row.created_at), i), `<strong>${esc(row.class_name||'Class undecided')}</strong><small>${esc(row.requests?.filter(x=>x.status!=='Withdrawn').map(x=>x.name).join(', ')||'General registration')} · ${esc(row.batch?'Preferred group: '+row.batch:'No preference')}</small>`,
      `<strong>${esc(row.guardian)}</strong><small>${esc(row.guardian_phone)}</small>`, esc(row.stage||row.status),
      `<div class="row-actions">${isOpen(row) ? action('Edit', 'admission', row.id) : ''}${action(isOpen(row) && ['owner','administrator'].includes(state.session.user.role) ? 'Review' : 'Details', 'admission-detail', row.id)}</div>`,
    ]), 'Create your first admission application.')}</div>`;
}

export function studentsView(state) {
  const rows = state.directory.students;
  const owner = ['owner','administrator'].includes(state.session.user.role);
  return `${heading('Students', 'Student records, enrolments and academic sessions.', owner ? button('New admission', 'admission', { symbol: 'plus', type: 'primary' }) : '')}
    <div class="panel searchable">${subhead('Student directory', `${rows.length} students`, search('Search students'))}
    ${table(['Student', 'Class', 'Board', 'Batch', 'Status', 'Actions'], rows.map((row, i) => [
      row.has_photo&&state.session.user.role!=='receptionist'?'<div class="person">'+portrait(row)+'<span><strong>'+esc(row.name)+'</strong><small>'+esc(row.number)+'</small></span></div>':person(row.name, row.number, i), esc(row.class_name||'Unassigned'), esc(row.board||'Unassigned'), text(row.batches), status(row.status),
      `<div class="row-actions">${action('Profile', 'student-profile', row.id)}${owner ? action('Edit profile','reg-profile',row.id) + action('Enrol', 'enrol', row.id) + action('Status', 'student-status', row.id) + (state.session.user.role==='owner'&&row.session_id&&row.status==='active'?action('Promote','desk-promote',row.id):'') : ''}</div>`,
    ]), 'No students in this directory yet.')}</div>`;
}

export function batchesView(state) {
  const rows = state.directory.batches;
  return `${heading('Batches', 'Teaching groups, faculty assignments and capacity.', ['owner','administrator'].includes(state.session.user.role) ? button('New batch', 'batch', { symbol: 'plus', type: 'primary' }) : '')}
  <div class="batch-grid">${rows.map((row, i) => `<article class="panel batch-card">
    <div class="batch-top"><span class="tile-icon ${['blue', 'green', 'purple', 'amber'][i % 4]}">${icon('layers', 21)}</span>${status(row.lifecycle||'active')}</div>
    <h2>${esc(row.name || ('Unnamed batch #' + row.id))}</h2><p>${esc(row.class_name||'Class unassigned')} · ${esc(row.subject||'Subject unassigned')} · ${esc(row.session||'Session undecided')}</p>
    <div class="batch-capacity"><span>Enrolment</span><strong>${row.enrolled} / ${row.capacity??'No limit'}</strong></div>
    ${row.capacity?`<progress max="${row.capacity}" value="${row.enrolled}" aria-label="Batch enrolment"></progress>`:''}
    <div class="batch-meta"><span>${icon('users', 16)}${text(row.teacher)}</span><span>${icon('school', 16)}${esc(row.branch||'Branch unassigned')}</span>${row.fee_paise === undefined ? '' :row.fee_paise===null?'Fee undecided': `<strong>${currency(row.fee_paise)} / mo</strong>`}</div>
  ${['owner','administrator'].includes(state.session.user.role)?button('Edit batch','reg-batch',{id:row.id}):''}</article>`).join('') || `<section class="panel">${empty('Create a batch to begin scheduling.', 'layers')}</section>`}</div>`;
}

export function timetableView(state, rows, range) {
  const isOwner = ['owner','administrator'].includes(state.session.user.role);
  return `${heading('Timetable', 'Plan classes, recurring sessions and substitutions.',
    linkButton('Export ICS', `/api/schedule.ics?start=${range.start}&end=${range.end}`) +
    (isOwner ? button('Calendar history','desk-events')+button('Calendar event','desk-event')+button('Schedule class', 'schedule', { symbol: 'plus', type: 'primary' }) : ''))}
  <section class="panel">
    <div class="panel-head calendar-head"><div><h2>${esc(dt(range.start, { day: 'numeric', month: 'short' }))} – ${esc(dt(range.end))}</h2><p>${rows.length} scheduled or cancelled entries</p></div>
    <div class="inline-actions">
      <label class="month-control"><span class="sr-only">Calendar date</span><input type="date" data-change="calendar-date" value="${esc(state.calendarDate)}"></label>
      <label><span class="sr-only">Calendar view</span><select data-change="calendar-mode">${options([['day','Day'],['week','Week'],['month','Month']], state.calendarMode)}</select></label>
    </div></div>
    ${table(['Date', 'Time', 'Batch', 'Faculty', 'Room', 'Status', 'Actions'], rows.map((row, i) => [
      esc(dt(row.date, { weekday: 'short', day: 'numeric', month: 'short' })), `${esc(shortTime(row.starts))}<small>to ${esc(shortTime(row.ends))}</small>`,
      person(row.batch, row.label || row.subject, i), text(row.teacher), text(row.room), status(row.conducted?'conducted':row.status),
      row.status === 'scheduled' ? `<div class="row-actions">${action('Roster', 'attendance-open', row.id)}${action(row.conducted?'Class diary':'Lesson details','desk-lesson',row.id)}${!row.conducted&&row.date<=state.session.today?action('Mark conducted','held-class',row.id):''}${isOwner&&!row.conducted ? action('Edit', 'schedule', row.id) + action('Cancel', 'schedule-cancel', row.id) : ''}</div>` : '—',
    ]), 'No classes in this date range.')}
  </section>`;
}

export function attendanceView(state, rows, range, roster) {
  return `${heading('Attendance', 'Mark and review the register for a class session.', monthInput(state.month) + actionLink('Attendance reports', 'reports'))}
  <div class="attendance-layout"><section class="panel">${subhead('Class sessions', `Select a class from ${monthLabel(state.month)}.`)}
    <div class="attendance-sessions">${rows.filter(row => row.status === 'scheduled').map(row => `<button data-action="attendance-select" data-id="${esc(row.id)}" class="${row.id === state.rosterId ? 'selected' : ''}"><span>${icon('calendar', 17)}</span><span><strong>${esc(row.batch)}</strong><small>${esc(dt(row.date, { day: 'numeric', month: 'short' }))} · ${esc(shortTime(row.starts))}</small></span>${icon('right', 16)}</button>`).join('') || empty('No sessions for this month.', 'calendar')}</div>
  </section>
  <section class="panel">${roster ? rosterView(roster, state.session.today) : empty('Choose a class to open the register.', 'attendance')}</section></div>`;
}

export function rosterView(data, today) {
  const allowed = data.session.status === 'scheduled' && data.session.date <= today;
  return `${subhead(data.session.batch, `${dt(data.session.date)} · ${shortTime(data.session.starts)} · ${data.roster.length} students`,
    allowed && data.roster.length ? button('Mark all present', 'mark-all', { symbol: 'check' }) : '')}
    ${data.roster.length ? `<form class="roster-form" data-roster="${esc(data.session.id)}">${table(['Student', 'Attendance'], data.roster.map((row, i) => [person(row.name, row.number, i),
      `<select aria-label="Attendance for ${esc(row.name)}" data-student="${esc(row.id)}"${allowed ? '' : ' disabled'}>${options(['present', 'absent', 'late', 'excused'], row.status, 'Unmarked')}</select>`]))}
      <p class="form-error modal-inline" role="alert" hidden></p>
      <div class="panel-foot roster-foot">${allowed ? '<button class="button primary" type="submit">Save attendance</button>' : '<span class="muted">Attendance opens on the date of the class.</span>'}</div></form>` : empty('This class has no eligible enrolments.')}`;
}

export function feesView(state, data) {
  const isOwner = ['owner','administrator'].includes(state.session.user.role);
  const tabs = [['invoices','Monthly invoices'],['payments','Payments'],['annual','Year register'],['expenses','Expenses']];
  const totals = data.invoices.reduce((sum, row) => [sum[0] + row.amount_paise - row.credit_paise, sum[1] + row.paid_paise, sum[2] + row.amount_paise - row.credit_paise - row.paid_paise], [0,0,0]);
  const tab = state.feeTab;
  let grid;
  if (tab === 'invoices') grid = table(['Student', 'Batch', 'Invoiced', 'Credit', 'Allocated', 'Balance', ...(isOwner ? ['Actions'] : [])], data.invoices.map((row, i) => {
    const balance = row.amount_paise - row.credit_paise - row.paid_paise;
    return [person(row.student, row.number, i), esc(row.batch), currency(row.amount_paise), currency(row.credit_paise), currency(row.paid_paise),
      `<strong>${currency(balance)}</strong>`, ...(isOwner ? [balance ? action('Apply credit', 'credit', row.id) : status('paid')] : [])];
  }), 'No invoices for this month. Use Generate invoices to create them.');
  if (tab === 'payments') grid = table(['Student', 'Receipt', 'Payment date', 'Method', 'Received', 'Status', ...(isOwner ? ['Actions'] : [])],
    data.payments.map((row, i) => [person(row.student, row.number, i), action(row.receipt_number, 'receipt', row.id), esc(dt(row.received_on)), esc(row.method),
      `<strong>${currency(row.amount_paise)}</strong>`, status(row.reversed_at ? 'reversed' : 'recorded'), ...(isOwner ? [row.reversed_at ? '—' : action('Reverse', 'reverse', row.id)] : [])]),
    'No payments were recorded in this month.');
  if (tab === 'annual') {
    const lookup = new Map(data.annual.map(row => [row.student_id + row.period, row]));
    grid = table(['Student', 'Class', ...data.months.map(key => monthLabel(key, true)), 'Outstanding', 'Advance'],
      data.balances.map((student, i) => [person(student.name, student.number, i), esc(student.class_name||'Unassigned'),
        ...data.months.map(key => {
          const item = lookup.get(student.id + key);
          return item ? `<span title="Expected ${currency(item.amount_paise)} · Credit ${currency(item.credit_paise)}">${currency(item.paid_paise)}</span>` : '—';
        }), currency(student.outstanding), currency(student.advance)]), 'No student accounts yet.');
  }
  if (tab === 'expenses') grid = table(['Category', 'Description', 'Paid on', 'Amount'], data.expenses.map(row => [
    esc(row.category), esc(row.description), esc(dt(row.paid_on)), currency(row.amount_paise),
  ]), 'No expenses recorded in this month.');
  return `${heading('Fees & receipts', 'Track tuition charges, collections and expenses.', monthInput(state.month) + button('Record payment', 'payment', { symbol: 'plus', type: 'primary' }))}
    <div class="summary-strip"><div><small>Net invoiced</small><strong>${currency(totals[0])}</strong></div><div><small>Allocated to invoices</small><strong>${currency(totals[1])}</strong></div><div><small>Monthly outstanding</small><strong>${currency(totals[2])}</strong></div></div>
    <section class="panel searchable"><div class="tab-row">${tabs.map(([id, label]) => `<button type="button" class="${id === tab ? 'active' : ''}" data-action="fee-tab" data-id="${id}" aria-pressed="${id === tab}">${label}</button>`).join('')}</div>
      ${subhead(tabs.find(item => item[0] === tab)[1], tab === 'annual' ? 'Allocated payments by fee period, in INR' : monthLabel(state.month),
        search('Search transactions') + (tab === 'invoices' ? button('Generate invoices', 'generate', { symbol: 'plus' }) : tab === 'expenses' ? button('Record expense', 'expense', { symbol: 'plus' }) : ''))}
      ${grid}</section>`;
}

const reports = [
  ['students', 'Student register', 'Admission IDs, class, board and status.', 'users'],
  ['batches', 'Batch register', 'Faculty, subjects and capacity.', 'layers'],
  ['attendance', 'Attendance register', 'Monthly marks by class session and student.', 'attendance'],
  ['fees', 'Monthly fee register', 'Invoices, credits, payments applied and balances.', 'wallet'],
  ['annual', 'Academic-year fee register', 'Twelve months of allocated payments.', 'calendar'],
  ['outstanding', 'Outstanding and advance balances', 'Student account amounts across periods.', 'report'],
  ['payments', 'Payment register', 'Receipts, methods and reversals.', 'wallet'],
  ['expenses', 'Expense register', 'Monthly operating expenses.', 'report'],
];

export function reportsView(state,archives=[]) {
  const role = state.session.user.role;
  const available = ['owner','administrator'].includes(role) ? reports : role === 'accountant' ? reports.slice(3) : reports.slice(0, role === 'receptionist' ? 2 : 3);
  return `${heading('Reports', 'Export registers for institute records and review.', monthInput(state.month))}
    ${role==='owner'?registerPanel(state)+'<div class="dc-actions">'+linkButton('Homework history · CSV','/api/history/homework.csv')+linkButton('Audit trail · CSV','/api/history/audit.csv')+'</div>':''}
      <div class="batch-grid report-grid">${available.map(([id, name, copy, symbol]) => `<article class="panel batch-card">
      <div class="tile-icon blue">${icon(symbol, 20)}</div><h2>${esc(name)}</h2><p>${esc(copy)}</p>
      <div class="inline-actions report-actions">${linkButton('Excel', `/api/reports/${id}.xlsx?month=${state.month}`)}
      ${linkButton('CSV', `/api/reports/${id}.csv?month=${state.month}`)}${button('PDF', 'report', { symbol: 'print', id })}</div>
    </article>`).join('')}</div>${archives?.length ? `<section class="panel">${subhead('Monthly financial snapshots','Automatically generated at the first maintenance run after month end.')}${table(['Fee month','Report'],archives.map(key=>[esc(monthLabel(key)),linkButton('Download CSV','/api/finance-archives/'+encodeURIComponent(key)+'.csv')]))}</section>` : ''}`;
}

export function notificationsView(state, rows) {
  return `${heading('Notifications', 'Institute announcements and reminders.', ['owner','administrator'].includes(state.session.user.role) ? button('Publish notice', 'notice', { symbol: 'plus', type: 'primary' }) : ['student','parent'].includes(state.session.user.role)?button('Learning preferences','desk-preferences'):'')}
    <div class="notice-list">${rows.map(row => `<article class="panel notice"><span class="tile-icon blue">${icon('bell', 20)}</span><div>
    <h2>${esc(row.title)}</h2><small>${esc(dt(row.created_at))} · ${row.audience === 'all' ? 'Everyone' : esc(cap(row.audience))}</small><p>${esc(row.body)}</p>${row.read===false?button('Mark read','desk-read',{id:row.id}):row.read?'<small>Read</small>':''}</div></article>`).join('') || `<section class="panel">${empty('No notifications yet.', 'bell')}</section>`}</div>`;
}

export function settingsView(state, syllabuses = []) {
  const i = state.session.institute;
  const accounts = state.directory.accounts;
  return `${heading('Settings', 'Configure the institute profile, reference data and account access.')}
  ${state.session.user.role==='owner'?button('AI Guru controls','desk-tutor-controls'):''}
  <div class="settings-grid">
    <section class="panel">${subhead('Institute profile', 'Branding and operational defaults')}
      <form class="inline-form" data-save-settings><div class="form-grid">
      ${field('Institute name', 'name', { value: i.name })}${field('Tagline (optional)', 'tagline', { value: i.tagline, required:false })}
      ${field('Email or phone', 'contact', { value: i.contact, required: false })}${field('Time zone', 'timezone', { value: i.timezone })}
      ${field('Address', 'address', { value: i.address, required: false, wide: true })}${field('HTTPS logo URL', 'logoUrl', { value: i.logo_url, type: 'url', required: false, wide: true })}
      ${field('Accent colour', 'accent', { type: 'color', value: i.accent })}
      <div class="wide"><strong>Academy social links</strong><p>Paste official HTTPS links to show them on the homepage and in the footer. Leave a field blank to hide it. A WhatsApp chat link may reveal your number.</p></div>
      ${['Facebook','WhatsApp','Instagram','YouTube'].map(label=>field(label+' URL',label.toLowerCase()+'Url',{type:'url',value:i[label.toLowerCase()+'_url'],required:false,wide:true,maxlength:512})).join('')}
      ${field('Fee year starts in', 'sessionStart', { value: i.session_start, rows: Array.from({ length: 12 }, (_, month) => [month+1, monthLabel('2026-' + String(month + 1).padStart(2, '0'), true)]) })}
      </div><p class="form-error" role="alert" hidden></p><button class="button primary" type="submit">Save settings</button></form>
    </section>
    <section class="panel">${subhead('Academic catalogue', 'Classes, boards, subjects, sessions, branches and rooms', button('Add item', 'catalogue', { symbol: 'plus' }))}
    ${table(['Type', 'Name'], state.directory.catalogue.map(row => [esc(cap(row.kind)), esc(row.name)]), 'Add catalogue items before recording admissions or creating batches.')}
    </section></div>
    <section class="panel">${subhead('Public course syllabuses', 'Publish the full academy syllabus for a batch and board.',button('Publish syllabus','publish-syllabus',{symbol:'plus'}))}
    ${table(['Batch','Class','Subject','Board','Actions'],syllabuses.map(p => [esc(p.batch||'Unnamed batch'),text(p.class_name),text(p.subject),esc(p.state_name || p.board),action('Edit','publish-syllabus',p.id) + action('Withdraw','withdraw-syllabus',p.id)]),'Students can read the available board syllabus on each course page. Add an academy syllabus here.')}</section>
    <section class="panel">${subhead('User accounts', 'Manage access for faculty, students, parents and staff', button('Create account', 'account', { symbol: 'plus', type: 'primary' }))}
    ${table(['Name', 'Email', 'Role','Access','Action'], accounts.map((row, i) => [person(row.name, '', i), esc(row.email), esc(roleLabel(row.role)), row.active?'Enabled':'Disabled',row.role==='owner'?'—':action(row.active?'Disable':'Enable','account-access',row.id)]))}</section>`;
}

import {familyView} from './family.js';
export function coursePanel(child, insights, role) {
  const courses=child.courses||[];
  const programme=course=>{
    const query=new URLSearchParams({batch:course.id});
    if(course.board_id)query.set('board',course.board_id);
    return button('Read course syllabus','desk-programme',{id:course.id});
  };
  const syllabus=g=>{
    const query=new URLSearchParams({batch:g.batch_id,board:g.board_id,edition:g.publication_id});
    const base='/syllabus-file/'+encodeURIComponent(g.publication_id);
    return `<div class="course-syllabus">
      <strong>${esc(g.subject)} · ${esc(g.state_name||g.board)}</strong>
      <div>${button('Read online','desk-syllabus',{id:g.publication_id})}
      <a class="action-link" href="${base}/pdf" download>Download PDF${icon('download',16)}</a>
      ${g.format&&g.format!=='pdf'?'<a class="action-link" href="'+base+'/original" download>Original '+esc(g.format.toUpperCase())+'</a>':''}</div>
    </div>`;
  };
  const cards=courses.map(course=>`<article>
    <small>${esc(course.class_name||child.class_name||'Class pending')} · ${esc(course.session||child.session||'Session pending')}</small>
    <h3>${esc(course.subject||'Subject pending')}</h3>
    <p>${esc(course.name||'Unnamed batch')}${course.teacher?' · '+esc(course.teacher):''}</p>
    ${course.starts_on>insights?.day?'<p>Starts '+esc(dt(course.starts_on))+'</p>':''}
    ${course.syllabuses.map(syllabus).join('')||(course.programme?programme(course):'<span>Syllabus not published yet</span>')}
  </article>`).join('');
  const work=[...(insights?.pending||[]),...(insights?.overdue||[])];
  const open=new Set(insights?.pending.map(item=>item.id));
  return `<section class="panel course-desk">
    ${subhead('My subjects','Enrolled batches and syllabuses',button('View routine','show-routine'))}
    <div class="course-list">${cards||'<p>Your classes will appear here when a batch is assigned.</p>'}</div>
    ${subhead('Homework','Upcoming assignments and work missed this week',actionLink('All work and results','learning'))}
    ${work.length?work.map(item=>`<div class="course-work"><div><strong>${esc(item.title)}</strong>
      <p>${esc(item.batch)} · ${open.has(item.id)?'Due':'Deadline passed'} ${esc(new Date(item.due_at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:insights.zone}))}</p></div>
      ${role==='student'&&open.has(item.id)?button('Open assignment','family-work',{id:item.id}):actionLink('View work','learning')}</div>`).join(''):'<p>No homework due. Open Learning to see past work and results.</p>'}
    </section>`;
}

export function portalView(state, data) {
  const selected = data.children.find(row => row.id === data.selectedId) || data.children[0];
  const childControl = data.children.length > 1 ? `<label class="month-control"><span class="sr-only">Student</span><select data-change="child">${options(data.children, selected.id)}</select></label>` : '';
  if (!selected) return `${heading('Learning portal', 'Your institute manages account links.')}<section class="panel">${empty('No student profile is linked to this account.', 'users')}</section>`;
  const student = state.session.user.role === 'student';
  const controls = student ? `<small class="home-clock">Institute time <time data-clock></time></small>
    <button type="button" data-action="desk-search" class="jy-search">${icon('search',17)} Search</button>` : '';
  const due = selected.invoices.reduce((sum, row) => sum + row.amount_paise - row.paid_paise - row.credit_paise, 0);
  return `${heading(state.session.user.role === 'parent' ? 'Family portal' : 'Learning portal', student?'':'Your classes, attendance and fee history.', childControl+controls)}
  ${student?welcome(data,selected):`<section class="hero portal-hero"><div class="hero-copy"><span class="eyebrow"><i></i> ${esc(selected.class_name||'General account')} · ${esc(selected.batches||'Awaiting batch assignment')}</span><h2>${esc(selected.name)}</h2>
    <p>${esc(state.session.institute.name)}</p>${button('Student ID card','family-id',{id:selected.id})}</div>${heroArt()}</section>`}
  ${student?journey(data,selected):overviewStrip(data,selected)}${coursePanel(selected,data.insights,state.session.user.role)}<!--account-controls-->
  ${registerPanel(state,selected)}${familyView(data.insights,selected,state.session.user.role)}
  <div class="summary-strip"><div><small>Upcoming classes</small><strong>${selected.schedule.filter(row => row.status === 'scheduled').length}</strong></div><div><small>Recent attendance</small><strong>${selected.rate === null ? '—' : selected.rate + '%'}</strong></div><div><small>Outstanding fees</small><strong>${currency(due)}</strong></div></div>
  <div class="dashboard-grid"><section id="class-routine" tabindex="-1" class="panel">${subhead('Class routine', 'Next 30 days')}
    ${table(['Date', 'Subject and batch', 'Time', 'Room', 'Status'], selected.schedule.map(row => [esc(dt(row.date)), esc([row.subject,row.batch,row.label].filter(Boolean).join(' · ')), esc(shortTime(row.starts)+' – '+shortTime(row.ends)), text(row.room), status(row.status)]), 'No upcoming classes.')}
  </section><section class="panel">${subhead('Latest announcements', '', actionLink('View all', 'notices'))}
    ${data.notices.length ? `<div class="activity-list">${data.notices.slice(0, 4).map(row => `<div>${icon('bell', 17)}<span><strong>${esc(row.title)}</strong><small>${esc(row.body)}</small></span></div>`).join('')}</div>` : empty('No announcements yet.')}</section></div>
  <section class="panel">${subhead('Attendance history', 'Current month and previous two months')}
    ${table(['Date', 'Batch', 'Attendance'], selected.attendance.map(row => [esc(dt(row.date)), esc(row.batch), status(row.status)]), 'No attendance marks yet.')}</section>
  <section class="panel" id="desk-fees">${subhead('Fee invoices', 'Charges and balances by fee period')}
    ${table(['Month', 'Batch', 'Expected', 'Credit', 'Allocated', 'Outstanding'], selected.invoices.map(row => [esc(monthLabel(row.period)), esc(row.batch), currency(row.amount_paise), currency(row.credit_paise), currency(row.paid_paise), currency(row.amount_paise - row.credit_paise - row.paid_paise)]), 'No fee invoices yet.')}</section>
  <section class="panel">${subhead('Payment receipts', 'Recorded payments and receipt copies')}
    ${table(['Receipt', 'Date', 'Method', 'Amount', 'Status'], selected.payments.map(row => [action(row.receipt_number, 'receipt', row.id), esc(dt(row.received_on)), esc(row.method), currency(row.amount_paise), status(row.reversed_at ? 'reversed' : 'recorded')]), 'No receipts yet.')}</section>`;
}
