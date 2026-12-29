import {changeStudentPassword} from './src/auth.mjs';
import * as reg from './src/registration.mjs';
import * as profileRequests from './src/profile-requests.mjs';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isIP } from 'node:net';
import {dirname,join,resolve} from 'node:path';
import { authenticate, getUser, logout, sessionSeconds,changeAccess } from './src/auth.mjs';
import { openStore } from './src/db.mjs';
import { admissionSignup } from './src/admission-signup.mjs';
import * as core from './src/core.mjs';
import {register,conducted,photo} from './src/academics.mjs';
import { csv, ics, xlsx, workbook } from './src/exports.mjs';
import { dashboard, directory, feeRegister } from './src/read.mjs';
import { report } from './src/reports.mjs';
import { briefing } from './src/briefing.mjs';
import * as intake from './src/intake.mjs';
import {publishedResources,storeFile,serveResource,notebook} from './src/resource-desk.mjs';
import { demoPassword } from './src/seed.mjs';
import { displayInstitute } from './src/identity.mjs';
import { renderWebsite } from './src/website.mjs';
import {signupInformation} from './src/signup-information.mjs';
import { syllabusForCourse, savePublication, withdrawPublication } from './src/published-syllabuses.mjs';
import {collectionKind,collectionPath} from './src/collections.mjs';
import {familyDashboard,passportReflections,saveReflection,teachingSessions,saveHomeQuestion} from './src/family-learning.mjs';
import {classroom,addNote} from './src/classroom-notes.mjs';
import {acceptFeedback,feedbackDesk,moderate} from './src/feedback.mjs';
import {scholarships,applyScholarship,awardDesk,decide} from './src/scholarships.mjs';
import {layout,changeLayout} from './src/home-layout.mjs';
import {projects,sendProject,reviewProject} from './src/contributions.mjs';
import {mentorDesk,tutor,mentorControls} from './src/mentor.mjs';
import {passport,plan,finish} from './src/passport.mjs';
import {uploadImage} from './src/editorial-media.mjs';
import {library as websiteLibrary,savePage,history,enquire,kinds} from './src/editorial.mjs';
import { syllabusLibrary } from './src/syllabuses.mjs';
import {downloadSyllabus,readSyllabusUpload} from './src/syllabus-documents.mjs';
import { importSyllabus, syllabusBudget } from './src/syllabus-import.mjs';
import {coursework,readCoursework,uploadBudget,readFile as parseCourseFile} from './src/coursework.mjs';
import * as unified from './src/unified.mjs';
import * as learning from './src/learning.mjs';
import { isDemo, startMaintenance, validateProduction,archivedReports,archivedReportPath } from './src/operations.mjs';
import { addDays, check, date, HttpError } from './src/validation.mjs';

const owner = ['owner','administrator'];
const office = [...owner, 'receptionist'];
const academic = [...owner, 'faculty'];
const finance = [...owner, 'accountant'];
const family = ['student', 'parent'];
const staff = [...new Set([...office, ...academic, ...finance])];
const assets = {
  '/academics.js':['academics.js','text/javascript; charset=utf-8'],
  '/student-profile.js':['student-profile.js','text/javascript; charset=utf-8'],
  '/registration.js':['registration.js','text/javascript; charset=utf-8'],
  '/share.png':['share.png','image/png'],
  '/aptilore.css':['aptilore.css','text/css; charset=utf-8'],
  '/favicon.ico':['icon.svg','image/svg+xml'],
  ...Object.fromEntries(['experience','academy-options','publication','sky','studio-tools','studio-math','lab-extension','library-search'].map(name=>['/'+name+'.js',[name+'.js','text/javascript; charset=utf-8']])),
  '/experience.css':['experience.css','text/css; charset=utf-8'],
  ...Object.fromEntries(['earth','neptune','earthrise'].map(name=>['/'+name+'.jpg',[name+'.jpg','image/jpeg']])),
  '/portal': ['index.html', 'text/html; charset=utf-8'],
  ...Object.fromEntries(['owner','administrator','teacher','student','parent'].map(role=>['/login/'+role,['index.html','text/html; charset=utf-8']])),
  '/academy.css':['academy.css','text/css; charset=utf-8'],
  '/observatory.jpg':['observatory.jpg','image/jpeg'],
  '/cover-lab.webp':['cover-lab.webp','image/webp'],
  '/cover-space.webp':['cover-space.webp','image/webp'],
  '/reading-format.js':['reading-format.js','text/javascript; charset=utf-8'],
  '/pwa.js':['pwa.js','text/javascript; charset=utf-8'],
  '/offline.html':['offline.html','text/html; charset=utf-8'],
  '/logic-playground.js':['logic-playground.js','text/javascript; charset=utf-8'],
  '/universe.js':['universe.js','text/javascript; charset=utf-8'],
  '/classroom.js':['classroom.js','text/javascript; charset=utf-8'],
  '/projects.js':['projects.js','text/javascript; charset=utf-8'],
  '/passport.js':['passport.js','text/javascript; charset=utf-8'],
  '/editor.js':['editor.js','text/javascript; charset=utf-8'],
  ...Object.fromEntries(['family.js','lab-models.js','lab-notebook.js'].map(file=>['/'+file,[file,'text/javascript; charset=utf-8']])),
  '/discovery.js':['discovery.js','text/javascript; charset=utf-8'],
  '/counsellor.webp':['counsellor.webp','image/webp'],
  '/study-desk.webp':['study-desk.webp','image/webp'],
  '/workspace-watermarks.webp':['workspace-watermarks.webp','image/webp'],
  '/academy.js':['academy.js','text/javascript; charset=utf-8'],
  '/admission-form.js':['admission-form.js','text/javascript; charset=utf-8'],
  '/studios.js':['studios.js','text/javascript; charset=utf-8'],
  '/learning.js':['learning.js','text/javascript; charset=utf-8'],
  '/journey.js':['journey.js','text/javascript; charset=utf-8'],
  '/desk.js':['desk.js','text/javascript; charset=utf-8'],
  '/desk.css':['desk.css','text/css; charset=utf-8'],
  '/study.js':['study.js','text/javascript; charset=utf-8'],
  '/learning.css':['learning.css','text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/views.js': ['views.js', 'text/javascript; charset=utf-8'],
  '/ui.js': ['ui.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/icon-192.png': ['icon-192.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'],
};

function json(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

function download(res, type, name, content) {
  res.writeHead(200, { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"` });
  res.end(content);
}

async function requestBytes(req,limit) {
  check(Number(req.headers['content-length'] || 0)<=limit,'Request is too large.',413);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    check(bytes<=limit,'Request is too large.',413);
    chunks.push(chunk);
  }
  check(bytes <= limit, 'Request is too large.', 413);
  return Buffer.concat(chunks);
}

async function body(req,limit=128*1024) {
  check(/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''), 'Expected a JSON request.', 415);
  const bytes=await requestBytes(req,limit);
  let value;
  try { value = JSON.parse(bytes.toString('utf8')); } catch { throw new HttpError(400, 'Invalid JSON.'); }
  check(value && typeof value === 'object' && !Array.isArray(value), 'Expected a JSON object.');
  return value;
}

const route = (method, path, roles, operate, bodyLimit) => ({ method, path, roles, operate, bodyLimit });
const routes = [
  route('GET', /^\/api\/registrations$/, owner, ({s,a})=>({...reg.desk(s,a),profileRequests:a.role==='owner'?profileRequests.pending(s,a):[]})),
  route('GET', /^\/api\/my-profile$/, ['student'], ({s,a})=>profileRequests.mine(s,a)),
  route('POST', /^\/api\/my-profile$/, ['student'], ({s,a,b})=>profileRequests.submit(s,a,b),()=>320*1024),
  route('GET', /^\/api\/profile-requests\/([\w-]+)$/, ['owner'], ({s,a,id})=>profileRequests.review(s,a,id)),
  route('POST', /^\/api\/profile-requests\/([\w-]+)$/, ['student','owner'], ({s,a,id,b})=>profileRequests.decide(s,a,id,b)),
  route('GET', /^\/api\/my-registration$/, ['student'], ({s,a})=>reg.studentHome(s,a)),
  route('POST', /^\/api\/subject-requests$/, [...owner,'student'], ({s,a,b})=>reg.decideSubjects(s,a,b)),
  route('POST', /^\/api\/registration-settings$/, ['owner'], ({s,a,b})=>reg.configure(s,a,b)),
  route('POST', /^\/api\/registrations\/bulk$/, ['owner'], ({s,a,b})=>core.bulk(s,a,b)),
  route('POST', /^\/api\/accounts\/([\w-]+)\/reset$/, ['owner'], ({s,a,id})=>reg.issueReset(s,a,id)),
  route('PATCH', /^\/api\/students\/([\w-]+)$/, owner, ({s,a,b,id})=>core.profile(s,a,id,b)),
  route('PATCH', /^\/api\/batches\/([\w-]+)$/, owner, ({s,a,b,id})=>core.saveBatch(s,a,b,id)),
  route('POST', /^\/api\/demo-bookings\/([\w-]+)$/,owner,({s,a,id,b})=>intake.bookingDecision(s,a,id,b)),
  route('POST', /^\/api\/web-settings$/,owner,({s,a,b})=>intake.setupWeb(s,a,b)),
  route('POST', /^\/api\/programme-publications\/([\w-]+)$/,owner,({s,a,id,b})=>intake.publishProgramme(s,a,id,b), syllabusBudget),
  route('GET', /^\/api\/library-activity$/,null,({s,a})=>notebook(s,a)),
  route('POST', /^\/api\/library-activity$/,null,({s,a,b})=>notebook(s,a,b)),
  route('POST', /^\/api\/lab-reflections$/,['student'],({s,a,b})=>saveReflection(s,a,b)),
  route('GET', /^\/api\/home-questions$/,academic,({s,a})=>teachingSessions(s,a)),
  route('POST', /^\/api\/home-questions$/,academic,({s,a,b})=>saveHomeQuestion(s,a,b)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/revise$/,['student'],({s,a,id,b})=>learning.reviseAssignment(s,a,id,b)),
  route('GET', /^\/api\/classroom$/, [...academic,'parent'],({s,a})=>classroom(s,a)),
  route('POST', /^\/api\/classroom$/, [...academic,'parent'],({s,a,b})=>addNote(s,a,b)),
  route('POST', /^\/api\/scholarships$/,['student'],({s,a,b})=>applyScholarship(s,a,b)),
  route('POST', /^\/api\/scholarships\/review$/,owner,({s,a,b})=>decide(s,a,b)),
  route('GET', /^\/api\/projects$/, [...academic,'student'],({s,a})=>projects(s,a)),
  route('POST', /^\/api\/projects$/, ['student'],({s,a,b})=>sendProject(s,a,b)),
  route('POST', /^\/api\/projects\/([\w-]+)$/, academic,({s,a,id,b})=>reviewProject(s,a,id,b)),
  route('GET', /^\/api\/mentor-controls$/,['owner'],({s,a})=>mentorControls(s,a)),
  route('POST', /^\/api\/mentor-controls$/,['owner'],({s,a,b})=>mentorControls(s,a,b)),
  route('POST', /^\/api\/mentor$/,['student'],({s,a,b})=>tutor(s,a,b)),
  route('GET', /^\/api\/passport$/,['student'],({s,a})=>({...passport(s,a),reflections:passportReflections(s,a),mentor:mentorDesk(s,a),scholarships:scholarships(s,a)})),
  route('POST', /^\/api\/passport$/,['student'],({s,a,b})=>plan(s,a,b)),
  route('POST', /^\/api\/passport\/([\w-]+)$/,['student'],({s,a,id})=>finish(s,a,id)),
  route('GET', /^\/api\/editorial$/,owner,({s,a})=>({settings:intake.preferences(s,a.tenant,true),programmes:intake.programmes(s,a.tenant,false,true),bookings:s.all('SELECT * FROM demo_bookings WHERE tenant=? ORDER BY consent_at DESC',a.tenant),pages:websiteLibrary(s,a.tenant,true),layout:layout(s,a.tenant),awards:awardDesk(s,a),feedback:feedbackDesk(s,a),kinds,enquiries:s.all('SELECT id,name,email,phone,purpose,message,status FROM website_enquiries WHERE tenant=? ORDER BY created_at DESC',a.tenant)})),
  route('POST', /^\/api\/feedback\/([\w-]+)$/,owner,({s,a,id,b})=>moderate(s,a,id,b)),
  route('POST', /^\/api\/homepage-layout$/,owner,({s,a,b})=>changeLayout(s,a,b)),
  route('POST', /^\/api\/editorial$/,owner,({s,a,b})=>savePage(s,a,b)),
  route('GET', /^\/api\/editorial\/([a-z0-9-]+)$/,owner,({s,a,id})=>history(s,a,id)),
  route('POST', /^\/api\/enquiries\/([\w-]+)$/,owner,({s,a,id,b})=>{check(['New','In progress','Closed'].includes(b.status),'Invalid enquiry status');check(s.run('UPDATE website_enquiries SET status=? WHERE tenant=? AND id=?',b.status,a.tenant,id).changes,'Enquiry unavailable',404);return {ok:true};}),
  route('GET', /^\/api\/syllabuses$/, ['owner'], ({s,a,q}) => s.all(`SELECT p.id,p.batch_id,p.subject_id,p.state_name,${q.has('summary')?'':'p.content,'}b.name AS batch,c.name AS board,
      level.name AS class_name,sub.name AS subject FROM public_syllabuses p
    JOIN batches b ON (p.tenant,p.batch_id)=(b.tenant,b.id) JOIN catalogue c ON (p.tenant,p.board_id)=(c.tenant,c.id)
    LEFT JOIN catalogue level ON (level.tenant,level.id)=(b.tenant,b.class_id)
    LEFT JOIN catalogue sub ON (sub.tenant,sub.id)=(p.tenant,p.subject_id)
    WHERE p.tenant=? ORDER BY b.name,c.name,p.state_name`,a.tenant)),
  route('GET', /^\/api\/syllabuses\/([\w-]+)$/, ['owner'], ({s,a,id}) => {
    const row=s.one('SELECT p.content,d.filename,d.format FROM public_syllabuses p LEFT JOIN syllabus_documents d ON (d.tenant,d.publication_id)=(p.tenant,p.id) WHERE p.tenant=? AND p.id=?',a.tenant,id);
    check(row,'Publication unavailable.',404);
    return row;
  }),
  route('POST', /^\/api\/syllabuses$/, ['owner'], ({s,a,b}) => savePublication(s,a,b), syllabusBudget),
  route('PATCH', /^\/api\/syllabuses\/([\w-]+)$/, ['owner'], ({s,a,b,id}) => savePublication(s,a,b,id), syllabusBudget),
  route('POST', /^\/api\/syllabuses\/([\w-]+)\/withdraw$/, ['owner'], ({s,a,id}) => withdrawPublication(s,a,id)),
  route('GET', /^\/api\/finance-archives$/,finance,({archiveDir})=>archivedReports(archiveDir)),
  route('GET', /^\/api\/finance-archives\/(\d{4}-\d{2})\.csv$/,finance,({archiveDir,id,res})=>
    download(res,'text/csv; charset=utf-8','finance-'+id+'.csv',readFileSync(archivedReportPath(archiveDir,id)))),
  route('POST', /^\/api\/accounts\/([\w-]+)\/access$/, ['owner'],({s,a,id,b})=>changeAccess(s,a,id,b.active)),
  route('POST', /^\/api\/briefing$/, ['owner'], ({ s, a, b }) => briefing(s, a, b)),
  route('GET', /^\/api\/chapter-image\/([\w-]+)$/,family,({s,a,id,res})=>{
    const file=readCoursework(s,a,id);
    check(file.format==='png','Image unavailable.',404);
    res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, no-store'});res.end(file.bytes);
  }),
  route('GET', /^\/api\/coursework\/([\w-]+)$/,[...academic,...family],({s,a,id,res})=>{
    const file=readCoursework(s,a,id);
    return download(res,'application/octet-stream','coursework-'+id+'.'+file.format,file.bytes);
  }),
  route('POST', /^\/api\/notice-read$/,family,({s,a,b})=>unified.readNotice(s,a,b)),
  route('GET', /^\/api\/desk$/,family,({s,a,q})=>unified.desk(s,a,q)),
  route('GET', /^\/api\/desk\.ics$/,family,({s,a,q,res})=>download(res,'text/calendar; charset=utf-8','aptilore.ics',unified.schoolCalendar(s,a,q))),
  route('POST', /^\/api\/lesson\/([\w-]+)$/,academic,({s,a,id,b})=>unified.saveLesson(s,a,id,b)),
  route('POST', /^\/api\/promote\/([\w-]+)$/,['owner'],({s,a,id,b})=>unified.promote(s,a,id,b)),
  route('GET', /^\/api\/my-syllabus\/([\w-]+)$/,family,({s,a,id,q})=>unified.mySyllabus(s,a,id,q)),
  route('GET', /^\/api\/calendar-admin$/,owner,({s,a})=>unified.calendarAdmin(s,a)),
  route('POST', /^\/api\/calendar-admin$/,owner,({s,a,b})=>unified.calendarAdmin(s,a,b)),
  route('GET', /^\/api\/academic-settings$/,family,({s,a})=>unified.settings(s,a)),
  route('POST', /^\/api\/academic-settings$/,family,({s,a,b})=>unified.settings(s,a,b)),
  route('POST', /^\/api\/study-log$/,['student'],({s,a,b})=>unified.logStudy(s,a,b)),
  route('POST', /^\/api\/playback\/([\w-]+)$/,['student'],({s,a,b,id})=>unified.trackPlayback(s,a,id,b)),
  route('GET', /^\/api\/material\/([\w-]+)$/,academic,({s,a,id})=>unified.editMaterial(s,a,id)),
  route('POST', /^\/api\/material\/([\w-]+)$/,academic,({s,a,id,b})=>unified.editMaterial(s,a,id,b)),
  route('POST', /^\/api\/calendar-event$/,owner,({s,a,b})=>unified.event(s,a,b)),
  route('POST', /^\/api\/draft\/([\w-]+)$/,['student'],({s,a,id,b})=>unified.saveDraft(s,a,id,b)),
  route('GET', /^\/api\/awards$/,[...academic,...family],({s,a})=>unified.awardDesk(s,a)),
  route('POST', /^\/api\/awards$/,academic,({s,a,b})=>unified.award(s,a,b)),
  route('POST', /^\/api\/personal-study\/([\w-]+)$/,['student'],({s,a,id,b})=>unified.personalStudy(s,a,id,b)),
  route('GET', /^\/api\/history\/(homework|audit)\.csv$/,['owner'],({s,a,id,res})=>{
    const data=unified.exportHistory(s,a,id);
    return download(res,'text/csv; charset=utf-8',id+'.csv',csv(data.headers,data.rows));
  }),
  route('GET', /^\/api\/question-file\/([\w-]+)$/,[...academic,'student'],({s,a,id,res})=>{
    const file=unified.messageFile(s,a,id);
    return download(res,'application/octet-stream','question-'+id+'.'+file.format,file.bytes);
  }),
  route('POST', /^\/api\/question-thread\/([\w-]+)$/,[...academic,'student'],({s,a,id,b})=>unified.thread(s,a,id,b)),
  route('GET', /^\/api\/study$/, [...academic,'student'],({s,a})=>unified.study(s,a)),
  route('POST', /^\/api\/study$/, [...academic,'student'],({s,a,b})=>unified.updateStudy(s,a,b)),
  route('GET', /^\/api\/teaching-roster$/,academic,({s,a})=>learning.teachingRoster(s,a)),
  route('GET', /^\/api\/exam-paper\/([\w-]+)$/,[...academic,'student'],({s,a,id,q})=>learning.examPaper(s,a,id,q.get('student'))),
  route('POST', /^\/api\/exam-paper\/([\w-]+)$/,academic,({s,a,id,b})=>learning.markPaper(s,a,id,b)),
  route('GET', /^\/api\/learning$/, [...academic,...family], ({s,a})=>learning.learningBoard(s,a)),
  route('POST', /^\/api\/learning\/items$/, academic, ({s,a,b})=>learning.publishLearning(s,a,b)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/shelf$/, ['student'], ({s,a,id,b})=>learning.recordResource(s,a,id,b)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/submit$/, ['student'], ({s,a,id,b})=>learning.submitAssignment(s,a,id,b)),
  route('GET', /^\/api\/learning\/items\/([\w-]+)\/roster$/,academic,({s,a,id})=>learning.homeworkRoster(s,a,id)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/decision$/,academic,({s,a,id,b})=>learning.decideHomework(s,a,id,b)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/grade$/, academic, ({s,a,id,b})=>learning.gradeAssignment(s,a,id,b)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/start$/, ['student'], ({s,a,id})=>learning.startExam(s,a,id)),
  route('POST', /^\/api\/learning\/items\/([\w-]+)\/answers$/, ['student'], ({s,a,id,b})=>learning.saveExam(s,a,id,b)),
  route('GET', /^\/api\/directory$/, staff, ({ s, a }) => directory(s, a)),
  route('GET', /^\/api\/dashboard$/, owner, ({ s, a, month, q }) => dashboard(s, a, month, Object.fromEntries(q))),
  route('GET', /^\/api\/portal$/, family, ({ s, a, q }) => familyDashboard(s,a,q.get('child'))),
  route('GET', /^\/api\/notices$/, null, ({ s, a }) => family.includes(a.role)?unified.notifications(s,a):core.notices(s, a)),
  route('POST', /^\/api\/notices$/, owner, ({ s, a, b }) => core.publishNotice(s, a, b)),
  route('POST', /^\/api\/settings$/, ['owner'], ({ s, a, b }) => core.saveBrand(s, a, b)),
  route('POST', /^\/api\/accounts$/, ['owner'], ({ s, a, b }) => core.saveAccount(s, a, b)),
  route('POST', /^\/api\/catalogue$/, owner, ({ s, a, b }) => core.saveCatalogue(s, a, b)),
  route('POST', /^\/api\/admissions$/, office, ({ s, a, b }) => core.saveAdmission(s, a, b)),
  route('PATCH', /^\/api\/admissions\/([\w-]+)$/, office, ({ s, a, b, id }) => core.saveAdmission(s, a, b, id)),
  route('POST', /^\/api\/admissions\/([\w-]+)\/review$/, owner, ({ s, a, b, id }) => ['account','pending','approved','correction','rejected'].includes(b.status)?core.reviewAdmission(s,a,id,b):intake.progress(s,a,id,b)),
  route('POST', /^\/api\/students\/([\w-]+)\/enrol$/, owner, ({ s, a, b, id }) => core.enrol(s, a, id, b)),
  route('POST', /^\/api\/students\/([\w-]+)\/status$/, owner, ({ s, a, b, id }) => core.changeStudentStatus(s, a, id, b)),
  route('POST', /^\/api\/batches$/, owner, ({ s, a, b }) => core.saveBatch(s, a, b)),
  route('GET', /^\/api\/schedule$/, academic, ({ s, a, dates }) => core.listSchedule(s, a, ...dates())),
  route('GET', /^\/api\/schedule\.ics$/, academic, ({ s, a, dates, res }) =>
    download(res, 'text/calendar; charset=utf-8', 'aptilore-timetable.ics', ics(core.listSchedule(s, a, ...dates()), core.institute(s, a.tenant).timezone))),
  route('POST', /^\/api\/schedule$/, owner, ({ s, a, b }) => core.saveSession(s, a, b)),
  route('PATCH', /^\/api\/schedule\/([\w-]+)$/, owner, ({ s, a, b, id }) => core.saveSession(s, a, b, id)),
  route('POST', /^\/api\/schedule\/([\w-]+)\/cancel$/, owner, ({ s, a, id }) => core.cancelSession(s, a, id)),
  route('GET', /^\/api\/attendance\/([\w-]+)$/, academic, ({ s, a, id }) => core.sessionRoster(s, a, id)),
  route('POST', /^\/api\/attendance\/([\w-]+)$/, academic, ({ s, a, b, id }) => core.saveAttendance(s, a, id, b)),
  route('GET', /^\/api\/fees$/, finance, ({ s, a, month }) => feeRegister(s, a, month)),
  route('POST', /^\/api\/fees\/generate$/, finance, ({ s, a, b }) => core.generateFees(s, a, b.month)),
  route('POST', /^\/api\/fees\/payments$/, finance, ({ s, a, b }) => core.recordPayment(s, a, b)),
  route('POST', /^\/api\/fees\/expenses$/, finance, ({ s, a, b }) => core.recordExpense(s, a, b)),
  route('POST', /^\/api\/fees\/payments\/([\w-]+)\/reverse$/, owner, ({ s, a, b, id }) => core.reversePayment(s, a, id, b)),
  route('POST', /^\/api\/fees\/invoices\/([\w-]+)\/credit$/, owner, ({ s, a, b, id }) => core.creditInvoice(s, a, id, b)),
  route('GET', /^\/api\/receipts\/([\w-]+)$/, [...finance, ...family], ({ s, a, id }) => core.receipt(s, a, id)),
  route('GET', /^\/api\/reports\/([a-z]+)(?:\.(csv|xlsx))?$/, staff, ({ s, a, id, extra, month, res }) => {
    const data = report(s, a, id, month);
    if (extra === 'csv') return download(res, 'text/csv; charset=utf-8', `aptilore-${id}-${month}.csv`, csv(data.headers, data.rows));
    if (extra === 'xlsx') return download(res, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `aptilore-${id}-${month}.xlsx`, xlsx(data.headers, data.rows));
    return data;
  }),
];

// Local fixtures only. Production rejects both generations of demo data.
function demoDetails(store) {
  const legacy = store.one("SELECT 1 FROM users WHERE email='owner@vedzora.example'");
  return legacy ? {demoDomain:'@vedzora.example',demoPassword:'VedzoraDemo!2026'} :
    {demoDomain:'@aptilore.example',demoPassword};
}

export function createApp(store, { origin, secure = false, trustedProxy = false,archiveDir,cookieName='vz_session',healthcheckHost,domainTransition=false,signupEnv={},signupFetch } = {}) {
  const primary='https://aptilore.com';
  const fallback='https://refactored-fiesta-production-74e294ab.up.railway.app';
  const transition=domainTransition && secure && [primary,fallback].includes(origin);
  // Keep cookies and sign-up callbacks on the exact origin used for the request.
  const signups=new Map((transition ? [primary,fallback] : [origin]).map(site=>
    [site,admissionSignup({origin:site,secure,env:signupEnv,fetcher:signupFetch})]));
  if(!/^[A-Za-z0-9_]{1,48}$/.test(cookieName)) throw new Error('Invalid session cookie name.');
  const cookiePattern=new RegExp('(?:^|; *)'+cookieName+'=([\\w-]{43})(?:;|$)');
  const loginAttempts = new Map();
  const applicationAttempts = new Map();
  const publicAssets = new Map();
  function throttle(map,key,limit,ms) {
    const now=Date.now();
    if(map.size>=1024) for(const [ip,row] of map) if(row.until<=now) map.delete(ip);
    let entry=map.get(key);
    if(!entry || entry.until<=now) {entry={count:0,until:now+ms};map.set(key,entry);}
    check(entry.count<limit,'Too many requests. Please try again later.',429);
    entry.count++;
  }
  const cookies = (token, seconds) => `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${seconds}${secure ? '; Secure' : ''}`;
  const securityHeaders = {
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' https:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  return http.createServer({ requestTimeout: 20000, headersTimeout: 10000 }, async (req, res) => {
    for (const [key, value] of Object.entries(securityHeaders)) res.setHeader(key, value);
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      const port = req.socket.localPort;
      const requestOrigin=transition && req.headers.host==='aptilore.com' ? primary : transition ? fallback : origin;
      const signup=signups.get(requestOrigin);
      const origins = new Set(requestOrigin ? [requestOrigin] : [`http://127.0.0.1:${port}`, `http://localhost:${port}`, `http://[::1]:${port}`]);
      const url = new URL(req.url, 'http://local.invalid');
      if (healthcheckHost && req.headers.host === healthcheckHost && req.method === 'GET' && url.pathname === '/health') return json(res,{ok:true});
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/study-file/')) res.setHeader('X-Robots-Tag','noindex, nofollow');
      if (secure && (transition || origin===primary) &&
          (req.headers.host==='www.aptilore.com' || (!transition && req.headers.host===new URL(fallback).host))) {
        check(['GET','HEAD'].includes(req.method) && !url.pathname.startsWith('/api/'),'Use the primary site.',403);
        if (url.pathname==='/health') return json(res,{ok:true});
        res.writeHead(308,{Location:primary+url.pathname+url.search});
        return res.end();
      }
      check([...origins].some(item => new URL(item).host === req.headers.host), 'Unrecognised host.', 403);
      const path = url.pathname;
      if (['GET','HEAD'].includes(req.method) && /^\/collection\/(voices-of|life-at)-vedzora$/.test(path)) {
        res.writeHead(308,{Location:path.replace(/vedzora$/,'aptilore')+url.search});
        return res.end();
      }
      if(/^\/study-file\/[a-f0-9-]{36}$/.test(path)&&['GET','HEAD'].includes(req.method)){
        const tenant=store.one('SELECT id FROM institutes LIMIT 1')?.id;
        check(tenant,'Academy unavailable.',404);
        return serveResource(store,tenant,path.split('/').at(-1),res,req.method==='HEAD');
      }
      const downloadPath=/^\/syllabus-file\/([a-f0-9-]{36})\/(pdf|original)$/.exec(path);
      if(downloadPath && ['GET','HEAD'].includes(req.method)){
        const tenant=store.one('SELECT id FROM institutes LIMIT 1')?.id;
        check(tenant,'Academy unavailable.',404);
        return await downloadSyllabus(store,tenant,downloadPath[1],downloadPath[2],res,req.method==='HEAD');
      }
      const forwarded=String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim();
      const client=trustedProxy && isIP(forwarded) ? forwarded : req.socket.remoteAddress;
      if ((['/','/book-a-demo','/request-callback','/free-study-material','/admissions','/syllabus','/robots.txt','/sitemap.xml','/library','/contact','/explore','/universe','/courses','/studio','/portals'].includes(path)||signupInformation.has(path)||collectionKind(path)||/^\/read\/[a-z0-9-]+$/.test(path)) && ['GET','HEAD'].includes(req.method)) {
        const siteOrigin=transition ? primary : origin || 'http://'+req.headers.host;
        const demo=isDemo(store);
        let data, type;
        if(path==='/robots.txt') {
          type='text/plain';data=demo?'User-agent: *\nDisallow: /\n':`User-agent: *\nDisallow: /portal\nDisallow: /api/\nDisallow: /login/\nSitemap: ${siteOrigin}/sitemap.xml\n`;
        } else if(path==='/sitemap.xml') {
          const livePages=websiteLibrary(store,store.one('SELECT id FROM institutes LIMIT 1')?.id||'').filter(p=>p.slug!=='hero'&&p.kind!=='Section');
          type='application/xml';data=`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/','/book-a-demo','/request-callback','/free-study-material','/admissions','/library','/explore','/universe','/contact','/courses','/studio','/portals',...signupInformation.keys(),...new Set(livePages.map(p=>collectionPath(p.kind))),...livePages.map(p=>'/read/'+p.slug)].map(p=>`<url><loc>${siteOrigin}${p}</loc></url>`).join('')}</urlset>`;
        } else {
          const institute=store.one('SELECT id,name,tagline,contact,address,logo_url,timezone,facebook_url,instagram_url,whatsapp_url,youtube_url FROM institutes LIMIT 1');
          const catalogue=institute?core.listCatalogue(store,institute.id,true):[];
          const listing=['/','/courses','/library','/syllabus'].includes(path);
          const courses=institute&&(listing||path==='/admissions')?intake.programmes(store,institute.id,demo):[];
          if(institute&&listing){
            const key=c=>JSON.stringify([c.id,c.subject_id]);
            const listed=new Set(courses.map(key));
            courses.push(...intake.publishedGuides(store,institute.id).filter(c=>!listed.has(key(c))));
          }
          const params = url.searchParams;
          const library = institute && ((['/', '/courses','/library'].includes(path) && (!demo||!courses.length)) || (path === '/syllabus' && !params.has('batch'))) ? syllabusLibrary(store,institute.id) : [];
          const editionSubject=path==='/syllabus' && params.has('batch') && params.has('edition') && institute
            ?store.one('SELECT subject_id FROM public_syllabuses WHERE tenant=? AND batch_id=? AND id=?',institute.id,params.get('batch'),params.get('edition'))?.subject_id:null;
          const wanted=params.get('subject')??editionSubject;
          const course = path === '/syllabus' && (params.has('batch') ? courses.find(c => c.id === params.get('batch') && (!wanted||c.subject_id===wanted)) :
            library.find(c => c.class_id === params.get('class') && c.subject_id === params.get('subject')));
          const syllabus = path === '/syllabus' ? syllabusForCourse(store,institute?.id,course,catalogue,params) : null;
          const directory = ['/', '/courses','/library'].includes(path) ? [...courses,...library.filter(g=>!courses.some(c=>c.class_id===g.class_id&&c.subject_id===g.subject_id))] : courses;
          if(!demo&&listing){
            const levels=catalogue.filter(c=>c.kind==='class').map(c=>c.id);
            directory.sort((a,b)=>levels.indexOf(a.class_id)-levels.indexOf(b.class_id)||a.subject.localeCompare(b.subject));
          }
          const pages=institute?websiteLibrary(store,institute.id):[];
          if(collectionKind(path))check(pages.some(p=>p.kind===collectionKind(path)),'Collection unavailable.',404);
          if(path.startsWith('/read/'))check(pages.some(p=>p.slug===path.slice(6)&&p.kind!=='Section'),'Page unavailable.',404);
          type='text/html'; data=renderWebsite({policy:institute&&(path==='/'||path==='/admissions')?reg.rules(store,institute.id):{},signup:path==='/admissions'&&institute?signup.page(store,institute.id,req,url):undefined,settings:institute?intake.preferences(store,institute.id):undefined,resources:institute&&['/free-study-material','/library'].includes(path)?publishedResources(store,institute.id,pages):{},month:params.get('month'),blocks:institute?layout(store,institute.id).blocks:undefined,language:params.get('lang'),pages,institute,catalogue,courses:directory,demo,origin:siteOrigin,path,syllabus});
        }
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});
        return res.end(req.method==='HEAD'?undefined:data);
      }
      if(/^\/published-image\/[\w-]+$/.test(path)&&req.method==='GET'){
        const tenant=store.one('SELECT id FROM institutes LIMIT 1')?.id,id=path.split('/').at(-1);
        check(tenant&&websiteLibrary(store,tenant).some(p=>p.extras?.image===id||p.extras?.signature===id),'Image unavailable.',404);
        const img=store.one('SELECT content FROM editorial_images WHERE tenant=? AND id=?',tenant,id);check(img,'Image unavailable.',404);
        res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});return res.end(img.content);
      }
      if (Object.hasOwn(assets, path) && ['GET', 'HEAD'].includes(req.method)) {
        const [file, type] = assets[path];
        const portal = path.startsWith('/login/') || path === '/portal';
        if (portal) res.setHeader('X-Robots-Tag','noindex, nofollow');
        let bytes;
        if (secure && !portal) {
          let asset = publicAssets.get(file);
          if (!asset) {
            const content = readFileSync(new URL(`./public/${file}`,import.meta.url));
            const etag = '"' + createHash('sha256').update(content).digest('base64url') + '"';
            asset = {content,etag};
            publicAssets.set(file,asset);
          }
          res.setHeader('Cache-Control','public, no-cache');
          res.setHeader('ETag',asset.etag);
          const tags = (req.headers['if-none-match'] || '').split(',').map(tag => tag.trim().replace(/^W\//,''));
          if (tags.includes('*') || tags.includes(asset.etag)) {
            res.writeHead(304);
            return res.end();
          }
          bytes = asset.content;
        } else bytes = readFileSync(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': bytes.length });
        return res.end(req.method === 'HEAD' ? undefined : bytes);
      }
      if (path === '/health' && req.method === 'GET') return json(res, { ok: true });
      if (!['GET', 'HEAD'].includes(req.method)) {
        check(origins.has(req.headers.origin)
          && new URL(req.headers.origin).host === req.headers.host, 'Invalid request origin.', 403);
      }
      const signupRoute=path.match(/^\/api\/public\/signup\/(google|facebook)\/(start|callback|disconnect)$/);
      if (signupRoute) {
        throttle(applicationAttempts,'signup:'+client,45,600000);
        const tenant=store.one('SELECT id FROM institutes LIMIT 1')?.id;
        return await signup.handle(req,res,url,tenant,signupRoute[1],signupRoute[2]);
      }
      const token = req.headers.cookie?.match(cookiePattern)?.[1];
      const a = getUser(store, token);
      if(path==='/api/public/feedback'&&req.method==='POST'){throttle(applicationAttempts,'feedback:'+client,6,3600000);const tenant=store.one('SELECT id FROM institutes LIMIT 1')?.id;check(tenant,'Academy unavailable.',503);return json(res,acceptFeedback(store,tenant,await body(req)),202);}
      if(['/api/public/demo','/api/public/track'].includes(path)&&req.method==='POST'){
        throttle(applicationAttempts,path+client,path.endsWith('track')?30:6,3600000);
        const org=store.one('SELECT id FROM institutes LIMIT 1');
        check(org,'Academy unavailable.',503);
        const input=await body(req);
        return path.endsWith('demo')?json(res,intake.requestDemo(store,org.id,input),202):json(res,intake.track(store,org.id,input));
      }
      if(path==='/api/public/enquiries' && req.method==='POST'){
        throttle(applicationAttempts,'enquiry:'+client,6,3600000);const org=store.one('SELECT id FROM institutes LIMIT 1');check(org,'Academy unavailable',503);
        return json(res,enquire(store,org.id,await body(req)),202);
      }
      if(path==='/api/public/applications' && req.method==='POST') {
        throttle(applicationAttempts,client,8,3600000);
        const input=await body(req);
        check(input.consent===true,'Parent consent is required.');
        const academy=store.one('SELECT id FROM institutes LIMIT 1');
        check(academy,'Admissions are unavailable.',503);
        const identity=signup.application(req,academy.id,input.signup);
        try {
          const result=intake.publicApplication(store,academy.id,input,isDemo(store),identity);
          if(identity) signup.clear(req,res);
          return json(res,result,202);
        }
        catch(error) {if(!(error instanceof HttpError && error.status===409)) throw error;}
        return json(res,{received:true},202);
      }
      if(path==='/api/reset-student'&&req.method==='POST'){
        throttle(loginAttempts,'reset:'+client,8,900000);
        return json(res,reg.useReset(store,await body(req)));
      }
      if (path === '/api/session' && req.method === 'GET') {
        const preview = store.one('SELECT name,tagline,accent,logo_url FROM institutes LIMIT 1');
        const demo = isDemo(store);
        const portraitId=a?.role==='student' && store.one(`SELECT st.id FROM students st
          JOIN student_photos ph ON (ph.tenant,ph.student_id)=(st.tenant,st.id)
          WHERE st.tenant=? AND st.user_id=?`,a.tenant,a.id)?.id;
        return json(res, a ? { user: a, institute: core.institute(store, a.tenant), today: core.localDate(store, a), demo,
          ...(portraitId?{portraitId}:{}) }
          : { user: null, institute: displayInstitute(preview) ?? null, demo, ...(demo ? demoDetails(store) : {}) });
      }
      if (path === '/api/login' && req.method === 'POST') {
        throttle(loginAttempts,client,12,60000);
        const fresh = authenticate(store, await body(req));
        logout(store, token);
        loginAttempts.delete(client);
        res.setHeader('Set-Cookie', cookies(fresh, sessionSeconds));
        return json(res, { ok: true });
      }
      if (path === '/api/logout' && req.method === 'POST') {
        logout(store, token);
        res.setHeader('Set-Cookie', cookies('', 0));
        return json(res, { ok: true });
      }
      check(path.startsWith('/api/'), 'Page not found.', 404);
      check(a, 'Sign in to continue.', 401);
      const portrait=path.match(/^\/api\/students\/([\w-]+)\/photo$/);
      if(portrait && ['POST','GET'].includes(req.method)){
        if(req.method==='POST')throttle(applicationAttempts,'photo:'+a.tenant+':'+a.id,40,60000);
        const data=await photo(store,a,portrait[1],req);
        if(req.method==='POST')return json(res,data);
        res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'});
        return res.end(data);
      }
      const delivery=path.match(/^\/api\/schedule\/([\w-]+)\/conducted$/);
      if(delivery && req.method==='POST')return json(res,conducted(store,a,delivery[1]));
      if(req.method==='GET' && ['/api/academic-register','/api/academic-register.xlsx','/api/academic-register.csv'].includes(path)){
        throttle(applicationAttempts,'academic:'+a.tenant+':'+a.id,40,60000);
        const {sheets,period,from,to}=register(store,a,url.searchParams);
        const name='aptilore-'+(period==='all'?'full-register':period+'-'+from);
        if(path.endsWith('.xlsx'))return download(res,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',name+'.xlsx',workbook(sheets));
        if(path.endsWith('.csv')){
          const tab=sheets.find(x=>x.name==='Class register');
          return download(res,'text/csv; charset=utf-8',name+'.csv',csv(tab.headers,tab.rows));
        }
        return json(res,{from,to,period,summary:Object.fromEntries(sheets[0].rows),progress:sheets[1].rows.slice(0,10),classes:sheets[4].rows.slice(0,25)});
      }
      if(path==='/api/student-password'&&req.method==='POST'){
        throttle(loginAttempts,'student-password:'+a.id,6,900000);
        const result=changeStudentPassword(store,a,await body(req));
        res.setHeader('Set-Cookie',cookies('',0));
        return json(res,result);
      }
      if(path==='/api/mentor-document'&&req.method==='POST'){check(a.role==='student'&&mentorDesk(store,a).enabled,'Mentor document import unavailable.',403);throttle(applicationAttempts,'mentor-document:'+a.id,5,3600000);return json(res,await importSyllabus(req));}
      if(path==='/api/resource-file'&&req.method==='POST'){
        throttle(applicationAttempts,'file:'+a.tenant+':'+a.id,30,3600000);
        return json(res,await storeFile(store,a,req),201);
      }
      if(path==='/api/editorial-document'&&req.method==='POST'){check(owner.includes(a.role),'Editor access required.',403);return json(res,await importSyllabus(req));}
      if(path==='/api/editorial-image' && req.method==='POST')return json(res,await uploadImage(store,a,req,url),201);
      if (path === '/api/syllabuses/import' && req.method === 'POST') {
        check(a.role === 'owner', 'Only the educator owner can import a syllabus.', 403);
        return json(res, await importSyllabus(req,false,true));
      }
      const item = routes.find(row => row.method === req.method && row.path.test(path));
      check(item, 'Page not found.', 404);
      check(!item.roles || item.roles.includes(a.role), 'You do not have access to this operation.', 403);
      const [, id, extra] = path.match(item.path);
      if(path==='/api/my-profile'&&req.method==='POST')throttle(applicationAttempts,'profile:'+a.tenant+':'+a.id,20,60000);
      const contentType=req.headers['content-type']||'';
      if(req.method==='POST'&&path.startsWith('/api/question-thread/')){
        throttle(applicationAttempts,'doubt:'+a.tenant+':'+a.id,40,3600000);
        if(/^multipart\/form-data;/i.test(contentType)){
          const raw=await requestBytes(req,6*1024*1024);
          let form,b;
          try{
            form=await new Response(raw,{headers:{'Content-Type':contentType}}).formData();
            b=JSON.parse(form.get('fields'));
          }catch{throw new HttpError(400,'Check your message and attachment.');}
          check(b&&typeof b==='object'&&form.getAll('attachment').length===1,'Choose one attachment.');
          const file=await parseCourseFile(form.get('attachment'));
          return json(res,unified.thread(store,a,id,b,file));
        }
      }
      if(req.method==='POST'&&/^multipart\/form-data;/i.test(contentType)&&(path==='/api/learning/items'||/^\/api\/learning\/items\/[\w-]+\/submit$/.test(path))){
        throttle(applicationAttempts,'coursework:'+a.tenant+':'+a.id,20,3600000);
        return json(res,await coursework(store,a,id,await requestBytes(req,uploadBudget),contentType));
      }
      if((req.method==='POST'&&path==='/api/syllabuses'||req.method==='PATCH'&&path==='/api/syllabuses/'+id)
          && /^multipart\/form-data;/i.test(contentType)){
        const upload=await readSyllabusUpload(await requestBytes(req,syllabusBudget()),contentType);
        return json(res,savePublication(store,a,upload.fields,id,upload.document));
      }
      const day = core.localDate(store, a);
      const q = url.searchParams;
      const dates = () => {
        const start = date(q.get('start') || day);
        const end = date(q.get('end') || addDays(start, 6));
        check(end >= start && end <= addDays(start, 93), 'Choose a calendar range of up to 94 days.');
        return [start, end];
      };
      const result = await item.operate({
        s: store, a, res, q, id, extra, dates, archiveDir, month: q.get('month') || day.slice(0, 7),
        b: ['POST', 'PATCH'].includes(req.method) ? await body(req,path==='/api/editorial'?512*1024:item.bodyLimit?.()) : {},
      });
      if (!res.writableEnded) return json(res, result);
    } catch (error) {
      if (res.writableEnded || res.destroyed) return;
      if (error instanceof HttpError && error.status===404 && req.method==='GET' && req.headers.accept?.includes('text/html') && !req.url.startsWith('/api/')) {
        res.writeHead(404,{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex'});
        return res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · Aptilore</title><link rel="stylesheet" href="/academy.css"><main class="wrap reading"><img src="/icon.svg" alt="Aptilore" width="64"><p>404 · Aptilore</p><h1>We couldn’t find that page.</h1><p><a href="/library">Search the library</a> or <a href="/">return home</a>.</p></main></html>');
      }
      if (error instanceof HttpError) return json(res, { error: error.message }, error.status);
      console.error('Request failed',error?.name || 'Error');
      return json(res, { error: 'The operation could not be completed.' }, 500);
    }
  });
}

export function startServer({healthcheckHost,domainTransition} = {}) {
  const host = process.env.VEDZORA_HOST || '127.0.0.1';
  const port = Number(process.env.VEDZORA_PORT || '3000');
  const store = openStore();
  validateProduction(store,process.env);
  const backupDirectory=process.env.VEDZORA_BACKUP_DIR || join(dirname(resolve(process.env.VEDZORA_DB || 'data/vedzora.sqlite')),'backups');
  const stopMaintenance=startMaintenance(store,{...process.env,VEDZORA_BACKUP_DIR:backupDirectory});
  const server = createApp(store, { origin: process.env.VEDZORA_ORIGIN, secure: process.env.VEDZORA_SECURE_COOKIE === '1', trustedProxy:process.env.VEDZORA_TRUST_PROXY==='1',archiveDir:backupDirectory,cookieName:process.env.VEDZORA_COOKIE_NAME,signupEnv:process.env,healthcheckHost,domainTransition });
  server.listen(port, host, () => console.log(`Aptilore listening on ${process.env.VEDZORA_ORIGIN || `http://${host}:${port}`}`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {stopMaintenance();server.close(() => store.db.close());});
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) startServer();
