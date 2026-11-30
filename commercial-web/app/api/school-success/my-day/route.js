import {withRequest,actor,failure,assertConsultant,database} from '@/lib/school-success/server';
import {service,checked} from '@/lib/school-success/database';
import {moduleGrantSchema,grantSchools} from '@/lib/school-success/module-access';
import {weekPlanners} from '@/lib/school-success/live';
import {schoolWeek} from '@/lib/school-success/crm';
import {readTargets} from '@/lib/school-success/connect-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// "My day" on the Overview (owner decision, 30 November 2026). Consultants and Super Admin only:
//   planners    → who planned at least one lesson this week (Monday to Sunday), within the caller's schools
//   consultants → Super Admin only: each consultant's name and schools, for the Consultant filter and cards
//   targets     → Connect targets: the minimum, special schools, and this week's call plans for the caller's schools
//                 (Super Admin: every plan; consultant: their own plan, and the plans for their schools only)
// The CRM rows themselves come from the portal read the page already has.
async function consultants(){
 const grants=(await checked(service().from('success_config').select('value').like('key','moduleAccess:%'))).map(r=>{try{return moduleGrantSchema.parse(JSON.parse(r.value));}catch{return null;}}).filter(g=>g&&g.enabled&&g.role==='consultant');
 const people=await Promise.all(grants.map(async g=>{
  const {data,error}=await service().auth.admin.getUserById(g.userId);
  if(error||!data?.user)return null;
  const u=data.user;
  return {userId:g.userId,name:u.user_metadata?.full_name||u.email||u.phone||'Consultant',schools:grantSchools(g)};
 }));
 return people.filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await actor(req);
 if(a.role!=='admin')throw Error('403:School Success staff access required');
 assertConsultant(a);
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),week=schoolWeek(today);
 const [planners,people,targets]=await Promise.all([
  a.allowedSchools&&!a.allowedSchools.length?[]:weekPlanners(a,week.from,week.to),
  a.isSuperAdmin?consultants():null,
  readTargets(a,week.from,database())
 ]);
 return Response.json({week,planners,targets,...(people?{consultants:people}:{})},{headers});
}catch(e){return failure(e);}});}
