import {withRequest,actor,failure,checkOrigin,assertConsultant,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {readSchoolCrm,changeSchoolCrm} from '@/lib/school-success/school-crm-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// One page per school in the School CRM (owner decision, 30 November 2026): the school's WhatsApp group link and
// notes. Consultants (their schools) and Super Admin only; school leaders do not use the CRM.
//   GET  ?school=…                                   → {whatsapp, notes}
//   POST {school, action:'setGroup'|'removeGroup'|'addNote'|'pinNote'|'archiveNote', …}
async function staff(req){const a=await actor(req);if(a.role!=='admin')throw Error('403:School Success staff access required');assertConsultant(a);return a;}
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await staff(req),school=new URL(req.url).searchParams.get('school')||'';
 assertSchool(a,school);
 return Response.json(await readSchoolCrm(configStore(service()),school),{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await staff(req),{school,...change}=await req.json();
 if(typeof school!=='string'||school.length>1000)throw Error('Choose a school');
 assertSchool(a,school);
 return Response.json(await changeSchoolCrm(configStore(service()),database(),a,school,change),{headers});
}catch(e){return failure(e);}});}
