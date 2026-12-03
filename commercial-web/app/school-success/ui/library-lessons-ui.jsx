'use client';
import {useEffect,useMemo,useState} from 'react';
import {X,ChevronRight,Play,CalendarPlus,Check,AlertTriangle} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {reflectionPrompts} from '@/lib/school-success/teacher-flow';
import {withPlanning,planSubmissions,nextSchoolDay,isSunday,addDays} from '@/lib/school-success/planning-guide';
import {periodsOn} from '@/lib/school-success/day-periods';
import {PERIOD_CHOICES,EXTRA} from '@/lib/school-success/period-number';
import {NO_PLAN,statusLabel} from '@/lib/school-success/day-status';
import {lessonsOf,lessonCard,lessonTitle,groupCheckPlan,groupCheckTopic,groupSchedule,classParts,nextLesson,LIBRARY_SUBJECT,PLAN_KEYS} from '@/lib/school-success/library-lessons';
import {day as shortDay,lessonDone} from './library-checks-ui';

// Library lessons in the teacher app (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4,
// prototype docs/prototypes/library-lessons-simple.html). Every class is a ready lesson plan:
// ▶ Teach (step by step, letter check at the end), 📅 Add to plan (one day and period of the teacher's plan) and
// Plan the rest of a group (one class per school day, Monday–Saturday, skipping day-status holidays and exams).
// Plans are saved by the existing save path (planApi.save) as ordinary lesson plans, then linked to the lesson.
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

// "Next for LKG A · Learn E e + Big E ▶ Continue": today's Library lesson first, otherwise the next class.
export function ContinueBar({book,c,links,planApi,letters,onGo}){
 if(!c.available)return null;
 const t=today(),todayIds=(planApi?.lessons||[]).filter(x=>x.plannedOn===t).map(x=>x.id);
 const next=nextLesson(book,c.checks,{links,todayIds});
 const l=next&&letters.find(x=>x.lo===next.letter);
 if(!l)return null;
 return <div className="lib-continue"><span><small>{next.today?'Today’s plan':'Next for '+(c.cls||book.grade)}</small><b>{lessonTitle(l,next.lesson)}</b></span><button type="button" onClick={()=>onGo(l,next.lesson)}><Play size={15}/>Continue</button></div>;
}

// Activities: one short card per class, then Plan the rest of the group.
export function LessonCards({book,l,group,c,canPlan,onTeach,onOpen,onPlan,onPlanGroup,onCheck}){
 const cards=lessonsOf(book,l),from=group.letters.findIndex(x=>x.lo===l.lo),count=(group.letters.length-from)*2;
 return <><p className="hint lib-lc-hint">One card = one class. Tap a card to read its plan.</p>
  {cards.map(k=>{const d=lessonDone(c,l,k.lesson),bad=d?Object.keys(d.marks||{}).length:0;return <div key={k.key} className="lib-lc">
   <button type="button" className="lib-lc-t" onClick={()=>onOpen(k)}><span><b>{k.title}</b><small>{k.minutes} min · {k.steps.length} steps · Check: {k.check}</small></span><span className="lib-lc-go">Plan<ChevronRight size={14}/></span></button>
   <div className={'lib-lc-row'+(canPlan?'':' one')}>{c.available&&<button type="button" className="button lib-dark" onClick={()=>onTeach(k.lesson)}><Play size={15}/>Teach</button>}{canPlan&&<button type="button" className="button" onClick={()=>onPlan(k)}><CalendarPlus size={15}/>Add to plan</button>}</div>
   {c.available&&<button type="button" className="lib-lc-check" onClick={()=>onCheck(k.lesson)}>{d?`✓ Letter check saved ${shortDay(d.at)}${bad?` · ${bad} not secure`:''} · Edit`:`📝 Letter check only (${k.check})`}</button>}</div>;})}
  {canPlan&&<button type="button" className="button full lib-lc-group" onClick={onPlanGroup}><CalendarPlus size={15}/>{from>0?`Plan the rest of Group ${group.n} from ${l.letter} ${l.lo}`:`Plan whole Group ${group.n}`} ({count} classes + group check)</button>}
 </>;
}

// The full plan of one class: six fields, steps and resources, with Teach and Add to plan.
export function LessonPlanSheet({card,canTeach,canPlan,onTeach,onPlan,onClose}){
 return <Sheet title={card.title} onClose={onClose}><p className="lib-sub">Lesson plan · {card.minutes} min · Check: {card.check}</p>
  {PLAN_KEYS.map(k=><div key={k} className="lib-lp-sec"><h4>{labels[k]}</h4><p>{card.plan[k]}</p></div>)}
  <div className="lib-lbl">Steps in class</div><ol className="lib-lp-steps">{card.steps.map((s,i)=><li key={i}><b>{s.t}</b> · {s.m} min<small>{s.what}</small></li>)}</ol>
  {card.resources.length>0&&<><div className="lib-lbl">Resources · teacher only</div><div className="lib-chips">{card.resources.map(r=><span key={r}>{r}</span>)}</div></>}
  <div className="lib-lp-actions">{canTeach&&<button type="button" className="button lib-dark full" onClick={onTeach}><Play size={15}/>Teach this lesson</button>}{canPlan&&<button type="button" className="button primary full" onClick={onPlan}><CalendarPlus size={15}/>Add to plan</button>}</div>
 </Sheet>;
}

function PeriodPicker({value,taken,onPick}){
 return <div className="lib-periods" role="radiogroup" aria-label="Period">{PERIOD_CHOICES.map(n=><button type="button" role="radio" aria-checked={value===n} key={n} className={(value===n?'on':'')+(taken.has(n)&&value!==n?' taken':'')} onClick={()=>onPick(n)}>{periodLabel(n)}</button>)}</div>;
}
const needClassNote=<p className="hint">Choose your class first (the class button above the tabs), so the plan is saved for the right class.</p>;

// 📅 Add to plan: day and period; the six fields are filled in (Edit to change any of them); saved as a normal plan.
export function AddToPlan({book,l,card,c,planApi,onClose,onSaved}){
 const statuses=useDays(planApi),t=today(),d1=nextSchoolDay(t),d2=nextSchoolDay(d1);
 const [date,setDate]=useState(d1),[period,setPeriod]=useState(0),[answers,setAnswers]=useState(()=>({...card.plan})),[topic,setTopic]=useState(card.topic),[edit,setEdit]=useState(false);
 const [ids]=useState(()=>({submissionId:crypto.randomUUID(),periodId:crypto.randomUUID()})),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const taken=takenOn(planApi.lessons,date),status=statuses.find(s=>s.date===date),noPlan=status&&NO_PLAN.has(status.status),clash=Boolean(period)&&period<EXTRA&&taken.has(period);
 const filled=PLAN_KEYS.filter(k=>answers[k]?.trim()).length,changed=PLAN_KEYS.some(k=>(answers[k]||'').trim()!==card.plan[k]);
 async function save(){
  if(busy)return;setError('');
  if(!c.cls)return setError('Choose your class first.');if(!period)return setError('Choose the period.');if(clash)return setError('Period '+period+' is already planned on this day. Choose another period.');
  if(noPlan)return setError('No lesson plan is needed on this day ('+statusLabel(status)+'). Choose another day.');if(!topic.trim())return setError('Give the lesson a topic.');
  setBusy(true);
  try{
   if(!saved){await planApi.save(planSubmission({book,cls:c.cls,date,period,topic:topic.trim(),answers,...ids}));setSaved(true);}
   const ok=await link({book:book.id,version:book.version,letter:l.lo,lesson:card.lesson,submissionId:ids.submissionId});
   onSaved(ok?`Lesson plan saved for ${dayName(date)}, Period ${periodLabel(period)}.`:`Lesson plan saved for ${dayName(date)}. The “From Library” tag could not be added.`);
  }catch(e){setError((e?.message||'Not saved.')+' Your plan is still here. Try again.');}finally{setBusy(false);}
 }
 return <div className="lib-full" role="dialog" aria-label="Add to plan"><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Add to plan · Daily plan</b><small>{c.cls||book.grade} · {LIBRARY_SUBJECT} · Regular</small></div></div>
  <div className="lib-fbody"><div className="lib-from">📚 From Library · {book.title} · Group {l.group} · {l.letter} · v{book.version} · {card.title}</div>
   {!c.cls&&needClassNote}
   <div className="lib-card"><div className="lib-lbl">Day</div><div className="lib-opt">{[d1,d2].map(d=><button type="button" key={d} className={date===d?'on':''} onClick={()=>setDate(d)}>{d===d1?'Next school day · ':''}{dayName(d)}</button>)}<label className="lib-date"><span>Pick date</span><input type="date" min={t} value={date} onChange={e=>e.target.value&&setDate(e.target.value)}/></label></div>
    {isSunday(date)&&<p className="lib-warn"><AlertTriangle size={14}/>This is a Sunday.</p>}{noPlan&&<p className="lib-warn"><AlertTriangle size={14}/>{statusLabel(status)}: no lesson plan needed on this day.</p>}
    <div className="lib-lbl">Period</div><PeriodPicker value={period} taken={taken} onPick={setPeriod}/>{clash&&<p className="lib-warn"><AlertTriangle size={14}/>Period {period} is already planned on {dayName(date)}.</p>}</div>
   <div className="lib-card lib-field"><small>Lesson number and topic</small>{edit?<input value={topic} maxLength={1000} onChange={e=>setTopic(e.target.value)}/>:<b>{topic}</b>}</div>
   {!edit?<div className="lib-filled"><span className="lib-filled-tick"><Check size={18}/></span><span><b>Plan filled: {filled} of 6 parts{changed?' · changed':''}</b><small>Why, materials, teacher, students, practice, review</small></span><button type="button" onClick={()=>setEdit(true)}>Edit</button></div>
    :PLAN_KEYS.map(k=><label key={k} className="lib-card lib-field"><small>{labels[k]}</small><textarea rows={3} maxLength={650} value={answers[k]||''} onChange={e=>setAnswers(a=>({...a,[k]:e.target.value}))}/></label>)}
   <p className="hint">{edit?'Change anything for your class. The plan shows “From Library · edited” when it differs from the book.':'Nothing else to type. Change anything for your class with Edit.'}</p>
   {error&&<div className="alert error" role="alert">{error}</div>}</div>
  <div className="lib-ffoot"><button type="button" className="button primary full" disabled={busy} onClick={save}>{busy?'Saving…':saved?'Try again':'Submit lesson plan'}</button></div>
 </div>;
}

// 📅 Plan the rest of a group: one class per school day (Monday–Saturday), holidays and exams skipped, group check last.
export function PlanGroup({book,group,l,c,planApi,onClose,onSaved}){
 const statuses=useDays(planApi),t=today();
 const [start,setStart]=useState(()=>nextSchoolDay(t)),[period,setPeriod]=useState(0),[moved,setMoved]=useState({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState({});
 const base=useMemo(()=>groupSchedule(book,group,l.lo,{start,period,statuses,taken:d=>takenOn(planApi.lessons,d)}),[book,group,l.lo,start,period,statuses,planApi.lessons]);
 const [ids,setIds]=useState({});
 const rows=base.filter(r=>!r.skipped).map((r,i)=>{const date=moved[i]||r.date,s=statuses.find(x=>x.date===date);return {...r,i,date,clash:Boolean(period)&&period<EXTRA&&takenOn(planApi.lessons,date).has(period),noPlan:s&&NO_PLAN.has(s.status)?s:null};});
 const dup=new Set(rows.map(r=>r.date).filter((d,i,a)=>a.indexOf(d)!==i));
 const problem=!c.cls?'Choose your class first.':!period?'Choose the period.':rows.some(r=>r.clash)?'Some days already have this period planned. Change those days or choose another period.':rows.some(r=>r.noPlan)?'Some days are marked as no-plan days. Change those days.':dup.size?'Two classes are on the same day. Give each class its own day.':'';
 async function save(){
  if(busy)return;setError('');if(problem)return setError(problem);
  const need=rows.filter(r=>!done[r.i]);let local={...ids},ok=0,count=Object.keys(done).length;
  for(const r of need)if(!local[r.i])local[r.i]={submissionId:crypto.randomUUID(),periodId:crypto.randomUUID()};
  setIds(local);
  try{
   for(const [n,r] of need.entries()){
    setBusy(`Saving ${n+1} of ${need.length}`);
    const g=r.kind==='check',x=g?null:group.letters.find(q=>q.lo===r.letter),card=g?null:lessonCard(book,x,r.lesson);
    await planApi.save(planSubmission({book,cls:c.cls,date:r.date,period,topic:g?groupCheckTopic(group):card.topic,answers:g?groupCheckPlan(group):card.plan,...local[r.i]}));
    setDone(d=>({...d,[r.i]:true}));count++;
    if(await link({book:book.id,version:book.version,lesson:g?'group-check':r.lesson,letter:r.letter,group:group.n,submissionId:local[r.i].submissionId}))ok++;
   }
   onSaved(`${need.length} lesson plans saved, ${dayName(rows[0].date)} to ${dayName(rows.at(-1).date)}.`+(ok<need.length?' Some “From Library” tags could not be added.':''));
  }catch(e){setError((e?.message||'Not saved.')+` ${count} of ${rows.length} are saved. Save again to continue with the rest.`);}finally{setBusy('');}
 }
 return <div className="lib-full" role="dialog" aria-label={'Plan Group '+group.n}><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Plan Group {group.n}{l.lo!==group.letters[0].lo?' from '+l.letter+' '+l.lo:''}</b><small>{c.cls||book.grade} · {LIBRARY_SUBJECT} · {rows.length} classes</small></div></div>
  <div className="lib-fbody">{!c.cls&&needClassNote}
   <div className="lib-card"><div className="lib-lbl">Start</div><label className="lib-date wide"><input type="date" min={t} value={start} onChange={e=>{if(e.target.value){setStart(e.target.value);setMoved({});}}}/></label>
    <div className="lib-lbl">Period every day</div><PeriodPicker value={period} taken={new Set()} onPick={p=>setPeriod(p)}/>
    <p className="hint">One class per school day (Monday to Saturday). Days marked holiday, exam, vacation or absent are skipped. Change any day before saving.</p></div>
   {base.map((b,k)=>{if(b.skipped)return <div key={'s'+k} className="lib-day skip"><span className="lib-day-d">{dayName(b.date)}</span><span>{statusLabel(b.status)} · skipped</span></div>;const r=rows[base.slice(0,k).filter(x=>!x.skipped).length];return <div key={r.i} className={'lib-day'+(r.clash||r.noPlan||dup.has(r.date)?' bad':'')+(done[r.i]?' ok':'')}><label className="lib-day-d"><input type="date" aria-label={'Day for '+r.title} min={t} value={r.date} disabled={!!done[r.i]} onChange={e=>e.target.value&&setMoved(m=>({...m,[r.i]:e.target.value}))}/></label>
    <span><b>{r.title}</b><small>{done[r.i]?'✓ Saved':r.clash?'Period '+period+' already planned':r.noPlan?statusLabel(r.noPlan)+': choose another day':dup.has(r.date)?'Two classes on this day':period?'Period '+periodLabel(period):''}</small></span></div>;})}
   {error&&<div className="alert error" role="alert">{error}</div>}</div>
  <div className="lib-ffoot"><button type="button" className="button primary full" disabled={!!busy} onClick={save}>{busy||(Object.keys(done).length?'Save the rest':'Save as '+rows.length+' plans')}</button></div>
 </div>;
}
