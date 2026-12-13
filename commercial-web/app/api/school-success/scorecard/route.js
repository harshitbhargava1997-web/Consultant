import {z} from 'zod';
import {withRequest,actor,checkOrigin,failure,assertSchool,schoolTeachers} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {weekLessonRows,publicBase} from '@/lib/school-success/live';
import {mapLive} from '@/lib/school-success/live-mapping';
import {buildLessonRecords} from '@/lib/school-success/lesson-records';
import {loadPlanChanges} from '@/lib/school-success/plan-change-store';
import {feedbackItems} from '@/lib/school-success/leader-home';
import {listVisits} from '@/lib/school-success/classroom-visits-store';
import {schoolScorecard,MAX_DAYS} from '@/lib/school-success/scorecard';
import {isOn,featureOff,featureTable,FEATURE_PREFIX} from '@/lib/school-success/features';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
// Teacher scorecard (owner decision, 13 December 2026; lib/school-success/scorecard.js). Read only: nothing is saved.
//   school  {school, from, to}    → every teacher of the school and the school as a whole
//   schools {schools, from, to}   → one row per school (School Success team: Super Admin, consultants for their schools)
// School leaders (principal, coordinator, school management) read their own school; teachers cannot read scorecards.
// Off for every school until Super Admin switches 'Teacher scorecard' on for it (features.js, 13 December 2026).
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s,'Choose a valid date');
const name=z.string().trim().min(1).max(200);
const dates={from:day,to:day};
const request=z.discriminatedUnion('action',[
 z.object({action:z.literal('school'),school:name,...dates}).strict(),
 z.object({action:z.literal('schools'),schools:z.array(name).min(1).max(40),...dates}).strict()
]).refine(r=>r.from<=r.to,'The start date must be before the end date.')
 .refine(r=>(Date.parse(r.to)-Date.parse(r.from))/86400000<MAX_DAYS,'Choose at most '+MAX_DAYS+' days.');

async function scoreSchool(school,from,to,today){
 const store=configStore(service());
 const [raw,teachers,visits]=await Promise.all([weekLessonRows({school,from,to}),schoolTeachers(school).catch(()=>[]),
  listVisits(store,{school,from,to,viewer:{kind:'team'}})]);
 const plans=await loadPlanChanges(raw.records);
 const {entries}=await mapLive({records:plans.records,reviews:raw.reviews,notes:raw.notes},publicBase());
 const lessons=buildLessonRecords(entries,'0001-01-01','9999-12-31',{scope:'all'});
 return schoolScorecard({lessons,reviewRows:raw.reviews,feedback:feedbackItems(lessons,{from:'0001-01-01',to:'9999-12-31'}),
  visits:visits.filter(v=>v.status==='shared'),teachers,from,to,today});
}
export async function POST(req){
 return withRequest(req,async()=>{
  try{
   checkOrigin(req);
   const a=await actor(req);
   if(a.role!=='admin')throw Error('403:Scorecards are for school leaders and the School Success team.');
   let body;try{body=await req.json();}catch{throw Error('Invalid request');}
   const input=request.parse(body),today=istToday(),to=input.to>today?today:input.to;
   if(input.action==='school'){assertSchool(a,input.school);if(!await isOn(configStore(service()),'scorecard',input.school))throw Error(featureOff('scorecard'));return Response.json(await scoreSchool(input.school,input.from,to,today),{headers});}
   if(a.leader)throw Error('403:Only the School Success team compares schools.');
   const schools=[...new Set(input.schools)];for(const s of schools)assertSchool(a,s);
   const table=featureTable(await configStore(service()).list(FEATURE_PREFIX)),on=schools.filter(s=>table[s]?.scorecard?.enabled);
   const rows=schools.filter(s=>!on.includes(s)).map(school=>({school,off:true}));
   for(let i=0;i<on.length;i+=3){
    const part=await Promise.all(on.slice(i,i+3).map(async school=>{
     try{const s=await scoreSchool(school,input.from,to,today);return {school,...s.school};}
     catch{return {school,error:'Could not be counted. Try again.'};}}));
    rows.push(...part);
   }
   return Response.json({from:input.from,to,schools:rows},{headers});
  }catch(e){return failure(e);}
 });
}
