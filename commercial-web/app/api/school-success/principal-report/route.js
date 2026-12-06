import {withRequest,actor,checkOrigin,failure,assertSchool,database,schoolTeachers} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {weekLessonRows,publicBase} from '@/lib/school-success/live';
import {mapLive} from '@/lib/school-success/live-mapping';
import {buildLessonRecords} from '@/lib/school-success/lesson-records';
import {weekRange} from '@/lib/school-success/day-periods';
import {loadPlanChanges} from '@/lib/school-success/plan-change-store';
import {reviewerName} from '@/lib/school-success/lesson-reviews';
import {reportRequest,reportNumbers,shownRecord} from '@/lib/school-success/principal-report';
import {readReport,reportWeeks,publishReport} from '@/lib/school-success/principal-report-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Weekly principal report (owner decision, 6 December 2026; lib/school-success/principal-report.js).
//   build   {school, week}                  → the week's numbers and saved weekly reviews, and the report if published
//                                              (School Success team only: Super Admin, consultants for their schools)
//   publish {school, week, words, assist?}  → publishes the report; the numbers are counted again here (team only)
//   read    {school, week?}                 → the published report for that week (or the latest) and the list of
//                                              published weeks (team, and the school's principal, coordinators, owners)
async function weekNumbers(school,week){
 const {from,to}=weekRange(week);
 const [raw,teachers]=await Promise.all([weekLessonRows({school,from,to}),schoolTeachers(school).catch(()=>[])]);
 const plans=await loadPlanChanges(raw.records);
 const {entries}=await mapLive({records:plans.records,reviews:raw.reviews,notes:raw.notes},publicBase());
 return reportNumbers(buildLessonRecords(entries,'0001-01-01','9999-12-31',{scope:'all'}),raw.reviews,week,teachers);
}
export async function POST(req){
 return withRequest(req,async()=>{
  try{
   checkOrigin(req);
   const a=await actor(req);
   if(a.role!=='admin')throw Error('403:School Success staff access required');
   const input=reportRequest.parse(await req.json());
   assertSchool(a,input.school);
   const team=!a.leader,superAdmin=Boolean(a.isSuperAdmin&&!a.leader),store=configStore(service());
   if(input.action==='read'){
    const weeks=await reportWeeks(store,input.school),week=input.week?weekRange(input.week).from:weeks[0];
    const report=week?await readReport(store,input.school,week):null;
    return Response.json({weeks,report:shownRecord(report,{superAdmin})},{headers});
   }
   if(!team)throw Error('403:Only the School Success team prepares the weekly report');
   if(input.action==='build'){
    const [numbers,saved]=await Promise.all([weekNumbers(input.school,input.week),readReport(store,input.school,weekRange(input.week).from)]);
    return Response.json({numbers,report:shownRecord(saved,{superAdmin})},{headers});
   }
   const numbers=await weekNumbers(input.school,input.week);
   const record=await publishReport(store,database(),a,{school:input.school,numbers,words:input.words,by:reviewerName(a.name)||'School Success',assist:input.assist});
   return Response.json({report:shownRecord(record,{superAdmin})},{headers});
  }catch(e){return failure(e);}
 });
}
