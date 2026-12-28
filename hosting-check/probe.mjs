import {randomBytes,randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync,existsSync,writeFileSync,mkdirSync,chownSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'node:http'
import {openStore} from './src/db.mjs'
import {createInstitute} from './src/seed.mjs'
import {createIdentity} from './src/auth.mjs'
import {copyDatabase} from './src/backup.mjs'
import {createApp} from './server.mjs'
import {createHash} from 'node:crypto'

const env=process.env
const volume=!!env.RAILWAY_VOLUME_MOUNT_PATH
if(env.RAILWAY_SERVICE_ID&&env.RAILWAY_SERVICE_ID!=='a7d5293f-842c-4b54-80c9-218aaf37a8c1')throw Error('Not test service')
if(volume){
 if(env.RAILWAY_SERVICE_ID!=='a7d5293f-842c-4b54-80c9-218aaf37a8c1' || env.RAILWAY_VOLUME_MOUNT_PATH!=='/test-only'||env.RAILWAY_VOLUME_NAME!=='aptilore-test-only')throw Error('Not the approved test mount')
 if(!readFileSync('/proc/self/mountinfo','utf8').split('\n').some(line=>line.split(' ')[4]==='/test-only'))throw Error('Not mounted')
 mkdirSync('/test-only/fixture',{recursive:true,mode:0o700})
 if(process.getuid()===0)chownSync('/test-only/fixture',1000,1000)
}
if(process.getuid?.()===0){process.setgroups([]);process.setgid(1000);process.setuid(1000)}
if(Object.keys(env).some(k=>/^(VEDZORA_|DATABASE_URL|PGPASSWORD|SMTP_|OPENAI_)/.test(k)))throw Error('Unexpected integration')
const dir=mkdtempSync(join(tmpdir(),'fictional-lab-'))
const where=volume?'/test-only/fixture':dir
const file=join(where,'fictional.sqlite')
const created=!existsSync(file)
const seedPath=join(where,'temporary-fixture-secret')
if(created)writeFileSync(seedPath,randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'})
const restored=join(dir,'test-restore.sqlite')
const pass=readFileSync(seedPath,'utf8')
const mail='owner@fictional.example'
const a=openStore(file)
if(created){
const owner=createInstitute(a,{name:'Fictional Owner',email:mail,password:pass})
createIdentity(a,owner.tenant,{name:'Fictional Teacher',email:'teacher@fictional.example',password:pass,role:'faculty'})
a.run("UPDATE institutes SET name='Fictional Classroom', contact='0000000000'")
a.db.exec('CREATE TABLE lab_marker (slot INTEGER PRIMARY KEY CHECK (slot=1), ticket TEXT NOT NULL) STRICT')
}
a.db.close()
const s=openStore(file)
if(s.one('SELECT count(*) AS n FROM users').n!==2)throw Error('Reopen failed')
await copyDatabase(file,restored,{restore:true})
const check=openStore(restored)
if(check.one('SELECT count(*) AS n FROM users').n!==2 ||
   check.one('PRAGMA integrity_check').integrity_check!=='ok' || check.one('PRAGMA foreign_key_check'))throw Error('Invalid restore')
check.db.close()
const boot=randomUUID()
const digest=readFileSync(new URL('./access.sha256',import.meta.url),'utf8').trim()
const accepted=new Set(['GET /api/session','GET /api/dashboard','POST /api/login','POST /api/logout','GET /','GET /courses'])
const handlers=new Map()
const send=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive')
  if(req.url==='/health'&&req.method==='GET')return send(res,200,{ok:true,fictional:true})
  if(createHash('sha256').update(String(req.headers['x-lab-access']||'')).digest('hex')!==digest)return send(res,404,{ok:false})
  const host=req.headers.host||''
  if(!/^[a-z0-9-]{1,63}\.up\.railway\.app$/.test(host)&&host!=='lab.example')return send(res,403,{ok:false})
  if(req.method==='POST'&&req.url==='/fixture'){
    return send(res,200,{mail,pass,boot,node:process.versions.node,migrations:s.one('SELECT count(*) AS n FROM schema_migrations').n,reopen:true,restore:true,volume,created})
  }
  if(req.url==='/marker' && (req.method==='GET'||req.method==='POST')){
    if(req.method==='POST')s.run('INSERT OR IGNORE INTO lab_marker VALUES(1,?)',randomUUID())
    const marker=s.one('SELECT ticket FROM lab_marker WHERE slot=1')?.ticket
    const ids=s.all('SELECT id FROM users ORDER BY id').map(r=>r.id)
    return send(res,200,{boot,created,volume,present:!!marker,stamp:createHash('sha256').update(JSON.stringify({ids,marker})).digest('hex')})
  }
  if(!accepted.has(req.method+' '+req.url))return send(res,404,{ok:false})
  if(!handlers.has(host)){
    if(handlers.size>1)return send(res,403,{ok:false})
    const app=createApp(s,{origin:'https://'+host,secure:true,trustedProxy:true,cookieName:'lab_session'})
    handlers.set(host,app.listeners('request')[0])
  }
  handlers.get(host)(req,res)
})
server.listen(Number(env.PORT||32377),'0.0.0.0',()=>console.log('Fictional test ready. Isolated SQLite reopen and restore passed.'))
setTimeout(()=>process.exit(0),12*60*1000).unref()
