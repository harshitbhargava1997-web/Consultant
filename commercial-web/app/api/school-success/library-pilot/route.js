import {withRequest,actor,failure,checkOrigin,assertConsultant,assertSchool,schoolTeachers,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {moduleSchools} from '@/lib/school-success/module-schools';
import {PILOT_KEY,readPilot,applyPilotChange} from '@/lib/school-success/library-pilot';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Library pilot switch (owner decision, 30 November 2026). Super Admin turns the pilot on or off per school, for every
// teacher or chosen teachers. Consultants can read the switch for their own schools.
//   GET                → Super Admin: {pilot, schools}; consultant: {pilot} (their schools only)
//   GET ?school=…      → {school, teachers} active teachers of the school (Super Admin)
//   POST {school, on, teachers:'all'|[names]} → Super Admin only
async function staff(req){const a=await actor(req);if(a.role!=='admin')throw Error('403:School Success staff access required');assertConsultant(a);return a;}
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await staff(req),school=new URL(req.url).searchParams.get('school');
 if(school!==null){if(!a.isSuperAdmin)throw Error('403:Only Super Admin manages the Library pilot');assertSchool(a,school);return Response.json({school,teachers:await schoolTeachers(school)},{headers});}
 const saved=await configStore(service()).get(PILOT_KEY),pilot=readPilot(saved?.value);
 if(a.isSuperAdmin)return Response.json({pilot,schools:await moduleSchools()},{headers});
 const own=new Set(a.allowedSchools||[]);
 return Response.json({pilot:{schools:Object.fromEntries(Object.entries(pilot.schools).filter(([s])=>own.has(s)))}},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await staff(req),body=await req.json();
 if(!a.isSuperAdmin)throw Error('403:Only Super Admin turns the Library pilot on or off');
 const known=await moduleSchools(),school=typeof body?.school==='string'?body.school.trim():'';
 const teachersOf=known.includes(school)?await schoolTeachers(school):[];
 const store=configStore(service());
 for(let i=0;i<3;i++){
  const saved=await store.get(PILOT_KEY),now=new Date().toISOString();
  const {pilot,changed,audit}=applyPilotChange(saved?.value,body,{known,teachersOf,actor:a,now});
  if(changed){
   if(!await store.put(PILOT_KEY,pilot,saved?saved.revision:null))continue;
   await database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,audit,PILOT_KEY+':'+school,now).run();
  }
  return Response.json({pilot,changed},{headers});
 }
 throw Error('409:Someone else changed the Library pilot just now. Try again.');
}catch(e){return failure(e);}});}
