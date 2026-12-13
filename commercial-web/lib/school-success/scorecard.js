// Teacher scorecard (owner decision, 13 December 2026; docs/school-success-parent-connect.md, "The scorecard").
// Five areas counted from records the portal already keeps; nobody types in a rating and no score is stored.
//   Planning        lessons planned ahead of or on their day (the weekly report's timing rule)
//   Evidence        lessons before today with classroom evidence
//   Teaching quality weekly and period review levels and shared classroom-visit rubric marks: A 100, B 70, C 40
//   Parent connect  not built yet (needs the parent connect tables); shown as "Coming next", left out of the overall
//   Responsiveness  reviews and shared visits marked Noted within 7 days (follow-ups join with parent connect)
// An area with fewer than 3 items shows "Not enough data" and is left out; its weight is spread over the others.
// Pure functions: no network, no database.
import {planningOf} from './weekly-review.js';

export const AREAS=[['planning','Planning'],['evidence','Evidence'],['quality','Teaching quality'],['parent','Parent connect'],['responsiveness','Responsiveness']];
export const DEFAULT_WEIGHTS={planning:20,evidence:25,quality:25,parent:20,responsiveness:10};
export const LEVEL_POINTS={A:100,B:70,C:40};
export const MIN_ITEMS=3,NOTED_DAYS=7,MAX_DAYS=100;
const PENDING=new Set(['parent']);

const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const dayOf=iso=>{const t=Date.parse(iso);return Number.isFinite(t)?new Date(t+330*60000).toISOString().slice(0,10):'';};
const plus=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const counted=l=>l.periodType!=='substitute';
const hasEvidence=l=>Boolean(l.activities?.length||l.writing?.length||l.remedial?.length||l.portfolio?.length);
const pct=(n,d)=>d?Math.round(n/d*100):0;

export const colourOf=score=>score==null?'none':score>=75?'green':score>=50?'amber':'red';
export const colourLabel={green:'On track',amber:'Watch',red:'Needs support',none:'Not enough data'};

// One area from a numerator and denominator (or a list of points), with the words shown under it.
function area(key,{n,d,points,detail}){
 if(PENDING.has(key))return {key,score:null,items:0,pending:true,detail:'Coming next: needs parent connect'};
 const items=points?points.length:d;
 if(items<MIN_ITEMS)return {key,score:null,items,detail:items?'Not enough data ('+items+')':'No data yet'};
 const score=points?Math.round(points.reduce((a,b)=>a+b,0)/points.length):pct(n,d);
 return {key,score,items,detail};
}
// Weighted average of the areas that have a score; null when none has.
export function overallOf(areas,weights=DEFAULT_WEIGHTS){
 let sum=0,total=0;
 for(const a of Object.values(areas)){const w=Number(weights[a.key])||0;if(a.score==null||w<=0)continue;sum+=a.score*w;total+=w;}
 return total?Math.round(sum/total):null;
}
export function reasonOf(areas,overall){
 if(overall==null)return 'Not enough data yet';
 const under=n=>AREAS.filter(([k])=>areas[k]?.score!=null&&areas[k].score<n).map(([,l])=>l.toLowerCase());
 const low=under(50),watch=under(75);
 return low.length?'Low: '+low.join(', '):watch.length?'Watch: '+watch.join(', '):'On track';
}

// The latest version of every review row (edits share a root; a weekly review shares one review_id over its periods).
function latestReviews(rows){
 const best=new Map();
 for(const r of rows||[]){const key=r.root||r.review_id||'';if(!key)continue;const seen=best.get(key);if(!seen||String(r.updated_at)>String(seen.updated_at))best.set(key,r);}
 return [...best.values()];
}
const levelsOf=r=>{const v=r.weekly?r.weekly.review:r.review;return [v?.planning?.level,v?.execution?.level].filter(l=>LEVEL_POINTS[l]);};

// Raw counts per teacher. lessons: lesson records (buildLessonRecords, scope 'all') planned in the dates;
// reviewRows: their review rows; feedback: feedbackItems() for the dates; visits: shared visits in the dates.
function tallies({lessons=[],reviewRows=[],feedback=[],visits=[],teachers=[],from,to,today}){
 const inRange=lessons.filter(l=>l.plannedDate>=from&&l.plannedDate<=to);
 const names=[...new Set([...teachers,...inRange.map(l=>l.teacher)].map(clean))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
 const t=new Map(names.map(n=>[n,{teacher:n,lessons:0,onTime:0,timed:0,due:0,withEvidence:0,points:[],feedbackDue:0,notedInTime:0}]));
 const teacherOfRecord=new Map(inRange.map(l=>[String(l.recordId),clean(l.teacher)]));
 for(const l of inRange){
  const row=t.get(clean(l.teacher));if(!row||!counted(l))continue;
  row.lessons++;
  const timing=planningOf(l).timing;if(timing){row.timed++;if(timing!=='late')row.onTime++;}
  if(l.plannedDate<today){row.due++;if(hasEvidence(l))row.withEvidence++;}
 }
 for(const r of latestReviews(reviewRows)){
  // Reviews of the lessons planned in the dates, whenever they were given.
  const row=t.get(teacherOfRecord.get(String(r.record_id)));if(!row)continue;
  for(const l of levelsOf(r))row.points.push(LEVEL_POINTS[l]);
 }
 const limit=plus(today,-NOTED_DAYS);
 const noted=(row,given,notedAt)=>{const g=dayOf(given);if(!g)return;const n=notedAt?dayOf(notedAt):'';
  if(!n&&g>limit)return;                       // not due yet: under 7 days old and not noted
  row.feedbackDue++;if(n&&n<=plus(g,NOTED_DAYS))row.notedInTime++;};
 for(const i of feedback){const row=t.get(clean(i.teacher));if(row)noted(row,i.date,i.notedAt);}
 for(const v of visits){
  if(v.status!=='shared')continue;const row=t.get(clean(v.teacher));if(!row)continue;
  for(const l of Object.values(v.content?.rubrics||{}))if(LEVEL_POINTS[l])row.points.push(LEVEL_POINTS[l]);
  noted(row,v.sharedAt||v.createdAt,v.notedAt);
 }
 return [...t.values()];
}
function areasOf(x){
 return {
  planning:area('planning',{n:x.onTime,d:x.timed,detail:x.onTime+' of '+x.timed+' planned on time'}),
  evidence:area('evidence',{n:x.withEvidence,d:x.due,detail:x.withEvidence+' of '+x.due+' lessons with evidence'}),
  quality:area('quality',{points:x.points,detail:x.points.length+' ratings from reviews and visits'}),
  parent:area('parent',{}),
  responsiveness:area('responsiveness',{n:x.notedInTime,d:x.feedbackDue,detail:x.notedInTime+' of '+x.feedbackDue+' noted within '+NOTED_DAYS+' days'})
 };
}
function card(x,weights){
 const areas=areasOf(x),overall=overallOf(areas,weights);
 return {areas,overall,colour:colourOf(overall),reason:reasonOf(areas,overall),lessons:x.lessons};
}
// The scorecard of one school: every teacher (weakest first, no-data last) and the school as a whole.
export function schoolScorecard(input,weights=DEFAULT_WEIGHTS){
 const rows=tallies(input);
 const teachers=rows.map(x=>({teacher:x.teacher,...card(x,weights)}))
  .sort((a,b)=>(a.overall==null)-(b.overall==null)||(a.overall??0)-(b.overall??0)||a.teacher.localeCompare(b.teacher));
 const sum={lessons:0,onTime:0,timed:0,due:0,withEvidence:0,points:[],feedbackDue:0,notedInTime:0};
 for(const x of rows){for(const k of ['lessons','onTime','timed','due','withEvidence','feedbackDue','notedInTime'])sum[k]+=x[k];sum.points.push(...x.points);}
 const school=card(sum,weights);
 return {from:input.from,to:input.to,weights,school:{...school,teachers:teachers.length,needSupport:teachers.filter(t=>t.colour==='red').length},teachers};
}
// The dates a scorecard covers: 'last30' (default), 'month' (this month so far) or 'lastMonth'.
export function scoreRange(kind,today){
 if(kind==='month')return {from:today.slice(0,8)+'01',to:today};
 if(kind==='lastMonth'){const end=plus(today.slice(0,8)+'01',-1);return {from:end.slice(0,8)+'01',to:end};}
 return {from:plus(today,-29),to:today};
}
