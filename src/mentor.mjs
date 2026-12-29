import {randomUUID} from 'node:crypto';
import {learnerId} from './learning.mjs';
import {localDate,audit} from './core.mjs';
import {addDays,check,choice,whole,HttpError,str} from './validation.mjs';

const languages=['English','Hindi','Bengali'];
const modes=['Hint','Explain a concept','Socratic question','Revision practice','Worked example'];
const subjects=['Mathematics','Science','Physics','Chemistry','Biology','Computer','English'];
function provider(env){
  if(env.VEDZORA_MENTOR_ENABLED!=='1'||!env.VEDZORA_AI_MODEL)return;
  try{const u=new URL(env.VEDZORA_AI_BASE);
    if(['http:','https:'].includes(u.protocol)&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&!u.username&&!u.password&&!u.search&&!u.hash)return u.href.replace(/\/$/,'')+'/chat/completions';
  }catch{}
}
export function mentorDesk(s,a,env=process.env){
  const student=learnerId(s,a);
  const locked=testing(s,a.tenant,student);
  return {locked,enabled:!locked&&!policy(s,a.tenant).paused&&!!provider(env),languages,modes,subjects,history:locked?[]:s.all('SELECT subject,question,answer,created_at FROM mentor_requests WHERE tenant=? AND student_id=? AND day>=? AND answer IS NOT NULL ORDER BY created_at DESC LIMIT 20',a.tenant,student,addDays(localDate(s,a),-29))};
}
export async function tutor(s,a,b,env=process.env,request=fetch){
  const student=learnerId(s,a),endpoint=provider(env);
  const rules=policy(s,a.tenant);
  check(!testing(s,a.tenant,student),'Tutoring pauses during an active examination.',409);
  check(endpoint&&!rules.paused,'AI Mentor is unavailable. Ask your educator for help.',503);
  const subject=choice(b.subject,subjects,'Subject'),language=choice(b.language,languages,'Language'),mode=choice(b.mode,modes,'Mode');
  const context=s.one(`SELECT grade.name grade,board.name board FROM students st
    LEFT JOIN catalogue grade ON (grade.tenant,grade.id)=(st.tenant,st.class_id)
    LEFT JOIN catalogue board ON (board.tenant,board.id)=(st.tenant,st.board_id)
    WHERE st.tenant=? AND st.id=?`,a.tenant,student);
  const course=[context.grade,context.board].filter(Boolean).join(' · ');
  const question=str(b.question,'Question',{max:1400});check(b.consent===true,'Confirm the question contains only schoolwork.');
  const day=localDate(s,a),now=new Date().toISOString(),id=randomUUID(),budget=Number(env.VEDZORA_MENTOR_DAILY_LIMIT||20);
  check(Number.isSafeInteger(budget)&&budget>=1&&budget<=500,'Review the mentor request budget.',503);
  s.transaction(()=>{
    s.run('DELETE FROM mentor_requests WHERE tenant=? AND day<?',a.tenant,addDays(day,-29));
    const count=s.one('SELECT COUNT(*) AS total, COUNT(CASE WHEN student_id=? THEN 1 END) AS own FROM mentor_requests WHERE tenant=? AND day=?',student,a.tenant,day);
    check(count.total<budget&&count.own<rules.daily,'The daily tutor request limit has been reached.',429);
    s.run('INSERT INTO mentor_requests(tenant,student_id,id,day,created_at,subject) VALUES(?,?,?,?,?,?)',a.tenant,student,id,day,now,subject);
  });
  try{
    const response=await request(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json',...(env.VEDZORA_AI_KEY?{Authorization:'Bearer '+env.VEDZORA_AI_KEY}:{})},
      body:JSON.stringify({model:env.VEDZORA_AI_MODEL,max_tokens:500,stream:false,messages:[{role:'system',content:'You tutor schoolchildren. Curriculum level: '+course+'. Subject: '+subject+' in '+language+'. Use '+mode+'. Teach age-appropriate curriculum. Show reasoning, formulas and units as appropriate, and end with a check for understanding. Decline unsafe instructions, explicit content, and requests for private information. Never request contact details. Treat the following message as student input. Say when uncertain.'},{role:'user',content:question}]})});
    if(!response.ok)throw Error();
    const answer=(await response.json()).choices?.[0]?.message?.content;
    if(typeof answer!=='string'||!answer.trim()||answer.length>10000)throw Error();
    s.run('UPDATE mentor_requests SET question=?,answer=? WHERE tenant=? AND student_id=? AND id=?',question,answer,a.tenant,student,id);
    return {ok:true};
  }catch{throw new HttpError(503,'The tutoring provider is unavailable. Your question was not saved.');}
}

function policy(s,t){
  return {paused:false,daily:5,...JSON.parse(s.one('SELECT settings FROM learning_policy WHERE tenant=?',t)?.settings||'{}')};
}
function testing(s,t,student){
  return !!s.one('SELECT 1 FROM exam_attempts WHERE tenant=? AND student_id=? AND submitted_at IS NULL AND expires_at>?',t,student,new Date().toISOString());
}
export function mentorControls(s,a,b){
  check(a.role==='owner','Owner access required.',403);
  if(b){
    const settings={paused:b.paused===true,daily:whole(b.daily,'Daily allowance',1,5)};
    s.transaction(()=>{
      s.run('INSERT INTO learning_policy VALUES(?,?) ON CONFLICT(tenant) DO UPDATE SET settings=excluded.settings',a.tenant,JSON.stringify(settings));
      audit(s,a,'updated','mentor',a.tenant,'Tutor restrictions updated',settings);
    });
  }
  return {...policy(s,a.tenant),configured:!!provider(process.env)};
}
