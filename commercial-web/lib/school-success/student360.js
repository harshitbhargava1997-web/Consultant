// Student 360° in the admin portal (owner decision, 30 November 2026; docs/school-success-library-pilot.md). Pure
// summaries of the Library checks for School Success staff: by class, by letter, by child, and the checks done in a
// period. Scores are each child's latest result; the period only decides which checks are counted.
import {SK,worst,groupMarks,groupScore,letterScore,letterSkills,average,describe,levelOf} from './library-checks.js';
export {worst,groupMarks,groupScore,letterScore,average,describe,levelOf};
const day=v=>String(v||'').slice(0,10);
// cls: {school, cls, book:{id,title,groups:[{n,letters:[lo]}]}, students:[{id,roll,name}], checks}
export function latestGroup(c){const n=Object.keys(c.checks?.groups||{}).map(Number).filter(n=>c.book.groups.some(g=>g.n===n));return n.length?Math.max(...n):0;}
export function classStats(c){
 const g=latestGroup(c),kids=c.students;
 const counts=[0,1,2].map(v=>g?kids.filter(s=>worst(groupMarks(c.checks,g,s.id))===v).length:0);
 const groupAvg=Object.fromEntries(c.book.groups.map(x=>[x.n,average(kids.map(s=>groupScore(c.checks,x.n,s.id)))]));
 const letters=c.book.groups.flatMap(x=>x.letters);
 const letterAvg=Object.fromEntries(letters.map(lo=>[lo,average(kids.map(s=>letterScore(c.checks,lo,s.id)))]));
 const childLetter=id=>average(letters.map(lo=>letterScore(c.checks,lo,id))),childGroup=id=>average(c.book.groups.map(x=>groupScore(c.checks,x.n,id)));
 const recheck=g?kids.filter(s=>worst(groupMarks(c.checks,g,s.id))>0):[];
 const taught=letters.filter(lo=>letterSkills(c.checks,lo).length).length;
 return {latest:g,counts,groupAvg,letterAvg,recheck,taught,letterScore:average(kids.map(s=>childLetter(s.id))),groupScore:average(kids.map(s=>childGroup(s.id))),childLetter,childGroup};
}
// Every check of a class: letter checks (one per class taught), group checks, re-checks (one per re-check day).
export function checkEvents(c){
 const out=[];
 for(const [lo,l] of Object.entries(c.checks?.letters||{}))for(const lesson of ['learn','find'])if(l[lesson])out.push({kind:'letter',at:l[lesson].at,label:`Letter check · ${lo} ${lesson==='learn'?'Learn':'Find and Read'}`,lo,lesson});
 for(const [n,g] of Object.entries(c.checks?.groups||{})){
  out.push({kind:'group',at:g.at,label:`Group ${n} check`,group:Number(n),...onTime(c,Number(n))});
  const days=new Set(Object.values(g.hist||{}).flatMap(h=>h.filter(x=>String(x[1]).startsWith('Re-check')).map(x=>day(x[0]))));
  for(const d of days)out.push({kind:'recheck',at:d,label:`Re-check · Group ${n}`,group:Number(n)});
 }
 return out.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
// School days (Monday to Saturday) after `from` up to `to`.
export function schoolDaysBetween(from,to){
 let a=Date.parse(day(from)+'T00:00:00Z'),b=Date.parse(day(to)+'T00:00:00Z'),n=0;
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)return 0;
 for(let t=a+864e5;t<=b;t+=864e5)if(new Date(t).getUTCDay()!==0)n++;
 return n;
}
// A group check is on time when it was done within 3 school days of the group's last Find and Read check.
export function onTime(c,n){
 const g=c.book.groups.find(x=>x.n===n),rec=c.checks?.groups?.[n];if(!g||!rec)return {onTime:null};
 const finds=g.letters.map(lo=>c.checks.letters?.[lo]?.find?.at);
 if(finds.some(f=>!f))return {onTime:null,late:0};
 const last=finds.sort().at(-1),late=Math.max(0,schoolDaysBetween(last,rec.at)-3);
 return {onTime:late===0,late};
}
export const inRange=(at,from,to)=>{const d=day(at);return Boolean(d)&&d>=from&&d<=to;};
// The overview: counts, the weakest letters and who to re-check, across the classes shown.
export function overview(classes,from,to){
 const stats=classes.map(c=>({c,s:classStats(c)}));
 const kids=stats.reduce((t,x)=>t+x.c.students.length,0),checked=stats.filter(x=>x.s.latest);
 const secure=checked.reduce((t,x)=>t+x.s.counts[0],0),checkedKids=checked.reduce((t,x)=>t+x.c.students.length,0);
 const events=classes.flatMap(c=>checkEvents(c).filter(e=>inRange(e.at,from,to)).map(e=>({...e,c})));
 const allLetters=[...new Set(classes.flatMap(c=>c.book.groups.flatMap(g=>g.letters)))];
 const letterAvg=Object.fromEntries(allLetters.map(lo=>[lo,average(classes.flatMap(c=>c.students.map(s=>letterScore(c.checks,lo,s.id))))]));
 const weakest=allLetters.filter(lo=>letterAvg[lo]!==null).sort((a,b)=>letterAvg[a]-letterAvg[b]).slice(0,3);
 const recheck=stats.flatMap(({c,s})=>s.recheck.map(k=>({c,k,w:worst(groupMarks(c.checks,s.latest,k.id)),g:s.latest}))).sort((a,b)=>b.w-a.w);
 return {stats,kids,securePct:checkedKids?Math.round(secure/checkedKids*100):null,letterScore:average(stats.map(x=>x.s.letterScore)),groupScore:average(stats.map(x=>x.s.groupScore)),
  events,letterChecks:events.filter(e=>e.kind==='letter').length,groupChecks:events.filter(e=>e.kind==='group').length,rechecks:events.filter(e=>e.kind==='recheck').length,late:events.filter(e=>e.kind==='group'&&e.late>0).length,
  letterAvg,allLetters,weakest,recheck};
}
export {SK};
