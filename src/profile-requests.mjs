import {randomUUID} from 'node:crypto';
import {check,choice,date,email,str} from './validation.mjs';
import {audit,localDate,profile,validPhone} from './core.mjs';
import {log} from './registration.mjs';
import {pixelsToPng} from './editorial-media.mjs';
import {genderOptions} from '../public/admission-form.js';

const now=()=>new Date().toISOString();
const fields=['name','loginEmail','email','phone','schoolName','gender','dob'];
const base=`SELECT st.id,st.number,st.name,st.gender,st.dob,st.phone,st.email,
  st.school_name AS schoolName,level.name AS className,st.user_id,u.email AS loginEmail,
  u.active,st.status,ph.changed_at AS photoVersion,ph.student_id IS NOT NULL AS has_photo
  FROM students st JOIN users u ON (u.tenant,u.id)=(st.tenant,st.user_id)
  LEFT JOIN catalogue level ON (level.tenant,level.id)=(st.tenant,st.class_id)
  LEFT JOIN student_photos ph ON (ph.tenant,ph.student_id)=(st.tenant,st.id)
  WHERE st.tenant=? AND u.role='student'`;

function own(s,a){
  check(a.role==='student','Student access required.',403);
  const p=s.one(base+' AND st.user_id=?',a.tenant,a.id);
  check(p && p.active,'Student profile unavailable.',404);
  return p;
}

function summary(row){
  if(!row)return null;
  const {id,status,created_at,decided_at,note,portrait,proposed}=row;
  return {id,status,created_at,decided_at,note,changes:JSON.parse(proposed),
    photo:portrait?Buffer.from(portrait).toString('base64'):null};
}

export function mine(s,a){
  const p=own(s,a);
  const request=s.one(`SELECT id,status,created_at,decided_at,note,proposed,portrait FROM profile_requests
    WHERE tenant=? AND student_id=? AND requester=? ORDER BY created_at DESC,rowid DESC LIMIT 1`,a.tenant,p.id,a.id);
  return {profile:p,request:summary(request)};
}

export function pending(s,a){
  check(a.role==='owner','Owner access required.',403);
  return s.all(`SELECT r.id,st.name,st.number,r.created_at FROM profile_requests r
    JOIN students st ON (st.tenant,st.id)=(r.tenant,r.student_id)
    WHERE r.tenant=? AND r.status='pending' ORDER BY r.created_at`,a.tenant);
}

function normalize(s,a,key,value){
  if(key==='name')return str(value,'Student name');
  if(key==='email'||key==='loginEmail')return email(value,key==='email')||null;
  if(key==='schoolName')return str(value,'School name',{optional:true})||null;
  if(key==='gender')return choice(value,genderOptions,'gender');
  if(key==='dob'){
    const dob=value?date(value,'Date of birth'):null;
    check(!dob||dob<=localDate(s,a),'Date of birth cannot be in the future.');
    return dob;
  }
  const phone=str(value,'Phone',{optional:true,max:25});
  check(!phone||validPhone(phone),'Enter a valid student phone number.');
  return phone;
}

export function submit(s,a,b){
  return s.transaction(()=>{
    const p=own(s,a),t=a.tenant;
    check(p.status==='active','Only active students can request changes.',403);
    check(!s.one("SELECT 1 FROM profile_requests WHERE tenant=? AND student_id=? AND status='pending'",t,p.id),
      'You already have a request waiting for review.',409);
    check(Object.keys(b).every(k=>fields.includes(k)||k==='pixels'||k==='consent'),'Unknown field.');
    const changes={},previous={};
    for(const key of fields){
      if(!Object.hasOwn(b,key))continue;
      const value=normalize(s,a,key,b[key]);
      if((value??'')!==(p[key]??'')){changes[key]=value;previous[key]=p[key]}
    }
    let photo=null;
    if(b.pixels!==undefined){
      check(b.consent===true,'Confirm permission to use the photo.');
      check(typeof b.pixels==='string'&&b.pixels.length===307200&&/^[A-Za-z0-9+/]+$/.test(b.pixels),'Invalid portrait.');
      photo=pixelsToPng(Buffer.from(b.pixels,'base64'),240,240);
      previous.photoVersion=p.photoVersion;
    }
    check(photo||Object.keys(changes).length,'Change a detail or choose a new photo first.');
    const id=randomUUID();
    s.run(`INSERT INTO profile_requests(tenant,id,student_id,requester,created_at,proposed,previous,portrait)
      VALUES(?,?,?,?,?,?,?,?)`,t,id,p.id,a.id,now(),JSON.stringify(changes),JSON.stringify(previous),photo);
    log(s,a,'Profile change requested',null,p.id);
    return {id};
  });
}

function open(s,a,id){
  const row=s.one("SELECT * FROM profile_requests WHERE tenant=? AND id=? AND status='pending'",a.tenant,id);
  check(row,'Request already closed or unavailable.',404);
  return row;
}

function reviewData(s,a,row){
  const p=s.one(base+' AND st.id=?',a.tenant,row.student_id);
  const stale=!p||!p.active||p.status!=='active'||p.user_id!==row.requester||
    Object.entries(JSON.parse(row.previous)).some(([key,value])=>p[key]!==value);
  return {profile:p,stale};
}

export function review(s,a,id){
  check(a.role==='owner','Owner access required.',403);
  const row=open(s,a,id);
  const {profile,stale}=reviewData(s,a,row);
  return {profile,stale,request:summary(row)};
}

function apply(s,a,row,confirmation){
  const {profile:p,stale}=reviewData(s,a,row);
  check(!stale,'This profile changed. Decline the request and ask for a new one.',409);
  const {loginEmail,...updates}=JSON.parse(row.proposed);
  const t=a.tenant;
  if(loginEmail){
    check(confirmation===true,'Verify the new sign-in address with the student or guardian.');
    check(!s.one('SELECT 1 FROM users WHERE email=?',loginEmail) &&
      !s.one('SELECT 1 FROM students WHERE tenant=? AND id<>? AND email=?',t,p.id,loginEmail) &&
      !s.one("SELECT 1 FROM admissions WHERE tenant=? AND email=? AND status IN ('pending','correction')",t,loginEmail),
      'This email is already in use. Decline this request and ask for a different address.',409);
    s.run("UPDATE users SET email=? WHERE tenant=? AND id=? AND role='student'",loginEmail,t,p.user_id);
    s.run('DELETE FROM student_resets WHERE tenant=? AND user_id=?',t,p.user_id);
    s.run('DELETE FROM auth_sessions WHERE tenant=? AND user_id=?',t,p.user_id);
  }
  if(Object.keys(updates).length)profile(s,a,p.id,updates);
  if(row.portrait){
    s.run(`INSERT INTO student_photos(tenant,student_id,content,changed_at) VALUES (?,?,?,?)
      ON CONFLICT(tenant,student_id) DO UPDATE SET content=excluded.content,changed_at=excluded.changed_at`,
      t,p.id,row.portrait,now());
  }
}

export function decide(s,a,id,b){
  const status=choice(b.status,['approved','declined','withdrawn'],'decision');
  check(status==='withdrawn'?a.role==='student':a.role==='owner','Not authorised for this decision.',403);
  return s.transaction(()=>{
    const row=open(s,a,id);
    if(status==='withdrawn')check(row.requester===a.id&&row.student_id===own(s,a).id,'Your own requests only.',403);
    const note=status==='withdrawn'?'':str(b.note,'Note',{optional:true,max:300});
    if(status==='approved')apply(s,a,row,b.verified);
    s.run(`UPDATE profile_requests SET status=?,decided_at=?,decided_by=?,note=?,proposed='{}',previous='{}',portrait=NULL
      WHERE tenant=? AND id=?`,status,now(),a.id,note,a.tenant,id);
    log(s,a,'Profile request '+status,null,row.student_id);
    audit(s,a,'updated','student',row.student_id,'Profile request '+status,{request:id});
    return {status};
  });
}
