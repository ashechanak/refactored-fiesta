import {randomUUID} from 'node:crypto';
import {audit} from './core.mjs';
import {check,str,choice,email,whole,date} from './validation.mjs';

export const kinds=['Academy','Educators','Knowledge Vault','Open Classroom','Wall of Excellence','Voices of VEDZORA','Innovation Showcase','Curiosity of the Day','Bulletin','Curiosity Journal','Future Horizons','Life at VEDZORA','FAQ','Policy','Scholarships'];
const templates=[
 ['hero','Beyond Textbooks. Beyond Boundaries.','Discover a new dimension of learning where curiosity meets knowledge, imagination meets science, and education becomes a lifelong journey.','Discover. Understand. Evolve.'],
 ['overview','Academy overview','An education built around curiosity.','VEDZORA Academy is a modern educational initiative built on the belief that learning should go beyond textbooks, examinations and memorisation.'],
 ['about','The VEDZORA Story','Ancient Wisdom. Modern Education. Limitless Possibilities.','VEDZORA Academy is a modern educational initiative built on the belief that learning should go beyond textbooks, examinations and memorisation.\n\nOur purpose is to nurture curiosity, strengthen conceptual understanding and empower students to become independent thinkers, confident learners and responsible individuals.\n\nInspired by the timeless wisdom of Indian knowledge traditions and the possibilities of modern science and technology, VEDZORA Academy seeks to bring together meaningful education, innovative teaching methodologies and personalised academic guidance.\n\nWe believe that education is not simply about finding the right answers. It is about learning to ask the right questions.\n\nAt VEDZORA, every lesson is an opportunity to discover, every challenge is an opportunity to grow, and every student is an individual with limitless potential.'],
 ['founder','The Mind Behind VEDZORA','Founder and Academic Director · Physics and Computer education','Education should not merely prepare students for examinations. It should prepare them to understand the world.\n\nMy vision for VEDZORA Academy is to create an environment where students are encouraged to question, explore, experiment and discover.\n\nI believe that even the most complex concepts can become fascinating when taught with clarity, imagination and purpose.\n\nThrough VEDZORA Academy, I aspire to make learning an experience that inspires curiosity, develops confidence and creates independent thinkers.'],
 ['meaning','The Dawn of Knowledge','VED — Knowledge and Wisdom · ZORA — Dawn and New Beginnings','VEDZORA is a modern coined name. Its two parts express the academy’s intended symbolism: the pursuit of wisdom and the possibilities of a new dawn.'],
 ['vision','Vision, mission and core values','To create a generation of curious, knowledgeable, creative and independent thinkers capable of shaping a better future.','Our mission is to make education meaningful, engaging, accessible and conceptually strong through innovative teaching, personalised mentorship and modern technology.'],
 ['advantage','The VEDZORA Advantage','Tools for understanding and independent practice','Explore board-specific syllabuses and interactive lessons. Enrolled students can access their assignments and examinations; linked parents can review their child’s attendance and results.'],
 ['methodology','The VEDZORA Way','Discover → Question → Understand → Apply → Practise → Master → Innovate','Discover a pattern in a swinging pendulum.\nQuestion what changes its period.\nUnderstand how length and gravity enter the model.\nApply the model to predict a new period.\nPractise with a different length.\nMaster the idea by explaining the limits of the model.\nInnovate by designing an investigation of your own.'],
 ['courses-faq','Where can I see the syllabus for my board?','Courses','Open Find your class, select a class and board, then choose Syllabus on a subject card.'],
 ['payments-faq','Where can my family find its fee records?','Fees','Sign in to the family portal and select the linked child to review available fee information. Contact the academy about a charge or payment.'],
 ['learning-faq','How do the interactive lessons work?','Learning methodology','Choose a studio or open the Discovery Lab. Adjust a control, make a prediction and compare the displayed result with the explanation.'],
 ['assessments-faq','Where are assigned examinations?','Assessments','Sign in to the student portal and open Learning. Check the time limit before starting an examination for your batch.'],
 ['materials-faq','Where do I find my study materials?','Study materials','In the student portal, open Learning. Materials appear when your educator publishes them for your batch. Use Bookmark to save a reference.'],
 ['family-faq','How do I review my child’s progress?','Parent portal','Open Parent login and choose the linked child. Use Learning to review assignments and results, and Classroom notes to exchange academic feedback.'],
 ['help-faq','How do I get help with sign-in?','Technical support','Open Contact and send the academy an enquiry. Include your portal type. Keep passwords out of the message.'],
 ['online-faq','How do I confirm whether a class is online?','Online classes','Contact the admissions office with the class and subject you are considering. The office can confirm the delivery mode and timetable.'],
 ['how-to-apply','How do I apply?','Admissions','Choose Student registration, select your class, board and subject, supply the required family and school details, and submit. The academy reviews applications before enrolment.']
];
export const defaults=templates.map(([slug,title,summary,body],i)=>({slug,title,summary,body,kind:(slug==='how-to-apply'||slug.endsWith('-faq'))?'FAQ':'Academy',position:(i+1)*10,visible:1,revision:0}));
export function library(s,tenant,desk=false){
 const rows=s.all(`SELECT slug,title,summary,body,kind,position,visible,revision,publish_at,extras FROM (
 SELECT *,row_number() OVER (PARTITION BY slug ORDER BY revision DESC) AS n FROM website_revisions WHERE tenant=? ${desk?'':'AND publish_at<=?'}
 ) WHERE n=1`,tenant,...(desk?[]:[new Date().toISOString()]));
 const bySlug=new Map(defaults.map(p=>[p.slug,p]));for(const p of rows)bySlug.set(p.slug,{...p,extras:JSON.parse(p.extras)});
 return [...bySlug.values()].filter(p=>desk||p.visible).sort((a,b)=>a.position-b.position||a.title.localeCompare(b.title));
}
function editor(a){check(['owner','administrator'].includes(a.role),'Editorial access required.',403);}
export function savePage(s,a,b){
 editor(a); const slug=str(b.slug,'Page address',{max:70});check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),'Use lower-case letters, digits and hyphens in the address.');
 const title=str(b.title,'Title'),summary=str(b.summary,'Summary',{max:400,optional:true}),body=str(b.body,'Page text',{max:24000});
 const kind=choice(b.kind,kinds,'Section'),position=whole(b.position,'Display order',0,9999);
 const mode=choice(b.mode,['draft','publish','schedule'],'Publication action'),now=new Date().toISOString();
 let at=mode==='draft'?null:now;
 if(mode==='schedule'){const d=new Date(b.publishAt);check(Number.isFinite(+d)&&d>Date.now(),'Choose a future publication time.');at=d.toISOString();}
 const extras={inMenu:b.inMenu!==false,onHome:b.onHome!==false};
 for(const key of ['selection','eligibility','navLabel','fullName','designation','qualifications','experience','specialisations','biography','philosophy','journey','achievements','certifications','interests','parents','availability','courses','alt','author','tags','className','subject','seo','officeHours'])if(b[key])extras[key]=str(b[key],key,{max:2400});
 if(b.eventDate)extras.eventDate=date(b.eventDate,'Event or achievement date');
 if(b.deadline)extras.deadline=date(b.deadline,'Scholarship deadline');
 for(const lang of ['hi','bn']){for(const [part,limit] of [['Title',150],['Summary',400],['Body',24000]]){const key=lang+part;if(b[key])extras[key]=str(b[key],key,{max:limit});}check(!!extras[lang+'Title']===!!extras[lang+'Body'],'Supply a title and text for each translation.');}
 for(const key of ['source','video','social'])if(b[key]){let u;try{u=new URL(b[key]);}catch{}check(u?.protocol==='https:'&&!u.username&&!u.password,'Enter a valid HTTPS link.');extras[key]=u.href;}
 for(const key of ['image','signature'])if(b[key]){check(s.one('SELECT 1 FROM editorial_images WHERE tenant=? AND id=?',a.tenant,b[key]),'Choose an image from this academy.');extras[key]=b[key];}
 if(at && b.visible && extras.image)check(extras.alt,'Describe the image for readers.');
 if(at && b.visible && (extras.image||extras.signature))check(b.consent===true,'Confirm consent for the image.');
 if(at && b.visible && ['Wall of Excellence','Voices of VEDZORA','Innovation Showcase','Life at VEDZORA','Educators'].includes(kind))check(b.consent===true,'Confirm permission for public publication.');
 return s.transaction(()=>{const latest=s.one('SELECT MAX(revision) AS n FROM website_revisions WHERE tenant=? AND slug=?',a.tenant,slug).n||0;
 check(Number(b.revision)===latest,'This page changed. Reopen the editor before saving.',409);
 s.run('INSERT INTO website_revisions(tenant,slug,revision,kind,title,summary,body,position,visible,publish_at,created_at,actor_id,extras) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',a.tenant,slug,latest+1,kind,title,summary,body,position,b.visible?1:0,at,now,a.id,JSON.stringify(extras));
 audit(s,a,mode,'website',slug,title,{revision:latest+1,consent:b.consent===true});return {revision:latest+1};});
}
export function history(s,a,slug){editor(a);return s.all('SELECT revision,title,summary,body,kind,position,visible,publish_at,extras FROM website_revisions WHERE tenant=? AND slug=? ORDER BY revision DESC LIMIT 50',a.tenant,slug);}
export const purposes=['General enquiry','Admissions','Request a callback','Book a demonstration'];
export function enquire(s,tenant,b) {
  check(!b.website && b.consent===true,'Confirm your contact permission.');
  const purpose=choice(b.purpose,purposes,'Purpose');
  const demo=purpose==='Book a demonstration';
  const callback=purpose==='Request a callback';
  const visit=b.visit===true;
  check(!visit||demo||callback,'Choose a demo or callback.');
  const phone=str(b.phone,'Phone',{optional:!demo&&!callback,max:25});
  if(phone)check(/^\+?[0-9 ()-]+$/.test(phone)&&/^\d{7,15}$/.test(phone.replace(/\D/g,'')),'Enter a valid callback number.');
  const name=str(b.name,'Name'), address=email(b.email,visit);
  let message=str(b.message,'Message',{max:visit?400:1800,optional:visit});
  if(visit&&demo) {
    const grade=s.one("SELECT name FROM catalogue WHERE tenant=? AND kind='class' AND id=?",tenant,str(b.grade,'Class'));
    check(grade,'Choose an available class.');
    const subject=str(b.subject,'Subject',{max:100});
    message=grade.name+' · '+subject+(message?' · Preferred time: '+message:'');
  } else if(visit&&!message)message='Please call about admissions.';
  const id=b.requestId??randomUUID();
  check(typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id),'Invalid enquiry reference.');
  const result=s.run('INSERT INTO website_enquiries(tenant,id,name,email,purpose,message,created_at,phone) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(tenant,id) DO NOTHING',
    tenant,id,name,address,purpose,message,new Date().toISOString(),phone);
  if(!result.changes) {
    const same=s.one('SELECT 1 FROM website_enquiries WHERE tenant=? AND id=? AND name=? AND email=? AND purpose=? AND message=? AND phone=?',
      tenant,id,name,address,purpose,message,phone);
    check(same,'Request already received. Refresh to start another.',409);
  }
  return {received:true};
}
