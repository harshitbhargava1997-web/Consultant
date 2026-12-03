'use client';
import {useEffect,useMemo,useState} from 'react';
import {X,ChevronRight,Play,CalendarPlus,Check,AlertTriangle} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {reflectionPrompts} from '@/lib/school-success/teacher-flow';
import {withPlanning,planSubmissions,nextSchoolDay,isSunday,addDays} from '@/lib/school-success/planning-guide';
import {periodsOn} from '@/lib/school-success/day-periods';
import {PERIOD_CHOICES,EXTRA} from '@/lib/school-success/period-number';
import {NO_PLAN,statusLabel} from '@/lib/school-success/day-status';
import {lessonsOf,lessonTitle,lessonTopic,dayPlan,splitSteps,groupCheckPlan,groupCheckTopic,groupSchedule,classParts,nextLesson,LIBRARY_SUBJECT,PLAN_KEYS,MAX_DAYS} from '@/lib/school-success/library-lessons';
import {day as shortDay,lessonDone,checkName} from './library-checks-ui';
import {pluralName} from '@/lib/school-success/library-layout';

// Library lessons in the teacher app (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4).
// Each letter has a Reading and a Writing reference lesson: ▶ Teach (step by step, check at the end), 📅 Add to plan
// (the teacher chooses 1–3 days, the date and period of each day, and which steps go on which day) and Plan the rest
// of a group (days per letter and a period for Reading and for Writing, holidays and exams skipped).
// Each day is saved by the existing save path (planApi.save) as an ordinary lesson plan, then linked to the lesson.
// Chapter books (3 December 2026): one lesson per item and Plan whole chapter (one period, then the chapter check);
// names come from the book (c.U Chapter / Theme…, c.IT Lesson / Topic…).
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const dayName=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const periodLabel=n=>n===EXTRA?'Extra':String(n);
const labels=Object.fromEntries(reflectionPrompts);
const Sheet=({title,onClose,children})=><div className="lib-sheet" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div role="dialog" aria-label={title}><div className="lib-sheet-head"><h3>{title}</h3><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button></div>{children}</div></div>;

// The teacher's links (which saved plans came from the Library), today's plan ids and the day statuses ahead.
export function usePlanLinks(planApi){
 const [links,setLinks]=useState([]);
 const load=()=>{if(!planApi)return;successFetch('/api/school-success/library-plan-links').then(r=>r.ok?r.json():null).then(v=>v&&setLinks(v.links||[])).catch(()=>{});};
 useEffect(load,[Boolean(planApi)]);// eslint-disable-line react-hooks/exhaustive-deps
 return {links,reload:load};
}
async function link(body){
 const r=await successFetch('/api/school-success/library-plan-links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return r.ok;
}
// One plan for one day and period, saved like a day of a weekly plan so the chosen period number is kept.
export function planSubmission({book,cls,date,period,topic,answers,submissionId,periodId}){
 const {grade,section}=classParts(book,cls);
 const block=withPlanning({id:periodId,submissionId,grade,section,subject:LIBRARY_SUBJECT,topic,answers,periodType:'regular',date,periodNumber:period},{});
 return planSubmissions({type:'weekly',shared:{grade,section,subject:LIBRARY_SUBJECT,periodNumber:period},blocks:[block],school:'',teacher:''})[0];
}
const takenOn=(lessons,date)=>new Set(periodsOn(lessons,date).filter(x=>x.chosen&&x.number<EXTRA).map(x=>x.number));
function useDays(planApi){
 const [statuses,setStatuses]=useState([]);
 useEffect(()=>{if(!planApi?.readDays)return;const from=today(),to=addDays(from,90);planApi.readDays(from,to).then(v=>setStatuses(v?.statuses||[])).catch(()=>{});},[planApi]);
 return statuses;
}

// "Next for LKG A · Reading E e ▶ Continue": today's Library plan first, otherwise the next lesson (or its next day).
export function ContinueBar({book,c,links,planApi,letters,onGo}){
 if(!c.available)return null;
 const t=today(),lessons=planApi?.lessons||[],todayIds=lessons.filter(x=>x.plannedOn===t).map(x=>x.id);
 const next=nextLesson(book,c.checks,{links,todayIds,dates:new Map(lessons.map(x=>[x.id,x.plannedOn])),today:t});
 const l=next&&letters.find(x=>x.lo===next.letter);
 if(!l)return null;
 return <div className="lib-continue"><span><small>{next.today?'Today’s plan':'Next for '+(c.cls||book.grade)}</small><b>{lessonTitle(l,next.lesson,next.day,next.days)}</b></span><button type="button" onClick={()=>onGo(l,next)}><Play size={15}/>Continue</button></div>;
}

// Activities: one card per reference lesson (Reading, Writing), then Plan the rest of the group.
export function LessonCards({book,l,group,c,canPlan,onTeach,onOpen,onPlan,onPlanGroup,onCheck}){
 const cards=lessonsOf(book,l),from=group.letters.findIndex(x=>x.lo===l.lo),left=group.letters.length-from,C=Boolean(c.chapter),U=c.U||'Group',it=(c.IT||'Letter').toLowerCase();
 return <><p className="hint lib-lc-hint">Reference lessons. You decide how many days each takes: one day, or spread over two or three.</p>
  {cards.map(k=>{const d=lessonDone(c,l,k.lesson),bad=d?Object.keys(d.marks||{}).length:0,w=k.lesson==='write';return <div key={k.key} className={'lib-lc'+(w?' write':'')}>
   <button type="button" className="lib-lc-t" onClick={()=>onOpen(k)}><span><b>{C?'':w?'✎ ':'Aa '}{k.title}</b><small>{k.minutes} min · {k.steps.length} steps · {C?'lesson check':'Check: '+k.check}{w?' · in copies':''}</small></span><span className="lib-lc-go">Plan<ChevronRight size={14}/></span></button>
   <div className={'lib-lc-row'+(canPlan?'':' one')}>{c.available&&<button type="button" className="button lib-dark" onClick={()=>onTeach(k.lesson)}><Play size={15}/>Teach</button>}{canPlan&&<button type="button" className="button" onClick={()=>onPlan(k)}><CalendarPlus size={15}/>Add to plan</button>}</div>
   {c.available&&<button type="button" className="lib-lc-check" onClick={()=>onCheck(k.lesson)}>{d?`✓ ${checkName(k.lesson)} saved ${shortDay(d.at)}${bad?` · ${bad} not secure`:''} · Edit`:`📝 ${checkName(k.lesson)} only${C?'':` (${k.check})`}`}</button>}</div>;})}
  {canPlan&&<button type="button" className="button full lib-lc-group" onClick={onPlanGroup}><CalendarPlus size={15}/>{from>0?`Plan the rest of ${U} ${group.n} from ${C?l.title:l.letter+' '+l.lo}`:`Plan whole ${U} ${group.n}`} ({left} {left===1?it:pluralName(it)} + {U.toLowerCase()} check)</button>}
 </>;
}

// The full plan of one lesson: six fields, steps and resources, with Teach and Add to plan.
export function LessonPlanSheet({card,canTeach,canPlan,onTeach,onPlan,onClose}){
 return <Sheet title={card.title} onClose={onClose}><p className="lib-sub">Reference lesson · {card.minutes} min · {card.lesson==='lesson'?'lesson check':'Check: '+card.check}{card.lesson==='write'?' · in copies':''}</p>
  {PLAN_KEYS.map(k=><div key={k} className="lib-lp-sec"><h4>{labels[k]}</h4><p>{card.plan[k]}</p></div>)}
  <div className="lib-lbl">Steps in class</div><ol className="lib-lp-steps">{card.steps.map((s,i)=><li key={i}><b>{s.t}</b> · {s.m} min<small>{s.what}</small></li>)}</ol>
  <p className="hint">Teach it in one day, or spread it over two or three days with Add to plan.</p>
  {card.resources.length>0&&<><div className="lib-lbl">Resources · teacher only</div><div className="lib-chips">{card.resources.map(r=><span key={r}>{r}</span>)}</div></>}
  <div className="lib-lp-actions">{canTeach&&<button type="button" className="button lib-dark full" onClick={onTeach}><Play size={15}/>Teach this lesson</button>}{canPlan&&<button type="button" className="button primary full" onClick={onPlan}><CalendarPlus size={15}/>Add to plan</button>}</div>
 </Sheet>;
}

function PeriodPicker({value,taken,onPick,label='Period'}){
 return <div className="lib-periods" role="radiogroup" aria-label={label}>{PERIOD_CHOICES.map(n=><button type="button" role="radio" aria-checked={value===n} key={n} className={(value===n?'on':'')+(taken.has(n)&&value!==n?' taken':'')} onClick={()=>onPick(n)}>{periodLabel(n)}</button>)}</div>;
}
function DaysPicker({value,onPick,label,min=1}){
 return <div className="lib-opt" role="radiogroup" aria-label={label}>{Array.from({length:MAX_DAYS-min+1},(_,i)=>i+min).map(n=><button type="button" role="radio" aria-checked={value===n} key={n} className={value===n?'on':''} onClick={()=>onPick(n)}>{n} {n===1?'day':'days'}</button>)}</div>;
}
const needClassNote=<p className="hint">Choose your class first (the class button above the tabs), so the plan is saved for the right class.</p>;
const stepsOf=(assign,k)=>assign.map((x,i)=>x===k?i:-1).filter(i=>i>=0);
const linkBody=({book,l,lesson,day,days,steps,submissionId})=>({book:book.id,version:book.version,letter:l.lo,lesson,submissionId,...(days>1?{day,days,steps}:{})});

// 📅 Add to plan: the teacher chooses how many days (1–3), the date and period of each day and which steps go on which
// day (the check stays on the last day). Each day's six fields are filled in (Edit to change them); each day is saved
// as a normal plan, "Reading E e · day 1 of 2".
export function AddToPlan({book,l,card,c,planApi,onClose,onSaved}){
 const statuses=useDays(planApi),t=today(),d1=nextSchoolDay(t),d2=nextSchoolDay(d1);
 const [days,setDays]=useState(1),[assign,setAssign]=useState(()=>splitSteps(card.steps,1));
 // Later days follow day 1: the next school day that needs a plan, and day 1's period, until the teacher changes them.
 const [picked,setPicked]=useState({1:d1}),[periodSet,setPeriodSet]=useState({});
 const free=d=>{let x=nextSchoolDay(d);for(let g=0;g<60;g++){const st=statuses.find(v=>v.date===x);if(!st||!NO_PLAN.has(st.status))break;x=nextSchoolDay(x);}return x;};
 const dates=[];for(let i=0;i<MAX_DAYS;i++)dates.push(picked[i+1]||free(dates[i-1]));
 const periods=dates.map((_,i)=>periodSet[i+1]??periodSet[1]??0);
 const setDate=(k,v)=>setPicked(o=>({...o,[k]:v})),setPeriod=(k,v)=>setPeriodSet(o=>({...o,[k]:v}));
 const [edits,setEdits]=useState({}),[topics,setTopics]=useState({}),[editDay,setEditDay]=useState(0);
 const [ids]=useState(()=>Array.from({length:MAX_DAYS},()=>({submissionId:crypto.randomUUID(),periodId:crypto.randomUUID()})));
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState({});
 const locked=Object.keys(done).length>0;
 function pickDays(n){if(locked)return;setDays(n);setAssign(splitSteps(card.steps,n));setEdits({});setTopics({});setEditDay(0);setPicked(o=>({1:o[1]}));setPeriodSet(o=>(o[1]?{1:o[1]}:{}));}
 const dayList=Array.from({length:days},(_,i)=>i+1);
 const info=dayList.map(k=>{
  const date=dates[k-1],period=periods[k-1],taken=takenOn(planApi.lessons,date),status=statuses.find(s=>s.date===date);
  const stepIdx=stepsOf(assign,k),plan=dayPlan(book,l,card.lesson,{day:k,days,stepIdx}),answers=edits[k]||plan;
  return {k,date,period,taken,status,noPlan:status&&NO_PLAN.has(status.status)?status:null,clash:Boolean(period)&&period<EXTRA&&taken.has(period),stepIdx,plan,answers,topic:topics[k]??lessonTopic(l,card.lesson,k,days),
   minutes:stepIdx.reduce((m,i)=>m+card.steps[i].m,0),filled:PLAN_KEYS.filter(f=>answers[f]?.trim()).length,changed:PLAN_KEYS.some(f=>(answers[f]||'').trim()!==plan[f])};
 });
 const sameSlot=info.some((x,i)=>info.some((y,j)=>j<i&&y.date===x.date&&y.period===x.period));
 const problem=!c.cls?'Choose your class first.':info.some(x=>!x.stepIdx.length)?'Give each day at least one step.':info.some(x=>!x.period)?(days>1?'Choose the period for each day.':'Choose the period.'):info.find(x=>x.clash)?`Period ${info.find(x=>x.clash).period} is already planned on ${dayName(info.find(x=>x.clash).date)}. Choose another period.`
  :info.find(x=>x.noPlan)?`No lesson plan is needed on ${dayName(info.find(x=>x.noPlan).date)} (${statusLabel(info.find(x=>x.noPlan).noPlan)}). Choose another day.`:sameSlot?'Two days have the same date and period. Change one of them.':info.some(x=>!x.topic.trim())?'Give the lesson a topic.':'';
 async function save(){
  if(busy)return;setError('');if(problem)return setError(problem);
  let ok=0,count=Object.keys(done).length;const need=info.filter(x=>!done[x.k]);
  try{
   for(const [n,x] of need.entries()){
    setBusy(days>1?`Saving day ${x.k} (${n+1} of ${need.length})`:'Saving…');
    await planApi.save(planSubmission({book,cls:c.cls,date:x.date,period:x.period,topic:x.topic.trim(),answers:x.answers,...ids[x.k-1]}));
    setDone(d=>({...d,[x.k]:true}));count++;
    if(await link(linkBody({book,l,lesson:card.lesson,day:x.k,days,steps:x.stepIdx,submissionId:ids[x.k-1].submissionId})))ok++;
   }
   const when=info.map(x=>`${dayName(x.date)}, Period ${periodLabel(x.period)}`).join(' · ');
   onSaved((days>1?`${days} lesson plans saved: `:'Lesson plan saved for ')+when+'.'+(ok<need.length?' The “From Library” tag could not be added to every plan.':''));
  }catch(e){setError((e?.message||'Not saved.')+(days>1?` ${count} of ${days} days are saved. Save again to continue with the rest.`:' Your plan is still here. Try again.'));}finally{setBusy('');}
 }
 const e=editDay&&info.find(x=>x.k===editDay);
 return <div className="lib-full" role="dialog" aria-label="Add to plan"><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Add to plan · {card.title}</b><small>{c.cls||book.grade} · {LIBRARY_SUBJECT} · Regular</small></div></div>
  <div className="lib-fbody"><div className="lib-from">📚 From Library · {book.title} · {c.U||'Group'} {l.group} · {c.chapter?l.title:l.letter} · v{book.version}{c.chapter?'':' · '+card.title}</div>
   {!c.cls&&needClassNote}
   <div className="lib-card"><div className="lib-lbl">How many days for this lesson?</div><DaysPicker value={days} label="Days for this lesson" onPick={pickDays}/>
    <p className="hint">{card.lesson==='write'?'Writing often needs more than one day.':card.lesson==='lesson'?'A lesson usually fits in one day.':'Reading usually fits in one day.'} You decide: {card.minutes} min in all.</p></div>
   {days>1&&<div className="lib-card"><div className="lib-lbl">Steps · which day</div>
    {card.steps.map((s,i)=><div key={i} className="lib-stepday"><span><b>{i+1}. {s.t}</b><small>{s.m} min{s.check?' · always on the last day':''}</small></span><span className="lib-opt sm" role="radiogroup" aria-label={'Day for '+s.t}>{dayList.map(k=><button type="button" role="radio" aria-checked={assign[i]===k} key={k} disabled={locked||(s.check&&k!==days)} className={assign[i]===k?'on':''} onClick={()=>{setAssign(a=>a.map((x,j)=>j===i?k:x));setEdits({});}}>Day {k}</button>)}</span></div>)}
    <p className="hint">The steps are shared out by time. Move any step to another day.</p></div>}
   {info.map(x=><div key={x.k} className={'lib-card'+(done[x.k]?' ok':'')}>
    {days>1&&<div className="lib-dayh"><b>Day {x.k} of {days}</b><small>{done[x.k]?'✓ Saved':`${x.stepIdx.length} ${x.stepIdx.length===1?'step':'steps'} · ${x.minutes} min`}</small></div>}
    <div className="lib-lbl">Day</div><div className="lib-opt">{x.k===1&&[d1,d2].map(d=><button type="button" key={d} disabled={!!done[x.k]} className={x.date===d?'on':''} onClick={()=>setDate(1,d)}>{d===d1?'Next school day · ':''}{dayName(d)}</button>)}<label className="lib-date"><span>{x.k===1?'Pick date':dayName(x.date)}</span><input type="date" aria-label={'Date for day '+x.k} min={t} value={x.date} disabled={!!done[x.k]} onChange={ev=>ev.target.value&&setDate(x.k,ev.target.value)}/></label></div>
    {isSunday(x.date)&&<p className="lib-warn"><AlertTriangle size={14}/>This is a Sunday.</p>}{x.noPlan&&<p className="lib-warn"><AlertTriangle size={14}/>{statusLabel(x.noPlan)}: no lesson plan needed on this day.</p>}
    <div className="lib-lbl">Period</div><PeriodPicker value={x.period} taken={x.taken} label={'Period for day '+x.k} onPick={n=>!done[x.k]&&setPeriod(x.k,n)}/>{x.clash&&<p className="lib-warn"><AlertTriangle size={14}/>Period {x.period} is already planned on {dayName(x.date)}.</p>}
    {days>1&&<p className="lib-daysteps">{x.stepIdx.map(i=>card.steps[i].t).join(' · ')||'No steps yet'}</p>}
    <div className="lib-filled"><span className="lib-filled-tick"><Check size={18}/></span><span><b>Plan filled: {x.filled} of 6 parts{x.changed?' · changed':''}</b><small>{x.topic}</small></span><button type="button" disabled={!!done[x.k]} onClick={()=>setEditDay(x.k)}>Edit</button></div>
   </div>)}
   <p className="hint">Nothing else to type. Change anything for your class with Edit; the plan then shows “From Library · edited”.</p>
   {error&&<div className="alert error" role="alert">{error}</div>}</div>
  <div className="lib-ffoot"><button type="button" className="button primary full" disabled={!!busy} onClick={save}>{busy||(locked?'Save the rest':days>1?`Submit ${days} lesson plans`:'Submit lesson plan')}</button></div>
  {e&&<Sheet title={days>1?`Edit day ${e.k} of ${days}`:'Edit the plan'} onClose={()=>setEditDay(0)}>
   <label className="lib-card lib-field"><small>Lesson number and topic</small><input value={e.topic} maxLength={1000} onChange={ev=>setTopics(o=>({...o,[e.k]:ev.target.value}))}/></label>
   {PLAN_KEYS.map(f=><label key={f} className="lib-card lib-field"><small>{labels[f]}</small><textarea rows={3} maxLength={650} value={e.answers[f]||''} onChange={ev=>setEdits(o=>({...o,[e.k]:{...(o[e.k]||e.plan),[f]:ev.target.value}}))}/></label>)}
   <button type="button" className="button primary full" onClick={()=>setEditDay(0)}>Done</button></Sheet>}
 </div>;
}

// 📅 Plan the rest of a group: Reading and Writing in their own periods, the teacher's days per letter for each,
// holidays and exams skipped, group check last. Every day is listed and can be moved before saving.
export function PlanGroup({book,group,l,c,planApi,onClose,onSaved}){
 const statuses=useDays(planApi),t=today();
 const [start,setStart]=useState(()=>nextSchoolDay(t)),[readDays,setReadDays]=useState(1),[writeDays,setWriteDays]=useState(2),[readPeriod,setReadPeriod]=useState(0),[writePeriod,setWritePeriod]=useState(0);
 const [moved,setMoved]=useState({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState({}),[ids,setIds]=useState({});
 const locked=Object.keys(done).length>0,reset=f=>v=>{if(locked)return;f(v);setMoved({});};
 const C=Boolean(c.chapter),U=c.U||'Group',it=(c.IT||'Letter').toLowerCase();
 const base=useMemo(()=>groupSchedule(book,group,l.lo,{start,readDays,writeDays,readPeriod,writePeriod,statuses,taken:d=>takenOn(planApi.lessons,d)}),[book,group,l.lo,start,readDays,writeDays,readPeriod,writePeriod,statuses,planApi.lessons]);
 const rows=base.filter(r=>!r.skipped).map((r,i)=>{const date=moved[i]||r.date,s=statuses.find(x=>x.date===date);return {...r,i,date,clash:Boolean(r.period)&&r.period<EXTRA&&takenOn(planApi.lessons,date).has(r.period),noPlan:s&&NO_PLAN.has(s.status)?s:null};});
 const slot=r=>r.date+'|'+r.period,dup=new Set(rows.map(slot).filter((x,i,a)=>a.indexOf(x)!==i));
 const problem=!c.cls?'Choose your class first.':!readPeriod?(C?'Choose the period.':'Choose the Reading period.'):C?(rows.some(r=>r.clash)?'Some days already have this period planned. Change those days or choose another period.':rows.some(r=>r.noPlan)?'Some days are marked as no-plan days. Change those days.':dup.size?'Two plans are on the same day and period. Move one of them.':''):!writePeriod?'Choose the Writing period.':readPeriod===writePeriod?'Choose different periods for Reading and Writing.':rows.some(r=>r.clash)?'Some days already have this period planned. Change those days or choose another period.':rows.some(r=>r.noPlan)?'Some days are marked as no-plan days. Change those days.':dup.size?'Two plans are on the same day and period. Move one of them.':'';
 async function save(){
  if(busy)return;setError('');if(problem)return setError(problem);
  const need=rows.filter(r=>!done[r.i]);let local={...ids},ok=0,count=Object.keys(done).length;
  for(const r of need)if(!local[r.i])local[r.i]={submissionId:crypto.randomUUID(),periodId:crypto.randomUUID()};
  setIds(local);
  try{
   for(const [n,r] of need.entries()){
    setBusy(`Saving ${n+1} of ${need.length}`);
    const g=r.kind==='check',x=g?null:group.letters.find(q=>q.lo===r.letter);
    await planApi.save(planSubmission({book,cls:c.cls,date:r.date,period:r.period,topic:g?groupCheckTopic(group,book):lessonTopic(x,r.lesson,r.day,r.days),answers:g?groupCheckPlan(group,book):dayPlan(book,x,r.lesson,{day:r.day,days:r.days,stepIdx:r.steps}),...local[r.i]}));
    setDone(d=>({...d,[r.i]:true}));count++;
    const body=g?{book:book.id,version:book.version,lesson:'group-check',group:group.n,submissionId:local[r.i].submissionId}:linkBody({book,l:x,lesson:r.lesson,day:r.day,days:r.days,steps:r.steps,submissionId:local[r.i].submissionId});
    if(await link(body))ok++;
   }
   const ds=rows.map(r=>r.date).sort();
   onSaved(`${need.length} lesson plans saved, ${dayName(ds[0])} to ${dayName(ds.at(-1))}.`+(ok<need.length?' Some “From Library” tags could not be added.':''));
  }catch(e){setError((e?.message||'Not saved.')+` ${count} of ${rows.length} are saved. Save again to continue with the rest.`);}finally{setBusy('');}
 }
 const nRead=rows.filter(r=>r.track==='read'&&r.kind!=='check').length,nWrite=rows.filter(r=>r.track==='write').length;
 let k=-1;
 return <div className="lib-full" role="dialog" aria-label={`Plan ${U} ${group.n}`}><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Plan {U} {group.n}{l.lo!==group.letters[0].lo?' from '+(C?l.title:l.letter+' '+l.lo):''}</b><small>{c.cls||book.grade} · {LIBRARY_SUBJECT} · {rows.length} plans</small></div></div>
  <div className="lib-fbody">{!c.cls&&needClassNote}
   <div className="lib-card"><div className="lib-lbl">Start</div><label className="lib-date wide"><input type="date" aria-label="Start date" min={t} value={start} disabled={locked} onChange={e=>{if(e.target.value)reset(setStart)(e.target.value);}}/></label></div>
   <div className="lib-card"><div className="lib-trackh">{C?`Days per ${it}`:'Aa Reading · days per letter'}</div><DaysPicker value={readDays} label={C?`Days per ${it}`:'Reading days per letter'} onPick={reset(setReadDays)}/>
    <div className="lib-lbl">{C?'Period':'Reading period'}</div><PeriodPicker value={readPeriod} taken={new Set()} label={C?'Period':'Reading period'} onPick={reset(setReadPeriod)}/>{C&&<p className="hint">Days marked holiday, exam, vacation or absent are skipped. Change any day before saving.</p>}</div>
   {!C&&<div className="lib-card"><div className="lib-trackh">✎ Writing · days per letter</div><DaysPicker value={writeDays} label="Writing days per letter" onPick={reset(setWriteDays)}/>
    <div className="lib-lbl">Writing period</div><PeriodPicker value={writePeriod} taken={new Set()} label="Writing period" onPick={reset(setWritePeriod)}/>
    <p className="hint">Each letter’s writing starts on the day its reading starts, and goes at its own pace. Days marked holiday, exam, vacation or absent are skipped. Change any day before saving.</p></div>}
   <p className="lib-sub">{C?`${nRead} ${nRead===1?'lesson plan':'lesson plans'} · ${U.toLowerCase()} check`:`${nRead} reading · ${nWrite} writing · group check`}</p>
   {base.map((b,j)=>{if(b.skipped)return <div key={'s'+j} className="lib-day skip"><span className="lib-day-d">{dayName(b.date)}</span><span>{statusLabel(b.status)} · skipped</span></div>;k++;const r=rows[k];return <div key={r.i} className={'lib-day '+(r.kind==='check'?'check':r.track)+(r.clash||r.noPlan||dup.has(slot(r))?' bad':'')+(done[r.i]?' ok':'')}><label className="lib-day-d"><input type="date" aria-label={'Day for '+r.title} min={t} value={r.date} disabled={!!done[r.i]} onChange={e=>e.target.value&&setMoved(m=>({...m,[r.i]:e.target.value}))}/></label>
    <span><b>{r.title}</b><small>{done[r.i]?'✓ Saved':r.clash?'Period '+r.period+' already planned':r.noPlan?statusLabel(r.noPlan)+': choose another day':dup.has(slot(r))?'Same day and period as another plan':(r.kind==='check'?U+' check':C?'Lesson':r.track==='read'?'Reading':'Writing')+(r.period?' · Period '+periodLabel(r.period):'')}</small></span></div>;})}
   {error&&<div className="alert error" role="alert">{error}</div>}</div>
  <div className="lib-ffoot"><button type="button" className="button primary full" disabled={!!busy} onClick={save}>{busy||(locked?'Save the rest':'Save as '+rows.length+' plans')}</button></div>
 </div>;
}
