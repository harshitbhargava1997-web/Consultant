// School leader and admissions counsellor sign-ins (mobile number + password), shared by Super Admin's screen
// (/api/school-success/school-leaders) and People › Principals and coordinators (/api/school-success/people).
// Server only. The sign-in service (auth admin), settings rows and the compat database are passed in.
// Adding creates a new mobile sign-in with a starting password that must be replaced at first sign-in; a number that
// already has an account is refused (owner decision, 24 November 2026). Accounts created here are marked
// school_success_leader, and only they can have their password reset here.
import {moduleGrantSchema} from './module-access.js';
import {normalizePhone,mobileLoginEmail} from '../auth.js';
import {leaderArchiveKey,applyLeaderArchive} from './leaders.js';

export const roleOf=title=>title==='Admissions counsellor'?'counsellor':'leader';
export const managedRole=g=>Boolean(g?.enabled&&(g.role==='leader'||g.role==='counsellor'));
const digits=p=>String(p||'').replace(/\D/g,'');
export const statusOf=u=>u?.app_metadata?.must_change_password?'Waiting for first sign-in':'Active';

// rows: success_config rows whose key starts with moduleAccess: → Map userId → grant.
export function readGrants(rows){
 return new Map((rows||[]).map(r=>{try{const g=moduleGrantSchema.parse(JSON.parse(r.value));return [g.userId,g];}catch{return null;}}).filter(Boolean));
}
const upsert='INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value';
// Saves the grant and the audit line together; archive (optional) updates the school's removed list in the same batch.
export async function saveGrant(db,grant,a,action,archive){
 const key='moduleAccess:'+grant.userId,now=new Date().toISOString();
 const stmts=[db.prepare(upsert).bind(key,JSON.stringify({...moduleGrantSchema.parse(grant),updatedAt:now,updatedBy:a.userId}))];
 if(archive)stmts.push(db.prepare(upsert).bind(leaderArchiveKey(archive.school),JSON.stringify(applyLeaderArchive(archive.value,{...archive,userId:grant.userId,at:now}))));
 stmts.push(db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,key,now));
 await db.batch(stmts);
}
export async function userByPhone(auth,phone){
 const want=digits(phone);
 for(let page=1;;page++){
  const {data,error}=await auth.listUsers({page,perPage:1000});
  if(error)throw Error('503:Could not check existing accounts');
  const alias=mobileLoginEmail(phone),hit=data.users.find(u=>u.phone&&digits(u.phone)===want||u.email===alias);
  if(hit||data.users.length<1000)return hit||null;
 }
}
// Mobile sign-in without SMS: the account also carries an internal sign-in address made from its mobile number.
// Added to accounts that have none, so older leader accounts sign in too. Accounts with a real email keep it.
export async function ensureMobileLogin(auth,u){
 if(!u?.phone||u.email)return u;
 const email=mobileLoginEmail(u.phone);if(!email)return u;
 const {data,error}=await auth.updateUserById(u.id,{email,email_confirm:true});
 if(error)throw Error('409:Could not enable mobile sign-in for this account.');
 return data?.user||{...u,email};
}
// The school's leaders and counsellors as shown in lists. Mobile in full (+91…) for Super Admin; People masks it.
export async function schoolLeaders(auth,grants,school){
 const out=[];
 for(const g of grants.values()){
  if(!managedRole(g)||!g.schools.includes(school))continue;
  const {data}=await auth.getUserById(g.userId);let u=data?.user;
  if(u?.app_metadata?.school_success_leader)u=await ensureMobileLogin(auth,u);
  out.push({userId:g.userId,name:u?.user_metadata?.full_name||'',mobile:u?.phone?'+'+digits(u.phone):'',email:u?.email&&!u.email.endsWith('@mobile.schoolsuccess.in')?u.email:'',title:g.title||'',status:u?statusOf(u):'Account missing',managed:Boolean(u?.app_metadata?.school_success_leader),schools:[...g.schools]});
 }
 return out.sort((x,y)=>(x.title+x.name).localeCompare(y.title+y.name));
}
// A new mobile sign-in. Refuses a number that already has an account; removedHere says it was removed from this
// school (Super Admin can restore it).
export async function createLeaderSignIn(auth,grants,{school,name,title,mobile,password}){
 const phone=normalizePhone(mobile);
 if(!phone)throw Error('Enter a valid 10-digit mobile number');
 const existing=await userByPhone(auth,phone);
 if(existing){
  const g=grants.get(existing.id);
  if(managedRole(g)&&g.schools.includes(school))throw Error('409:This mobile number is already '+(g.role==='counsellor'?'an admissions counsellor':'a school leader')+' for '+school+'. Use Reset password in the list if they cannot sign in.');
  throw Error('409:This mobile number is already registered. Please change the details and use a different mobile number. If this person was removed from your school, ask School Success to restore them.');
 }
 const made=await auth.createUser({phone,phone_confirm:true,email:mobileLoginEmail(phone),email_confirm:true,password,user_metadata:{full_name:name},app_metadata:{must_change_password:true,school_success_leader:true}});
 if(made.error)throw Error(/already|registered|exists/i.test(made.error.message||'')?'409:This mobile number is already registered. Please change the details and use a different mobile number.':/password/i.test(made.error.message||'')?'The sign-in service rejected this starting password. Use at least 6 characters.':'409:Could not create the sign-in for this mobile number.');
 return {user:made.data.user,role:roleOf(title)};
}
// Back to a starting password, to be replaced at the next sign-in. Only sign-ins created by School Success.
export async function resetLeaderPassword(auth,userId,password){
 const {data}=await auth.getUserById(userId);const u=data?.user;
 if(!u?.app_metadata?.school_success_leader)throw Error('403:This sign-in was not created here. Reset its password where it was created.');
 await ensureMobileLogin(auth,u);
 const {error}=await auth.updateUserById(u.id,{password,app_metadata:{...u.app_metadata,must_change_password:true}});
 if(error)throw Error(/password/i.test(error.message||'')?'The sign-in service rejected this starting password. Try a longer one.':'503:Password could not be reset');
}
