import {withRequest,actor,failure,checkOrigin,assertConsultant,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {studentsKey,readStudents,classSummary} from '@/lib/school-success/students';
import {changeStudents} from '@/lib/school-success/people-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Students in User Management (owner decision, 30 November 2026), for the Library pilot. Consultants (their schools)
// and Super Admin. Only roll number, first name and class are kept; children are archived, never deleted. Names are
// never written to the audit log (only the action and the school's settings key).
//   GET  ?school=…                                               → {students, classes}
//   POST {school, action:'import', rows:[{line,roll,name,cls}]}  → adds new children, updates changed names
//   POST {school, action:'add'|'edit', id?, roll, name, cls}
//   POST {school, action:'archive'|'restore', ids:[…]}
async function staff(req){const a=await actor(req);if(a.role!=='admin')throw Error('403:School Success staff access required');assertConsultant(a);return a;}
const schoolOf=v=>{if(typeof v!=='string'||!v.trim()||v.length>1000)throw Error('Choose a school');return v;};
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await staff(req),school=schoolOf(new URL(req.url).searchParams.get('school')||'');
 assertSchool(a,school);
 const saved=await configStore(service()).get(studentsKey(school)),record=readStudents(saved?.value);
 return Response.json({...record,classes:classSummary(record)},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await staff(req),body=await req.json(),school=schoolOf(body?.school);
 assertSchool(a,school);
 // People (14 December 2026): the same save as the leaders' People screen, so "Last changed" and a renamed child's
 // parents stay right. The audit line holds the action and the settings key only.
 const db=service(),out=await changeStudents({db,cfg:configStore(db),school,input:body,by:'School Success team',newId:()=>crypto.randomUUID(),
  audit:(action,record,now)=>database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,record,now).run()});
 return Response.json({students:out.students,classes:out.classes,summary:out.summary},{headers});
}catch(e){return failure(e);}});}
