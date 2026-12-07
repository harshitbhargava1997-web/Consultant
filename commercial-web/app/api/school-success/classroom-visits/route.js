import {withRequest,actor,checkOrigin,failure,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {visitRequest,observerOf,ownerOf,shownVisit,monthsBetween} from '@/lib/school-success/classroom-visits';
import {listVisits,createVisit,changeVisit,shareSavedVisit,noteSavedVisit} from '@/lib/school-success/classroom-visits-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
// Classroom visits (owner decisions, 7 December 2026; lib/school-success/classroom-visits.js).
//   list  {school?, from, to}                         → visits in the dates (by visit date). Team: every visit at
//                                                       their schools, drafts included; leaders: shared visits at
//                                                       their school and their own drafts.
//   save  {school, id?, month?, rev?, content, share} → a new visit, or the observer's edit (compare on rev)
//   share {school, id, month, rev}                    → the teacher sees it in Feedback from now on
//   mine  {}                                          → a signed-in teacher's own shared visits (last 12 months)
//   note  {id, month, version}                        → the teacher's "Noted" on the version they read
// Recorded by the School Success team for their schools and by school leaders for their own school. Only the
// observer (or Super Admin) edits a visit. Sign-in details never leave the server.
async function handle(req){
 try{
  checkOrigin(req);
  const a=await actor(req);
  let body;try{body=await req.json();}catch{throw Error('Invalid request');}
  const input=visitRequest.parse(body),store=configStore(service());
  if(input.action==='mine'||input.action==='note'){
   if(a.role!=='school-teacher'||!a.name||!a.school)throw Error('403:Choose your name and enter your PIN first.');
   if(input.action==='note'){const notedAt=await noteSavedVisit(store,{school:a.school,teacher:a.name,id:input.id,month:input.month,version:input.version});return Response.json({notedAt},{headers});}
   const to=istToday(),from=monthsBetween(addDays(to,-365),to)[0]+'-01';
   return Response.json({visits:await listVisits(store,{school:a.school,from,to,viewer:{kind:'teacher',school:a.school,teacher:a.name}})},{headers});
  }
  if(a.role!=='admin')throw Error('403:School Success access required');
  const viewer={kind:a.leader?'leader':'team',owner:ownerOf(a),superAdmin:Boolean(a.isSuperAdmin)};
  const mayEdit=v=>v.owner===viewer.owner||viewer.superAdmin;
  if(input.action==='list'){
   if(input.school)assertSchool(a,input.school);
   return Response.json({visits:await listVisits(store,{school:input.school,schools:a.allowedSchools||null,from:input.from,to:input.to,viewer})},{headers});
  }
  assertSchool(a,input.school);
  let saved;
  if(input.action==='share')saved=await shareSavedVisit(store,database(),a,{...input,mayEdit});
  else if(input.id)saved=await changeVisit(store,database(),a,{school:input.school,id:input.id,month:input.month,rev:input.rev,content:input.content,share:input.share,mayEdit});
  else saved=await createVisit(store,database(),a,{school:input.school,content:input.content,share:input.share,observer:observerOf(a),owner:ownerOf(a)});
  return Response.json({visit:shownVisit(saved.visit,saved.month,viewer)},{headers});
 }catch(e){
  if(e?.name==='ZodError')return failure(Error(e.issues?.[0]?.message||'Please check the visit.'));
  return failure(e);
 }
}
export async function POST(req){return withRequest(req,()=>handle(req));}
