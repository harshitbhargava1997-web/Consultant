// Classroom visits (owner decisions, 7 December 2026). A visit is recorded by the School Success team (Super Admin,
// consultants) or by a school leader (principal, coordinator, owner) for their own school, in the observation
// structure Flow of class → High points → Recommendations → Overall feedback, with the same A/B/C rubric for
// everyone and up to three agreed next steps. A visit starts as a draft; once the observer taps Share, the teacher
// sees it in their Feedback tab and taps "Noted". Everyone at the school (principal, coordinators, owner) and the
// team see shared visits; colleagues never see each other's. Editing after sharing is allowed: every edit keeps the
// earlier version and the teacher is asked to read it again.
// Pure: storage is classroom-visits-store.js, the API is app/api/school-success/classroom-visits. No database
// change (owner chose option A): one School Success setting per month and school. Earlier visits in the old
// observation table stay read-only.
import {z} from 'zod';
import {rubricConfig} from './rubrics.js';

export const RUBRIC=Object.keys(rubricConfig);
export const VISIT_PREFIX='classroomVisits:';
export const LIMITS={text:3000,steps:3,step:300,perMonth:600,rangeDays:400};
export const monthKey=(school,month)=>VISIT_PREFIX+month+':'+JSON.stringify(school);
export const monthPrefix=month=>VISIT_PREFIX+month+':';

const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>!Number.isNaN(Date.parse(d+'T00:00:00Z')),'Choose a valid date.');
const month=z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const text=max=>z.string().trim().max(max);
const school=text(200).min(1,'Choose a school.');
const id=z.string().regex(/^[\w-]{6,40}$/);
const rev=z.number().int().min(0).max(1e6);
export const visitStep=z.object({text:text(LIMITS.step).min(1,'Write each next step, or remove it.'),due:z.union([day,z.literal('')]).default('')}).strict();
export const visitContent=z.object({
 teacher:text(160).min(1,'Choose the teacher you observed.'),
 date:day,
 grade:text(40).default(''),section:text(40).default(''),subject:text(80).default(''),
 topic:text(200).default(''),
 lessonId:text(80).default(''),
 flow:text(LIMITS.text).default(''),
 highPoints:text(LIMITS.text).default(''),
 recommendations:text(LIMITS.text).default(''),
 overall:text(LIMITS.text).default(''),
 // A rubric item left out was not observed in this visit.
 rubrics:z.record(z.enum(RUBRIC),z.enum(['A','B','C'])).default({}),
 steps:z.array(visitStep).max(LIMITS.steps).default([]),
}).strict();
// What the form must have before a visit is shared (a draft may be incomplete).
export function shareProblems(c){
 const out=[];
 if(!c.flow&&!c.highPoints&&!c.recommendations&&!c.overall)out.push('Write at least one of Flow of class, High points, Recommendations or Overall feedback.');
 if(!c.overall)out.push('Write the overall feedback before sharing.');
 return out;
}
export const visitRequest=z.discriminatedUnion('action',[
 z.object({action:z.literal('list'),school:z.union([school,z.literal('')]).default(''),from:day,to:day}).strict(),
 z.object({action:z.literal('save'),school,id:id.optional(),month:month.optional(),rev:rev.optional(),content:visitContent,share:z.boolean().default(false)}).strict(),
 z.object({action:z.literal('share'),school,id,month,rev}).strict(),
 z.object({action:z.literal('mine')}).strict(),
 z.object({action:z.literal('note'),id,month,version:z.number().int().min(1).max(1000)}).strict(),
]).superRefine((v,ctx)=>{
 if(v.action==='list'&&(v.to<v.from||days(v.from,v.to)>LIMITS.rangeDays))ctx.addIssue({code:'custom',message:'Choose dates up to '+LIMITS.rangeDays+' days apart.'});
 if(v.action==='save'&&v.id&&(v.month===undefined||v.rev===undefined))ctx.addIssue({code:'custom',message:'Reload the visit and try again.'});
});

export const days=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
export function monthsBetween(from,to){
 const out=[];let [y,m]=from.slice(0,7).split('-').map(Number);const [ty,tm]=to.slice(0,7).split('-').map(Number);
 while(y<ty||y===ty&&m<=tm){out.push(y+'-'+String(m).padStart(2,'0'));m++;if(m>12){m=1;y++;}}
 return out;
}
export const latest=v=>v.versions[v.versions.length-1];
// The observer's label: "Principal", "Coordinator", "School management" or "School Success".
export function observerOf(a){return {name:String(a.name||'').trim().slice(0,120)||'Observer',role:a.leader?String(a.title||'School leader').slice(0,60):'School Success'};}
// Stable owner of a visit (server only, never sent to the browser).
export const ownerOf=a=>a.userId?'u:'+a.userId:'e:'+String(a.email||'').toLowerCase();

const stale='409:This visit was changed just now (perhaps on another device). It has been loaded again: check it and make your change again.';
export function newVisit({id,school,content,observer,owner,at,share}){
 if(share){const p=shareProblems(content);if(p.length)throw Error(p[0]);}
 return {id,school,teacher:content.teacher,status:share?'shared':'draft',rev:1,createdAt:at,sharedAt:share?at:null,observer,owner,
  versions:[{n:1,at,by:observer.name,content}],noted:[]};
}
// Edits by the observer. A draft is simply replaced; a shared visit keeps every earlier version.
export function editVisit(v,{content,by,at,share,rev}){
 if(v.rev!==rev)throw Error(stale);
 if(v.status==='draft'){
  if(share){const p=shareProblems(content);if(p.length)throw Error(p[0]);}
  return {...v,teacher:content.teacher,rev:v.rev+1,status:share?'shared':'draft',sharedAt:share?at:null,versions:[{n:1,at,by,content}]};
 }
 if(content.teacher!==v.teacher)throw Error('A shared visit stays with the same teacher. Record a new visit for another teacher.');
 const p=shareProblems(content);if(p.length)throw Error(p[0]);
 if(JSON.stringify(content)===JSON.stringify(latest(v).content))return v;
 return {...v,rev:v.rev+1,versions:[...v.versions,{n:latest(v).n+1,at,by,content}].slice(-30)};
}
export function shareVisit(v,{at,rev}){
 if(v.rev!==rev)throw Error(stale);
 if(v.status==='shared')return v;
 const p=shareProblems(latest(v).content);if(p.length)throw Error(p[0]);
 return {...v,rev:v.rev+1,status:'shared',sharedAt:at};
}
// The teacher's "Noted" on the version they read. Saved once per version; a later edit asks them to read again.
export function noteVisit(v,{version,at}){
 if(v.status!=='shared')throw Error('404:This visit was not found.');
 if(version!==latest(v).n)throw Error('409:This visit was updated. Read the new version, then tap Noted.');
 if(v.noted.some(x=>x.n===version))return v;
 return {...v,noted:[...v.noted,{n:version,at}]};
}

// Who sees what. team: Super Admin and consultants (their schools are checked by the route); leader: shared
// visits at their school and their own drafts; teacher: their own shared visits.
export function canSee(v,viewer){
 if(viewer.kind==='team')return true;
 if(viewer.kind==='leader')return v.status==='shared'||v.owner===viewer.owner;
 return v.status==='shared'&&v.school===viewer.school&&v.teacher===viewer.teacher;
}
export const canEdit=(v,viewer)=>viewer.kind!=='teacher'&&(v.owner===viewer.owner||viewer.superAdmin===true);
export function shownVisit(v,month,viewer){
 const last=latest(v),noted=v.noted.find(x=>x.n===last.n);
 const out={id:v.id,month,school:v.school,teacher:v.teacher,status:v.status,createdAt:v.createdAt,sharedAt:v.sharedAt,
  version:last.n,editedAt:v.status==='shared'&&last.n>1?last.at:null,observer:v.observer,content:last.content,
  notedAt:noted?.at||null,notedBefore:!noted&&v.noted.length>0};
 if(viewer.kind==='teacher')return out;
 return {...out,rev:v.rev,mine:v.owner===viewer.owner,canEdit:canEdit(v,viewer)};
}
// Month rows → the visits this viewer may see, in the dates (by visit date), newest first.
export function visibleVisits(rows,{from,to,schools=null,viewer}){
 const out=[],seen=new Set();
 for(const row of rows){
  const value=row?.value||row;if(!value||!Array.isArray(value.visits))continue;
  if(schools&&!schools.includes(value.school))continue;
  for(const v of value.visits){
   const d=latest(v).content.date;
   if(seen.has(v.id)||d<from||d>to||!canSee(v,viewer))continue;
   seen.add(v.id);out.push(shownVisit(v,value.month,viewer));
  }
 }
 return out.sort((a,b)=>b.content.date.localeCompare(a.content.date)||String(b.sharedAt||b.createdAt).localeCompare(String(a.sharedAt||a.createdAt)));
}
// A shared visit as an "observation" entry, so Teacher 360° and School 360° reports (and their PDFs) include it
// when "Classroom observation reports" is on. Drafts never reach reports.
export function observationEntry(v){
 const c=v.content;
 return {kind:'observation',id:'visit-'+v.id,visit:true,school:v.school,teacher:v.teacher,date:c.date,
  grade:[c.grade,c.section].filter(Boolean).join(' '),subject:c.subject,topic:c.topic,rubrics:c.rubrics,
  flow:c.flow,strengths:c.highPoints,improvements:c.recommendations,overall:c.overall,
  actions:c.steps.map(s=>s.text+(s.due?' (by '+s.due+')':'')).join('\n'),followup:c.steps.map(s=>s.due).filter(Boolean).sort()[0]||'',
  observer:v.observer.name+' · '+v.observer.role,version:v.version,readOnly:true};
}
export const classLabel=c=>[[c.grade,c.section&&c.section!=='Not Applicable'?c.section:''].filter(Boolean).join(' '),c.subject].filter(Boolean).join(' · ');
// How many shared visits the teacher has not noted yet (their Feedback badge).
export const unnotedCount=list=>(list||[]).filter(v=>!v.notedAt).length;
