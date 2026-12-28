import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {createHash} from 'node:crypto';
import {openStore} from '../src/db.mjs';
import {createInstitute} from '../src/seed.mjs';
import {saveBrand} from '../src/core.mjs';
import {createApp} from '../server.mjs';

const origin='https://fictional-school.example';
const signupEnv={
  VEDZORA_GOOGLE_SIGNUP_ENABLED:'1',VEDZORA_GOOGLE_CLIENT_ID:'test-google',VEDZORA_GOOGLE_CLIENT_SECRET:'test-only-secret',
  VEDZORA_FACEBOOK_SIGNUP_ENABLED:'1',VEDZORA_FACEBOOK_CLIENT_ID:'test-facebook',VEDZORA_FACEBOOK_CLIENT_SECRET:'test-only-secret',
};
const applicant={name:'Fictional applicant',gender:'Female',schoolName:'Fictional school',guardian:'Fictional parent',
  guardianPhone:'0000001234',classId:'vi',boardId:'cbse',subjectId:'science',consent:true};
async function setup(t,env={},signupFetch=async()=>{throw Error('No provider connection expected')}) {
  const store=openStore(':memory:');
  const owner=createInstitute(store,{name:'Fictional educator',email:'owner@example.test',password:'OnlyForSyntheticTests!'});
  const app=createApp(store,{origin,secure:true,signupEnv:env,signupFetch});
  await new Promise(ok=>app.listen(0,'127.0.0.1',ok));
  t.after(async()=>{app.closeAllConnections();await new Promise(ok=>app.close(ok));store.db.close()});
  function send(path,cookie='',body) {
    return new Promise((resolve,reject)=>{
      const req=request({host:'127.0.0.1',port:app.address().port,path,method:body?'POST':'GET',
        headers:{Host:new URL(origin).host,Origin:origin,Cookie:cookie,'Content-Type':'application/json'}},res=>{
        let text='';
        res.on('data',chunk=>text+=chunk);
        res.on('end',()=>resolve({status:res.statusCode,text,location:res.headers.location,
          cookie:res.headers['set-cookie']?.[0]?.split(';')[0],headers:res.headers}));
      });
      req.on('error',reject);
      req.end(body?JSON.stringify(body):undefined);
    });
  }
  return {store,owner,send};
}

test('Privacy and removal instructions are public before activation and linked before social sign-up',async t=>{
  const {send}=await setup(t);
  const home=(await send('/')).text;
  const map=(await send('/sitemap.xml')).text;
  for(const [path,heading] of [['/admissions/privacy','Admissions privacy'],['/admissions/data-deletion','Remove your sign-up data']]){
    const page=await send(path);
    assert.equal(page.status,200);
    assert.ok(home.includes('href="'+path+'"'));
    assert.ok(map.includes(origin+path));
    assert.ok(page.text.includes('<h1>'+heading+'</h1>'));
    assert.ok(page.text.includes('href="/contact#enquiry-form"'));
    assert.doesNotMatch(page.text,/class="signup-choice|id="application-form"/);
    assert.equal(page.cookie,undefined);
  }
  assert.match((await send('/contact')).text,/id="enquiry-form".*General enquiry/s);
  const application=(await (await setup(t,signupEnv)).send('/admissions')).text;
  assert.match(application,/href="\/admissions\/privacy".*class="signup-choice/s);
});

test('Only owners can publish official links. Blank fields stay hidden and the phone is absent from both homepage positions',async t=>{
  const {store,owner,send}=await setup(t);
  const before=(await send('/')).text;
  assert.doesNotMatch(before,/class="academy-social"/);
  const input={name:'Example',tagline:'Learn together',timezone:'Asia/Kolkata',accent:'#112233',sessionStart:4,contact:'0000000042',
    facebookUrl:'https://www.facebook.com/example',instagramUrl:'https://www.instagram.com/example/',
    whatsappUrl:'https://whatsapp.com/channel/fictional',youtubeUrl:'https://youtube.com/@example'};
  assert.throws(()=>saveBrand(store,{...owner,role:'student'},input),/Owner access/);
  for(const facebookUrl of ['http://facebook.com/example','https://facebook.com.fake.test/page','javascript:alert(1)','https://facebook.com@evil.test/page','https://facebook.com/l.php?u=https://example.org']){
    assert.throws(()=>saveBrand(store,owner,{...input,facebookUrl}),/Facebook/);
  }
  saveBrand(store,owner,input);
  const home=(await send('/')).text;
  assert.doesNotMatch(home.match(/class="contact-options"[^]*?<\/div>/)[0],/tel:|0000000042/);
  assert.doesNotMatch(home.split('<footer')[1],/tel:|0000000042/);
  assert.match(home,/class="welcome-support"[^]*?tel:\+910000000042/);
  assert.match((await send('/contact')).text,/tel:\+910000000042/);
  assert.equal(home.match(/class="social-link"/g).length,8);
  assert.match(home,/instagram.com\/example\/".+?rel="noopener noreferrer"/);
  saveBrand(store,owner,{...input,whatsappUrl:''});
  assert.doesNotMatch((await send('/')).text,/whatsapp.com/);
});

test('Social sign-up is opt-in, requires complete credentials and never blocks a regular admission',async t=>{
  const {send}=await setup(t,{...signupEnv,VEDZORA_GOOGLE_SIGNUP_ENABLED:'0',VEDZORA_FACEBOOK_CLIENT_SECRET:''});
  assert.doesNotMatch((await send('/admissions')).text,/signup-choice/);
  for(const key of ['facebook','google']) assert.equal((await send('/api/public/signup/'+key+'/start')).status,404);
  assert.equal((await send('/api/public/applications','',{...applicant,signup:'forged'})).status,400);
  assert.equal((await send('/api/public/applications','',applicant)).status,202);
});

for(const provider of ['google','facebook'])test(provider+' sign-up verifies one-time state, preserves approval and limits status to the same identity',async t=>{
  const requests=[];let subject='example-123';
  const {store,owner,send}=await setup(t,signupEnv,async (url,opts)=>{
    requests.push({url:new URL(url),opts});
    return Response.json(opts.method==='POST'?{access_token:'test-provider-token'}:
      {name:'Test <Applicant>',sub:subject,id:subject});
  });
  const base='/api/public/signup/'+provider;
  async function connect() {
    const start=await send(base+'/start?class=VI&subject=science&next=invalid');
    assert.equal(start.status,303);
    const auth=new URL(start.location),state=auth.searchParams.get('state');
    assert.ok(state);
    assert.equal(auth.searchParams.get('redirect_uri'),origin+base+'/callback');
    assert.ok(!auth.href.includes('test-only-secret'));
    const callback=base+'/callback?state='+state+'&code=example-code';
    const n=requests.length;
    assert.match((await send(callback)).location,/retry/);
    assert.match((await send(base+'/callback?state=wrong&code=no',start.cookie)).location,/retry/);
    assert.equal(requests.length,n);
    const result=await send(callback,start.cookie);
    assert.equal(result.location,'/admissions?class=VI&subject=science#registration');
    assert.match(result.headers['set-cookie'][0],/Secure; HttpOnly; SameSite=Lax/);
    assert.match((await send(callback,start.cookie)).location,/retry/);
    assert.equal(requests.length,n+2);
    const [grant,profile]=requests.slice(-2);
    assert.equal(grant.opts.body.get('client_id'),'test-'+provider);
    assert.equal(grant.opts.body.get('redirect_uri'),origin+base+'/callback');
    assert.equal(grant.opts.redirect,'error');
    assert.equal(profile.opts.headers.authorization,'Bearer test-provider-token');
    if(provider==='google')assert.equal(createHash('sha256').update(grant.opts.body.get('code_verifier')).digest('base64url'),auth.searchParams.get('code_challenge'));
    else assert.ok(profile.url.searchParams.has('appsecret_proof'));
    return result.cookie;
  }
  const cookie=await connect();
  const page=(await send('/admissions',cookie)).text;
  assert.match(page,/Test &lt;Applicant&gt;/);
  assert.doesNotMatch(page,/test-provider-token|test-only-secret|example-123/);
  const signup=page.match(/name="signup" value="([^"]+)"/)[1];
  assert.equal((await send('/api/public/applications',cookie,{...applicant,signup,consent:false})).status,400);
  const receipt=await send('/api/public/applications',cookie,{...applicant,signup,role:'owner',status:'approved'});
  assert.equal(receipt.status,202);
  assert.ok(JSON.parse(receipt.text).reference);
  assert.equal(store.one('SELECT status FROM admissions WHERE tenant=?',owner.tenant).status,'pending');
  assert.equal(store.one('SELECT count(*) n FROM users WHERE tenant=?',owner.tenant).n,1);
  assert.equal((await send('/api/public/applications',cookie,{...applicant,signup})).status,400);
  const returning=await connect();
  assert.match((await send('/admissions',returning)).text,/Latest application status/);
  assert.equal(JSON.parse((await send('/api/session',returning)).text).user,null);
  await send(base+'/disconnect',returning,{});
  assert.doesNotMatch((await send('/admissions',returning)).text,/Latest application status/);
  subject='different-person';
  assert.doesNotMatch((await send('/admissions',await connect())).text,/Latest application status/);
});
