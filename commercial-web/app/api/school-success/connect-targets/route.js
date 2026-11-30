import {withRequest,actor,failure,checkOrigin,assertConsultant,database} from '@/lib/school-success/server';
import {saveSettings,savePlan} from '@/lib/school-success/connect-store';
import {moduleSchools} from '@/lib/school-success/module-schools';
import {schoolWeek} from '@/lib/school-success/crm';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Connect targets (owner decision, 30 November 2026). Reading is part of GET /api/school-success/my-day.
//   {action:'settings', minimum, special:[{school,minimum,until}]} → Super Admin only
//   {action:'plan', week, schools:{school:n}}                     → a consultant's own plan for this week, never
//                                                                    below a school's minimum, their schools only
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await actor(req);
 if(a.role!=='admin')throw Error('403:School Success staff access required');
 assertConsultant(a);
 const {action,...body}=await req.json();
 if(action==='settings')return Response.json(await saveSettings(a,body,await moduleSchools(),database()),{headers});
 if(action==='plan'){const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});return Response.json(await savePlan(a,body,{today,week:schoolWeek(today).from},database()),{headers});}
 throw Error('Choose settings or plan');
}catch(e){return failure(e);}});}
