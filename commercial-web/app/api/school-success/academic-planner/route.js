import {withRequest,actor,checkOrigin,failure,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {reviewerName} from '@/lib/school-success/lesson-reviews';
import {plannerRequest,currentSession,shownPlanner,overviewRow} from '@/lib/school-success/academic-planner';
import {plannerSessions,readPlanner,createPlanner,savePlanner,publishPlanner,plannerSummaries} from '@/lib/school-success/academic-planner-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
// Academic planner (owner decision, 7 December 2026; lib/school-success/academic-planner.js).
//   read     {school, start?}                      → sessions, and the chosen (or current) session's draft and
//                                                    published planner. Editors only.
//   create   {school, session, suggestions}        → starts a session, filled with suggested Indian holidays,
//                                                    festivals, observance days and vacations
//   save     {school, start, revision, session, items} → saves the draft (compare-and-set on revision)
//   publish  {school, start, revision}             → teachers see the draft from now on
//   calendar {}                                    → a signed-in teacher's school calendar: what was last
//                                                    published for the current session
//   overview {}                                    → every school's published planner status, for the team
//                                                    (Super Admin: all schools; others: their schools)
// Editors: the school's principal, coordinators and owner (school leaders) and the School Success team for its
// schools. Teachers only read what was published. Saved by name only; sign-ins never leave the server.
async function handle(req){
 try{
  checkOrigin(req);
  const a=await actor(req);
  let body;try{body=await req.json();}catch{throw Error('Invalid request');}
  const input=plannerRequest.parse(body),store=configStore(service());
  if(input.action==='calendar'){
   if(a.role!=='school-teacher'||!a.name||!a.school)throw Error('403:Choose your name and enter your PIN first.');
   const s=currentSession(await plannerSessions(store,a.school),istToday());
   const saved=s?await readPlanner(store,a.school,s.start):null;
   return Response.json({planner:saved?.record?.published?shownPlanner(saved.record,{editor:false}):null},{headers});
  }
  if(a.role!=='admin')throw Error('403:School Success access required');
  if(input.action==='overview'){
   const rows=(await plannerSummaries(store)).filter(r=>r.value?.school&&(!a.allowedSchools||a.allowedSchools.includes(r.value.school)));
   return Response.json({schools:rows.map(r=>overviewRow(r.value.school,r.value,istToday())).sort((x,y)=>x.school.localeCompare(y.school))},{headers});
  }
  assertSchool(a,input.school);
  const by=reviewerName(a.name)||(a.leader?a.title||'School leader':'School Success');
  const answer=(saved,sessions)=>Response.json({sessions,planner:saved?shownPlanner(saved.record,{editor:true}):null,revision:saved?.revision??null},{headers});
  if(input.action==='read'){
   const sessions=await plannerSessions(store,input.school),s=input.start?{start:input.start}:currentSession(sessions,istToday());
   return answer(s?await readPlanner(store,input.school,s.start):null,sessions);
  }
  if(input.action==='create'){const saved=await createPlanner(store,database(),a,{school:input.school,session:input.session,by,suggest:input.suggestions});return answer(saved,await plannerSessions(store,input.school));}
  if(input.action==='save'){const saved=await savePlanner(store,database(),a,{...input,by});return answer(saved,await plannerSessions(store,input.school));}
  const saved=await publishPlanner(store,database(),a,{...input,by});
  return answer(saved,await plannerSessions(store,input.school));
 }catch(e){
  if(e?.name==='ZodError')return failure(Error(e.issues?.[0]?.message||'Please check the planner entries.'));
  return failure(e);
 }
}
export async function POST(req){return withRequest(req,()=>handle(req));}
