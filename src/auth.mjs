import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { check, choice, email, str } from './validation.mjs';

export const roles = ['owner', 'administrator', 'faculty', 'student', 'parent', 'accountant', 'receptionist'];
export const portalRoles = {owner:['owner'], administrator:['administrator','accountant','receptionist'], teacher:['faculty'], student:['student'], parent:['parent']};
export const sessionSeconds = 60 * 60 * 8;

function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}

const dummyHash = passwordHash(randomBytes(24).toString('hex'));
const digest = token => createHash('sha256').update(token).digest('hex');

export function studentPasswordHash(password) {
  check(typeof password==='string'&&password.length>=6&&password.length<=20&&
    /[A-Z]/.test(password)&&/[a-z]/.test(password)&&/[0-9]/.test(password)&&/[^A-Za-z0-9\s]/.test(password)&&!(/[\s\p{Cc}\p{Cf}]/u.test(password)),
    'Use 6–20 characters with uppercase and lowercase letters, a number and a symbol, without spaces.');
  const plain=password.toLowerCase().replaceAll('@','a').replaceAll('0','o').replaceAll('3','e').replaceAll(String.fromCharCode(36),'s').replaceAll('4','a');
  check(!/(password|passw[o0]rd|qwerty|letmein|welcome|abc123|123456|admin123|student123|changeme|iloveyou)/.test(plain+' '+password.toLowerCase())
    && !/(.)\1{3}|^(.{1,6})\2+$/i.test(password),'Choose a less predictable student password.');
  return passwordHash(password);
}

export function newPasswordHash(password) {
  check(typeof password === 'string' && password.length >= 12 && password.length <= 128, 'Use a password between 12 and 128 characters.');
  return passwordHash(password);
}

// Invoked only from the private hosting environment. No public recovery endpoint.
export function recoverOwner(store, tenant, address, password, requestId) {
  check(/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId), 'Use a new UUID for an owner recovery request.');
  return store.transaction(() => {
    if (store.one("SELECT 1 FROM audit WHERE tenant=? AND action='recovered' AND entity='owner-access' AND entity_id=?",tenant,requestId)) return;
    const owner = store.one("SELECT id FROM users WHERE tenant=? AND email=? AND role='owner' AND active=1",tenant,email(address));
    check(owner,'Recovery requires the email of the existing active owner.');
    store.run('UPDATE users SET password=? WHERE tenant=? AND id=?',newPasswordHash(password),tenant,owner.id);
    store.run('DELETE FROM auth_sessions WHERE tenant=? AND user_id=?',tenant,owner.id);
    store.run('INSERT INTO audit(tenant,actor_id,action,entity,entity_id,message,detail,created_at) VALUES (?,?,?,?,?,?,?,?)',
      tenant,owner.id,'recovered','owner-access',requestId,'Owner access recovered by hosting administrator','{}',new Date().toISOString());
  });
}

export function createIdentity(store, tenant, input) {
  const id = randomUUID();
  const name = str(input.name, 'Full name');
  const address = email(input.email);
  const role = choice(input.role, roles, 'Role');
  const hash = role==='student'?studentPasswordHash(input.password):newPasswordHash(input.password);
  check(!store.one('SELECT id FROM users WHERE email=?', address), 'This email already has an account.', 409);
  store.transaction(() => {
    store.run('INSERT INTO users(tenant,id,name,email,password,role) VALUES (?,?,?,?,?,?)', tenant, id, name, address, hash, role==='administrator'?'receptionist':role);
    if (role==='administrator') store.run('INSERT INTO admin_grants VALUES (?,?)',tenant,id);
  });
  return { tenant, id, name, email: address, role };
}

export function authenticate(store, input) {
  let address;
  if(input.portal==='student' && typeof input.email==='string' && /^AP-\d{4}-\d+$/i.test(input.email.trim())){
    const links=store.all("SELECT u.email FROM students s JOIN users u ON (s.tenant,s.user_id)=(u.tenant,u.id) WHERE s.number=? AND u.role='student' LIMIT 2",input.email.trim().toUpperCase());
    address=links.length===1?links[0].email:'';
  }else address=email(input.email);
  const secret = input.password;
  check(typeof secret === 'string' && secret.length > 0 && secret.length <= 128, 'Invalid email or password.', 401);
  const user = store.one('SELECT tenant,id,name,email,role,password FROM portal_users WHERE email=? AND active=1', address);
  const hash = user?.password ?? dummyHash;
  const valid = timingSafeEqual(Buffer.from(hash), Buffer.from(passwordHash(secret, hash.split(':')[0])));
  check(user && valid, 'Invalid email or password.', 401);
  if(input.portal) check(Object.hasOwn(portalRoles,input.portal) && portalRoles[input.portal].includes(user.role),'Use the sign-in portal for your account role.',403);
  const token = randomBytes(32).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  store.transaction(() => {
    store.run('DELETE FROM auth_sessions WHERE expires<=?', now);
    if(user.role==='student')store.run("INSERT INTO registration_history(tenant,actor,student,event,created_at) SELECT tenant,user_id,id,'Student signed in',? FROM students WHERE tenant=? AND user_id=?",new Date().toISOString(),user.tenant,user.id);
    store.run('INSERT INTO auth_sessions VALUES (?,?,?,?)', digest(token), user.tenant, user.id, now + sessionSeconds);
  });
  return token;
}

export function getUser(store, token) {
  if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) return undefined;
  return store.one(`SELECT u.tenant,u.id,u.name,u.email,u.role FROM auth_sessions s
    JOIN portal_users u ON (u.tenant,u.id)=(s.tenant,s.user_id)
    WHERE s.token_hash=? AND s.expires>? AND u.active=1`, digest(token), Math.floor(Date.now() / 1000));
}

export function logout(store, token) {
  if (token) store.run('DELETE FROM auth_sessions WHERE token_hash=?', digest(token));
}

export function changeAccess(store,actor,id,active) {
  check(actor.role==='owner','Owner access is required.',403);
  check(typeof active==='boolean','Choose an account state.');
  return store.transaction(()=>{
    const user=store.one('SELECT name,role FROM users WHERE tenant=? AND id=?',actor.tenant,id);
    check(user,'Account not found.',404);
    check(user.role!=='owner','The owner account must remain active.',409);
    if(user.role==='student')store.run('INSERT INTO registration_history(tenant,actor,student,event,created_at) SELECT tenant,?,id,?,? FROM students WHERE tenant=? AND user_id=?',actor.id,active?'Account reactivated':'Account suspended',new Date().toISOString(),actor.tenant,id);
    store.run('UPDATE users SET active=? WHERE tenant=? AND id=?',Number(active),actor.tenant,id);
    if(!active)store.run('DELETE FROM student_resets WHERE tenant=? AND user_id=?',actor.tenant,id);
    if(!active) store.run('DELETE FROM auth_sessions WHERE tenant=? AND user_id=?',actor.tenant,id);
    store.run('INSERT INTO audit(tenant,actor_id,action,entity,entity_id,message,detail,created_at) VALUES (?,?,?,?,?,?,?,?)',
      actor.tenant,actor.id,active?'enabled':'disabled','account',id,user.name+(active?' enabled':' disabled'),'{}',new Date().toISOString());
    return {active};
  });
}

export function changeStudentPassword(store,actor,input){
  check(actor.role==='student','Student access required.',403);
  const current=input.current;
  check(typeof current==='string'&&current.length<=128,'Enter your current password.');
  return store.transaction(()=>{
    const {tenant:t,id}=actor;
    const row=store.one(`SELECT u.password,s.id FROM users u JOIN students s ON (u.tenant,u.id)=(s.tenant,s.user_id)
      WHERE u.tenant=? AND u.id=? AND u.role='student' AND u.active=1 AND s.status='active'`,t,id);
    check(row&&timingSafeEqual(Buffer.from(row.password),Buffer.from(passwordHash(current,row.password.split(':')[0]))),'Check your current password.',403);
    check(input.password!==current,'Choose a different password.');
    store.run('UPDATE users SET password=? WHERE tenant=? AND id=?',studentPasswordHash(input.password),t,id);
    store.run('DELETE FROM auth_sessions WHERE tenant=? AND user_id=?',t,id);
    store.run('DELETE FROM student_resets WHERE tenant=? AND user_id=?',t,id);
    store.run("INSERT INTO registration_history(tenant,actor,student,event,created_at) VALUES(?,?,?,'Password changed',?)",t,id,row.id,new Date().toISOString());
    return {ok:true};
  });
}
