// Home for school leaders (owner decision, 14 December 2026; step 4 of the leader-app design): only things to act on.
// Principals and coordinators get "Needs you today"; school management gets "Needs your attention" (oversight and
// trends, not daily tasks). Every line opens the exact screen. Counted from data the app already loads: lesson
// records, classroom visits, parent follow-ups, admission calls and, when switched on, the scorecard. Nothing new is
// stored. A line with nothing in it is left out; numbers are never made up.
import {leaderHome,feedbackItems,rangeFor,fileCount,subjectLabel} from './leader-home.js';
import {formatDay} from './lesson-records.js';

const plus=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const weekday=day=>new Date(day+'T00:00:00Z').getUTCDay();
const dayOf=l=>l.plannedDate||l.firstDate||'';
const short=d=>d?formatDay(d).replace(/ \d{4}$/,''):'';
const names=(list,n=3)=>list.slice(0,n).join(' · ')+(list.length>n?' · +'+(list.length-n)+' more':'');
const pct=(n,d)=>d?Math.round(100*n/d):null;

// Which week "no plan" looks at: this week, except on Monday and Sunday when it is too early to tell (last week).
export function planWeek(today){
 const d=weekday(today);
 return d===1||d===0?{...rangeFor('last',today),label:'last week'}:{...rangeFor('week',today),label:'this week'};
}

// Subjects (class and subject, per week) waiting for a review, oldest week first, in the last 30 days.
export function awaitingSubjects(lessons,roster,today){
 const h=leaderHome(lessons,roster,{from:plus(today,-29),to:today});
 return h.teachers.flatMap(t=>t.subjects.filter(s=>!s.done).map(s=>({teacher:t.name,...s})))
  .sort((a,b)=>a.week.localeCompare(b.week)||a.teacher.localeCompare(b.teacher));
}

export function principalActions({lessons,roster,today,visits=null,parents=null,growth=null}){
 const out=[];
 const waiting=awaitingSubjects(lessons,roster,today);
 if(waiting.length)out.push({id:'review',count:waiting.length,title:waiting.length===1?'Subject awaiting your review':'Subjects awaiting your review',
  detail:names(waiting.map(s=>s.teacher+' · '+subjectLabel(s))),go:{kind:'week',teacher:waiting[0].teacher,group:waiting[0].group,week:waiting[0].week},cta:'Review'});
 const pw=planWeek(today),week=leaderHome(lessons,roster,pw).teachers.filter(t=>!t.periods);
 if(week.length)out.push({id:'noplan',count:week.length,title:(week.length===1?'Teacher':'Teachers')+' with no plan '+pw.label,
  detail:names(week.map(t=>t.name+(t.lastPlan?' (last plan '+short(t.lastPlan)+')':''))),go:{kind:'teachers'},cta:'Open'});
 const old=feedbackItems(lessons,{from:plus(today,-29),to:plus(today,-3)},{noted:'waiting'});
 if(old.length)out.push({id:'noted',count:old.length,title:'Feedback not yet noted by teachers',
  detail:'Older than 3 days · '+names([...new Set(old.map(i=>i.teacher))]),go:{kind:'feedback',noted:'waiting'},cta:'See'});
 const due=(parents?.followUps||[]).filter(f=>f.due);
 if(due.length)out.push({id:'parents',count:due.length,title:due.length===1?'Parent follow-up due':'Parent follow-ups due',
  detail:names([...new Set(due.map(f=>f.teacher))]),go:{kind:'parents'},cta:'Open'});
 const drafts=(visits||[]).filter(v=>v.status==='draft'&&v.mine);
 if(drafts.length)out.push({id:'drafts',count:drafts.length,title:drafts.length===1?'Classroom visit draft not shared':'Classroom visit drafts not shared',
  detail:names(drafts.map(v=>v.teacher+' · '+short(v.content?.date))),go:{kind:'visits'},cta:'Finish'});
 const calls=growth?.addon?(growth.calls||[]).length:0;
 if(calls)out.push({id:'admissions',count:calls,title:calls===1?'Admission enquiry to call back':'Admission enquiries to call back',detail:'School Growth 360° · due today or earlier',go:{kind:'growth'},cta:'Open'});
 return out;
}

// The last three full weeks (Monday to Sunday) before this one: lessons planned, with evidence, reviewed.
export function weekTrend(lessons,today,n=3){
 const monday=rangeFor('week',today).from;
 return Array.from({length:n},(_,i)=>{const from=plus(monday,-7*(n-i)),to=plus(from,6);
  const ls=(lessons||[]).filter(l=>{const d=dayOf(l);return d>=from&&d<=to&&l.periodType!=='substitute';});
  const evidence=ls.filter(l=>fileCount(l)>0).length,reviewed=ls.filter(l=>l.feedback).length;
  return {from,to,lessons:ls.length,evidence,reviewed,evidencePct:pct(evidence,ls.length),reviewedPct:pct(reviewed,ls.length)};});
}
const falling=(weeks,k)=>weeks.length>=3&&weeks.every(w=>w[k]!=null)&&weeks.every((w,i)=>!i||w[k]<weeks[i-1][k]);

export function ownerActions({lessons,roster,today,scores=null,growth=null}){
 const out=[];
 const stale=awaitingSubjects(lessons,roster,today).filter(s=>s.lastDate&&s.lastDate<=plus(today,-5));
 if(stale.length)out.push({id:'stale',count:stale.length,title:'Reviews waiting more than 5 days',
  detail:'Principal’s and coordinators’ queue · oldest from '+short(stale.map(s=>s.lastDate).sort()[0]),go:{kind:'overview'},cta:'See'});
 const weeks=weekTrend(lessons,today);
 for(const [k,label] of [['evidencePct','Evidence'],['reviewedPct','Reviews']])
  if(falling(weeks,k))out.push({id:'trend-'+k,count:'↓',title:label+' down two weeks running',detail:weeks.map(w=>w[k]+'%').join(' → ')+' of lessons '+(k==='evidencePct'?'with evidence':'reviewed'),go:{kind:'trend'},cta:'Trend'});
 const low=(scores||[]).filter(t=>t.colour==='red');
 if(low.length)out.push({id:'low',count:low.length,title:(low.length===1?'Teacher':'Teachers')+' low over the last 30 days',detail:names(low.map(t=>t.teacher+' '+t.overall)),go:{kind:'teachers'},cta:'Open'});
 const calls=growth?.addon?(growth.calls||[]).length:0;
 if(calls)out.push({id:'admissions',count:calls,title:calls===1?'Admission enquiry waiting for a call':'Admission enquiries waiting for a call',detail:'School Growth 360° · due today or earlier',go:{kind:'growth'},cta:'Open'});
 return out;
}
