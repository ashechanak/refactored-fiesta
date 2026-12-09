import {learnerId} from './learning.mjs';
import {localDate} from './core.mjs';
import {check,date,str,addDays} from './validation.mjs';

export function passport(s, actor) {
  const student = learnerId(s,actor);
  const goals = s.all('SELECT id,title,target_day,created_on,completed_on FROM learning_goals WHERE tenant=? AND student_id=? ORDER BY completed_on IS NOT NULL,target_day,id',actor.tenant,student);
  const completed = goals.filter(g=>g.completed_on);
  const days = new Set(completed.map(g=>g.completed_on));
  let day = localDate(s,actor), streak = 0;
  if (!days.has(day)) day = addDays(day,-1);
  while (days.has(day)) { streak++; day = addDays(day,-1); }
  return {goals, completed:completed.length, learningDays:days.size, streak};
}

export function plan(s,actor,b) {
  const student=learnerId(s,actor), today=localDate(s,actor);
  const id=str(b.id,'Goal reference',{max:40});
  check(/^[0-9a-f-]{36}$/.test(id),'Invalid goal reference.');
  const title=str(b.title,'Goal'), target=date(b.target,'Target date');
  const previous=s.one('SELECT title,target_day FROM learning_goals WHERE tenant=? AND student_id=? AND id=?',actor.tenant,student,id);
  if(previous){check(previous.title===title && previous.target_day===target,'Goal reference already used.',409);return {id};}
  s.run('INSERT INTO learning_goals(tenant,student_id,id,title,target_day,created_on) VALUES(?,?,?,?,?,?)',actor.tenant,student,id,title,target,today);
  return {id};
}

export function finish(s,actor,id) {
  const student=learnerId(s,actor);
  check(s.run('UPDATE learning_goals SET completed_on=COALESCE(completed_on,?) WHERE tenant=? AND student_id=? AND id=?',localDate(s,actor),actor.tenant,student,id).changes,'Goal unavailable.',404);
  return {ok:true};
}
