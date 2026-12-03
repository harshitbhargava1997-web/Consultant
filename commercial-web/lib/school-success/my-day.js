// "My day" on the Overview (owner decision, 30 November 2026): one action list (Overdue / Today / This week), the
// schools still below this week's connect-call target, and a School health table. Super Admin sees every school with
// a Consultant filter and one summary card per consultant. Pure functions: the page passes the CRM rows it already
// has, and the names of teachers who planned at least one lesson this week ("Teachers active").
import {connectDone,callOpen,schoolWeek,weeklyConnects} from './crm.js';

export const UNASSIGNED='__unassigned__';
const addDays=(day,n)=>{const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export {addDays};
const isCall=r=>r.kind==='call'&&r.recordType!=='Ticket';

// Attempts and "tried, not reached" (owner decision, 3 December 2026).
//  - tried: calls logged this week (Monday to today) with an outcome other than Connected: no answer, call back,
//    rescheduled. attempts = tried + connected. Connected calls alone still count towards the target.
//  - notReached: the school is below its target and has had at least `tries` unanswered attempts this week. It
//    shows as "Tried n×, not reached" instead of below target and leaves the To connect list for the week.
//  - escalate: two weeks in a row with no connected call despite `tries` attempts each week (this week and last,
//    or the two weeks before this one).
export const DEFAULT_TRIES=3;
const UNANSWERED=new Set(['No answer','Callback requested','Rescheduled']);
const triesOf=targetOf=>targetOf?.tries||DEFAULT_TRIES;
function triedIn(rows,school,from,to){
 let tried=0,connected=0;
 for(const r of rows)if(isCall(r)&&!r.archived&&r.school===school&&r.date>=from&&r.date<=to){if(UNANSWERED.has(r.outcome))tried++;else if(r.outcome==='Connected'&&connectDone(r))connected++;}
 return {tried,connected};
}
export function weeklyReach(rows,schools,today,targetOf){
 const tries=triesOf(targetOf),week=schoolWeek(today),last=schoolWeek(addDays(week.from,-1)),before=schoolWeek(addDays(last.from,-1));
 const missed=(school,w,to)=>{const x=triedIn(rows,school,w.from,to);return x.connected===0&&x.tried>=tries;};
 return weeklyConnects(rows,schools,today,targetOf).map(w=>{
  const {tried}=triedIn(rows,w.school,week.from,today);
  const notReached=w.remaining>0&&tried>=tries;
  const lastMissed=missed(w.school,last,last.to),escalate=lastMissed&&(missed(w.school,week,today)||missed(w.school,before,before.to));
  return {...w,tried,attempts:tried+w.completed,tries,notReached,escalate};
 });
}

// Every open item with a date: tickets with a next-action date, agreed follow-up actions, and calls still to make.
export function actionItems(rows,schools,today){
 const inScope=new Set(schools),week=schoolWeek(today);
 const items=rows.filter(r=>!r.archived&&inScope.has(r.school)).flatMap(r=>{
  if(r.kind==='ticket'){
   if(r.status==='Resolved'||!r.followup)return [];
   return [{type:'ticket',row:r,school:r.school,due:r.followup,title:r.title||'Ticket',detail:r.priority+' · '+r.status}];
  }
  if(!isCall(r)||r.closed)return [];
  if(r.nextAction&&!r.actionDone&&r.followup)
   return [{type:'followup',row:r,school:r.school,due:r.followup,time:r.followupTime||'',title:r.nextAction,detail:'Agreed with '+[r.name,r.entity&&'('+r.entity+')'].filter(Boolean).join(' ')+(r.date?' on '+r.date:'')+(r.actionOwner?' · '+r.actionOwner:'')}];
  if(!connectDone(r)){
   const due=r.followup||r.date;if(!due)return [];
   return [{type:'call',row:r,school:r.school,due,time:r.followup?r.followupTime||'':'',title:'Call '+[r.name,r.entity].filter(Boolean).join(', '),detail:r.outcome&&r.outcome!=='Not attempted'?'Last try '+r.date+': '+r.outcome.toLowerCase():'Planned call',entity:r.entity}];
  }
  return [];
 }).sort((a,b)=>a.due.localeCompare(b.due)||(a.time||'99').localeCompare(b.time||'99')||a.school.localeCompare(b.school));
 return {
  overdue:items.filter(i=>i.due<today),
  today:items.filter(i=>i.due===today),
  week:items.filter(i=>i.due>today&&i.due<=week.to)
 };
}

// The latest connected call per school (date), from calls that are not archived.
export function lastConnected(rows,school){
 return rows.filter(r=>isCall(r)&&!r.archived&&r.school===school&&connectDone(r)&&r.date).map(r=>r.date).sort().pop()||'';
}

// Health: red = an overdue item, or no connected call in the last 7 days; amber = below this week's target; green.
// A school whose target this week is 0 (Super Admin set no minimum and nobody planned a call) is never red for calls.
export function schoolHealth({rows,schools,today,roster=[],planners=null,consultantsOf=()=>[],targetOf}){
 const weekly=new Map(weeklyReach(rows,schools,today,targetOf).map(w=>[w.school,w])),{overdue}=actionItems(rows,schools,today);
 const plannedBy=planners?new Map():null;
 if(planners)for(const p of planners){if(!plannedBy.has(p.school))plannedBy.set(p.school,new Set());plannedBy.get(p.school).add(p.teacher);}
 return schools.map(school=>{
  const w=weekly.get(school),last=lastConnected(rows,school),late=overdue.filter(i=>i.school===school).length;
  const open=rows.filter(r=>!r.archived&&r.school===school&&(r.kind==='ticket'?r.status!=='Resolved':isCall(r)&&callOpen(r))).length;
  const teachers=[...new Set(roster.filter(t=>t.school===school).map(t=>t.name))];
  const active=plannedBy?teachers.filter(t=>plannedBy.get(school)?.has(t)).length:null;
  const stale=w.target>0&&(!last||last<addDays(today,-7));
  // Grey: tried enough this week without reaching anyone, and nothing overdue (3 December 2026).
  // Overdue calls at a school tried enough are the retries themselves; overdue tickets and follow-ups still make it red.
  const lateOther=overdue.filter(i=>i.school===school&&i.type!=='call').length;
  const health=(w.notReached?lateOther>0:late>0)?'red':w.notReached?'grey':stale?'red':w.remaining>0?'amber':'green';
  // Why the school has its colour, shown under the label (1 December 2026).
  const days=last?Math.round((Date.parse(today)-Date.parse(last))/864e5):null;
  const reason=(w.notReached?lateOther>0:late>0)?late+' overdue':w.notReached?'Tried '+w.tried+'×, not reached'+(w.escalate?' · 2 weeks':''):stale?(last?'No connected call in '+days+' days':'Never connected'):w.remaining>0?w.remaining+(w.remaining===1?' call':' calls')+' short this week':w.target>0?'Target met':'';
  return {school,consultants:consultantsOf(school),lastConnected:last,connected:w.completed,target:w.target,remaining:w.remaining,tried:w.tried,attempts:w.attempts,notReached:w.notReached,escalate:w.escalate,overdue:late,open,teachers:teachers.length,active,health,reason};
 }).sort((a,b)=>({red:0,grey:1,amber:2,green:3}[a.health]-{red:0,grey:1,amber:2,green:3}[b.health])||a.school.localeCompare(b.school));
}
export const healthLabel=h=>({red:'Needs attention',grey:'Not reached',amber:'Below target',green:'On track'}[h]);

// Calls logged at these schools this week (Monday to today), newest first.
export function callsThisWeek(rows,schools,today){
 const inScope=new Set(schools),week=schoolWeek(today);
 return rows.filter(r=>isCall(r)&&!r.archived&&inScope.has(r.school)&&r.date>=week.from&&r.date<=today&&r.outcome&&r.outcome!=='Not attempted')
  .sort((a,b)=>b.date.localeCompare(a.date)||a.school.localeCompare(b.school));
}

// The four numbers at the top, for one set of schools.
export function dayCounts(rows,schools,today,targetOf){
 const items=actionItems(rows,schools,today),weekly=weeklyReach(rows,schools,today,targetOf),inScope=new Set(schools);
 const calls=callsThisWeek(rows,schools,today);
 const outcomes={};for(const c of calls)outcomes[c.outcome]=(outcomes[c.outcome]||0)+1;
 return {
  overdue:items.overdue.length,today:items.today.length,
  openTickets:rows.filter(r=>r.kind==='ticket'&&!r.archived&&inScope.has(r.school)&&r.status!=='Resolved').length,
  highTickets:rows.filter(r=>r.kind==='ticket'&&!r.archived&&inScope.has(r.school)&&r.status!=='Resolved'&&['High','Urgent'].includes(r.priority)).length,
  connected:weekly.reduce((n,w)=>n+w.completed,0),target:weekly.reduce((n,w)=>n+w.target,0),
  toConnect:weekly.filter(w=>!w.notReached).reduce((n,w)=>n+w.remaining,0),
  tried:weekly.reduce((n,w)=>n+w.tried,0),notReached:weekly.filter(w=>w.notReached).length,escalate:weekly.filter(w=>w.escalate).length,
  callsMade:calls.length,outcomes,
  // Schools with at least one connected call this week (shown even when no weekly minimum is set).
  schoolsConnected:weekly.filter(w=>w.completed>0).length,schools:weekly.length
 };
}

// Schools still below this week's target, most calls needed first.
// "3 / 8" against a target, or just the count when the target is 0 (no weekly minimum and nothing planned).
export const callsText=(connected,target,of=' / ')=>target>0?connected+of+target:String(connected);
// Tried enough, not reached (left out of toConnect), and schools to escalate.
export const notReachedSchools=(rows,schools,today,targetOf)=>weeklyReach(rows,schools,today,targetOf).filter(w=>w.notReached||w.escalate).sort((a,b)=>Number(b.escalate)-Number(a.escalate)||b.tried-a.tried||a.school.localeCompare(b.school));
export const toConnect=(rows,schools,today,targetOf)=>weeklyReach(rows,schools,today,targetOf).filter(w=>w.remaining>0&&!w.notReached).sort((a,b)=>b.remaining-a.remaining||a.school.localeCompare(b.school));

// Super Admin: consultants (from their School Success grants) and the schools nobody is allocated to.
// consultants: [{userId,name,schools}] · returns a map school → consultant names, and the unassigned schools.
export function consultantIndex(consultants,schools){
 const bySchool=new Map();
 for(const c of consultants)for(const s of c.schools){if(!bySchool.has(s))bySchool.set(s,[]);bySchool.get(s).push(c.name);}
 return {consultantsOf:s=>bySchool.get(s)||[],unassigned:schools.filter(s=>!bySchool.has(s))};
}
// The schools behind a Consultant filter value ('' = all, UNASSIGNED, or a consultant's userId).
export function filterSchools(filter,consultants,schools){
 if(!filter)return schools;
 if(filter===UNASSIGNED)return consultantIndex(consultants,schools).unassigned;
 const c=consultants.find(x=>x.userId===filter);if(!c)return [];
 const mine=new Set(c.schools);return schools.filter(s=>mine.has(s));
}

// Phone numbers for tap-to-call and WhatsApp. Indian 10-digit mobiles get the +91 country code for WhatsApp.
export function phoneLinks(phone){
 const digits=String(phone||'').replace(/\D/g,'');
 if(digits.length<10)return null;
 const wa=digits.length===10?'91'+digits:digits.replace(/^0+/,'');
 return {tel:'tel:'+(String(phone).trim().startsWith('+')?'+':'')+digits,whatsapp:'https://wa.me/'+wa};
}
// The contact to call for a school: the one named on the item, else Principal, Owner, Coordinator.
export function schoolContact(rows,school,entity){
 const contacts=rows.filter(r=>r.kind==='contact'&&r.school===school&&r.phone);
 return contacts.find(c=>c.entity===entity)||['Principal','Owner','Coordinator'].map(e=>contacts.find(c=>c.entity===e)).find(Boolean)||null;
}

// School health for chosen dates (owner decision, 1 December 2026): what happened from `from` to `to`, per school.
// Health itself stays "as of today" (schoolHealth above); these numbers follow the dates.
//  - calls made: calls logged with an outcome (not "Not attempted") on those dates; connected: outcome Connected.
//  - follow-ups due: tickets with a next-action date, agreed next actions, and calls still to make, due on those dates;
//    done: ticket resolved, next action marked done (a call still to make is never done: once made it is a new call).
//  - tickets: opened on those dates; resolved on those dates (India time).
const istDay=v=>v?new Date(/Z$|[+-]\d\d:\d\d$/.test(v)?v:v+'Z').toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}):'';
export function periodActivity(rows,schools,from,to){
 const inScope=new Set(schools),within=d=>Boolean(d)&&d>=from&&d<=to,live=rows.filter(r=>!r.archived&&inScope.has(r.school));
 const by=new Map(schools.map(s=>[s,{school:s,callsMade:0,connected:0,outcomes:{},due:0,dueDone:0,dueItems:[],ticketsNew:0,ticketsResolved:0}]));
 for(const r of live){
  const x=by.get(r.school);
  if(isCall(r)){
   if(within(r.date)&&r.outcome&&r.outcome!=='Not attempted'){x.callsMade++;x.outcomes[r.outcome]=(x.outcomes[r.outcome]||0)+1;if(r.outcome==='Connected')x.connected++;}
   if(r.closed){}
   else if(r.nextAction&&within(r.followup)){x.due++;if(r.actionDone)x.dueDone++;else x.dueItems.push({row:r,due:r.followup});}
   else if(!r.nextAction&&!connectDone(r)&&within(r.followup||r.date)){x.due++;x.dueItems.push({row:r,due:r.followup||r.date});}
  }
  if(r.kind==='ticket'){
   if(within(r.date))x.ticketsNew++;
   if(r.status==='Resolved'&&within(istDay(r.resolvedAt)))x.ticketsResolved++;
   if(within(r.followup)&&(r.status!=='Resolved'||within(istDay(r.resolvedAt)))){x.due++;if(r.status==='Resolved')x.dueDone++;else x.dueItems.push({row:r,due:r.followup});}
  }
 }
 const list=[...by.values()].map(x=>({...x,dueItems:x.dueItems.sort((a,b)=>a.due.localeCompare(b.due))}));
 const sum=k=>list.reduce((n,x)=>n+x[k],0),outcomes={};
 for(const x of list)for(const [k,v] of Object.entries(x.outcomes))outcomes[k]=(outcomes[k]||0)+v;
 return {schools:list,totals:{callsMade:sum('callsMade'),connected:sum('connected'),outcomes,due:sum('due'),dueDone:sum('dueDone'),ticketsNew:sum('ticketsNew'),ticketsResolved:sum('ticketsResolved'),schoolsConnected:list.filter(x=>x.connected>0).length,schools:list.length}};
}
