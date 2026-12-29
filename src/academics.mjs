import {check,date,addDays,shiftMonth,today} from './validation.mjs';
import {attendanceRate,audit,institute,localDate,sessionRoster} from './core.mjs';
import {readPng} from './editorial-media.mjs';

export function periodBounds(period,anchor,end){
  const day=date(anchor),stamp=new Date(day+'T12:00:00Z');
  check(stamp.getUTCFullYear()<=9998,'Select a valid year.');
  if(period==='all')return ['1900-01-01','9999-12-31'];
  if(period==='daily')return [day,day];
  if(period==='weekly'){
    const monday=addDays(day,-((stamp.getUTCDay()+6)%7));
    return [monday,addDays(monday,6)];
  }
  if(period==='custom'){
    check(date(end)>=day,'Choose the end date on or after the start date.');
    return [day,end];
  }
  const months={monthly:1,quarterly:3,yearly:12}[period];
  check(Number.isInteger(months),'Select a report period.');
  const first=shiftMonth(day,-(stamp.getUTCMonth()%months))+'-01';
  return [first,addDays(shiftMonth(first,months)+'-01',-1)];
}

function familyAccess(s,a,id){
  check(['student','parent'].includes(a.role)&&id&&s.one(
    'SELECT 1 FROM student_access WHERE tenant=? AND user_id=? AND student_id=?',a.tenant,a.id,id),
    'Linked student required.',403);
}

export async function photo(s,a,id,req){
  const t=a.tenant,write=req.method==='POST';
  if(write)check(['owner','administrator'].includes(a.role),'Authorised staff only.',403);
  else if(a.role==='faculty'){
    check(s.one(`SELECT 1 FROM enrolments e JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
      WHERE e.tenant=? AND e.student_id=? AND b.teacher_id=? AND e.ends_on IS NULL`,t,id,a.id),'Assigned students only.',403);
  }else if(!['owner','administrator'].includes(a.role))familyAccess(s,a,id);
  check(s.one('SELECT 1 FROM students WHERE tenant=? AND id=?',t,id),'Student unavailable.',404);
  if(!write){
    const row=s.one('SELECT content FROM student_photos WHERE tenant=? AND student_id=?',t,id);
    check(row,'Photo unavailable.',404);
    return row.content;
  }
  check(req.headers['x-photo-consent']==='yes','Confirm permission to use this photo.');
  const png=await readPng(req,240,240);
  return s.transaction(()=>{
    check(s.one('SELECT 1 FROM students WHERE tenant=? AND id=?',t,id),'Student unavailable.',404);
    s.run(`INSERT INTO student_photos VALUES (?,?,?,?) ON CONFLICT(tenant,student_id)
      DO UPDATE SET content=excluded.content,changed_at=excluded.changed_at`,t,id,png,new Date().toISOString());
    audit(s,a,'updated','student',id,'Student photo saved with permission confirmed');
    return {ok:true};
  });
}

export function conducted(s,a,id){
  check(['owner','administrator','faculty'].includes(a.role),'Staff only.',403);
  return s.transaction(()=>{
    const {session}=sessionRoster(s,a,id);
    const zone=institute(s,a.tenant).timezone;
    const now=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone}).format(new Date());
    check(session.status==='scheduled' && session.date+'T'+session.starts<=localDate(s,a)+'T'+now,'Only a class that has started can be marked conducted.');
    const saved=s.run('INSERT OR IGNORE INTO class_delivery VALUES (?,?,?,?)',a.tenant,id,a.id,new Date().toISOString());
    if(saved.changes)audit(s,a,'conducted','class',id,'Class marked conducted');
    return {ok:true};
  });
}

export function register(s,a,params){
  const t=a.tenant,owner=a.role==='owner';
  const period=params.get('period')||'weekly',student=params.get('student')||null,batch=params.get('batch')||null;
  if(!owner){
    check(period==='weekly'&&!batch&&!params.has('end'),'Family reports cover one week only.',403);
    familyAccess(s,a,student);
  }
  const [from,to]=periodBounds(period,params.get('date')||localDate(s,a),params.get('end'));
  const zone=institute(s,t).timezone;
  const people=s.all(`SELECT st.id,st.name,st.number,st.status,st.admitted_on,c.name AS grade,q.name AS board,y.name AS year
    FROM students st LEFT JOIN catalogue c ON (c.tenant,c.id)=(st.tenant,st.class_id)
    LEFT JOIN catalogue q ON (q.tenant,q.id)=(st.tenant,st.board_id)
    LEFT JOIN catalogue y ON (y.tenant,y.id)=(st.tenant,st.session_id)
    WHERE st.tenant=? AND (? IS NULL OR st.id=?) ORDER BY st.name`,t,student,student);
  if(student)check(people.length,'Student unavailable.',404);
  const profiles=new Map(people.map(p=>[p.id,p]));
  const groups=s.all(`SELECT b.id,b.name,c.name AS grade,q.name AS subject,y.name AS year,u.name AS teacher,b.lifecycle,b.starts_on,b.ends_on
    FROM batches b LEFT JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
    LEFT JOIN catalogue q ON (q.tenant,q.id)=(b.tenant,b.subject_id)
    LEFT JOIN catalogue y ON (y.tenant,y.id)=(b.tenant,b.session_id)
    LEFT JOIN users u ON (u.tenant,u.id)=(b.tenant,b.teacher_id)
    WHERE b.tenant=? AND (? IS NULL OR b.id=?) AND (? IS NULL OR EXISTS
      (SELECT 1 FROM enrolments e WHERE e.tenant=b.tenant AND e.batch_id=b.id AND e.student_id=? AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>?))) ORDER BY b.name`,t,batch,batch,student,student,to,from);
  if(batch)check(groups.length,'Batch unavailable.',404);
  const batches=new Map(groups.map(b=>[b.id,b]));
  const links=s.all(`SELECT student_id,batch_id,starts_on,ends_on FROM enrolments WHERE tenant=? AND (? IS NULL OR student_id=?)
    AND (? IS NULL OR batch_id=?) AND starts_on<=? AND (ends_on IS NULL OR ends_on>?) ORDER BY starts_on`,t,student,student,batch,batch,to,from);
  const members=new Map(),studentGroups=new Map();
  const append=(map,id,value)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(value)};
  for(const e of links){append(members,e.batch_id,e);append(studentGroups,e.student_id,e)}
  const sessions=s.all(`SELECT c.id,c.batch_id,c.date,c.starts,c.ends,c.label,c.status,u.name AS teacher,r.name AS room,
    EXISTS(SELECT 1 FROM class_delivery d WHERE d.tenant=c.tenant AND d.session_id=c.id)
    OR EXISTS(SELECT 1 FROM attendance x WHERE x.tenant=c.tenant AND x.session_id=c.id) AS held
    FROM class_sessions c LEFT JOIN users u ON (u.tenant,u.id)=(c.tenant,c.teacher_id)
    LEFT JOIN catalogue r ON (r.tenant,r.id)=(c.tenant,c.room_id)
    WHERE c.tenant=? AND c.date BETWEEN ? AND ? AND (? IS NULL OR c.batch_id=?)
    AND (? IS NULL OR EXISTS(SELECT 1 FROM enrolments e WHERE e.tenant=c.tenant AND e.batch_id=c.batch_id AND e.student_id=?
      AND e.starts_on<=c.date AND (e.ends_on IS NULL OR e.ends_on>c.date))) ORDER BY c.date,c.starts`,t,from,to,batch,batch,student,student);
  const marks=new Map(s.all(`SELECT x.session_id,x.student_id,x.status FROM attendance x JOIN class_sessions c ON (c.tenant,c.id)=(x.tenant,x.session_id)
    WHERE c.tenant=? AND c.date BETWEEN ? AND ? AND (? IS NULL OR x.student_id=?) AND (? IS NULL OR c.batch_id=?)`,t,from,to,student,student,batch,batch).map(x=>[x.session_id+'|'+x.student_id,x.status]));
  const agg=()=>({conducted:0,scheduled:0,cancelled:0,minutes:0,marks:[],points:0,max:0,graded:0});
  const byStudent=new Map(people.map(x=>[x.id,agg()])),byBatch=new Map(groups.map(x=>[x.id,agg()]));
  const all=agg(),classes=[],roll=[],results=[];
  const label=b=>b.name||'Batch #'+b.id;
  const time=v=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
  for(const c of sessions){
    const b=batches.get(c.batch_id);if(!b)continue;
    const state=c.status==='cancelled'?'cancelled':c.held?'conducted':'scheduled';
    const duration=time(c.ends)-time(c.starts);
    const count=x=>{x[state]++;if(state==='conducted')x.minutes+=duration};
    count(all);count(byBatch.get(b.id));
    const info=[c.date,c.starts,c.ends,duration,label(b),b.grade,b.subject,b.year,c.teacher||b.teacher,c.room,c.label,state];
    classes.push(info);
    for(const link of members.get(b.id)||[]){
      if(link.starts_on>c.date||(link.ends_on&&link.ends_on<=c.date))continue;
      const p=profiles.get(link.student_id),stats=byStudent.get(link.student_id);
      count(stats);
      const mark=marks.get(c.id+'|'+p.id);
      if(mark&&state==='conducted')stats.marks.push({status:mark});
      roll.push([p.number,p.name,...info,mark||(state==='conducted'?'Unmarked':'')]);
    }
  }
  for(const row of s.all(`SELECT x.*,i.max_marks,i.title,i.batch_id FROM (
    SELECT tenant,item_id,student_id,'Assignment' AS kind,submitted_at,graded_at,marks,feedback FROM learning_submissions
    WHERE tenant=? AND (? IS NULL OR student_id=?)
    UNION ALL SELECT tenant,item_id,student_id,'Exam',submitted_at,submitted_at,score,'' FROM released_exams
    WHERE tenant=? AND submitted_at IS NOT NULL AND (? IS NULL OR student_id=?)
  ) x JOIN learning_items i ON (i.tenant,i.id)=(x.tenant,x.item_id)
  WHERE (? IS NULL OR i.batch_id=?) ORDER BY x.submitted_at`,t,student,student,t,student,student,batch,batch)){
    const p=profiles.get(row.student_id),b=batches.get(row.batch_id);
    if(!b||!p)continue;
    const on=today(zone,new Date(row.submitted_at));
    if(on<from||on>to)continue;
    const stat=byStudent.get(p.id);
    if(row.marks!=null){stat.graded++;stat.points+=row.marks;stat.max+=row.max_marks}
    results.push([p.number,p.name,on,label(b),b.subject,row.kind,row.title,row.marks,row.max_marks,row.graded_at?today(zone,new Date(row.graded_at)):'',row.feedback]);
  }
  const classesHeader=['Class date','Start','End','Minutes','Batch','Class','Subject','Academic session','Teacher','Room','Topic','Status'];
  const sheets=[
    {name:'Overview',headers:['Aptilore academic report','Value'],rows:[
      ['Period',period],['From',period==='all'?'Earliest record':from],['To',period==='all'?'Latest record':to],['Time zone',zone],
      ['Students',batch?studentGroups.size:people.length],['Batches',groups.length],['Conducted classes',all.conducted],['Scheduled only',all.scheduled],['Cancelled',all.cancelled],['Timetabled minutes conducted',all.minutes],['Submitted work',results.length],
      ['Conducted','Marked held or attendance recorded'],['Attendance','Present and late divided by marked classes, excluding excused'],['Results','By submission date. Ungraded work has blank marks.']]},
    {name:'Student progress',headers:['Student ID','Student','Class','Board','Academic session','Status','Admitted','Batches','Conducted','Minutes','Present','Late','Absent','Excused','Unmarked','Attendance %','Graded','Score','Possible','Score %'],
      rows:people.filter(p=>!batch||studentGroups.has(p.id)).map(p=>{
        const v=byStudent.get(p.id),n=key=>v.marks.filter(m=>m.status===key).length;
        return [p.number,p.name,p.grade,p.board,p.year,p.status,p.admitted_on,[...new Set((studentGroups.get(p.id)||[]).map(e=>label(batches.get(e.batch_id))))].join(', '),v.conducted,v.minutes,n('present'),n('late'),n('absent'),n('excused'),v.conducted-v.marks.length,attendanceRate(v.marks),v.graded,v.points,v.max,v.max?Math.round(100*v.points/v.max):null];
      })},
    {name:'Batches',headers:['Batch','Class','Subject','Session','Teacher','Status','Start','End','Conducted','Scheduled only','Cancelled','Conducted minutes'],rows:groups.map(b=>{const v=byBatch.get(b.id);return [label(b),b.grade,b.subject,b.year,b.teacher,b.lifecycle,b.starts_on,b.ends_on,v.conducted,v.scheduled,v.cancelled,v.minutes]})},
    {name:'Enrolments',headers:['Student ID','Name','Batch','Class','Subject','Session','Enrolled','Ended (exclusive)'],rows:links.map(e=>{const p=profiles.get(e.student_id),b=batches.get(e.batch_id);return [p.number,p.name,label(b),b.grade,b.subject,b.year,e.starts_on,e.ends_on]})},
    {name:'Classes',headers:classesHeader,rows:classes},
    {name:'Class register',headers:['Student ID','Name',...classesHeader,'Attendance'],rows:roll},
    {name:'Results',headers:['Student ID','Name','Submitted','Batch','Subject','Type','Assessment','Marks','Possible','Graded','Feedback'],rows:results}
  ];
  return {from,to,period,sheets};
}
