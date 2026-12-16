'use client';
// Lesson review screens (owner decision, 26 November 2026), for School Success staff and for principals and
// coordinators of their own school:
//   Day-wise       — a date and a teacher: that day's periods in order, each reviewed on the spot;
//   Weekly         — teacher → subject (with class) → week: one weekly review (Planning, Execution, focus);
//   Week overview  — every teacher's class-and-subject weeks in the school, reviewed or awaiting review.
// The three share one selection, so the overview opens a teacher's day or a subject's week directly.
import {Fragment,useEffect,useRef,useState} from 'react';
import {Camera,ArrowUpRight,ArrowLeft,X,CircleCheck,ClipboardCheck,RefreshCw,ChevronLeft,ChevronRight,Pencil,Highlighter,Download} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {formatDay,formatStamp} from '@/lib/school-success/lesson-records';
import {reviewCriteria,reviewLevels,weekLabel,reviewerLabel,mayEditReview} from '@/lib/school-success/lesson-reviews';
import {sentences,markKey,toggleMark,lessonMarks} from '@/lib/school-success/highlights';
import {weekRange} from '@/lib/school-success/day-periods';
import {periodName} from '@/lib/school-success/period-number';
import {cancelReasonLabel} from '@/lib/school-success/plan-changes';
import {shortLabel,statusLabel} from '@/lib/school-success/day-status';
import DayStatus from './day-status';
import AiDraftPanel,{isTeam} from './ai-draft-panel';
import PrincipalReportEditor from './principal-report-editor';
import {useEvidenceViewer,kindOf} from './evidence-viewer';
import './lesson-records.css';

const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const addDays=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const weekday=day=>new Date(day+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const longDay=day=>new Date(day+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const classOf=g=>[[g.grade,g.section].filter(Boolean).join(' '),g.subject].filter(Boolean).join(' · ');
const subjectOf=g=>g.subject+' · '+[g.grade,g.section].filter(Boolean).join(' ');
async function post(url,body){
 const r=await successFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load. Please try again.');return d;
}
const weeklyApi=body=>post('/api/school-success/weekly-reviews',body);
const lessonApi=body=>post('/api/school-success/lesson-reviews',body);
const dayApi=body=>post('/api/school-success/day-status',body);
const hasEvidence=l=>l.activities.length||l.writing.length||(l.remedial||[]).length||(l.portfolio||[]).length;
const hasReflection=l=>l.reflections.length||(l.writtenReflections||[]).length;
// Files open in the in-page viewer (16 December 2026); a middle-click or Ctrl/⌘-click still opens a new tab.
function Files({title,files}){const viewer=useEvidenceViewer();if(!files?.length)return null;
 return <div className="wr-files"><span>{title}</span>{files.map((f,i)=><a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer" onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();viewer.open(files,i,title);}}>{f.label}<ArrowUpRight size={13}/></a>)}{viewer.node}</div>;}
// The evidence the teacher shared for a lesson, by section, for the hover card.
const evidenceSections=l=>[['Classroom activities',l.activities],['Student written work',l.writing],['Remedial support',l.remedial],['Student portfolio / assessment',l.portfolio],['After-class reflection',l.reflections]].map(([title,files])=>[title,(files||[]).filter(f=>/^https?:\/\//i.test(f.url||''))]).filter(([,files])=>files.length);
// Review notes allow 1,500 characters (owner decision, 6 December 2026). A form filled from a pasted reply (School
// Success team only) marks Execution as a draft: it was judged from the written reflections alone, so the reviewer
// confirms or changes it after checking the photos, videos and student work, and only then can save.
function Ratings({draft,edit,disabled,d}){
 return Object.entries(reviewCriteria).map(([key,c])=>{const draftExec=key==='execution'&&d?.drafted;
  return <fieldset key={key} className={'review-criterion'+(draftExec&&d.pending?' ai-pending':'')} disabled={disabled}><legend>{c.label}</legend><p>{c.question}</p>
  {draftExec&&<p className="ai-note">Draft based on the teacher's reflection only. Check the photos, videos and student work before confirming.</p>}
  {draftExec&&d.noEvidence&&!draft.execution?.level&&<p className="ai-note">No written reflections submitted. Set Execution from the photos and student work, or leave it unrated.</p>}
  <label className="field"><span>{c.label} rating</span><select value={draft[key]?.level||''} onChange={e=>edit(key,'level',e.target.value)}><option value="">Not reviewed</option>{Object.entries(reviewLevels).map(([level,label])=><option key={level} value={level}>{level} · {label}</option>)}</select></label>
  {draftExec&&d.pending&&<div className="ai-confirm"><span>Checked the photos, videos and student work?</span><button type="button" className="button" onClick={d.confirm}><CircleCheck size={15}/>Confirm Execution rating</button><small>Or choose a different rating above.</small></div>}
  {draft[key]?.level&&<><p className="hint">{c[draft[key].level]}</p><label className="field"><span>{c.label} feedback</span><textarea rows={draft[key].note?.length>300?5:2} maxLength={1500} required value={draft[key].note||''} onChange={e=>edit(key,'note',e.target.value)}/></label></>}
 </fieldset>;});
}
const ratingsReady=d=>Object.values(d).some(v=>v.level)&&!Object.values(d).some(v=>v.level&&!v.note?.trim());
const pendingHint=<p className="ai-warn">Confirm or change the Execution rating before saving.</p>;
const ratingsOf=d=>Object.fromEntries(Object.entries(d).filter(([,v])=>v.level).map(([k,v])=>[k,{level:v.level,note:v.note.trim()}]));
function useDraft(){const [draft,setDraft]=useState({}),[marks,setMarks]=useState([]),requestId=useRef(null);
 // Filled from a pasted reply: the suggested highlights, whether Execution still needs confirming, and what was filled
 // (to record, for Super Admin, whether the reviewer changed it).
 const [drafted,setDrafted]=useState(null),[pending,setPending]=useState(false),filled=useRef('');
 return {draft,marks,requestId,drafted:Boolean(drafted),noEvidence:Boolean(drafted?.noEvidence),pending,suggested:new Set(drafted?.marks||[]),
  reset(){setDraft({});setMarks([]);requestId.current=null;setDrafted(null);setPending(false);filled.current='';},
  edit(key,field,value){requestId.current=null;if(key==='execution'&&field==='level')setPending(false);setDraft(o=>({...o,[key]:{...o[key],[field]:value}}));},
  confirm(){requestId.current=null;setPending(false);},
  fill({planning,execution,noEvidence,marks:list},snapshot){requestId.current=null;setDraft(Object.fromEntries(Object.entries({planning,execution}).filter(([,v])=>v)));setMarks(list);
   setDrafted({noEvidence,marks:list.map(markKey)});setPending(Boolean(execution));filled.current=JSON.stringify(snapshot);},
  assist(review){return filled.current?{fromReply:true,edited:JSON.stringify(review)!==filled.current}:undefined;},
  mark(m){requestId.current=null;setMarks(list=>toggleMark(list,m));},
  // Start from a saved review (editing): its ratings, remarks and highlights.
  load(review,highlights){requestId.current=null;setDraft(Object.fromEntries(Object.keys(reviewCriteria).filter(k=>review?.[k]).map(k=>[k,{level:review[k].level,note:review[k].note}])));setMarks(highlights||[]);}};}
const withMarks=(review,marks)=>marks.length?{...review,highlights:marks}:review;
// The review exactly as it would be saved from the filled form, to tell later whether the reviewer changed it.
const filledReview=({planning,execution,focus,marks},weekly)=>withMarks({...ratingsOf(Object.fromEntries(Object.entries({planning,execution}).filter(([,v])=>v))),...(weekly?{focus:String(focus||'').trim()}:{})},marks);
// Super Admin only: whether a saved review was filled from a pasted reply (never shown to anyone else).
function AssistTag({note}){return note?<small className="ai-tag">Filled from a pasted reply · {note.edited?'edited before saving':'saved unchanged'}</small>:null;}
// Sentences of a plan field or reflection answer. When onMark is given, each sentence can be tapped to mark it
// yellow (and tapped again to remove it); otherwise saved highlights are shown.
function MarkText({record,field,text,marks,onMark,saved,suggested}){
 const list=sentences(text);
 return <p className="hl-text">{list.map((t,i)=>{const k=markKey({record,field,text:t}),on=marks.has(k),old=!on&&saved?.has(k);
  return <span key={i}>{onMark?<button type="button" className={'hl-line'+(on?' on':old?' saved':'')+(on&&suggested?.has(k)?' sug':'')} aria-pressed={on} onClick={()=>onMark({record,field,text:t})}>{t}</button>:on?<mark className="hl-mark">{t}</mark>:t}{i<list.length-1?' ':''}</span>;})}</p>;
}
const reviewLabel=r=>(r.weekly?'Weekly review':'Review')+(r.date?' · '+formatDay(String(r.date).slice(0,10)):'')+(r.by?' · '+r.by:'');

// One period: plan, evidence, reflection, its saved reviews (each editable by those allowed), and (on request) its
// review form. Sentences of the plan and written reflection can be tapped to highlight them while a review of this
// period is open; "outside" lets the weekly review use those taps when no period review is open.
// A teacher's edits and notes on her saved plan (owner decision, 4 December 2026): when, her notes, and what she
// first submitted. The first submission time (ahead / same day / late) never changes.
function PlanChangeNote({change,teacher}){
 if(!change||(!change.edits&&!change.notes?.length))return null;
 return <div className="wr-plan-change">
  {change.edits>0&&<p className="hint">{teacher||'The teacher'} edited this plan {formatStamp(change.editedAt)}{change.edits>1?' ('+change.edits+' edits)':''}. The time it was first submitted is kept.</p>}
  {(change.notes||[]).map((n,i)=><div className="review-note" key={i}><b>Teacher's note · {formatStamp(n.at)}</b><p>{n.text}</p></div>)}
  {change.original&&<details><summary>View changes · first submitted plan</summary><p><b>Topic:</b> {change.original.topic||'—'}</p><pre className="wr-orig">{change.original.reflection}</pre></details>}
 </div>;
}
function PeriodCard({l,showClass,open,onOpen,onClose,onSaved,actor,outside,onEditWeekly,draftFor,assist}){
 const d=useDraft(),[saving,setSaving]=useState(false),[error,setError]=useState(''),[editing,setEditing]=useState(null);
 const formOpen=open||Boolean(editing);
 const saved=lessonMarks(l),draftMarks=new Set(d.marks.map(markKey));
 const marking=formOpen?{marks:draftMarks,onMark:d.mark,suggested:d.suggested}:outside?{marks:outside.marks,onMark:outside.onMark,saved,suggested:outside.suggested}:{marks:saved};
 const reviews=l.reviews||[];
 function startEdit(r){setEditing(r);d.load(r.review,r.highlights);setError('');}
 function close(){d.reset();setEditing(null);setError('');onClose?.();}
 async function save(e){e.preventDefault();if(saving||!ratingsReady(d.draft)||d.pending)return;setSaving(true);setError('');
  try{d.requestId.current ||= crypto.randomUUID();const review=withMarks(ratingsOf(d.draft),d.marks),assist=d.assist(review);
   if(editing)await lessonApi({action:'edit',recordId:l.recordId,reviewKey:editing.key,requestId:d.requestId.current,review,...(assist?{assist}:{})});
   else await lessonApi({action:'save',recordId:l.recordId,requestId:d.requestId.current,review,...(assist?{assist}:{})});
   const was=editing;d.reset();setEditing(null);onSaved?.(was?'updated':'saved');}catch(e){setError(e.message);}finally{setSaving(false);}}
 return <article className={'wr-period'+(formOpen?' open':'')}>
  <div className="wr-period-head"><span className="ta-pnum">{periodName(l.dayNumber)}</span>{typeName[l.periodType]&&<span className={'wr-ptype '+l.periodType}>{typeName[l.periodType]}</span>}<b>{showClass?classOf(l)+' — ':''}{l.topic}</b>{l.planChange?.edits>0&&<span className="pill blue" title={'Edited by the teacher '+formatStamp(l.planChange.editedAt)}>Edited</span>}{l.feedback?<span className="pill green">{l.feedback.weekly?'Weekly review':'Reviewed'}</span>:l.periodType==='substitute'?<span className="pill">Substitute · not for review</span>:<span className="pill amber">Awaiting review</span>}{!formOpen&&onOpen&&<button type="button" className="button" onClick={onOpen}><ClipboardCheck size={15}/>{l.feedback?'Add a review':'Review this period'}</button>}</div>
  {reviews.map(r=>{const can=mayEditReview(actor,{by:r.author});return <div className={'wr-done'+(editing?.key===r.key?' editing':'')} key={r.key||r.date}>
   <b>{reviewLabel(r)}</b>{actor?.isSuperAdmin&&<AssistTag note={assist?.[r.id]}/>}{r.editedBy&&<small className="wr-edited"><em>Updated</em>{r.editedBy!==r.by?'by '+r.editedBy:''}</small>}<p>{r.weekly?String(r.text).split('\n\n').slice(1).join('\n\n'):r.text}</p>
   {r.highlights?.filter(h=>String(h.record)===String(l.recordId)).length>0&&<small className="wr-hl-count"><Highlighter size={12}/>{r.highlights.filter(h=>String(h.record)===String(l.recordId)).length} highlighted in this period</small>}
   {can&&!formOpen&&(r.weekly?onEditWeekly&&<button type="button" className="text-button" onClick={()=>onEditWeekly(r)}><Pencil size={13}/>Edit weekly review</button>
    :<button type="button" className="text-button" onClick={()=>startEdit(r)}><Pencil size={13}/>Edit</button>)}
  </div>;})}
  <PlanChangeNote change={l.planChange} teacher={l.teacher}/>
  {formOpen&&<p className="hl-tip"><Highlighter size={14}/><span><b>Tap a line</b> of the plan or reflection to mark it yellow. Tap again to remove it.</span></p>}
  <details open={formOpen||saved.size>0||Boolean(outside&&[...outside.marks].some(k=>k.startsWith(l.recordId+'|')))}><summary>Lesson plan</summary>{l.plan.fields.map(f=><div className="review-plan-field" key={f.key}><b>{f.label}</b><MarkText record={l.recordId} field={f.key} text={f.text} {...marking}/></div>)}{l.plan.notes&&<div className="review-note"><MarkText record={l.recordId} field="notes" text={l.plan.notes} {...marking}/></div>}{!l.plan.fields.length&&!l.plan.notes&&<p className="hint">No written plan.</p>}</details>
  <Files title="Classroom activities" files={l.activities}/><Files title="Student written work" files={l.writing}/><Files title="Remedial support" files={l.remedial}/><Files title="Student portfolio / assessment" files={l.portfolio}/>
  {(l.writtenReflections||[]).map(r=><div className="wr-reflection" key={r.url}><span>After-class reflection</span>{['achievement','nextStep'].filter(k=>r.answers?.[k]).map(k=><MarkText key={k} record={l.recordId} field={'reflection.'+k} text={r.answers[k]} {...marking}/>)}</div>)}
  <Files title="After-class reflection" files={l.reflections}/>
  {!hasEvidence(l)&&!hasReflection(l)&&<p className="hint">No classroom evidence or reflection yet.</p>}
  {formOpen&&<form className="wr-inline" onSubmit={save}><h4>{editing?'Edit review · '+periodName(l.dayNumber):'Review '+periodName(l.dayNumber)}</h4>{error&&<p className="alert error" role="alert">{error}</p>}
   {editing&&<p className="hint">The earlier version is kept. {l.teacher||'The teacher'} will see this review as updated{editing.notedAt?' and can mark it noted again':''}.</p>}
   {!editing&&draftFor&&isTeam(actor)&&<AiDraftPanel kind="period" {...draftFor} teacher={l.teacher||draftFor.teacher} lessons={[l]} disabled={saving} onFill={v=>d.fill(v,filledReview(v,false))}/>}
   <Ratings draft={d.draft} edit={d.edit} disabled={saving} d={d}/>
   <p className="wr-hl-count"><Highlighter size={12}/>{d.marks.length?d.marks.length+(d.marks.length===1?' line':' lines')+' highlighted':'No lines highlighted'}</p>
   {d.pending&&pendingHint}
   <div className="modal-actions"><button type="button" className="button" disabled={saving} onClick={close}>Cancel</button><button className="button primary" disabled={saving||!ratingsReady(d.draft)||d.pending}>{saving?'Saving…':editing?'Save changes':'Save review for '+periodName(l.dayNumber)}</button></div></form>}
 </article>;
}
function Stats({items}){return <div className="wr-stats">{items.map(([n,l])=><div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div>;}

function Pickers({schools,school,setSchool,teachers,teacher,setTeacher,children}){
 return <div className="form-grid wr-pick">
  {schools.length>1&&<label className="field"><span>School</span><select value={school} onChange={e=>setSchool(e.target.value)}><option value="">Choose a school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label>}
  {setTeacher&&<label className="field"><span>Teacher</span><select value={teacher} disabled={!school} onChange={e=>setTeacher(e.target.value)}><option value="">Choose a teacher</option>{teachers.map(t=><option key={t}>{t}</option>)}</select></label>}
  {children}
 </div>;
}

function useWeek(school,teacher,week,reloadKey){
 const [view,setView]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[n,setN]=useState(0);
 useEffect(()=>{if(!school||!teacher){setView(null);return;}let live=true;setLoading(true);setError('');
  weeklyApi({action:'week',school,teacher,week}).then(d=>{if(live)setView(d);}).catch(e=>{if(live){setError(e.message);setView(null);}}).finally(()=>{if(live)setLoading(false);});
  return ()=>{live=false;};},[school,teacher,week,reloadKey,n]);
 return {view,loading,error,reload:()=>setN(x=>x+1)};
}

function DayWise({sel,set,schools,teachers,reloadKey,onSaved,actor}){
 const {view,loading,error,reload}=useWeek(sel.school,sel.teacher,weekRange(sel.date).from,reloadKey);
 const [open,setOpen]=useState(''),[show,setShow]=useState('all');
 const day=(view?.groups||[]).flatMap(g=>g.lessons).filter(l=>l.plannedDate===sel.date).sort((a,b)=>a.dayNumber-b.dayNumber);
 const shown=show==='awaiting'?day.filter(l=>!l.feedback):day;
 return <>
  <p className="hint">Choose a day and a teacher. Every period of that day, in order, with its plan, evidence and reflection. Review each period here.</p>
  <Pickers {...{schools,teachers}} school={sel.school} setSchool={v=>set({school:v,teacher:''})} teacher={sel.teacher} setTeacher={v=>set({teacher:v})}>
   <label className="field"><span>Date</span><input type="date" value={sel.date} onChange={e=>e.target.value&&set({date:e.target.value})}/><small>{longDay(sel.date)}</small></label>
   <label className="field"><span>Show</span><select value={show} onChange={e=>setShow(e.target.value)}><option value="all">All periods</option><option value="awaiting">Awaiting review</option></select></label>
  </Pickers>
  <div className="ta-filters wr-weeks"><button type="button" className="ta-chip" onClick={()=>set({date:addDays(sel.date,-1)})}><ChevronLeft size={13}/>Previous day</button><button type="button" className={'ta-chip'+(sel.date===istToday()?' on':'')} onClick={()=>set({date:istToday()})}>Today</button><button type="button" className="ta-chip" onClick={()=>set({date:addDays(sel.date,1)})}>Next day<ChevronRight size={13}/></button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {!sel.school||!sel.teacher?<p className="hint">Choose {schools.length>1&&!sel.school?'a school and ':''}a teacher.</p>
  :loading&&!view?<p role="status">Opening the day…</p>
  :!day.length?<p className="hint">{sel.teacher} has no lesson plans for {longDay(sel.date)}.</p>
  :<>
   <Stats items={[[day.length,'Periods planned'],[day.filter(hasEvidence).length,'With classroom evidence'],[day.filter(hasReflection).length,'With after-class reflection'],[day.filter(l=>l.feedback).length,'Reviewed']]}/>
   {shown.map(l=><PeriodCard key={l.key} l={l} showClass actor={actor} draftFor={{school:sel.school,teacher:sel.teacher,colleagues:teachers}} assist={view?.assist} open={open===l.key} onOpen={()=>setOpen(l.key)} onClose={()=>setOpen('')} onSaved={how=>{setOpen('');reload();onSaved?.((how==='updated'?'Review updated for ':'Review saved for ')+periodName(l.dayNumber)+'. '+sel.teacher+' will see it in their Feedback tab.');}}/>)}
   {!shown.length&&<p className="hint">Every period of this day has been reviewed.</p>}
  </>}
 </>;
}

function WeeklySubject({sel,set,schools,teachers,reloadKey,onSaved,actor}){
 const range=weekRange(sel.week),{view,loading,error,reload}=useWeek(sel.school,sel.teacher,range.from,reloadKey);
 const groups=view?.groups||[],group=groups.find(g=>g.key===sel.group)||groups[0];
 const d=useDraft(),[focus,setFocus]=useState(''),[saving,setSaving]=useState(false),[saveError,setSaveError]=useState(''),[open,setOpen]=useState(''),[editing,setEditing]=useState(null),formRef=useRef(null);
 useEffect(()=>{d.reset();setFocus('');setEditing(null);},[group?.key,range.from,sel.teacher]);
 const weeklyMarks={marks:new Set(d.marks.map(markKey)),onMark:d.mark,suggested:d.suggested};
 function startEdit(r){setEditing(r);d.load(r.review,r.highlights);setFocus(r.review?.focus||'');setSaveError('');setTimeout(()=>formRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),50);}
 function cancelEdit(){setEditing(null);d.reset();setFocus('');}
 const thisWeek=weekRange(istToday()).from,lastWeek=weekRange(addDays(istToday(),-7)).from;
 const ready=ratingsReady(d.draft)&&focus.trim()&&!d.pending;
 async function save(e){e.preventDefault();if(saving||!ready||!group)return;setSaving(true);setSaveError('');
  try{d.requestId.current ||= crypto.randomUUID();const review=withMarks({...ratingsOf(d.draft),focus:focus.trim()},d.marks),assist=d.assist(review),extra=assist?{assist}:{};
   const r=editing?await lessonApi({action:'edit',recordId:editing.recordId,reviewKey:editing.id,requestId:d.requestId.current,review,...extra})
    :await weeklyApi({action:'save',school:sel.school,teacher:sel.teacher,week:range.from,grade:group.grade,section:group.section,subject:group.subject,requestId:d.requestId.current,review,...extra});
   const was=editing;d.reset();setFocus('');setEditing(null);reload();onSaved?.((was?'Weekly review updated for ':'Weekly review saved for ')+r.periods+(r.periods===1?' period':' periods')+'. '+sel.teacher+' will see it in their Feedback tab.');
  }catch(e){setSaveError(e.message);}finally{setSaving(false);}}
 const days=group?[...new Set(group.lessons.map(l=>l.plannedDate))]:[];
 return <>
  <p className="hint">Choose the teacher, the subject (with its class) and the week. One review for that subject's week; single periods can still be reviewed below.</p>
  <Pickers {...{schools,teachers}} school={sel.school} setSchool={v=>set({school:v,teacher:'',group:''})} teacher={sel.teacher} setTeacher={v=>set({teacher:v,group:''})}>
   <label className="field"><span>Subject · class</span><select value={group?.key||''} disabled={!groups.length} onChange={e=>set({group:e.target.value})}>{!groups.length&&<option value="">{sel.teacher?'No plans this week':'Choose a teacher first'}</option>}{groups.map(g=><option key={g.key} value={g.key}>{subjectOf(g)} ({g.periods} {g.periods===1?'period':'periods'}){g.reviews.length?' · ✓ reviewed':''}</option>)}</select></label>
   <label className="field"><span>Week</span><input type="date" value={range.from} onChange={e=>e.target.value&&set({week:weekRange(e.target.value).from})}/><small>{weekLabel(range.from,range.to)}</small></label>
  </Pickers>
  <div className="ta-filters wr-weeks" role="group" aria-label="Week">{[[lastWeek,'Last week'],[thisWeek,'This week']].map(([w,l])=><button key={l} type="button" className={'ta-chip'+(range.from===w?' on':'')} aria-pressed={range.from===w} onClick={()=>set({week:w})}>{l}</button>)}<button type="button" className="ta-chip" onClick={()=>set({week:addDays(range.from,-7)})}><ChevronLeft size={13}/>Earlier</button><button type="button" className="ta-chip" onClick={()=>set({week:addDays(range.from,7)})}>Later<ChevronRight size={13}/></button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {!sel.school||!sel.teacher?<p className="hint">Choose {schools.length>1&&!sel.school?'a school and ':''}a teacher to see their week.</p>
  :loading&&!view?<p role="status">Opening the week…</p>
  :!groups.length?<p className="hint">{sel.teacher} has no lesson plans for {weekLabel(range.from,range.to)}.</p>
  :group&&<>
   <Stats items={[[group.periods,'Periods planned'],[group.withEvidence,'With classroom evidence'],[group.reflections,'With after-class reflection'],[group.lessons.filter(l=>l.feedback).length,'Reviewed']]}/>
   {days.map(day=><div className="wr-day" key={day}><h3>{weekday(day)}</h3>{group.lessons.filter(l=>l.plannedDate===day).map(l=><PeriodCard key={l.key} l={l} actor={actor} outside={weeklyMarks} draftFor={{school:sel.school,teacher:sel.teacher,colleagues:teachers}} assist={view?.assist} onEditWeekly={r=>{const w=group.reviews.find(x=>x.id===r.key);if(w)startEdit(w);}} open={open===l.key} onOpen={()=>setOpen(l.key)} onClose={()=>setOpen('')} onSaved={how=>{setOpen('');reload();onSaved?.((how==='updated'?'Review updated for ':'Review saved for ')+periodName(l.dayNumber)+'.');}}/>)}</div>)}
   {group.reviews.length>0&&<section className="wr-earlier"><h3>Weekly reviews for this week</h3>{group.reviews.map(r=><div className={'lr-review'+(editing?.id===r.id?' editing':'')} key={r.id}><b>{formatDay(String(r.date).slice(0,10))}{r.by?' · '+reviewerLabel(r.by):''}</b>{actor?.isSuperAdmin&&<AssistTag note={view?.assist?.[r.id]}/>}
    {r.editedBy&&<small className="wr-edited"><em>Updated</em>{reviewerLabel(r.editedBy)!==reviewerLabel(r.by)?'by '+reviewerLabel(r.editedBy):''}</small>}<p>{String(r.text).split('\n\n').slice(1).join('\n\n')}</p>
    {r.highlights?.length>0&&<small className="wr-hl-count"><Highlighter size={12}/>{r.highlights.length} {r.highlights.length===1?'line':'lines'} highlighted</small>}
    {mayEditReview(actor,{by:r.by})&&editing?.id!==r.id&&<button type="button" className="text-button" onClick={()=>startEdit(r)}><Pencil size={13}/>Edit</button>}</div>)}</section>}
   <form className="wr-form" ref={formRef} onSubmit={save}><h3>{editing?'Edit weekly review':group.reviews.length?'Add another weekly review':'Weekly review'} · {subjectOf(group)} · {weekLabel(view.from,view.to)}</h3>
    <p className="hint">{editing?'Change the ratings, remarks, focus or highlights. The earlier version is kept, and '+sel.teacher+' will see the review as updated.':'Rate planning, execution or both, with one or two sentences each, and add a focus for next week. It covers the '+group.periods+' '+(group.periods===1?'period':'periods')+' above.'}</p>
    {saveError&&<p className="alert error" role="alert">{saveError}</p>}
    {!editing&&isTeam(actor)&&<AiDraftPanel kind="weekly" school={sel.school} teacher={sel.teacher} colleagues={teachers} lessons={group.lessons} from={view.from} to={view.to} disabled={saving}
     onFill={v=>{d.fill(v,filledReview(v,true));setFocus(v.focus||'');setTimeout(()=>formRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),50);}}/>}
    <Ratings draft={d.draft} edit={d.edit} disabled={saving} d={d}/>
    <label className="field"><span>Focus for next week</span><textarea rows={focus.length>300?5:2} maxLength={1500} required disabled={saving} value={focus} placeholder="One clear focus the teacher can work on next week." onChange={e=>{d.requestId.current=null;setFocus(e.target.value);}}/></label>
    <p className="wr-hl-count"><Highlighter size={12}/>{d.marks.length?d.marks.length+(d.marks.length===1?' line':' lines')+' highlighted in this week\'s plans and reflections':'Tap lines of the plans or reflections above to highlight them'}</p>
    {d.pending&&pendingHint}
    <div className="modal-actions">{editing?<button type="button" className="button" disabled={saving} onClick={cancelEdit}>Cancel</button>:<button type="button" className="button" disabled={loading} onClick={reload}><RefreshCw size={15}/>Refresh week</button>}<button className="button primary" disabled={saving||!ready}>{saving?'Saving…':<><CircleCheck size={16}/>{editing?'Save changes':'Save weekly review'}</>}</button></div>
   </form>
  </>}
 </>;
}

// When a plan was submitted against its planned day: ✓ ahead, = same day, +n days late.
const timingLabel=x=>x.timing==='ahead'?'✓ ahead':x.timing==='same'?'= same day':x.timing==='late'?'+'+x.daysLate+(x.daysLate===1?' day late':' days late'):'—';
// Period number and type on every lesson (owner request, 28 November 2026): "P1 ✓ ahead", "P3 Remedial ✓", "P5 Substitute".
const typeName={remedial:'Remedial',substitute:'Substitute'};
const shortTiming=x=>x.timing==='ahead'?'✓':x.timing==='same'?'=':x.timing==='late'?'+'+x.daysLate:'';
const cellLabel=x=>(x.period?periodName(x.period,{short:true})+' ':'')+(x.periodType==='substitute'?'Substitute':x.periodType==='remedial'?('Remedial '+shortTiming(x)).trim():timingLabel(x));
// Lesson plan submissions PDF (owner decision, 3 December 2026): the date range of the filter bar at the top of the
// page (or the shown week where there is no filter bar), every week in it loaded as the grid loads it, following the
// Teacher and Subject filters: all teachers = school PDF, one teacher = teacher PDF.
const pdfDay=day=>new Date(day+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
const fileSafe=s=>String(s||'').normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,50)||'School';
// 16 December 2026 (owner report): in the week overview the PDF follows the week shown in the grid, so changing the week
// changes the PDF; the filter-bar period, when it differs, is offered as a second choice (`also`).
export function SubmissionsPdf({school,teacher,subject,names,from:shownFrom,to:shownTo,where='period from the filter bar at the top',also=null}){
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[reviews,setReviews]=useState(true);
 async function make(from=shownFrom,to=shownTo){
  setError('');setBusy('Loading lessons');
  try{
   const [{pdfModel,createWeekOverviewPdf,rangeWeeks,MAX_PDF_DAYS},{canvasRaster,loadLessonFont}]=await Promise.all([import('@/lib/school-success/week-overview-pdf'),import('@/lib/school-success/lesson-pdf-assets')]);
   if((Date.parse(to)-Date.parse(from))/86400000+1>MAX_PDF_DAYS)throw Error('Choose a period of up to 100 days for the PDF.');
   const list=rangeWeeks(from,to),weeks=[];
   for(const [i,w] of list.entries()){setBusy(list.length>1?`Loading week ${i+1} of ${list.length}`:'Loading lessons');weeks.push({week:w.week,view:await weeklyApi({action:'overview',school,week:w.week})});}
   const statuses=(await dayApi({action:'read',school,from,to}).catch(()=>({statuses:[]}))).statuses||[];
   setBusy('Laying out the PDF');try{await loadLessonFont();}catch{}
   const doc=createWeekOverviewPdf(pdfModel({school,from,to,weeks,statuses,teacher,subject,roster:names}),{raster:canvasRaster(),reviews});
   const url=URL.createObjectURL(doc.output('blob')),a=document.createElement('a');a.href=url;a.download=`Lesson_plan_submissions_${fileSafe(teacher||school)}_${from}_${to}.pdf`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){setError(e.message||'The PDF could not be made.');}finally{setBusy('');}
 }
 return <div className="wo-pdf"><button type="button" className="button" disabled={!!busy||!school} onClick={()=>make()}><Download size={15}/>{busy?busy+'…':(teacher?'Teacher PDF':'School PDF')+' · '+pdfDay(shownFrom)+' – '+pdfDay(shownTo)}</button>{also&&<button type="button" className="text-button wo-pdf-also" disabled={!!busy||!school} onClick={()=>make(also.from,also.to)}>Or the filter period · {pdfDay(also.from)} – {pdfDay(also.to)}</button>}<label className="wo-pdf-reviews"><input type="checkbox" checked={reviews} onChange={e=>setReviews(e.target.checked)}/> Show review status in the PDF</label><small>{teacher?teacher:'All teachers'}{subject?' · '+subject:''}{where?' · '+where:''}</small>{error&&<p className="alert error" role="alert">{error}</p>}</div>;
}
// Plan peek (owner request, 16 December 2026): on a laptop, resting the pointer on a lesson in the week overview shows
// the teacher's whole plan in a card beside it, without opening anything. The plan comes from the same week read as
// the day-wise review, loaded once per teacher and week and kept until the grid reloads. Clicking still opens the review.
function PeekEvidence({lesson,onView}){
 const sections=evidenceSections(lesson),written=(lesson.writtenReflections||[]).flatMap(r=>['achievement','nextStep'].map(k=>r.answers?.[k]).filter(Boolean));
 if(!sections.length&&!written.length)return <div className="wo-peek-ev"><b>Classroom evidence</b><p className="hint">No evidence shared for this lesson yet.</p></div>;
 return <div className="wo-peek-ev"><b>Classroom evidence</b>{sections.map(([title,files])=><div key={title} className="wo-peek-ev-row"><small>{title} · {files.length}</small><div className="wo-peek-ev-files">
  {files.map((f,i)=>{const kind=kindOf(f);return <button type="button" key={f.url} className={'wo-peek-ev-file'+(kind==='Photo'?' photo':'')} title={f.label} aria-label={'View '+f.label} onClick={()=>onView(files,i,title)}>{kind==='Photo'?<img src={f.url} alt="" loading="lazy"/>:<span>{kind}</span>}</button>;})}
 </div></div>)}{written.length>0&&<div className="wo-peek-ev-row"><small>Written reflection</small>{written.map((t,i)=><p key={i}>{t}</p>)}</div>}</div>;
}
const canHover=()=>typeof window!=='undefined'&&window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
export function peekPosition(rect,card,viewport){
 const gap=10,w=card.width,h=card.height,right=rect.right+gap+w<=viewport.width-8;
 const left=right?rect.right+gap:Math.max(8,rect.left-gap-w);
 const top=Math.min(Math.max(8,rect.top),Math.max(8,viewport.height-h-8));
 return {left,top};
}
function PlanPeek({peek,lesson,error,onEnter,onLeave,onView}){
 const ref=useRef(null),[pos,setPos]=useState(null);
 useEffect(()=>{const el=ref.current;if(!el)return;const r=el.getBoundingClientRect();setPos(peekPosition(peek.rect,{width:r.width,height:r.height},{width:window.innerWidth,height:window.innerHeight}));},[peek.recordId,Boolean(lesson),error]);
 const x=peek.cell,sub=x.periodType==='substitute';
 return <div ref={ref} className="wo-peek" role="tooltip" id="wo-peek" style={pos?{left:pos.left,top:pos.top}:{left:-9999,top:0}} onMouseEnter={onEnter} onMouseLeave={onLeave}>
  <div className="wo-peek-head"><b>{peek.teacher}</b><small>{[x.period?periodName(x.period):'',longDay(x.day),peek.subject,typeName[x.periodType]].filter(Boolean).join(' · ')}</small></div>
  {x.topic&&<h4>{x.topic}</h4>}
  {lesson?<div className="wo-peek-plan">{lesson.plan.fields.map(f=><div key={f.key}><b>{f.label}</b><p>{f.text}</p></div>)}{lesson.plan.notes&&<div><b>Notes</b><p>{lesson.plan.notes}</p></div>}{!lesson.plan.fields.length&&!lesson.plan.notes&&<p className="hint">No written plan.</p>}<PeekEvidence lesson={lesson} onView={onView}/></div>
   :error?<p className="hint">The plan could not be opened here. Click the lesson to open it.</p>:<p className="hint" role="status">Opening the plan…</p>}
  <p className="wo-peek-foot">{[x.submittedAt?'Submitted '+formatStamp(x.submittedAt)+(x.timing&&!sub?' · '+timingLabel(x):''):'',x.edited?'Edited later by the teacher':'',sub?'Substitute class · not for review':x.reviewed?(x.weekly?'Reviewed in the weekly review':'Reviewed'):'Not reviewed yet'].filter(Boolean).join(' · ')}<br/><span>Click the lesson to open the review · click a file to view it here</span></p>
 </div>;
}
function usePlanPeek(school,week,reloadKey){
 const cache=useRef(new Map()),timer=useRef(null),[peek,setPeek]=useState(null),[,tick]=useState(0),viewer=useEvidenceViewer();
 useEffect(()=>{cache.current=new Map();setPeek(null);},[school,week,reloadKey]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const load=teacher=>{const key=teacher+'|'+week;if(cache.current.has(key))return;cache.current.set(key,{loading:true});
  weeklyApi({action:'week',school,teacher,week}).then(d=>{cache.current.set(key,{lessons:new Map((d.groups||[]).flatMap(g=>g.lessons).map(l=>[String(l.recordId),l]))});})
   .catch(()=>cache.current.set(key,{error:true})).finally(()=>tick(n=>n+1));};
 const show=(e,teacher,cell,subject)=>{if(!canHover())return;const rect=e.currentTarget.getBoundingClientRect();clearTimeout(timer.current);
  timer.current=setTimeout(()=>{load(teacher);setPeek({teacher,cell,subject,recordId:String(cell.recordId),rect});},peek?60:280);};
 const hide=()=>{clearTimeout(timer.current);timer.current=setTimeout(()=>setPeek(null),160);};
 const keep=()=>clearTimeout(timer.current);
 const entry=peek&&cache.current.get(peek.teacher+'|'+week);
 const card=peek&&<PlanPeek peek={peek} lesson={entry?.lessons?.get(peek.recordId)} error={Boolean(entry?.error||(entry?.lessons&&!entry.lessons.has(peek.recordId)))} onEnter={keep} onLeave={hide} onView={(files,i,title)=>{clearTimeout(timer.current);setPeek(null);viewer.open(files,i,title);}}/>;
 return {show:(...a)=>{if(!viewer.isOpen)show(...a);},hide,close:()=>{clearTimeout(timer.current);setPeek(null);},card:<>{card}{viewer.node}</>};
}

function WeekOverview({sel,set,schools,roster,reloadKey,openWeekly,openDay,from,to,active}){
 const range=weekRange(sel.week),peekCard=usePlanPeek(sel.school,weekRange(sel.week).from,reloadKey),[view,setView]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[subject,setSubject]=useState(''),[show,setShow]=useState('all'),[who,setWho]=useState('');
 useEffect(()=>{setWho('');},[sel.school]);
 useEffect(()=>{if(!sel.school){setView(null);return;}let live=true;setLoading(true);setError('');
  weeklyApi({action:'overview',school:sel.school,week:range.from}).then(d=>{if(live)setView(d);}).catch(e=>{if(live){setError(e.message);setView(null);}}).finally(()=>{if(live)setLoading(false);});return ()=>{live=false;};},[sel.school,range.from,reloadKey]);
 // Day status (owner decision, 28 November 2026): what each teacher marked each day; the principal can correct it.
 const [statuses,setStatuses]=useState(new Map()),[dayTick,setDayTick]=useState(0),[dayEdit,setDayEdit]=useState(null),[dayNotice,setDayNotice]=useState('');
 useEffect(()=>{if(!sel.school){setStatuses(new Map());return;}let live=true;
  dayApi({action:'read',school:sel.school,from:range.from,to:range.to}).then(d=>{if(live)setStatuses(new Map((d.statuses||[]).map(s=>[s.teacher+'|'+s.date,s])));}).catch(()=>{if(live)setStatuses(new Map());});
  return ()=>{live=false;};},[sel.school,range.from,reloadKey,dayTick]);
 const planned=new Map((view?.teachers||[]).map(t=>[t.teacher,t.groups]));
 const names=[...new Set([...roster.filter(r=>r.school===sel.school).map(r=>r.name),...planned.keys()])].sort((a,b)=>a.localeCompare(b));
 const subjects=[...new Set((view?.teachers||[]).flatMap(t=>t.groups.map(g=>g.subject)))].sort();
 // Filters (owner request, 28 November 2026): one teacher or all, one subject or all, and all subjects or only those
 // still awaiting their weekly review (a class and subject with lessons to review and no weekly review yet).
 const awaiting=g=>!g.weeklyReviewed&&(g.lessons||[]).some(x=>x.periodType!=='substitute');
 // Evidence (owner request, 16 December 2026): "Lessons without evidence" keeps only the lessons (not substitute) with no
 // classroom evidence shared yet, so the team can see whom to remind.
 const noEvidence=x=>x.periodType!=='substitute'&&!x.evidence;
 const bySubject=g=>show==='noevidence'?{...g,lessons:(g.lessons||[]).filter(noEvidence)}:g;
 const keep=g=>show==='all'||(show==='awaiting'?awaiting(g):g.lessons.length>0);
 const rows=names.filter(name=>!who||name===who).map(name=>({name,groups:(planned.get(name)||[]).filter(g=>!subject||g.subject===subject).map(bySubject).filter(keep)})).filter(r=>show==='all'||r.groups.length);
 // Substitute classes are shown but not counted (period types, 28 November 2026).
 const shown=rows.flatMap(r=>r.groups.flatMap(g=>g.lessons||[])),lessons=shown.filter(x=>x.periodType!=='substitute'),count=t=>lessons.filter(x=>x.timing===t).length;
 const substitutes=shown.length-lessons.length,remedial=lessons.filter(x=>x.periodType==='remedial').length;
 // Monday to Saturday, and Sunday too when something is planned for it.
 const days=[0,1,2,3,4,5,6].map(i=>addDays(range.from,i)).filter((d,i)=>i<6||lessons.some(x=>x.day===d));
 const thisWeek=weekRange(istToday()).from,lastWeek=weekRange(addDays(istToday(),-7)).from;
 return <>
  <p className="hint">Every teacher's lessons this week, by class and subject and by day: when each plan was submitted (✓ ahead, = same day, +n days late) whether it is reviewed, and the classroom evidence shared (camera mark and number of files). Tap a lesson for the day-wise review; tap the weekly review to open it.</p>
  <Pickers schools={schools} school={sel.school} setSchool={v=>set({school:v})} teachers={[]}>
   <label className="field"><span>Week</span><input type="date" value={range.from} onChange={e=>e.target.value&&set({week:weekRange(e.target.value).from})}/><small>{weekLabel(range.from,range.to)}</small></label>
   <label className="field"><span>Teacher</span><select value={who} onChange={e=>setWho(e.target.value)}><option value="">All teachers</option>{names.map(n=><option key={n}>{n}</option>)}</select></label>
   <label className="field"><span>Subject</span><select value={subject} onChange={e=>setSubject(e.target.value)}><option value="">All subjects</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
   <label className="field"><span>Show</span><select value={show} onChange={e=>setShow(e.target.value)}><option value="all">All subjects</option><option value="awaiting">Subjects awaiting weekly review</option><option value="noevidence">Lessons without evidence</option></select></label>
  </Pickers>
  <div className="ta-filters wr-weeks">{[[lastWeek,'Last week'],[thisWeek,'This week']].map(([w,l])=><button key={l} type="button" className={'ta-chip'+(range.from===w?' on':'')} onClick={()=>set({week:w})}>{l}</button>)}<button type="button" className="ta-chip" onClick={()=>set({week:addDays(range.from,-7)})}><ChevronLeft size={13}/>Earlier</button><button type="button" className="ta-chip" onClick={()=>set({week:addDays(range.from,7)})}>Later<ChevronRight size={13}/></button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {!sel.school?<p className="hint">Choose a school.</p>:loading&&!view?<p role="status">Opening the week…</p>:view&&<>
   <SubmissionsPdf school={sel.school} teacher={who} subject={subject} names={names} from={range.from} to={range.to} where="the week shown" also={from&&to&&(from!==range.from||to!==range.to)?{from,to}:null}/>
   <Stats items={[[lessons.length,show==='noevidence'?'Lessons without evidence this week':'Lessons planned this week'+(substitutes?' (+'+substitutes+' substitute)':'')],[count('ahead'),'Planned ahead'],[count('same'),'Planned the same day'],[count('late'),'Written after the lesson'],...(remedial?[[remedial,'Remedial classes']]:[]),[lessons.filter(x=>x.reviewed).length+' of '+lessons.length,'Lessons reviewed'],...(show==='noevidence'?[]:[[lessons.filter(x=>x.evidence>0).length+' of '+lessons.length,'Lessons with evidence']])]}/>
   <div className="table-scroll"><table className="wo-grid"><thead><tr><th>Class · subject</th>{days.map(d=><th key={d}>{weekday(d)}</th>)}<th>This week</th><th>Weekly review</th></tr></thead><tbody>
    {rows.map(r=>{const gs=planned.get(r.name)||[];return <Fragment key={r.name}>
     <tr className="wo-t"><td colSpan={days.length+3}><button type="button" className="text-button wo-name" onClick={()=>openDay(r.name)}><b>{r.name}</b></button><small>{gs.length?gs.filter(g=>g.weeklyReviewed).length+' of '+gs.length+(gs.length===1?' subject':' subjects')+' reviewed weekly':'No plans this week'}</small><button type="button" className="text-button wo-open" onClick={()=>openDay(r.name)}>Open day-wise ›</button></td></tr>
     <tr className="wo-ds"><td className="wo-cs">This day</td>{days.map(d=>{const s=statuses.get(r.name+'|'+d);
      return <td key={d}><button type="button" className={'wo-st '+(s?s.status:'none')} title={s?[statusLabel(s),s.from!==s.to?weekday(s.from)+' – '+weekday(s.to):'',s.changedByLeader?'Changed by '+(reviewerLabel(s.by)||'the school'):'Marked by the teacher',s.teacherMark?'Teacher marked: '+statusLabel(s.teacherMark):'',s.note?'Note: '+s.note:'','Click to change'].filter(Boolean).join('\n'):'Present · click to mark or change'}
       onClick={()=>{setDayNotice('');setDayEdit({teacher:r.name,date:d,saved:s||null});}}>{s?<>{shortLabel(s)}{s.changedByLeader&&<em>✎</em>}</>:<span aria-label="Present">·</span>}</button></td>;})}<td colSpan={2}/></tr>
     {!r.groups.length?<tr><td colSpan={days.length+3} className="wo-none">{gs.length?'No plans for this subject':'No lesson plans for this week'}</td></tr>
     :r.groups.map(g=>{const all=g.lessons||[],ls=all.filter(x=>x.periodType!=='substitute'),n=ls.length;return <tr key={g.key}><td className="wo-cs">{subjectOf(g)}</td>
      {days.map(d=>{const here=all.filter(x=>x.day===d);return <td key={d}>{here.length?here.map(x=>{const sub=x.periodType==='substitute';return <button type="button" key={x.recordId} className={'wo-pl '+(sub?'sub':(x.timing||'none'))+(x.periodType==='remedial'?' rem':'')+(active?.kind==='day'&&active.teacher===r.name&&active.date===d?' wo-active':'')} aria-current={active?.kind==='day'&&active.teacher===r.name&&active.date===d?'true':undefined} aria-label={[(x.period?periodName(x.period):'')+' · '+weekday(x.day)+(typeName[x.periodType]?' · '+typeName[x.periodType]:''),x.topic,x.submittedAt?'Plan submitted '+formatStamp(x.submittedAt)+(x.timing&&!sub?' · '+timingLabel(x):''):'',x.edited?'Edited later by the teacher':'',x.evidence?x.evidence+(x.evidence===1?' evidence file':' evidence files'):'No evidence shared yet',sub?'Substitute class · not for review':x.reviewed?(x.weekly?'Reviewed in the weekly review':'Reviewed'):'Not reviewed yet'].filter(Boolean).join(' · ')} aria-describedby={peekCard.card?'wo-peek':undefined}
       onMouseEnter={e=>peekCard.show(e,r.name,x,subjectOf(g))} onMouseLeave={peekCard.hide} onFocus={e=>peekCard.show(e,r.name,x,subjectOf(g))} onBlur={peekCard.hide} onClick={()=>{peekCard.close();openDay(r.name,d);}}><b>{cellLabel(x)}{x.edited&&<em className="wo-ed" aria-label="edited">✎</em>}</b><small className={x.reviewed&&!sub?'ok':''}>{sub?'not for review':x.reviewed?(x.weekly?'● Weekly':'● Reviewed'):'○ Awaiting'}{x.evidence>0&&<span className="wo-ev" aria-hidden="true"><Camera size={11}/>{x.evidence}</span>}</small></button>;}):<span className="wo-dot">·</span>}</td>;})}
      <td className="wo-sum">{n?<>{ls.filter(x=>x.timing==='ahead').length} of {n} ahead<br/>{ls.filter(x=>x.reviewed).length} of {n} reviewed{show==='noevidence'?<><br/>{n} without evidence</>:<><br/>{ls.filter(x=>x.evidence>0).length} of {n} with evidence</>}</>:null}{all.length>n?<>{n?<br/>:null}{all.length-n} substitute</>:null}</td>
      <td>{n?<button type="button" className={'wo-wk '+(g.weeklyReviewed?'ok':'wait')+(active?.kind==='weekly'&&active.teacher===r.name&&active.group===g.key?' wo-active':'')} aria-current={active?.kind==='weekly'&&active.teacher===r.name&&active.group===g.key?'true':undefined} onClick={()=>openWeekly(r.name,g.key)}>{g.weeklyReviewed?'Weekly review done':'Awaiting weekly review'}</button>:<span className="wo-dot">—</span>}</td></tr>;})}
    </Fragment>;})}
   </tbody></table></div>
   {(view.cancelled||[]).filter(c=>(!who||c.teacher===who)&&(!subject||c.subject===subject)).length>0&&<details className="wo-cancelled"><summary>Plans cancelled by teachers this week ({(view.cancelled||[]).filter(c=>(!who||c.teacher===who)&&(!subject||c.subject===subject)).length})</summary>
    <p className="hint">Cancelled plans are not counted anywhere. They are kept, not deleted.</p>
    <ul>{(view.cancelled||[]).filter(c=>(!who||c.teacher===who)&&(!subject||c.subject===subject)).map((c,i)=><li key={i}><b>{c.teacher}</b> · {weekday(c.plannedOn)} · {[c.grade,c.section&&c.section!=='Not Applicable'?c.section:'',c.subject].filter(Boolean).join(' ')} · {c.topic||'—'}<small>{cancelReasonLabel(c.reason)}{c.other?': '+c.other:''} · cancelled {formatStamp(c.at)}</small></li>)}</ul></details>}
   {!rows.length&&<p className="hint">{show==='awaiting'?'Nothing is awaiting a weekly review for these filters.':'No teacher matches these filters.'}</p>}
  </>}
  {dayNotice&&<p className="alert success" role="status">{dayNotice}</p>}
  {dayEdit&&<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setDayEdit(null);}}><section role="dialog" aria-modal="true" aria-labelledby="ds-title" className="modal ds-modal">
   <div className="card-head"><h2 id="ds-title">{dayEdit.teacher} · {longDay(dayEdit.date)}</h2><button type="button" className="icon" aria-label="Close" onClick={()=>setDayEdit(null)}>✕</button></div>
   <DayStatus leader teacherName={dayEdit.teacher} date={dayEdit.date} saved={dayEdit.saved} api={body=>dayApi({...body,school:sel.school,teacher:dayEdit.teacher})}
    onSaved={s=>{setDayEdit(null);setDayTick(n=>n+1);setDayNotice(dayEdit.teacher+' · '+longDay(dayEdit.date)+': '+(s?statusLabel(s):'Present')+'. The teacher will see the change.');}}/>
  </section></div>}
  {peekCard.card}
 </>;
}

// tab: 'day' | 'weekly' | 'overview' | 'report' (the weekly principal report, School Success team only). compact: inside the principal's phone dashboard.
// tab (optional): shown screen, chosen outside (the principal's bottom tabs) — the tab strip is then hidden.
// initial: a starting teacher, date, week or subject group; onSelect: told of every change of selection.
// sidePanel (school leaders, owner decision 14 December 2026): on the week overview, a lesson or a subject's weekly
// review opens beside the grid (full screen on a phone) instead of moving to another screen; the grid stays and
// refreshes after each save.
export default function ReviewScreens({data,school:initialSchool='',reloadKey=0,onSaved,compact=false,initialTab='overview',tab:shownTab,onTab,initial={},onSelect,from='',to='',sidePanel=false}){
 const roster=data?.roster||[],schools=[...new Set(roster.map(r=>r.school))].filter(Boolean).sort();
 const [ownTab,setOwnTab]=useState(initialTab),[notice,setNotice]=useState(''),tab=shownTab||ownTab;
 // When the screen is chosen outside (the principal's Weekly tab), moving from the overview to a subject or a day is
 // passed back through onTab.
 const setTab=(k,change)=>shownTab&&onTab?onTab(k,change||{}):setOwnTab(k);
 const [sel,setSel]=useState(()=>({school:initialSchool&&schools.includes(initialSchool)?initialSchool:schools.length===1?schools[0]:'',teacher:'',date:istToday(),week:weekRange(istToday()).from,group:'',
  ...Object.fromEntries(Object.entries(initial).filter(([k,v])=>v&&['teacher','date','week','group'].includes(k)))}));
 useEffect(()=>{onSelect?.(sel);},[sel]);
 const set=change=>{setSel(s=>({...s,...change}));setNotice('');};
 const teachers=[...new Set(roster.filter(r=>r.school===sel.school).map(r=>r.name))].sort((a,b)=>a.localeCompare(b));
 const saved=m=>{setNotice(m);onSaved?.(m);};
 const common={sel,set,schools,teachers,reloadKey,onSaved:saved,actor:data?.actor};
 const [side,setSide]=useState(null),[sideNotice,setSideNotice]=useState(''),[gridTick,setGridTick]=useState(0),closeRef=useRef(null);
 const openSide=(kind,change)=>{setSide({kind,sel:{...sel,...change}});setSideNotice('');};
 useEffect(()=>{if(!side)return;closeRef.current?.focus();const key=e=>{if(e.key==='Escape')setSide(null);};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);},[side?.kind]);
 useEffect(()=>{if(tab!=='overview')setSide(null);},[tab]);
 const sideCommon=side&&{...common,sel:side.sel,set:change=>{setSide(x=>x&&{...x,sel:{...x.sel,...change}});setSideNotice('');},reloadKey:reloadKey+gridTick,onSaved:m=>{setSideNotice(m);setGridTick(n=>n+1);onSaved?.(m);}};
 const dayFor=(teacher,date)=>date||(sel.week<=istToday()&&istToday()<=addDays(sel.week,6)?istToday():sel.week);
 return <section className={'card lesson-records weekly-review review-screens'+(compact?' compact':'')}>
  {!shownTab&&<div className="rs-tabs" role="tablist" aria-label="Review type">{(compact?[['day','Day-wise'],['weekly','Weekly'],['overview','Overview']]:[['day','Day-wise · period by period'],['weekly','Weekly · subject-wise'],['overview','Week overview'],...(isTeam(data?.actor)?[['report','Principal report']]:[])]).map(([k,l])=><button key={k} type="button" role="tab" aria-selected={tab===k} className={tab===k?'on':''} onClick={()=>{setTab(k);setNotice('');}}>{l}</button>)}</div>}
  {notice&&<p className="alert success" role="status">{notice}</p>}
  {tab==='day'&&<DayWise {...common}/>}
  {tab==='weekly'&&<WeeklySubject {...common}/>}
  {tab==='report'&&isTeam(data?.actor)&&<PrincipalReportEditor sel={sel} set={set} schools={schools}/>}
  {tab==='overview'&&<WeekOverview sel={sel} set={set} schools={schools} roster={roster} reloadKey={reloadKey} from={from} to={to}
   reloadKey={reloadKey+gridTick} active={side&&{kind:side.kind,teacher:side.sel.teacher,date:side.sel.date,group:side.sel.group}}
   openWeekly={(teacher,group)=>{if(sidePanel)return openSide('weekly',{teacher,group,week:sel.week});set({teacher,group});setTab('weekly',{teacher,group,week:sel.week});}}
   openDay={(teacher,date)=>{const change={teacher,date:dayFor(teacher,date)};if(sidePanel)return openSide('day',change);set(change);setTab('day',change);}}/>}
  {side&&tab==='overview'&&<aside className="rs-panel" role="dialog" aria-modal="false" aria-labelledby="rs-panel-title">
   <div className="rs-panel-head"><button type="button" ref={closeRef} className="rs-panel-back" onClick={()=>setSide(null)}><ArrowLeft size={16}/>Week</button>
    <h2 id="rs-panel-title">{side.kind==='day'?'Day-wise review':'Weekly review'}<small>{side.sel.teacher}{side.kind==='day'?' · '+longDay(side.sel.date):''}</small></h2>
    <button type="button" className="icon rs-panel-x" aria-label="Close" onClick={()=>setSide(null)}><X size={18}/></button></div>
   <div className="rs-panel-body">{sideNotice&&<p className="alert success" role="status">{sideNotice}</p>}{side.kind==='day'?<DayWise key={side.sel.teacher} {...sideCommon}/>:<WeeklySubject key={side.sel.teacher} {...sideCommon}/>}</div>
  </aside>}
 </section>;
}
