import {genderOptions} from '../public/admission-form.js';
import {displayInstitute} from './identity.mjs';
import {informationPage,signupInformation} from './signup-information.mjs';
import {chapters,sectionPages} from './academy-copy.mjs';
import {academyArticle,enhance,faqPage} from './chapters.mjs';
import {toolNames,programmeTypes} from '../public/academy-options.js';
import {studioPanel} from './studio-panel.mjs';
import {searchLibrary} from './library-search.mjs';
import {locale,contactMessages} from './locales.mjs';
import {collection,collectionPath,collectionKind} from './collections.mjs';
import {defaultLayout} from './home-layout.mjs';
import {universe} from './universe.mjs';
import {freeMaterial} from './free-material.mjs';
import {admissionPopup,demoLink,visitPage} from './visit.mjs';
import {cards,article,listing,contact,explore} from './public-sections.mjs';
import {socialLinks,mark} from './social.mjs';
import {defaults} from './editorial.mjs';
import { studios } from '../public/studios.js';
import { courseParams, syllabusBoards } from './syllabuses.mjs';

const html = (value = '') => String(value ?? '').replace(/[&<>"']/g, symbol =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[symbol]);

const portals = [
  ['student', 'Student', 'Classes, study work and results.'],
  ['parent', 'Parent or guardian', 'Your family’s attendance, fees and progress.'],
  ['teacher', 'Teacher', 'Class schedules and academic work.'],
  ['administrator', 'Administrator', 'Admissions and institute operations.'],
  ['owner', 'Educator', 'Your academy’s command centre.'],
];

function academyLogo(institute) {
  try {
    const url = new URL(institute.logo_url);
    if (url.protocol === 'https:') return html(url.href);
  } catch { /* The academy mark is the default. */ }
  return '/icon.svg';
}

function brand(institute) {
  return `<a class="brand" href="/" aria-label="${html(institute.name)} homepage"><img src="${academyLogo(institute)}" width="43" height="43" alt=""><span>${html(institute.name)}</span></a>`;
}

function navigation(institute, syllabus, pages, path) {
  const registration = new URLSearchParams();
  if (syllabus) {
    if (syllabus.course.id&&!syllabus.course.guide) registration.set('batch', syllabus.course.id);
    else {
      registration.set('class', syllabus.course.class_name);
      registration.set('subject', syllabus.course.subject_id);
    }
    if (syllabus.board) registration.set('board', syllabus.board.id);
  }
  const link=(url,label)=>'<a href="'+html(url)+'"'+(path===url?' aria-current="page"':'')+'>'+html(label)+'</a>';
  const group=(label,items)=>items.length?'<details class="nav-group"><summary>'+label+'</summary><div>'+items.join('')+'</div></details>':'';
  const byKind=names=>[...names.filter(k=>k!=='Academy'&&pages.some(p=>p.kind===k&&p.extras?.inMenu!==false)).map(k=>link(collectionPath(k),k==='FAQ'?'Frequently Asked Questions':k)),...pages.filter(p=>names.includes(p.kind)&&p.slug!=='hero'&&p.extras?.inMenu!==false&&(p.kind==='Academy'||p.extras?.navLabel)).map(p=>link('/read/'+p.slug,p.extras?.navLabel||p.title))];
  const links=group('About',byKind(['Academy','Educators']))+
    group('Academics',[link('/book-a-demo','Book a Demo'),link('/courses','Find your class'),link('/admissions','Admissions'),...byKind(['FAQ'])])+
    group('Explore',[link('/explore','Discovery Lab'),link('/universe','Universe Explorer'),link('/studio','Interactive Learning Studio'),...byKind(['Curiosity of the Day'])])+
    group('Resources',[link('/free-study-material','Free study material'),link('/library','Search the academy library'),...byKind(['Knowledge Vault','Open Classroom','Curiosity Journal'])])+
    group('Community',byKind(['Wall of Excellence','Voices of Aptilore','Innovation Showcase','Life at Aptilore','Future Horizons','Bulletin','Scholarships']))+
    link('/contact','Contact');
  return `<header class="mast"><div class="mast-inner"><div class="mast-identity">${brand(institute)}
    <a class="registration-link" href="/admissions${registration.size ? '?' + html(registration) : ''}#registration">Student registration</a></div>
    <nav class="nav-links" aria-label="Academy navigation">${links}</nav>
    <div class="mast-controls"><details class="mobile-menu"><summary aria-label="Toggle navigation"><i></i><i></i><i></i></summary>
    <nav aria-label="Mobile academy navigation">${links}</nav></details>
    <a class="login-link owner-link" href="/login/owner">Educator login</a>
    <a class="login-link student-link" href="/login/student">Student login</a></div></div></header>`;
}

function lesson() {
  const first = studios[0];
  const { result, description, drawing } = first.lesson(first.initial);
  return `<section class="lesson" data-studio="${first.id}" aria-label="Interactive studios" aria-roledescription="carousel">
    <div class="lesson-head"><span class="eyebrow">${first.name}</span><span class="lesson-kind">Interactive lesson</span></div>
    <h2>${first.title}</h2>
    <svg class="lesson-plot" viewBox="0 0 480 200" role="img" aria-label="${description}">${drawing}</svg>
    <div class="lesson-details"><div class="lesson-info"><span id="studio-prompt">${first.label}</span><p id="studio-result">${result}</p></div>
    <div class="lesson-options" role="group" aria-labelledby="studio-prompt" hidden>${first.options.map((option, i) =>
      `<button type="button" data-choice="${i}" aria-pressed="${i === first.initial}">${option}</button>`).join('')}</div></div>
    <div class="studio-nav" hidden><span class="studio-position">Studio 1 of ${studios.length}</span>
    <div class="studio-controls" role="group" aria-label="Studio rotation">
      <button type="button" data-step="-1" aria-label="Previous studio" title="Previous studio"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5"/></svg></button>
      <button type="button" class="rotation-toggle" aria-label="Pause studio rotation"><span class="rotation-icon" aria-hidden="true"></span><span class="rotation-label">Pause</span></button>
      <button type="button" data-step="1" aria-label="Next studio" title="Next studio"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button>
    </div></div><span class="studio-status" role="status"></span></section>`;
}

function offering(c){
 if(!c.live)return '';
 const url='/book-a-demo?grade='+encodeURIComponent(c.class_id)+'&amp;subject='+encodeURIComponent(c.subject);
 return `<section class="publication">
  <strong>${html(c.name)}</strong> · ${html(c.mode)}<p>${html(c.educator||'Contact the academy')} · ${html(c.schedule)}</p>
  <p>${c.starts_on&&c.ends_on?html(c.starts_on)+' to '+html(c.ends_on)+' · '+(Math.round((Date.parse(c.ends_on)-Date.parse(c.starts_on))/86400000)+1)+' calendar days':'Dates to be confirmed'}</p>
  <p>${html(c.objectives)}</p><p>${c.fee_paise==null?'Fee to be confirmed':c.fee_paise===0?'Free':html(new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(c.fee_paise/100))+' per month'} · ${c.capacity==null?'Open registration':Math.max(0,c.capacity-c.enrolled)+' seats available'}</p>
  <details><summary>Course syllabus</summary><p>${html(c.syllabus)}</p></details>
  <a class="btn demo-link" href="${url}">Book a Demo</a>
  ${c.capacity==null||c.enrolled<c.capacity?`<a href="/admissions?batch=${encodeURIComponent(c.id)}#registration">Apply for this batch</a>`:''}
 </section>`;
}
function courseList(courses, demo, catalogue, full=false) {
  const boards = catalogue.filter(row => row.kind === 'board');
  const sessions = new Map(catalogue.filter(row => row.kind === 'session').map(row => [row.id, row.name]));
  const availability = course => course.guide?'Syllabus guide':course.live&&course.capacity!=null&&course.enrolled>=course.capacity?'Batch full':course.id ? 'Scheduled batch' : 'Registration of interest';
  const session = course => sessions.get(course.session_id) || '';
  const groups = Map.groupBy(courses, course => course.class_name);

  function filter(key, label, values) {
    const choices = [...new Set(values.filter(Boolean))].sort();
    if (!full && choices.length < 2) return '';
    return `<label class="filter">${label}<select data-course-filter="${key}"><option value="">All</option>
      ${choices.map(value => `<option>${html(value)}</option>`).join('')}</select></label>`;
  }

  const classes = [...groups].map(([name, entries], index) => {
    const subjects = Map.groupBy(entries, course => course.subject);
    const rows = entries.map(course => {
      const offered = syllabusBoards(boards, course).map(board => board.id);
      const variants = subjects.get(course.subject).length > 1;
      const detail = variants ? [course.name, session(course)].filter(Boolean).join(' · ') : '';
      const label = [name, course.subject, detail].filter(Boolean).join(' · ');
      return `<div class="course" data-subject="${html(course.subject)}" data-boards="${html(JSON.stringify(offered))}"
          data-level="${html(name)}" data-mode="${html(course.mode)}" data-category="${html(course.category||'Syllabus guide')}" data-batch="${html(course.id&&!course.guide?course.name:'')}" data-session="${html(session(course))}" data-availability="${availability(course)}">
        <a class="syllabus-link" href="/syllabus?${html(courseParams(course))}" aria-label="View syllabus for ${html(label)}">
          <span>${html(course.subject)}${detail ? '<small>'+html(detail)+'</small>' : ''}</span><span class="syllabus-action">Syllabus</span>
        </a>${offering(course)}
      </div>`;
    });
    return `<details class="class-option" name="directory-class">
      <summary class="class-card">
        <span class="class-art" aria-hidden="true"></span>
        <span class="class-name">${html(name)}</span>
      </summary>
      <section class="class-subjects" aria-labelledby="subjects-${index}">
        <h3 id="subjects-${index}">${html(name)} subjects</h3>
        <div class="subject-list">${rows.join('')}</div>
      </section>
    </details>`;
  });

  return `<section class="programs wrap" id="courses">
    <div class="section-heading">
      <div><p class="eyebrow">Course directory</p><h2>Find your class.</h2>
        ${classes.length ? '<p class="directory-intro">Select a class to see subjects and syllabuses.</p>' : ''}
      </div>
      <div class="directory-filters">
        ${full?'<details class="more-filters"><summary>Programme filters</summary><div>'+filter('level','Class',courses.map(c=>c.class_name))+filter('subject','Subject',courses.map(c=>c.subject))+filter('batch','Available batch',courses.filter(c=>c.id&&!c.guide&&(!c.live||c.capacity==null||c.capacity>c.enrolled)).map(c=>c.name))+filter('mode','Learning mode',courses.map(c=>c.mode))+filter('category','Programme type',courses.map(c=>c.category||'Syllabus guide'))+'</div></details>':''}
        ${filter('session','Session',courses.map(session))}
        ${filter('availability','Availability',courses.map(availability))}
        ${classes.length && boards.length ? `<label class="filter">Board<select id="board-filter">
          <option value="">All boards</option>
          ${boards.map(board => `<option value="${html(board.id)}">${html(board.name)}</option>`).join('')}
        </select></label>` : ''}
      </div>
    </div>
    ${full?`<div class="course-status">${!courses.some(c=>c.live)&&!demo?'<p>Browse syllabus guides for Classes VI–XII. These guides do not reserve a place. Contact the academy about batch availability.</p>':''}${programmeTypes.filter(type=>!courses.some(c=>c.live&&c.category===type)).map(type=>`<details><summary>${html(type)} · Coming soon</summary><p>Enrolment opens once the academy publishes a confirmed programme.</p></details>`).join('')}</div>`:''}
    ${demo ? '<p class="demo-note">This demonstration catalogue uses fictional batches.</p>' : ''}
    ${classes.length ? `<div class="class-picker">${classes.join('')}</div>
      <p id="courses-empty" class="no-courses" role="status" hidden>No classes match these filters.</p>`
      : '<p class="no-courses">Course details have not yet been published. Visit Admissions for the current application options.</p>'}
  </section>`;
}

function portalSection(standalone=false) {
  const heading=standalone?'h1':'h2';
  return `<section id="portals" class="portal-band"><div class="wrap"><p class="eyebrow">Academy portals</p><${heading}>Your academy workspace.</${heading}>
    <div class="portal-grid">${portals.map(([key,title,description]) => `<a href="/login/${key}" class="portal-card"><span>${html(title)} login</span><small>${html(description)}</small></a>`).join('')}</div>
  </div></section>`;
}

function admissionsGuide() {
  return `<section class="guide wrap"><div><p class="eyebrow">Admissions</p><h2>Joining the academy.</h2><a href="/admissions" class="btn ink">Start an application</a></div>
    <ol class="steps"><li><strong>Choose your class</strong><p>Browse the classes and subjects offered at your branch.</p></li>
      <li><strong>Apply online</strong><p>Choose your class and subject, then enter your school and your parent’s contact details.</p></li>
      <li><strong>Get your enrolment confirmed</strong><p>The admissions team reviews the application before creating a student record.</p></li></ol>
  </section>`;
}

function studyLinks(){
  const links=[
    ['/free-study-material','Free study material','Read notes and practise','M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14'],
    ['/studio','Interactive studio','Test an idea with a model','M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8'],
    ['/library','Search the library','Find topics and resources','M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6']
  ];
  return '<nav class="study-links wrap" aria-label="Study tools">'+links.map(([path,name,description,d])=>
    `<a href="${path}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg><span><strong>${name}</strong><small>${description}</small></span><span aria-hidden="true">↗</span></a>`
  ).join('')+'</nav>';
}
function home(institute, courses, demo, catalogue,pages,blocks) {
  const hero=pages.find(p=>p.slug==='hero');
  pages=pages.filter(p=>p.extras?.onHome!==false);
  const academic=pages.filter(p=>p.kind==='Academy'&&!['hero','methodology'].includes(p.slug));
  const rest=pages.filter(p=>p.kind!=='Academy');
  const covers = [
    ['observatory.jpg', 'Observatory'],
    ['cover-lab.webp', 'Science lab'],
    ['cover-space.webp', 'Space exploration'],
  ];
  const heroPanel=`<section class="hero">
    <div class="cover-pictures" aria-hidden="true">
      ${covers.map(([file],i)=>`<img src="/${file}" alt="" ${i===0?'class="showing" fetchpriority="high"':'fetchpriority="low"'}>`).join('')}
    </div>
    <div class="wrap hero-grid"><div class="hero-copy">
    <p class="eyebrow gold">${html(hero?.body||institute.name)}</p><h1>${hero?.title===defaults[0].title ? 'Science and maths, <br><em>one question</em> <br>at a time.' : html(hero?.title||institute.name)}</h1>
    <p class="hero-description">${html(hero?.summary)}</p>
    <div class="hero-links"><a class="btn primary-course" href="#courses">Explore courses <span aria-hidden="true">→</span></a>${demoLink}</div>
    <p class="hero-secondary-links"><a href="/admissions" data-welcome>New admissions</a><a href="/request-callback">Request a call back</a></p>
  </div></div>
  <div class="cover-controls" role="group" aria-label="Cover slideshow" hidden>
    <button class="cover-toggle" type="button" aria-label="Pause slideshow">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="stop-symbol" d="M5 4h5v16H5zm9 0h5v16h-5z"/><path class="start-symbol" d="M6 3l15 9-15 9z"/></svg>
    </button>
    ${covers.map(([,label],i)=>`<button type="button" class="cover-choice" aria-label="Show ${label}" title="${label}" aria-pressed="${i===0}"></button>`).join('')}
  </div></section>`;
  const band=body=>body?'<section class="wrap editorial-band">'+body+'</section>':'';
  const sections={identity:band(cards(academic)),courses:courseList(courses,demo,catalogue),method:band(cards(pages.filter(p=>p.slug==='methodology'))),
  studio:`<section class="studio-band" id="studio"><div class="wrap studio-layout"><div><p class="eyebrow gold">Interactive Learning Studio</p><h2>Follow your curiosity.</h2><a class="btn hero-secondary" href="/explore">Enter the Discovery Lab</a></div>${lesson()}</div></section>`,faculty:band(cards(rest.filter(p=>p.kind==='Educators'))),explore:band(`<h2>Explore science</h2><div class="editorial-grid"><article class="story-card"><h3><a href="/explore">Discovery Lab</a></h3><p>Test a prediction and compare it with a working model.</p></article><article class="story-card"><h3><a href="/universe">Universe Explorer</a></h3><p>Compare the distances of all eight planets from the Sun.</p></article></div>`),community:band(cards(rest.filter(p=>!['Educators','FAQ'].includes(p.kind)))+(rest.some(p=>p.kind==='FAQ')?'<h2>Frequently asked questions</h2>'+rest.filter(p=>p.kind==='FAQ').slice(0,3).map(p=>'<details><summary>'+html(p.title)+'</summary><p>'+html(p.body)+'</p></details>').join('')+'<a href="/collection/faq">All questions</a>':'')),admissions:admissionsGuide(),contact:band(`<h2>Contact the academy</h2><div class="contact-options"><a href="/contact">Send an enquiry</a><a href="/request-callback">Request a call back</a></div>${socialLinks(institute,html)}`),portals:portalSection()};
  return '<main id="main">'+heroPanel+studyLinks()+blocks.filter(b=>b.visible).map(b=>sections[b.key]).join('')+'</main>';
}

function select(label, name, rows, required = true) {
  return `<label${rows.length ? '' : ' hidden'}>${label}<select name="${name}"${required ? ' required' : ''}><option value="">${required ? 'Select ' + label.toLowerCase() : 'To be confirmed'}</option>${rows.map(row => `<option value="${html(row.id)}">${html(row.name)}</option>`).join('')}</select></label>`;
}

function signupOptions(signup) {
  if (!signup?.options.length) return '';
  const names={google:'Google',facebook:'Facebook'};
  if (signup.session) {
    const {provider,name,stage}=signup.session;
    return `<div class="provider-connected">
      <strong>${html(names[provider])} connected${name?' · '+html(name):''}</strong>
      ${stage?'<p>Latest application status <strong>'+html(stage)+'</strong></p>':''}
      <p>Complete the form below to submit a new application. Admission requires academy approval.</p>
      <form method="post" action="/api/public/signup/${provider}/disconnect"><button type="submit">Disconnect and use the regular form</button></form>
    </div>`;
  }
  return `<div class="admission-signup">
    ${signup.failed?'<p role="alert">Sign-up did not finish. Try again or use the form below.</p>':''}
    <p>Connect an account to check your application status later. You’ll still need to complete the admission form. This does not sign you in to a school dashboard. <a href="/admissions/privacy">How we use your profile</a></p>
    ${signup.options.map(key=>'<a class="signup-choice signup-'+key+'" href="/api/public/signup/'+key+'/start'+html(signup.query)+'">'+mark(key)+'<span>Sign up with '+names[key]+'</span></a>').join('')}
    <p class="signup-divider">or use the regular form</p>
  </div>`;
}

function admissions(institute, catalogue, demo, courses, signup,policy={}) {
  const byKind = kind => catalogue.filter(row => row.kind === kind);
  const ready=policy.free!==false;
  return `<main id="main" class="application-page"><div class="wrap application-layout">
    <div class="application-intro"><a class="back" href="/">Academy home</a><p class="eyebrow">Admissions</p>
    <h2>Apply to the academy</h2><p>${policy.multiple===false?'Select one subject.':'Select the subjects you’re interested in.'} ${policy.subject?'Choose at least one.':'You can also decide later.'} A student account is separate from batch enrolment. No fees are created when you apply.</p>
    ${institute.contact || institute.address ? `<aside><h2>Admissions contact</h2>${institute.contact ? `<p>${html(institute.contact)}</p>` : ''}${institute.address ? `<p>${html(institute.address)}</p>` : ''}</aside>` : ''}
    <form class="form-card track-form" id="track" method="post" action="/api/public/track">
      <h2>Track your application</h2><label>Private reference<input name="reference" required maxlength="40" autocomplete="off" placeholder="AP-…"></label>
      <button class="btn ink">Check status</button><p role="status"></p>
    </form>
    </div><section class="form-card" id="registration" aria-labelledby="form-title"><h2 id="form-title">Admission application</h2>
    ${ready ? `${demo ? '<p class="demo-note">Demo academy. Use fictional names and contact details.</p>' : ''}
      ${signupOptions(signup)}
      <form id="application-form" data-multiple="${policy.multiple!==false}" data-subject="${!!policy.subject}" data-email="${!!policy.email}" method="post" action="/api/public/applications">
      ${signup?.session?'<input type="hidden" name="signup" value="'+html(signup.session.formId)+'">':''}
      <fieldset><legend>Student details</legend><div class="form-grid">
        <label>Student name<input name="name" maxlength="150" required autocomplete="off"></label>
        ${select('Gender','gender',genderOptions.map(name=>({id:name,name})))}
        <label>School name${policy.school?'':' (optional)'}<input name="schoolName" maxlength="150"${policy.school?" required":""}></label>
        ${select('Class','classId',byKind('class'),!!policy.level)}${select('Board','boardId',byKind('board'),!!policy.board)}${select('Academic session','sessionId',byKind('session'),!!policy.session)}
        <label${courses.length ? '' : ' hidden'}>Preferred batch<select name="batchId"${policy.batch?" required":""}><option value="">Request a subject without choosing a batch</option>${courses.map(b =>
          `<option value="${html(b.id)}" data-class="${html(b.class_id)}" data-class-name="${html(b.class_name)}" data-subject="${html(b.subject)}" data-subject-id="${html(b.subject_id)}" data-board="${html(b.board_id||"")}" data-session="${html(b.session_id||"")}">${html(b.name)}</option>`).join('')}</select></label>
        ${select('Requested subject','subjectId',byKind('subject'),false)}
      </div></fieldset>
      <fieldset><legend>Parent details</legend><div class="form-grid">
        <label>Parent’s name<input name="guardian" maxlength="150" required autocomplete="name"></label>
        <label>Parent’s phone number<input name="guardianPhone" type="tel" maxlength="25" minlength="7" required autocomplete="tel"></label>
        <label class="wide">Student sign-in email ${policy.email?'':'(optional)'}<input name="email" type="email" maxlength="180" autocomplete="username"${policy.email?' required':''}></label>
        <label class="wide">Choose a password (optional)<input type="password" name="password" minlength="6" maxlength="20" autocomplete="new-password"><small>Use 6–20 characters with upper and lower case letters, a number and a symbol. No spaces. Aim for at least 15 characters. Leave both blank to arrange access later.</small></label>
      </div></fieldset>
      <label>Additional academic requirements (optional)<textarea name="requirements" maxlength="600"></textarea></label>
      <label hidden>Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <p><a href="/admissions/privacy">How we use application details</a></p>
      <label class="consent"><input type="checkbox" name="consent" required><span>I am authorised to submit these details and consent to the academy using them to review this application and contact the parent about admission.</span></label>
      <button class="btn ink" type="submit">Submit application</button>
      <p id="application-feedback" role="status" tabindex="-1" hidden></p>
      <noscript><p>Enable JavaScript to submit the online application.</p></noscript>
      </form>` : '<p class="no-courses">Contact the academy for registration details.</p>'}
    </section></div></main>`;
}

function syllabusPage({ course, boards, board, session, reading, publications, publication }) {
  const boardUrl = id => {
    const query = courseParams(course);
    query.set('board',id);
    return '/syllabus?' + query;
  };
  return `<main id="main" class="syllabus-page"><div class="wrap">
    <a class="back" href="/#courses">← Find your class</a>
    <header class="syllabus-heading"><p class="eyebrow">Course syllabus</p><h1>${html(course.class_name)} <em>${html(course.subject)}</em></h1>
    <p>${html(session)}</p></header>
    <div class="syllabus-layout"><nav class="board-picker" aria-label="Educational board"><h2>Choose your board</h2>
    ${boards.map(b => `<a href="${html(boardUrl(b.id))}" ${b.id === board?.id ? 'aria-current="page"' : ''}>${html(b.name)}</a>`).join('')}
    </nav><section class="syllabus-reader" aria-labelledby="reading-title">
    <h2 id="reading-title">${html(board?.name || 'Syllabus')}</h2>
    ${publications.length > 1 || (board?.name === 'Other state boards' && publications.length) ? `<nav class="state-picker" aria-label="State board">${publications.map(p => `<a href="${html(boardUrl(board.id) + '&edition=' + encodeURIComponent(p.id))}" ${publication?.id === p.id ? 'aria-current="page"' : ''}>${html(p.state_name)}</a>`).join('')}</nav>` : ''}
    ${publication ? `<article class="published-syllabus" id="online-syllabus"><h3>${html(publication.state_name || course.subject)} · Academy syllabus</h3>
    <nav class="syllabus-downloads" aria-label="Syllabus downloads">
      <a class="btn ink" href="/syllabus-file/${encodeURIComponent(publication.id)}/pdf" download>Download PDF</a>
      ${publication.format&&publication.format!=='pdf'?'<a class="btn" href="/syllabus-file/'+encodeURIComponent(publication.id)+'/original" download>Original '+html(publication.format.toUpperCase())+'</a>':''}
      <small>${publication.format==='pdf'?'Original PDF':'PDF from the online text'}</small>
    </nav><div>${html(publication.content)}</div></article>` : ''}
    ${course.live&&course.syllabus?`<article class="published-syllabus"><h3>Programme outline · ${html(course.name)}</h3><div>${html(course.syllabus)}</div></article>`:''}
    ${reading.note && reading.sections.length ? `<p class="reading-note">${html(reading.note)}</p>` : ''}
    ${reading.sections.map(section => `<section class="syllabus-unit"><h3>${html(section.title)}</h3><ul>${section.topics.map(topic => `<li>${html(topic)}</li>`).join('')}</ul></section>`).join('')}
    ${!reading.sections.length && !publication && !course.live ? `<p class="reading-note">${board?.name === 'Other state boards' ? 'Each state sets its own syllabus. The academy has yet to publish a named state board syllabus for this class and session.' : 'The academy has yet to publish a verified syllabus for this selection.'}</p>` : ''}
    </section></div></div></main>`;
}

export function renderWebsite({ policy={}, institute, signup, courses = [], catalogue = [], demo = false, origin, path = '/', syllabus, settings={tools:toolNames}, resources={}, pages=[...defaults,...sectionPages], language='en', blocks=defaultLayout, month }) {
  institute = displayInstitute(institute);
  const academy = { ...institute, name: institute?.name || 'Aptilore' };
  const isVisit = path === '/book-a-demo' || path === '/request-callback';
  const isAdmission = path === '/admissions';
  language=locale(language);
  const sections=pages.filter(p=>p.kind==='Section');
  const allPages=pages;
  pages=pages.filter(p=>p.kind!=='Section');
  const current=pages.find(p=>'/read/'+p.slug===path);
  const sectionKind=collectionKind(path);
  const info=signupInformation.get(path);
  const special=info?.title||sectionKind||current?.extras?.[language+'Title']||current?.title||({'/book-a-demo':'Book a Demo','/request-callback':'Request a call back','/free-study-material':'Free study material','/contact':contactMessages[language].title,'/library':'Academy library','/explore':'Discovery Lab','/universe':'Universe Explorer','/courses':'Course directory','/studio':'Interactive Learning Studio','/portals':'Portal directory'})[path];
  const known=chapters.find(c=>c.path===path);
  const copy=known&&allPages.find(p=>p.slug===known.slug);
  const pageTitle = copy?.title || special || (syllabus ? `${syllabus.course.class_name} ${syllabus.course.subject} syllabus · ${syllabus.board?.name || academy.name}` : isAdmission ? 'Online admissions' : 'Science and mathematics for Classes VI–XII');
  const title = `${academy.name} | ${pageTitle}`;
  const description = info?.description || copy?.extras?.seo || copy?.summary || copy?.body?.slice(0,155) || current?.extras?.seo || current?.summary || (syllabus ? `${pageTitle} for ${syllabus.session}.` : isAdmission ? `Apply for admission to ${academy.name}. Choose the student’s class, board and academic session.` :
    `Browse class and board syllabuses, try interactive science and maths lessons, and find free study materials at ${academy.name}.`);
  let canonical = '';
  try {
    const base = new URL(origin);
    if (['https:','http:'].includes(base.protocol)) canonical = new URL(syllabus ? syllabus.path : path, base.origin).href;
    if(canonical && language!=='en' && (path==='/contact'||current?.extras?.[language+'Body']))canonical+='?lang='+language;
  } catch { /* An unpublished installation may not have a canonical origin yet. */ }
  const structured = { '@context': 'https://schema.org', '@type':'EducationalOrganization', name:academy.name,
    ...(path==='/contact' && /^\d{10}$/.test(academy.contact) ? {telephone:'+91'+academy.contact} : {}),
    ...(canonical ? {url:new URL('/',canonical).href} : {}), ...(academy.address ? {address:academy.address} : {}) };
  const document=`<!doctype html><html lang="${html(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#111f36">
    <title>${html(title)}</title><meta name="description" content="${html(description)}"><meta property="og:site_name" content="Aptilore"><meta name="twitter:card" content="summary_large_image"><meta property="og:title" content="${html(title)}">
    <meta property="og:description" content="${html(description)}"><meta property="og:type" content="${current?.kind==='Curiosity Journal'?'article':'website'}">${canonical?'<meta property="og:image" content="'+html(new URL(current?.extras?.image?'/published-image/'+current.extras.image:'/share.png',canonical).href)+'">':''}
    ${demo ? '<meta name="robots" content="noindex,nofollow">' : ''}${canonical ? `<link rel="canonical" href="${html(canonical)}"><meta property="og:url" content="${html(canonical)}">` : ''}
    <link rel="apple-touch-icon" href="/icon-192.png"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="${academyLogo(academy)}"><link rel="stylesheet" href="/academy.css"><link rel="stylesheet" href="/experience.css"><link rel="stylesheet" href="/aptilore.css"><script type="module" src="/experience.js"></script><script type="module" src="/academy.js"></script>
    <script type="application/ld+json">${JSON.stringify(structured).replace(/</g,'\\u003c')}</script></head><body>
    <a class="skip" href="#main">Skip to content</a>${path==='/'&&pages.some(p=>p.kind==='Bulletin')?'<aside class="bulletin-bar">'+cards(pages.filter(p=>p.kind==='Bulletin').slice(0,1))+'</aside>':''}${navigation(academy,syllabus,pages,path)}${info?informationPage(info):isVisit?visitPage(academy,catalogue,path==='/book-a-demo',settings):path==='/free-study-material'?freeMaterial(pages,resources):sectionKind==='FAQ'?faqPage(pages):sectionKind?collection(sectionKind,pages,month):current?academyArticle(current,language,pages):path==='/library'?searchLibrary(pages,courses,resources,sections,false,settings.tools):path==='/contact'?contact(academy,language):path==='/explore'?explore():path==='/universe'?universe():syllabus ? syllabusPage(syllabus) : isAdmission ? admissions(academy,catalogue,demo,courses.filter(c=>!c.live||c.capacity==null||c.capacity>c.enrolled),signup,policy) : path==='/courses'?'<main id="main">'+courseList(courses,demo,catalogue,true)+'</main>':path==='/studio'?studioPanel(lesson(),settings.tools):path==='/portals'?'<main id="main">'+portalSection(true)+'</main>':home(academy,courses,demo,catalogue,pages,blocks)}
    ${path==='/' ? admissionPopup(academy,policy) : ''}
    <footer class="foot"><div class="wrap foot-inner"><div>${brand(academy)}<p>Science and mathematics for Classes VI–XII</p><label>Text size <select id="reading-size"><option value="100">Standard</option><option value="112">Larger</option><option value="125">Largest</option></select></label> <label>Appearance <select id="site-theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></div>
    <div class="foot-meta">${academy.address ? `<p>${html(academy.address)}</p>` : ''}${socialLinks(academy,html)}
    <nav aria-label="Footer"><a href="/contact">Contact</a><a href="/admissions/privacy">Admissions privacy</a><a href="/admissions/data-deletion">Data deletion</a><a href="/book-a-demo">Book a Demo</a><a href="/free-study-material">Free study material</a><a href="/library">Library</a>${pages.filter(p=>p.kind==='Policy').map(p=>'<a href="/read/'+html(p.slug)+'">'+html(p.title)+'</a>').join('')}<a href="/sitemap.xml">Sitemap</a><a href="/admissions">Admissions</a><a href="/#portals">Portal directory</a><a href="/login/owner">Educator login</a></nav><p>© ${new Date().getUTCFullYear()} ${html(academy.name)}</p><details class="mobile-install"><summary>Add Aptilore to your phone</summary><p><strong>Android:</strong> Open this site in Chrome, tap the menu, then Add to home screen and Install.</p><p><strong>iPhone:</strong> Open this site in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown and tap Add.</p></details><a href="#main">Back to top</a></div></div></footer></body></html>`;
  const hidden=new Set(blocks.filter(b=>!b.visible).map(b=>b.key));
  return enhance(document,path,allPages).replace(/href="\/?#(courses|studio|portals)"/g,(link,key)=>hidden.has(key)?'href="/'+key+'"':link);
}
