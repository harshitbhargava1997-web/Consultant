import {withRequest,sessionIdentity,actor,database,checkOrigin,failure} from '@/lib/school-success/server';
import {service,checked} from '@/lib/school-success/database';
import {moduleGrantSchema,readModuleGrant} from '@/lib/school-success/module-access';
import {moduleSchools} from '@/lib/school-success/module-schools';
import {loadArchives,removedSchools} from '@/lib/school-success/directory';
import {validPassword} from '@/lib/password-policy';

// Consultant logins (owner decision, 30 November 2026). Super Admin creates a consultant's sign-in (name, email,
// initial password) together with their School Success access, with no Vision literacy school membership, so the two
// programmes stay separate. The consultant must set their own password at first sign-in. Super Admin can set a new
// initial password for a consultant. Passwords are never stored by School Success, returned or logged.
const audit=(db,a,action,record,now)=>db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,record,now);
async function createConsultantLogin(a,body){
 const name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase();
 if(name.length<2||name.length>160)throw Error('Enter the consultant\'s full name.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error('Enter a valid email address.');
 if(!validPassword(body.password))throw Error('Use an initial password with 6 to 128 characters.');
 const schools=new Set(await moduleSchools()),allocated=[...new Set((Array.isArray(body.schools)?body.schools:[]).map(String))];
 if(allocated.some(s=>!schools.has(s)))throw Error('Choose schools from the School Success directory');
 const made=await service().auth.admin.createUser({email,email_confirm:true,password:body.password,user_metadata:{full_name:name},app_metadata:{must_change_password:true}});
 if(made.error||!made.data?.user)throw Error('409:Could not create this login. An account with this email may already exist: use Add consultant and choose it.');
 const userId=made.data.user.id,now=new Date().toISOString(),key='moduleAccess:'+userId;
 try{
  const grant=moduleGrantSchema.parse({userId,enabled:true,schools:allocated,role:'consultant',canAddSchools:body.canAddSchools!==false,added:[]});
  const db=database();
  await db.batch([
   db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify({...grant,updatedAt:now,updatedBy:a.userId})),
   audit(db,a,'create-consultant-login',key,now),audit(db,a,'grant-module-access',key,now)
  ]);
 }catch(e){await service().auth.admin.deleteUser(userId).catch(()=>{});throw e;}
 return {ok:true,userId};
}
async function resetConsultantPassword(a,body){
 const userId=String(body.userId||'');
 if(!validPassword(body.password))throw Error('Use an initial password with 6 to 128 characters.');
 // Only accounts that are School Success consultants, and never a platform Super Admin.
 const saved=await checked(service().from('success_config').select('value').eq('key','moduleAccess:'+userId).maybeSingle());
 let grant=null;try{grant=saved?moduleGrantSchema.parse(JSON.parse(saved.value)):null;}catch{}
 if(!grant||grant.role!=='consultant')throw Error('403:Only a School Success consultant\'s password can be reset here.');
 const admin=await checked(service().from('literacy_platform_admins').select('user_id').eq('user_id',userId).maybeSingle());
 if(admin)throw Error('403:Super Admin passwords cannot be reset here.');
 const {data,error}=await service().auth.admin.getUserById(userId);
 if(error||!data?.user)throw Error('Choose an existing consultant account');
 const upd=await service().auth.admin.updateUserById(userId,{password:body.password,app_metadata:{...(data.user.app_metadata||{}),must_change_password:true}});
 if(upd.error)throw Error('Could not set the new password. Please try again.');
 const db=database(),now=new Date().toISOString();await audit(db,a,'reset-consultant-password','moduleAccess:'+userId,now).run();
 return {ok:true};
}

export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(req){return withRequest(req,async()=>{try{
 const {user,isSuperAdmin}=await sessionIdentity(req),db=service();
 const saved=isSuperAdmin?null:await checked(db.from('success_config').select('value').eq('key','moduleAccess:'+user.id).maybeSingle());
 const grant=readModuleGrant(saved?.value,user.id);
 if(new URL(req.url).searchParams.get('manage')!=='1')return Response.json({allowed:isSuperAdmin||Boolean(grant),isSuperAdmin},{headers});
 if(!isSuperAdmin)throw Error('403:Super Admin access required');
 const users=[];
 for(let page=1;;page++){
  const {data,error}=await db.auth.admin.listUsers({page,perPage:1000});
  if(error)throw Error('503:Could not load user accounts');
  users.push(...data.users.filter(u=>u.email_confirmed_at||u.phone_confirmed_at).map(u=>({id:u.id,label:u.email||u.phone||u.id,name:u.user_metadata?.full_name||''})));
  if(data.users.length<1000)break;
 }
 const assignments=(await checked(db.from('success_config').select('value').like('key','moduleAccess:%'))).map(r=>{try{return moduleGrantSchema.parse(JSON.parse(r.value));}catch{return null;}}).filter(Boolean);
 // Removed schools (30 November 2026) are not offered for new allocations; existing allocations are kept as they are.
 const [all,archives]=await Promise.all([moduleSchools(),loadArchives(database())]),removed=removedSchools(archives);
 return Response.json({users,assignments,schools:all.filter(s=>!removed.has(s))},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);const a=await actor(req);if(!a.isSuperAdmin)throw Error('403:Super Admin access required');
 const body=await req.json();
 if(body?.action==='createLogin')return Response.json(await createConsultantLogin(a,body),{headers});
 if(body?.action==='resetPassword')return Response.json(await resetConsultantPassword(a,body),{headers});
 // A consultant's own schools (added or imported) are kept unless Super Admin removes them here; Super Admin never adds
 // to that list (allocated schools go in "schools"). "Can add new schools" stays as it was when not sent.
 const prev=await checked(service().from('success_config').select('value').eq('key','moduleAccess:'+String(body?.userId||'')).maybeSingle());
 let before=null;try{before=prev?moduleGrantSchema.parse(JSON.parse(prev.value)):null;}catch{}
 const keepAdded=(before?.added||[]).filter(x=>!Array.isArray(body?.added)||body.added.some(y=>y&&y.school===x.school));
 const grant=moduleGrantSchema.parse({...body,added:keepAdded,canAddSchools:typeof body?.canAddSchools==='boolean'?body.canAddSchools:before?before.canAddSchools:true});
 const {data,error}=await service().auth.admin.getUserById(grant.userId);
 if(error||!data.user||!(data.user.email_confirmed_at||data.user.phone_confirmed_at))throw Error('Choose an existing confirmed user account');
 const schools=new Set(await moduleSchools());
 if(grant.enabled&&grant.schools.some(s=>!schools.has(s)))throw Error('Choose schools from the School Success directory');
 const removed=(before?.added||[]).filter(x=>!grant.added.some(y=>y.school===x.school));
 const db=database(),key='moduleAccess:'+grant.userId,now=new Date().toISOString();
 await db.batch([
  db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify({...grant,updatedAt:now,updatedBy:a.userId})),
  db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,grant.enabled?'grant-module-access':'revoke-module-access',key,now),
  ...removed.map(x=>db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,'consultant-school-removed',key+'|'+x.school,now))
 ]);
 return Response.json({ok:true},{headers});
}catch(e){return failure(e);}});}
