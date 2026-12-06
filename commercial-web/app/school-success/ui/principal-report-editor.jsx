'use client';
// The School Success team prepares a school's weekly principal report (principal-report.js): the portal counts the
// numbers; the team writes what went well, needs attention, teachers to support and the focus, by hand or drafted
// with their own AI chat (Copy for AI → paste the reply → Fill the form). Publish puts it in the principal's app;
// Share on WhatsApp, Download PDF and Copy text follow. Super Admin and consultants only.
import {useEffect,useState} from 'react';
import {Copy,ClipboardPaste,Sparkles,Plus,X,Send,ChevronLeft,ChevronRight} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {weekLabel} from '@/lib/school-success/lesson-reviews';
import {weekRange} from '@/lib/school-success/day-periods';
import {REPORT_LIMITS,reportMasker,reportCopy,parseReportReply,wordsLength} from '@/lib/school-success/principal-report';
import {studentNames} from './ai-draft-panel';
import {ReportView,ReportActions} from './principal-report-view';

const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const addDays=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const when=iso=>new Date(iso).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
const empty={good:[''],attention:[''],support:[],focus:''};
async function api(body){
 const r=await successFetch('/api/school-success/principal-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load the report. Please try again.');return d;
}
// The words as they are sent: empty points left out.
const tidy=w=>({good:w.good.map(s=>s.trim()).filter(Boolean),attention:w.attention.map(s=>s.trim()).filter(Boolean),
 support:w.support.map(s=>({teacher:s.teacher.trim(),note:s.note.trim()})).filter(s=>s.teacher||s.note),focus:w.focus.trim()});

function Points({title,list,max,onChange,placeholder}){
 return <><h3>{title}</h3>
  {list.map((t,i)=><div className="pr-item" key={i}><textarea rows={2} maxLength={REPORT_LIMITS.item} value={t} placeholder={placeholder} aria-label={title+' '+(i+1)} onChange={e=>onChange(list.map((x,j)=>j===i?e.target.value:x))}/>
   <button type="button" className="icon" aria-label={'Remove point '+(i+1)} onClick={()=>onChange(list.filter((_,j)=>j!==i))}><X size={15}/></button></div>)}
  {list.length<max&&<button type="button" className="text-button" onClick={()=>onChange([...list,''])}><Plus size={14}/>Add a point</button>}
 </>;
}

function DraftPanel({school,numbers,onFill}){
 const [open,setOpen]=useState(false),[made,setMade]=useState(null),[reply,setReply]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[manual,setManual]=useState(''),[report,setReport]=useState(null);
 async function build(){
  const students=await studentNames(school);
  const m=reportMasker({school,teachers:numbers.teachers.map(t=>t.teacher),students});
  return {text:reportCopy({numbers,school,mask:m.mask,codes:m.codes}),names:m.names,students:students.length};
 }
 async function copy(){setBusy(true);setError('');setManual('');
  try{const c=await build();setMade(c);try{await navigator.clipboard.writeText(c.text);}catch{setManual(c.text);}}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function fill(){setError('');setReport(null);
  try{const c=made||await build();if(!made)setMade(c);
   const r=parseReportReply(reply,{names:c.names});
   if(!r.good.length&&!r.attention.length&&!r.focus){setReport({empty:true});return;}
   onFill({good:r.good,attention:r.attention,support:r.support,focus:r.focus});setReport(r);
  }catch(e){setError(e.message);}}
 if(!open)return <div className="ai-draft closed"><button type="button" className="button" onClick={()=>setOpen(true)}><Sparkles size={15}/>Draft from a chat reply</button><small>School Success team only. Principals do not see this.</small></div>;
 return <div className="ai-draft">
  <div className="ai-draft-head"><b><Sparkles size={15}/>Draft from a chat reply</b><button type="button" className="text-button" onClick={()=>setOpen(false)}>Close</button></div>
  <ol className="ai-steps">
   <li><span>Copy the instructions, this week's numbers and the weekly reviews saved this week. Names are hidden (teachers T1, T2…, the school S1, children). No photos, files or lesson plans are included.</span>
    <button type="button" className="button" disabled={busy} onClick={copy}><Copy size={15}/>{busy?'Preparing…':'Copy for AI'}</button>
    {made&&!manual&&<small className="ai-ok" role="status">Copied. Start a new chat and paste it.{made.students?'':' This school has no student list, so check the text for children\'s names before pasting.'}</small>}
    {manual&&<label className="field"><span>Copying was blocked by the browser. Select all of this text and copy it.</span><textarea readOnly rows={5} value={manual} onFocus={e=>e.target.select()}/></label>}
   </li>
   <li><span>Paste the chat's reply here.</span>
    <textarea rows={6} value={reply} placeholder={'WENT WELL:\n- …'} onChange={e=>{setReply(e.target.value);setReport(null);}}/>
    <button type="button" className="button primary" disabled={!reply.trim()} onClick={fill}><ClipboardPaste size={15}/>Fill the form</button>
   </li>
  </ol>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {report?.empty&&<p className="alert error" role="alert">The reply does not follow the format, so nothing was filled. Copy again and paste the full reply.</p>}
  {report&&!report.empty&&<div className="ai-report" role="status"><p>The form is filled. Read and edit everything before publishing.</p>
   {report.missing.length>0&&<p className="ai-warn">Missing from the reply: {report.missing.join(', ')}. Fill these in yourself.</p>}
   {report.tooLong.length>0&&<p className="ai-warn">Shortened to {REPORT_LIMITS.item} characters: {report.tooLong.join(', ')}.</p>}
   {report.unknownCodes.length>0&&<p className="ai-warn">The reply mentions {report.unknownCodes.join(', ')}, which the portal did not create. Check those sentences.</p>}
   {report.support.some(s=>!s.teacher)&&<p className="ai-warn">A teacher to support has no name. Choose the teacher.</p>}
   {report.extra>0&&<p className="ai-warn">Only the first points were used ({REPORT_LIMITS.good} per list).</p>}
  </div>}
 </div>;
}

export default function PrincipalReportEditor({sel,set,schools}){
 const range=weekRange(sel.week),[data,setData]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const [words,setWords]=useState(empty),[snapshot,setSnapshot]=useState(''),[published,setPublished]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{if(!sel.school){setData(null);return;}let live=true;setLoading(true);setError('');setNotice('');
  api({action:'build',school:sel.school,week:range.from}).then(d=>{if(!live)return;setData(d);setPublished(d.report);setSnapshot('');
   setWords(d.report?{good:d.report.words.good,attention:d.report.words.attention,support:d.report.words.support,focus:d.report.words.focus}:empty);})
   .catch(e=>{if(live){setError(e.message);setData(null);}}).finally(()=>{if(live)setLoading(false);});
  return ()=>{live=false;};},[sel.school,range.from]);
 const sent=tidy(words),length=wordsLength(sent),teachers=(data?.numbers.teachers||[]).map(t=>t.teacher);
 const ready=sent.focus&&(sent.good.length||sent.attention.length)&&length<=REPORT_LIMITS.total&&sent.support.every(s=>s.teacher);
 const change=part=>{setWords(w=>({...w,...part}));setNotice('');};
 async function publish(){
  if(published&&!confirm('This replaces the report the school sees for this week. The earlier version is kept. Publish?'))return;
  setBusy(true);setError('');
  try{const d=await api({action:'publish',school:sel.school,week:range.from,words:sent,...(snapshot?{assist:{fromReply:true,edited:JSON.stringify(sent)!==snapshot}}:{})});
   setPublished(d.report);setSnapshot('');setNotice('Published. The principal sees it in their app under Report. Share it on WhatsApp below.');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const thisWeek=weekRange(istToday()).from,lastWeek=weekRange(addDays(istToday(),-7)).from;
 const draft=data&&{school:sel.school,weekStart:data.numbers.from,weekEnd:data.numbers.to,numbers:data.numbers,words:{...sent,focus:sent.focus||'—'},by:published?.by};
 return <>
  <p className="hint">One short report per school per week for the principal, coordinators and owners. The numbers come from the portal. Write the points from this week's weekly reviews, then publish. After publishing, share it on WhatsApp with the PDF.</p>
  <div className="form-grid">
   <label className="field"><span>School</span><select value={sel.school} onChange={e=>set({school:e.target.value})}><option value="">Choose a school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label>
   <label className="field"><span>Week</span><input type="date" value={range.from} onChange={e=>e.target.value&&set({week:weekRange(e.target.value).from})}/><small>{weekLabel(range.from,range.to)}</small></label>
  </div>
  <div className="ta-filters wr-weeks">{[[lastWeek,'Last week'],[thisWeek,'This week']].map(([w,l])=><button key={l} type="button" className={'ta-chip'+(range.from===w?' on':'')} onClick={()=>set({week:w})}>{l}</button>)}<button type="button" className="ta-chip" onClick={()=>set({week:addDays(range.from,-7)})}><ChevronLeft size={13}/>Earlier</button><button type="button" className="ta-chip" onClick={()=>set({week:addDays(range.from,7)})}>Later<ChevronRight size={13}/></button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {!sel.school?<p className="hint">Choose a school.</p>:loading&&!data?<p role="status">Counting the week…</p>:data&&<>
   <div className="pr-status">{published?<><b>Published</b><span>{when(published.publishedAt)} by {published.by?.name||'School Success'}{published.versions>1?' · version '+published.versions:''}</span></>:<span>Not published yet for this week.</span>}
    {published?.assist&&<small className="ai-tag">Filled from a pasted reply · {published.assist.edited?'edited before publishing':'published unchanged'}</small>}</div>
   {!data.numbers.reviews.length&&<p className="ai-warn">No weekly reviews are saved for this week yet. The points are written from saved weekly reviews, so do those first.</p>}
   <div className="pr-editor">
    <div className="pr-form">
     <DraftPanel key={sel.school+range.from} school={sel.school} numbers={data.numbers} onFill={v=>{const next={good:v.good,attention:v.attention,support:v.support.map(s=>({teacher:teachers.includes(s.teacher)?s.teacher:'',note:s.note})),focus:v.focus};setWords(next);setSnapshot(JSON.stringify(tidy(next)));setNotice('');}}/>
     <Points title="What went well" list={words.good} max={REPORT_LIMITS.good} placeholder="Grade 4 English plans now end with a clear check." onChange={good=>change({good})}/>
     <Points title="Needs attention" list={words.attention} max={REPORT_LIMITS.attention} placeholder="Most Grade 1 lessons have no written reflection." onChange={attention=>change({attention})}/>
     <h3>Teachers to support this week</h3>
     {words.support.map((s,i)=><div className="pr-item" key={i}>
      <select aria-label={'Teacher to support '+(i+1)} value={s.teacher} onChange={e=>change({support:words.support.map((x,j)=>j===i?{...x,teacher:e.target.value}:x)})}><option value="">Choose a teacher</option>{teachers.map(n=><option key={n}>{n}</option>)}</select>
      <textarea rows={2} maxLength={REPORT_LIMITS.item} value={s.note} placeholder="What to support" aria-label={'What to support '+(i+1)} onChange={e=>change({support:words.support.map((x,j)=>j===i?{...x,note:e.target.value}:x)})}/>
      <button type="button" className="icon" aria-label={'Remove teacher '+(i+1)} onClick={()=>change({support:words.support.filter((_,j)=>j!==i)})}><X size={15}/></button></div>)}
     {words.support.length<REPORT_LIMITS.support&&<button type="button" className="text-button" onClick={()=>change({support:[...words.support,{teacher:'',note:''}]})}><Plus size={14}/>Add a teacher</button>}
     <h3>Focus for next week</h3>
     <textarea rows={3} maxLength={REPORT_LIMITS.focus} value={words.focus} aria-label="Focus for next week" placeholder="Every teacher writes a two-line reflection after each class." onChange={e=>change({focus:e.target.value})}/>
     <p className={'pr-count'+(length>REPORT_LIMITS.total?' over':'')}>{length.toLocaleString('en-IN')} of {REPORT_LIMITS.total.toLocaleString('en-IN')} characters</p>
     <button type="button" className="button primary" disabled={!ready||busy} onClick={publish}><Send size={15}/>{busy?'Publishing…':published?'Publish again':'Publish to the principal'}</button>
     {!ready&&<small className="pr-note">Add at least one point, a focus{sent.support.some(s=>!s.teacher)?', and choose each teacher to support':''}.</small>}
     {notice&&<p className="alert success" role="status">{notice}</p>}
    </div>
    <div className="pr-preview">
     <h3 style={{marginTop:0}}>{weekLabel(data.numbers.from,data.numbers.to)}</h3>
     <ReportView report={draft} preview/>
     {published&&<><h3>Share the published report</h3><ReportActions report={published}/></>}
    </div>
   </div>
  </>}
 </>;
}
