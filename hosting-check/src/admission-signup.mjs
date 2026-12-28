import {createHash, createHmac, randomBytes} from 'node:crypto';
import {check} from './validation.mjs';

const token = () => randomBytes(32).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('base64url');
const providers = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    exchange: 'https://oauth2.googleapis.com/token',
    profile: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid profile',
  },
  facebook: {
    authorize: 'https://www.facebook.com/v27.0/dialog/oauth',
    exchange: 'https://graph.facebook.com/v27.0/oauth/access_token',
    profile: 'https://graph.facebook.com/v27.0/me?fields=id,name',
    scope: 'public_profile',
  },
};

async function providerProfile(fetcher, provider, client, pending, code) {
  const endpoints = providers[provider];
  const body = new URLSearchParams({
    grant_type:'authorization_code', code, redirect_uri:client.redirect,
    client_id:client.id, client_secret:client.secret,
  });
  if (provider==='google') body.set('code_verifier',pending.verifier);
  async function read(url, options) {
    const response = await fetcher(url, {...options,redirect:'error',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Provider unavailable');
    return response.json();
  }
  const grant = await read(endpoints.exchange,{method:'POST',body,headers:{accept:'application/json'}});
  const access = grant.access_token;
  if (typeof access!=='string' || !access || grant.error) throw new Error('Missing access token');
  const url = new URL(endpoints.profile);
  if (provider==='facebook') {
    url.searchParams.set('appsecret_proof',createHmac('sha256',client.secret).update(access).digest('hex'));
  }
  // Obtain the subject directly from the provider. Never trust a browser-supplied email or ID.
  const user = await read(url,{headers:{authorization:'Bearer '+access}});
  const id = provider==='google' ? user.sub : user.id;
  if (typeof id!=='string' || !id || id.length>255 || user.error) throw new Error('Missing provider subject');
  return {subject:digest(JSON.stringify([pending.tenant,provider,client.id,id])),
    name:typeof user.name==='string' ? user.name.trim().slice(0,150) : ''};
}

export function admissionSignup({origin, secure, env={}, fetcher=fetch}) {
  const clients = new Map();
  if (secure && origin?.startsWith('https://') && new URL(origin).origin===origin) {
    for (const key of Object.keys(providers)) {
      const prefix='VEDZORA_'+key.toUpperCase();
      const id=env[prefix+'_CLIENT_ID']?.trim(), secret=env[prefix+'_CLIENT_SECRET']?.trim();
      if (env[prefix+'_SIGNUP_ENABLED']==='1' && id && secret) {
        clients.set(key,{id,secret,redirect:origin+'/api/public/signup/'+key+'/callback'});
      }
    }
  }
  // Admissions use isolated, short-lived state on this single-replica service.
  // None of these cookies is a VEDZORA portal session.
  const records=new Map();
  const cookieName='__Host-vz_admission';
  function keyOf(req) {
    const value=req.headers.cookie?.split(/;\s*/).find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1);
    return value && digest(value);
  }
  function current(req,tenant,step) {
    const data=records.get(keyOf(req));
    if (data?.tenant===tenant && data.step===step && data.until>Date.now()) return data;
  }
  function remember(req,res,data,seconds) {
    const key=token();
    records.delete(keyOf(req));
    for (const [id,row] of records) if (row.until<=Date.now()) records.delete(id);
    if (data) {
      check(records.size<2000,'Please try again later.',503);
      records.set(digest(key),{...data,until:Date.now()+seconds*1000});
    }
    res.setHeader('Set-Cookie',cookieName+'='+(data?key:'')+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+seconds);
  }
  function clear(req,res) { remember(req,res,null,0); }
  function selection(url) {
    const query=new URLSearchParams();
    for(const k of ['class','subject','board','batch']) {
      const value=url.searchParams.get(k);
      if (value && value.length<=150) query.set(k,value);
    }
    return query.size?'?'+query:'';
  }
  function page(store,tenant,req,url) {
    if (!clients.size) return;
    const data=current(req,tenant,'verified');
    const result={options:[...clients.keys()],query:selection(url),failed:url.searchParams.get('signup')==='retry'};
    if (data) {
      const last=store.one(`SELECT a.stage FROM admission_identities i
        JOIN admissions a ON (a.tenant,a.id)=(i.tenant,i.admission_id)
        WHERE i.tenant=? AND i.provider=? AND i.subject_hash=? ORDER BY i.rowid DESC LIMIT 1`,
        tenant,data.provider,data.subject);
      result.session={provider:data.provider,name:data.name,formId:data.formId,stage:last?.stage};
    }
    return result;
  }
  async function handle(req,res,url,tenant,provider,action) {
    const client=clients.get(provider);
    check(tenant && client,'This sign-up option is unavailable.',404);
    const redirect=location=>{res.writeHead(303,{Location:location,'X-Robots-Tag':'noindex, nofollow'});res.end();};
    if (action==='disconnect' && req.method==='POST') {
      clear(req,res);
      return redirect('/admissions#registration');
    }
    check(req.method==='GET' && ['start','callback'].includes(action),'Not available.',405);
    if (action==='start') {
      check(!req.headers['sec-fetch-site'] || ['same-origin','none'].includes(req.headers['sec-fetch-site']),'Open sign-up from Admissions.',403);
      const state=token(), verifier=token(), target=new URL(providers[provider].authorize);
      target.search=new URLSearchParams({client_id:client.id,redirect_uri:client.redirect,
        response_type:'code',scope:providers[provider].scope,state});
      if (provider==='google') {
        target.searchParams.set('code_challenge_method','S256');
        target.searchParams.set('code_challenge',digest(verifier));
        target.searchParams.set('prompt','select_account');
      }
      const query=selection(url);
      remember(req,res,{step:'pending',provider,state,verifier,tenant,query},600);
      return redirect(target.href);
    }
    const pending=current(req,tenant,'pending');
    const fail='/admissions?signup=retry#registration';
    if (!pending || pending.provider!==provider || url.searchParams.get('state')!==pending.state) return redirect(fail);
    clear(req,res);
    const code=url.searchParams.get('code');
    if (!code || code.length>4096 || url.searchParams.has('error')) return redirect(fail);
    try {
      const profile=await providerProfile(fetcher,provider,client,pending,code);
      remember(req,res,{...profile,tenant,provider,step:'verified',formId:token()},1200);
    } catch {
      // Never include an authorization code, client secret or provider response in a log.
      return redirect(fail);
    }
    return redirect('/admissions'+pending.query+'#registration');
  }
  function application(req,tenant,formId) {
    if (!formId) return;
    const verified=current(req,tenant,'verified');
    check(verified && verified.formId===formId,'Sign-up expired. Reconnect your account or continue with the regular form.',400);
    return {provider:verified.provider,subject:verified.subject};
  }
  return {page,handle,application,clear};
}
