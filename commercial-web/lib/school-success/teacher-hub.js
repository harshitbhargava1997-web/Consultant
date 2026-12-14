// One page per teacher for school leaders (owner decision, 14 December 2026; step 3 of the leader-app design).
// Pure helpers: everything is counted from data the leader app has already loaded (lesson records, the scorecard and
// classroom visits). Nothing new is stored.
import {leaderHome,feedbackItems,rangeFor} from './leader-home.js';

const sectionOf=s=>s&&s!=='Not Applicable'?String(s):'';
const plus=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const byText=(a,b)=>a.localeCompare(b,undefined,{numeric:true});

// The last 30 days, today included: feedback and visits on a teacher's page.
export const lastDays=(today,n=30)=>({from:plus(today,-(n-1)),to:today});

// Classes ("Grade 2 A") and subjects a teacher planned in the loaded lessons.
export function teacherClasses(lessons,teacher){
 const mine=(lessons||[]).filter(l=>l.teacher===teacher);
 const classes=[...new Set(mine.map(l=>[l.grade,sectionOf(l.section)].filter(Boolean).join(' ')).filter(Boolean))].sort(byText);
 const subjects=[...new Set(mine.map(l=>l.subject).filter(Boolean))].sort(byText);
 return {classes,subjects};
}

// This week (Monday to today), the last 30 days of feedback, and their classes.
export function teacherSummary(lessons,roster,teacher,today){
 const week=leaderHome(lessons,roster,rangeFor('week',today),{teacher}).teachers[0]||{name:teacher,periods:0,reviewed:0,lastDate:'',lastPlan:'',subjects:[]};
 const range=lastDays(today),items=feedbackItems(lessons,range,{teacher});
 return {
  teacher,...teacherClasses(lessons,teacher),
  week:{periods:week.periods,reviewed:week.reviewed,files:week.subjects.reduce((n,s)=>n+s.files,0),lastDate:week.lastDate,lastPlan:week.lastPlan,subjects:week.subjects,
   awaiting:week.subjects.filter(s=>!s.done).length},
  feedback:{from:range.from,to:range.to,count:items.length,waiting:items.filter(i=>!i.notedAt).length,latest:items.slice(0,2)}
 };
}

// Visits shared with or drafted for one teacher, newest first.
export function visitSummary(visits,teacher){
 const mine=(visits||[]).filter(v=>v.teacher===teacher);
 const shared=mine.filter(v=>v.status==='shared');
 return {count:mine.length,shared:shared.length,drafts:mine.length-shared.length,waiting:shared.filter(v=>!v.notedAt).length,last:mine[0]?.content?.date||''};
}

// The teacher list: with the scorecard on, weakest first (no score last); otherwise teachers without a plan this
// week first, then by name.
export function teacherList(lessons,roster,today,scores){
 const rows=leaderHome(lessons,roster,rangeFor('week',today)).teachers;
 const score=new Map((scores||[]).map(s=>[s.teacher,s]));
 const names=[...new Set(rows.map(r=>r.name).concat([...score.keys()]))];
 const list=names.map(name=>{const r=rows.find(x=>x.name===name)||{periods:0,reviewed:0,subjects:[]},s=score.get(name);
  return {name,periods:r.periods,reviewed:r.reviewed,awaiting:r.subjects.filter(x=>!x.done).length,score:s?.overall??null,colour:s?.colour||'',reason:s?.reason||''};});
 return scores?list.sort((a,b)=>(a.score==null)-(b.score==null)||(a.score??0)-(b.score??0)||byText(a.name,b.name))
  :list.sort((a,b)=>(a.periods>0)-(b.periods>0)||byText(a.name,b.name));
}
