'use client';
// Teachers: one page per teacher for school leaders (owner decision, 14 December 2026; step 3 of the leader-app
// design). Everything about a teacher in one place instead of four screens: this week's lessons, feedback and whether
// they tapped Noted, classroom visits and, when switched on, their scorecard. Laptop: the list on the left, the page
// beside it. Phone: the list, then the page with Back. Counted from data already loaded (lib/school-success/teacher-hub.js);
// nothing new is stored.
import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,ChevronRight,CircleCheck,ClipboardCheck,FileDown,RefreshCw} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {formatDay} from '@/lib/school-success/lesson-records';
import {initials,subjectLabel} from '@/lib/school-success/leader-home';
import {teacherSummary,teacherList,visitSummary,lastDays} from '@/lib/school-success/teacher-hub';
import {AreaBars} from './scorecard';

const tone=name=>['c1','c2','c3','c4'][[...String(name)].reduce((n,c)=>n+c.charCodeAt(0),0)%4];
const plural=(n,one,many)=>n+' '+(n===1?one:many);
const short=d=>d?formatDay(d).replace(/ \d{4}$/,''):'';
async function post(url,body,fallback){
 const r=await successFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||fallback);return d;
}
// Loads once per school and dates; body null = not asked (switched off).
export function useLoad(url,body,fallback){
 const key=body?JSON.stringify(body):'',[state,setState]=useState({data:null,error:'',loading:Boolean(body)}),[n,setN]=useState(0);
 useEffect(()=>{if(!body){setState({data:null,error:'',loading:false});return;}let live=true;setState(s=>({...s,loading:true,error:''}));
  post(url,body,fallback).then(d=>{if(live)setState({data:d,error:'',loading:false});}).catch(e=>{if(live)setState({data:null,error:e.message,loading:false});});
  return()=>{live=false;};},[key,n]);
 return {...state,retry:()=>setN(x=>x+1)};
}

export function SubjectChip({s,showWeek,onOpen}){
 const state=s.done?(s.weekly?'✓ Weekly review done':'✓ Reviewed'):s.reviewed?s.reviewed+' of '+s.periods+' reviewed':'Awaiting review';
 return <button type="button" className={'la-sub '+(s.done?'ok':'wait')} onClick={onOpen}>
  <b>{s.done&&'✓ '}{subjectLabel({...s,grade:String(s.grade).replace(/^Grade\s+/i,'')})}</b><small>{plural(s.periods,'period','periods')} · {s.done?state.slice(2):state}{showWeek?' · w/c '+formatDay(s.week).replace(/ \d{4}$/,''):''}</small></button>;
}

export default function TeacherHub({school,lessons,roster,scOn,today,initial='',onOpenDay,onOpenWeek,onOpenFeedback,onPdf,onVisits}){
 const r30=lastDays(today),[open,setOpen]=useState(initial);
 const scores=useLoad('/api/school-success/scorecard',scOn?{action:'school',school,from:r30.from,to:r30.to}:null,'Could not count the scorecard. Please try again.');
 const visits=useLoad('/api/school-success/classroom-visits',school?{action:'list',school,from:r30.from,to:r30.to}:null,'Visits could not be loaded.');
 const list=useMemo(()=>teacherList(lessons,roster.filter(x=>!school||x.school===school),today,scOn?scores.data?.teachers||[]:null),[lessons,roster,today,scOn,scores.data]);
 const sum=useMemo(()=>open?teacherSummary(lessons,roster,open,today):null,[open,lessons,roster,today]);
 const score=scOn?scores.data?.teachers?.find(t=>t.teacher===open):null;
 const vs=open?visitSummary(visits.data?.visits,open):null;
 const pick=name=>{setOpen(name);window.scrollTo?.(0,0);};

 const listEl=<section className="ta-card th-list" aria-label="Teachers" aria-busy={scores.loading}>
  <div className="ta-card-head"><h3>{plural(list.length,'teacher','teachers')}</h3><small className="la-hint">{scOn?'Weakest score first · last 30 days':'This week · no plan first'}</small></div>
  {scOn&&scores.error&&<p className="alert error" role="alert">{scores.error} <button type="button" className="text-button" onClick={scores.retry}><RefreshCw size={14}/>Try again</button></p>}
  {!list.length?<p className="ta-empty">No teachers yet.</p>:list.map(t=><button type="button" key={t.name} className={'th-row'+(open===t.name?' on':'')} aria-current={open===t.name?'true':undefined} onClick={()=>pick(t.name)}>
   <span className={'la-face '+tone(t.name)}>{initials(t.name)}</span>
   <span className="th-row-t"><b>{t.name}</b><small>{scOn&&t.reason?t.reason:t.periods?plural(t.periods,'period','periods')+' this week · '+(t.awaiting?t.awaiting+' awaiting review':'all reviewed'):<em className="la-flag">No plan yet</em>}</small></span>
   {scOn&&<span className={'sc-score '+(t.colour||'none')}>{t.score==null?'–':t.score}</span>}<ChevronRight size={16}/></button>)}
 </section>;

 const page=sum&&<div className="th-page">
  <button type="button" className="text-button th-back" onClick={()=>setOpen('')}><ArrowLeft size={14}/>All teachers</button>
  <section className="ta-card th-head">
   <span className={'la-face big '+tone(open)}>{initials(open)}</span>
   <div className="th-who"><h2>{open}</h2><small>{[sum.classes.join(', '),sum.subjects.join(', ')].filter(Boolean).join(' · ')||'No lesson plans in the loaded dates'}</small>
    {score&&<p className={'sc-reason '+score.colour}>{score.reason}</p>}</div>
   {score&&<span className={'sc-score big '+score.colour}>{score.overall==null?'–':score.overall}</span>}
   <div className="th-actions"><button type="button" className="button" onClick={()=>onVisits(open)}><ClipboardCheck size={15}/>Classroom visits</button><button type="button" className="button" onClick={()=>onPdf(open)}><FileDown size={15}/>Lesson PDF</button></div>
  </section>
  <div className="th-grid">
   <section className="ta-card th-card"><div className="ta-card-head"><h3>This week’s lessons</h3>{sum.week.periods>0&&<button type="button" className="text-button" onClick={()=>onOpenDay(open,sum.week.lastDate)}>Open their day<ChevronRight size={14}/></button>}</div>
    {sum.week.periods?<><p className="th-nums"><b>{sum.week.periods}</b> periods · <b>{sum.week.files}</b> evidence files · <b>{sum.week.reviewed}</b> reviewed</p>
     <div className="la-subs th-subs">{sum.week.subjects.map(s=><SubjectChip key={s.id} s={s} onOpen={()=>onOpenWeek(open,s.group,s.week)}/>)}</div></>
    :<p className="th-none"><em className="la-flag">No plan yet</em> {sum.week.lastPlan?'Last plan: '+formatDay(sum.week.lastPlan):'No plan in the loaded dates'}</p>}
   </section>
   <section className="ta-card th-card"><div className="ta-card-head"><h3>Feedback</h3><button type="button" className="text-button" onClick={()=>onOpenFeedback(open)}>All feedback<ChevronRight size={14}/></button></div>
    <p className="th-nums"><b>{sum.feedback.count}</b> {sum.feedback.count===1?'review':'reviews'} in the last 30 days{sum.feedback.count>0&&<> · {sum.feedback.waiting?<span className="la-noted wait">{sum.feedback.waiting} not noted yet</span>:<span className="la-noted"><CircleCheck size={13}/>All noted</span>}</>}</p>
    {sum.feedback.latest.map(i=><div className="th-fb" key={i.id}><small>{short(String(i.date).slice(0,10))} · {i.type==='weekly'?'Weekly':'Period'} · {i.title}</small><p>{i.text}</p></div>)}
    {!sum.feedback.count&&<p className="th-none">No reviews yet. Review a lesson from This week’s lessons.</p>}
   </section>
   <section className="ta-card th-card"><div className="ta-card-head"><h3>Classroom visits</h3><button type="button" className="text-button" onClick={()=>onVisits(open)}>Open<ChevronRight size={14}/></button></div>
    {visits.error?<p className="alert error" role="alert">{visits.error} <button type="button" className="text-button" onClick={visits.retry}><RefreshCw size={14}/>Try again</button></p>
    :visits.loading&&!visits.data?<div className="ts-skeleton" aria-busy="true"><span/></div>
    :vs.count?<p className="th-nums"><b>{vs.shared}</b> shared{vs.drafts?<> · <b>{vs.drafts}</b> {vs.drafts===1?'draft':'drafts'}</>:null} · last visit {short(vs.last)}{vs.waiting?<> · <span className="la-noted wait">{vs.waiting} not noted yet</span></>:null}</p>
    :<p className="th-none">No visits in the last 30 days.</p>}
   </section>
   {scOn&&<section className="ta-card th-card th-score"><div className="ta-card-head"><h3>Scorecard</h3><small className="la-hint">Last 30 days</small></div>
    {score?<AreaBars areas={score.areas}/>:scores.loading?<div className="ts-skeleton" aria-busy="true"><span/></div>:<p className="th-none">No score yet.</p>}
   </section>}
  </div>
 </div>;

 return <div className={'th'+(open?' th-open':'')}>
  {listEl}
  {page||<div className="th-pick ta-card"><p>Choose a teacher to see their lessons, feedback and visits in one place.</p></div>}
 </div>;
}
