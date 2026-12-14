import {z} from 'zod';
import {withRequest,actor,database,checkOrigin,failure} from '@/lib/school-success/server';
import {service,checked} from '@/lib/school-success/database';
import {moduleSchools} from '@/lib/school-success/module-schools';
import {readGrants,saveGrant,managedRole,roleOf,statusOf,schoolLeaders,createLeaderSignIn,resetLeaderPassword} from '@/lib/school-success/leader-accounts';
import {leaderArchiveKey,readLeaderArchive} from '@/lib/school-success/leaders';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// School leaders (principals and coordinators) and admissions counsellors (School Growth 360° only) managed by Super Admin from School Success → Schools & teachers.
// Adding a leader creates a new mobile-number sign-in (a number that already has an account is refused) and grants
// School leader access to that school. A starting password must be replaced at first sign-in (Vision's existing
// first-login screen). Accounts created here are marked so that only they can have their password reset here.
const text=z.string().trim();
const body=z.discriminatedUnion('action',[
 z.object({action:z.literal('list'),school:text.min(1).max(1000)}),
 z.object({action:z.literal('add'),school:text.min(1).max(1000),name:text.min(2).max(160),title:z.enum(['Principal','Coordinator','School management','Admissions counsellor']),mobile:text.min(10).max(20),password:z.string().min(6).max(128)}),
 z.object({action:z.literal('reset'),school:text.min(1).max(1000),userId:z.string().uuid(),password:z.string().min(6).max(128)}),
 z.object({action:z.literal('remove'),school:text.min(1).max(1000),userId:z.string().uuid()}),
 // restore: a sign-in removed from this school (here or by the school in People) gets this school back.
 z.object({action:z.literal('restore'),school:text.min(1).max(1000),userId:z.string().uuid()})
]);
async function grantRows(){return checked(service().from('success_config').select('key,value').like('key','moduleAccess:%'));}
async function archiveOf(school){const row=await checked(service().from('success_config').select('value').eq('key',leaderArchiveKey(school)).maybeSingle());return row?.value??null;}
async function handlePOST(req){
 try{
  checkOrigin(req);
  const a=await actor(req);
  if(!a.isSuperAdmin)throw Error('403:Only Super Admin can manage school leaders');
  let input;try{input=body.parse(await req.json());}catch(e){throw Error(e?.issues?.[0]?.message?'Check the name, role, mobile number and starting password (at least 6 characters).':'Invalid request');}
  if(!(await moduleSchools()).includes(input.school))throw Error('Choose a school from the School Success directory');
  const auth=service().auth.admin,all=readGrants(await grantRows());
  if(input.action==='list'){
   const leaders=(await schoolLeaders(auth,all,input.school)).map(({schools,...l})=>l);
   // Removed from this school (by Super Admin or the school) and not back since: Super Admin can restore them.
   const removed=[];
   for(const r of readLeaderArchive(await archiveOf(input.school))){
    if(leaders.some(l=>l.userId===r.userId))continue;
    const {data}=await auth.getUserById(r.userId);const u=data?.user;if(!u)continue;
    removed.push({userId:r.userId,name:u.user_metadata?.full_name||'',title:r.title,removedAt:r.at});
   }
   return Response.json({school:input.school,leaders,removed},{headers});
  }
  if(input.action==='add'){
   const {user,role}=await createLeaderSignIn(auth,all,input);
   const created=true,g=all.get(user.id),schools=[...new Set([...(g?.enabled&&g.role===role?g.schools:[]),input.school])];
   try{await saveGrant(database(),{userId:user.id,enabled:true,schools,role,title:input.title},a,role==='counsellor'?'grant-admissions-counsellor':'grant-school-leader');}
   catch(e){if(created)await auth.deleteUser(user.id);throw e;}
   return Response.json({ok:true,created,status:statusOf(user)},{headers});
  }
  if(input.action==='restore'){
   const value=await archiveOf(input.school),r=readLeaderArchive(value).find(i=>i.userId===input.userId);
   if(!r)throw Error('404:This sign-in was not removed from this school.');
   const {data}=await auth.getUserById(input.userId);if(!data?.user)throw Error('404:This sign-in no longer exists.');
   const g=all.get(input.userId),role=roleOf(r.title);
   if(g?.enabled&&g.role!==role)throw Error('409:This sign-in now has another role in School Success. Add them again with a new mobile number, or change their access in User management.');
   const schools=[...new Set([...(g?.enabled?g.schools:[]),input.school])];
   await saveGrant(database(),{userId:input.userId,enabled:true,schools,role,title:g?.enabled?g.title:r.title},a,'restore-school-leader',{school:input.school,value,op:'restore'});
   return Response.json({ok:true},{headers});
  }
  const g=all.get(input.userId);
  if(!managedRole(g)||!g.schools.includes(input.school))throw Error('403:Choose a school leader or counsellor of this school');
  if(input.action==='reset'){
   await resetLeaderPassword(auth,input.userId,input.password);
   await saveGrant(database(),g,a,'reset-school-leader-password');
   return Response.json({ok:true},{headers});
  }
  // remove: this school only; the sign-in itself is kept (it may be used elsewhere) and listed as removed for restore.
  const schools=g.schools.filter(s=>s!==input.school);
  await saveGrant(database(),{...g,enabled:schools.length>0,schools},a,'revoke-school-leader',{school:input.school,value:await archiveOf(input.school),op:'archive',title:g.title||(g.role==='counsellor'?'Admissions counsellor':'Coordinator')});
  return Response.json({ok:true},{headers});
 }catch(e){return failure(e);}
}
export async function POST(req){return withRequest(req,()=>handlePOST(req));}
