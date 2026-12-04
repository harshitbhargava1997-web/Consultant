import {withRequest,actor,database,checkOrigin,failure} from '@/lib/school-success/server';
import {env} from '@/lib/school-success/environment';
import {teacherLessonRows} from '@/lib/school-success/live';
import {unseal,loadR2Config} from '@/lib/school-success/r2-evidence';
import {assertResumeAccess} from '@/lib/school-success/lesson-workflow';
import {readPlanChanges,changePlan} from '@/lib/school-success/plan-change-store';
import {applyToRecord,planPermissions,readPlanChange} from '@/lib/school-success/plan-changes';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// A teacher edits, cancels or adds a note to her own saved lesson plan (owner decision, 4 December 2026; rules in
// lib/school-success/plan-changes.js). Only the signed-in teacher, through the lesson's resume token.
//   POST {resume, periodId, action:'edit', topic, sections:{key:text}}
//   POST {resume, periodId, action:'cancel', reason, other?}
//   POST {resume, periodId, action:'note', text, id}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await actor(req);
 if(a.role!=='school-teacher')throw Error('403:Only the teacher can change her own lesson plan');
 const body=await req.json();
 const config=await loadR2Config(env,database());
 const grant=await unseal(String(body?.resume||''),config.SUPABASE_GATEWAY_TOKEN);
 assertResumeAccess(grant,a);
 const {rows,reviewed}=await teacherLessonRows({id:grant.id,school:grant.school,teacher:grant.teacher,actorEmail:a.email});
 const row=rows.find(r=>r.lesson_period_id===String(body.periodId||''));
 if(!row)throw Error('This period is no longer in the lesson. Refresh and try again.');
 const changes=await readPlanChanges([row.id]),current=applyToRecord(row,changes[String(row.id)])||row;
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
 const ctx={plannedOn:row.planned_lesson_on,today,reviewed:reviewed.has(String(row.id)),hasEvidence:row.lesson_stage==='evidence_submitted',topic:current.Book||'',reflection:current.lesson_reflection||''};
 const saved=await changePlan(database(),a.email,row.id,body,ctx);
 return Response.json({ok:true,permissions:planPermissions({...ctx,change:readPlanChange(saved)})},{headers});
}catch(e){return failure(e);}});}
