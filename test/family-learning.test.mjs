import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seedDemo,demoPassword} from '../src/seed.mjs';
import {openStore} from '../src/db.mjs';
import {createIdentity} from '../src/auth.mjs';
import {localDate,saveAccount} from '../src/core.mjs';
import {familyDashboard,saveReflection,passportReflections,teachingSessions,saveHomeQuestion} from '../src/family-learning.mjs';
import {publishLearning,learnerId,recordResource,submitAssignment,gradeAssignment,reviseAssignment} from '../src/learning.mjs';
import {plan,finish} from '../src/passport.mjs';
import {sendProject,reviewProject} from '../src/contributions.mjs';

function setup(t){
  const s=openStore(':memory:');t.after(()=>s.db.close());
  const owner=seedDemo(s),actor=slug=>s.one('SELECT role,tenant,id FROM portal_users WHERE email=?',slug+'@aptilore.example');
  const student=actor('student'),parent=actor('parent'),faculty=actor('faculty'),child=learnerId(s,student);
  const batch=s.one('SELECT batch_id AS id FROM enrolments WHERE tenant=? AND student_id=?',student.tenant,child).id;
  return {s,owner,student,parent,faculty,child,batch};
}
const trial=()=>({id:randomUUID(),model:'pendulum',prediction:'A longer pendulum takes longer.',initial:[1,0],final:[4,0],explanation:'The period doubled.'});

test('Only linked families can read a child’s private records even in a shared batch',t=>{
  const {s,owner,student,parent,child,batch}=setup(t);
  const other=s.one('SELECT student_id AS id FROM enrolments WHERE tenant=? AND batch_id=? AND student_id NOT IN (SELECT student_id FROM parent_links WHERE tenant=? AND parent_id=?) LIMIT 1',owner.tenant,batch,owner.tenant,parent.id).id;
  const newParent=saveAccount(s,owner,{role:'parent',name:'Fictional parent',email:'separate@example.test',password:demoPassword,studentIds:[other]});
  const separate={role:'parent',tenant:owner.tenant,id:newParent.id};
  const ref=trial();saveReflection(s,student,ref);saveReflection(s,student,ref);
  assert.equal(passportReflections(s,student).length,1);
  assert.throws(()=>saveReflection(s,student,{...ref,explanation:'Different.'}),/already used/);
  assert.throws(()=>saveReflection(s,student,{...ref,final:ref.initial}),/Change at least/);
  assert.throws(()=>saveReflection(s,student,{...ref,final:[50,0]}),/outside/);
  assert.throws(()=>saveReflection(s,parent,ref),/student login/);
  assert.throws(()=>familyDashboard(s,separate,child),e=>e.status===404);
  assert.throws(()=>familyDashboard(s,parent,other),e=>e.status===404);
  assert.throws(()=>familyDashboard(s,student,other),e=>e.status===404);
  s.run("INSERT INTO institutes(id,name,tagline,timezone,accent) VALUES ('another-academy','Another academy','','Asia/Kolkata','#3759d7')");
  const outsider=createIdentity(s,'another-academy',{role:'parent',name:'Separate institute',email:'elsewhere@example.test',password:demoPassword});
  assert.throws(()=>familyDashboard(s,outsider,child),e=>e.status===404);
  assert.equal(familyDashboard(s,separate,other).insights.timeline.length,0);
  const own=familyDashboard(s,parent,child);
  assert.equal(own.insights.timeline[0].title,'Simple pendulum');
  const sibling=own.children.find(c=>c.id!==child);
  assert.equal(sibling.payments,undefined);
  assert.equal(familyDashboard(s,parent,sibling.id).insights.timeline.length,0);
  const unrelated=createIdentity(s,owner.tenant,{role:'parent',name:'Unlinked',email:'unlinked@example.test',password:demoPassword});
  assert.equal(familyDashboard(s,unrelated).children.length,0);
});

test('My Day cards and timeline follow the learner’s real work and preserve assessed revisions',t=>{
  const {s,owner,student,parent,child,batch}=setup(t),day=localDate(s,owner);
  const material=publishLearning(s,owner,{batchId:batch,kind:'material',title:'Light waves',body:'Read the diagram.'});
  const assignment=publishLearning(s,owner,{batchId:batch,kind:'assignment',title:'Wave diagram',body:'Label the wave.',maxMarks:10,dueAt:new Date(Date.now()+86400000).toISOString()});
  const goal={id:randomUUID(),title:'Review waves',target:day};plan(s,student,goal);
  const overview=()=>familyDashboard(s,student,child).insights;
  assert.equal(overview().goal.id,goal.id);assert.equal(overview().pending[0].id,assignment.id);
  recordResource(s,student,material.id,{action:'bookmark',saved:true});assert.equal(overview().material.id,material.id);
  submitAssignment(s,student,assignment.id,{body:'First wave.'});
  assert.equal(overview().pending.length,0);
  gradeAssignment(s,owner,assignment.id,{studentId:child,marks:5,feedback:'Label the wavelength.'});
  const gradedAt=s.one('SELECT graded_at FROM learning_submissions WHERE tenant=? AND item_id=? AND student_id=?',owner.tenant,assignment.id,child).graded_at;
  const revision={id:randomUUID(),gradedAt,body:'The wavelength is the distance between crests.'};
  reviseAssignment(s,student,assignment.id,revision);reviseAssignment(s,student,assignment.id,revision);
  gradeAssignment(s,owner,assignment.id,{studentId:child,marks:9,feedback:'Clear revision.'});finish(s,student,goal.id);
  const project=sendProject(s,student,{batch,title:'Wave tank',content:'Recorded ripples.'});
  reviewProject(s,owner,project.id,{decision:'Reviewed',feedback:'Good observations.'});
  const family=familyDashboard(s,parent,child).insights;
  assert.ok(family.timeline.some(e=>e.kind==='Assignment improved after feedback'&&e.detail.includes('Previously 5 / 10')&&e.detail.includes(revision.body)));
  assert.ok(family.timeline.some(e=>e.kind==='Goal completed'));
  assert.ok(family.timeline.some(e=>e.kind==='Project reviewed'&&e.detail.includes('Recorded ripples.')));
  assert.ok(['Good observations.','Clear revision.'].includes(family.feedback.detail));
});

test('Lesson questions require the assigned educator and appear only in the enrolled child’s week',t=>{
  const {s,owner,student,parent,faculty,child,batch}=setup(t),day=localDate(s,owner);
  const lesson=teachingSessions(s,faculty).find(l=>l.date===day&&l.batch==='IX Mathematics');
  assert.ok(lesson);
  const translations=Object.fromEntries(['en','hi','bn'].map(lang=>[lang,{question:lang+' question',explanation:lang+' explanation'}]));
  const input={session:lesson.id,revision:0,translations};
  assert.deepEqual(saveHomeQuestion(s,faculty,input),{revision:1});
  assert.deepEqual(saveHomeQuestion(s,faculty,input),{revision:1});
  const edited=structuredClone(input);edited.translations.en.question='A new question';
  assert.throws(()=>saveHomeQuestion(s,faculty,edited),/changed/);
  assert.throws(()=>saveHomeQuestion(s,parent,input),e=>e.status===403);
  const otherTeacher=s.one("SELECT tenant,id,role FROM users WHERE tenant=? AND role='faculty' AND id<>? LIMIT 1",owner.tenant,faculty.id);
  assert.throws(()=>saveHomeQuestion(s,otherTeacher,input),e=>e.status===404);
  assert.deepEqual(familyDashboard(s,parent,child).insights.questions[0].translations,translations);
  s.run("UPDATE class_sessions SET status='cancelled' WHERE tenant=? AND id=?",owner.tenant,lesson.id);
  assert.equal(familyDashboard(s,student,child).insights.questions.length,0);
});
