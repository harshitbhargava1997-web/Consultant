'use client';
// Academic planner editor (owner decision, 7 December 2026): the principal, coordinator or owner (leader app, More →
// Academic planner) and the School Success team (staff portal, Academic planner page) plan the school's session.
// Every change saves the draft; teachers see only what is published. Download PDF and Share on WhatsApp for the
// staff group. lib/school-success/academic-planner.js has the rules; the API checks who may edit which school.
import {useEffect,useMemo,useRef,useState} from 'react';
import {Plus,Send,FileDown,Share2,X,Trash2,CalendarPlus,CheckCheck,RefreshCw,TriangleAlert} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {requestJson} from '@/lib/school-success/request-json';
import {KINDS,TYPES,STAGES,PLANNER_GRADES,LIMITS,inStage,sessionName,defaultSession,festivalYearsMissing,plannerMessage,plannerFileName,shortDate,addDays} from '@/lib/school-success/academic-planner';
import {MonthView,YearView,openingMonth} from './school-calendar';
import './academic-planner.css';

const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const api=body=>requestJson(()=>successFetch('/api/school-success/academic-planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),{attempts:body.action==='read'?3:1});
const newId=()=>'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const SCOPES=[['all','Whole school'],['found','Foundational (Nursery – Grade 2)'],['prep','Preparatory (Grade 3 – 5)'],['mid','Middle (Grade 6 – 8)'],['grades','Chosen grades']];
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}

function StartCard({school,onStart,busy,first,onCancel}){
 const today=istToday(),[s,setS]=useState(()=>defaultSession(today)),[suggest,setSuggest]=useState(true);
 const missing=s.start&&s.end&&s.end>s.start?festivalYearsMissing(s):[];
 return <section className="ta-card ap-start">
  <div className="ap-start-head"><CalendarPlus size={22}/><div><h3>{first?'Plan the school year':'Start a new session'}</h3><small>{school}</small></div>{onCancel&&<button type="button" className="icon" aria-label="Close" onClick={onCancel}><X size={18}/></button>}</div>
  <p>Most schools run from 1 April to 31 March. Change the dates if your session is different.</p>
  <div className="ap-two"><label className="field"><span>Session starts</span><input type="date" value={s.start} onChange={e=>setS(x=>({...x,start:e.target.value}))}/></label><label className="field"><span>Session ends</span><input type="date" value={s.end} min={s.start} onChange={e=>setS(x=>({...x,end:e.target.value}))}/></label></div>
  <label className="ap-check"><input type="checkbox" checked={suggest} onChange={e=>setSuggest(e.target.checked)}/><span>Fill in national holidays, festivals, summer and winter vacation and observance days (Teachers’ Day, Children’s Day and others). You can change or remove any of them.</span></label>
  {suggest&&missing.length>0&&<p className="ap-hint"><TriangleAlert size={13}/> Festival dates for {missing.join(' and ')} are not in our list yet: add those festivals yourself.</p>}
  <button type="button" className="button primary" disabled={busy||!s.start||!s.end||s.end<=s.start} onClick={()=>onStart(s,suggest)}>{busy?'Starting…':'Start the planner'}</button>
 </section>;
}

function EntrySheet({entry,session,onSave,onDelete,onClose,busy}){
 const [e,setE]=useState(entry),isNew=!entry.name;
 const set=change=>setE(x=>({...x,...change}));
 const chooseKind=k=>set({kind:k,type:TYPES[k][0],tentative:k==='exam'?e.tentative:false});
 const problem=!e.name.trim()?'Give the entry a name.':!e.from||!e.to?'Choose the dates.':e.to<e.from?'The end date is before the start date.':(Date.parse(e.to)-Date.parse(e.from))/86400000>LIMITS.days?'An entry can last at most '+LIMITS.days+' days.':e.scope==='grades'&&!e.grades.length?'Choose at least one grade.':'';
 useEffect(()=>{const k=ev=>{if(ev.key==='Escape')onClose();};addEventListener('keydown',k);return()=>removeEventListener('keydown',k);},[]);
 return <><div className="ta-sheet-bg" onClick={onClose}/><div className="ta-sheet ap-sheet" role="dialog" aria-modal="true" aria-label={isNew?'Add to the planner':'Edit entry'}>
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={onClose}><X size={18}/></button>
  <h2>{isNew?'Add to the planner':'Edit entry'}</h2>
  {entry.suggested&&<p className="ap-hint">Suggested date: check it against your state’s list. Saving marks it as checked.</p>}
  <div className="ap-field"><span>What is it?</span><div className="ap-chips">{Object.keys(KINDS).map(k=><button type="button" key={k} aria-pressed={e.kind===k} className={'ta-chip ap-kind '+k+(e.kind===k?' on':'')} onClick={()=>chooseKind(k)}><i className={'ap-dot '+k}/>{KINDS[k][0]}</button>)}</div></div>
  {TYPES[e.kind].length>1&&<div className="ap-field"><span>Type</span><div className="ap-chips">{TYPES[e.kind].map(x=><button type="button" key={x} aria-pressed={e.type===x} className={'ta-chip'+(e.type===x?' on':'')} onClick={()=>set({type:x})}>{x}</button>)}</div></div>}
  <label className="field"><span>Name</span><input value={e.name} maxLength={LIMITS.name} placeholder={e.kind==='exam'?'Periodic Test 1':e.kind==='holiday'?'Diwali break':e.kind==='event'?'Parent-teacher meeting':'Inter-house spell bee'} onChange={ev=>set({name:ev.target.value})}/></label>
  <div className="ap-two"><label className="field"><span>From</span><input type="date" value={e.from} min={session.start} max={session.end} onChange={ev=>set({from:ev.target.value,to:!e.to||e.to<ev.target.value?ev.target.value:e.to})}/></label><label className="field"><span>To</span><input type="date" value={e.to} min={e.from||session.start} max={session.end} onChange={ev=>set({to:ev.target.value})}/></label></div>
  <label className="field"><span>For</span><select value={e.scope} onChange={ev=>set({scope:ev.target.value,grades:ev.target.value==='grades'?e.grades:[]})}>{SCOPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
  {e.scope==='grades'&&<div className="ap-field"><div className="ap-chips">{PLANNER_GRADES.map(g=>{const on=e.grades.includes(g);return <button type="button" key={g} aria-pressed={on} className={'ta-chip'+(on?' on':'')} onClick={()=>set({grades:on?e.grades.filter(x=>x!==g):PLANNER_GRADES.filter(x=>x===g||e.grades.includes(x))})}>{g}</button>;})}</div></div>}
  {e.kind==='exam'&&<label className="ap-check"><input type="checkbox" checked={e.tentative} onChange={ev=>set({tentative:ev.target.checked})}/><span>Tentative: dates may change (teachers see “Tentative”)</span></label>}
  <label className="field"><span>Note for teachers (optional)</span><textarea rows={2} maxLength={LIMITS.note} value={e.note} placeholder="Syllabus up to chapter 4. Practice sheets go home on Friday." onChange={ev=>set({note:ev.target.value})}/></label>
  {problem&&<p className="ap-hint">{problem}</p>}
  <div className="ap-sheet-actions">{!isNew&&<button type="button" className="button danger" disabled={busy} onClick={()=>onDelete(entry)}><Trash2 size={15}/>Delete</button>}<span/><button type="button" className="button" onClick={onClose}>Cancel</button><button type="button" className="button primary" disabled={busy||!!problem} onClick={()=>onSave({...e,name:e.name.trim(),note:e.note.trim(),suggested:false})}>{busy?'Saving…':'Save'}</button></div>
 </div></>;
}

function ShareBar({school,planner,stage}){
 const pub=planner.published,today=istToday(),made=useRef(null),[ready,setReady]=useState(false),[msg,setMsg]=useState(''),[error,setError]=useState('');
 const items=pub?pub.items:planner.draft.items,name=plannerFileName(school,planner.session,stage);
 const text=pub?plannerMessage({school,session:planner.session,items:pub.items,today,changes:pub.changes,stage}):'';
 // Made in advance so the phone's share menu opens straight from the tap.
 useEffect(()=>{let live=true;made.current=null;setReady(false);setMsg('');setError('');
  import('@/lib/school-success/academic-planner-pdf').then(({createPlannerPdf})=>{if(!live)return;made.current=createPlannerPdf({school,session:planner.session,items,stage,version:pub?.version,publishedAt:pub?.at}).output('blob');setReady(true);}).catch(()=>{if(live)setError('The PDF could not be made. Refresh and try again.');});
  return()=>{live=false;};},[planner,stage]);
 async function copy(){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}
 async function share(){
  setMsg('');setError('');const blob=made.current;if(!blob)return;
  const pdf=new File([blob],name,{type:'application/pdf'});
  if(navigator.canShare?.({files:[pdf]})){try{await navigator.share({files:[pdf],text});setMsg('Shared. Check that it reached your staff group.');return;}catch(e){if(e?.name==='AbortError')return;}}
  save(blob,name);setMsg(await copy()?'The PDF is downloaded and the message is copied: open WhatsApp, paste the message and attach the PDF.':'The PDF is downloaded. Attach it in WhatsApp.');
 }
 return <section className="ta-card ap-share">
  <div className="ap-share-row"><button type="button" className="button" disabled={!ready} onClick={()=>save(made.current,name)}><FileDown size={15}/>Download PDF</button>
   <button type="button" className="button primary" disabled={!ready||!pub} onClick={share} title={pub?undefined:'Publish first'}><Share2 size={15}/>Share on WhatsApp</button></div>
  <small>{pub?(stage==='all'?'Whole school':STAGES[stage].name+' stage')+' · version '+pub.version+(planner.pending?.length?' (what teachers see now; publish to include your latest changes)':''):'Not published yet: the PDF is a draft. Publish before sharing with teachers.'}</small>
  {msg&&<p className="ap-ok" role="status">{msg}</p>}{error&&<p className="alert error" role="alert">{error}</p>}
 </section>;
}

// The team's view with no school chosen: every school's published planner (Super Admin sees all schools).
function PlannerOverview({schools=[],onPick}){
 const [rows,setRows]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;api({action:'overview'}).then(r=>{if(live)setRows(r.schools||[]);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[]);
 if(error)return <div className="alert error" role="alert">{error}</div>;
 if(!rows)return <div className="ts-skeleton" aria-busy="true"><span/><span/></div>;
 const by=new Map(rows.map(r=>[r.school,r])),all=[...new Set([...schools,...rows.map(r=>r.school)])].sort((a,b)=>a.localeCompare(b));
 const done=all.filter(s=>by.get(s)?.session).length;
 return <section className="card ap-overview"><div className="card-head"><div><h2>Academic planners</h2><p>{done} of {all.length} {all.length===1?'school has':'schools have'} published a planner. Choose a school to open, edit or download its planner.</p></div></div>
  <div className="table-scroll"><table><thead><tr><th>School</th><th>Session</th><th>Published</th><th>Entries</th><th>Holidays (days)</th><th/></tr></thead><tbody>
  {all.map(s=>{const r=by.get(s);return <tr key={s}><td><b>{s}</b></td>
   {r?.session?<><td>{sessionName(r.session)}</td><td>v{r.version} · {shortDate(r.publishedAt.slice(0,10))} {r.publishedAt.slice(0,4)}{r.by?<small>by {r.by}</small>:null}</td><td>{r.entries}{r.exams?<small>{r.exams} {r.exams===1?'exam':'exams'}</small>:null}</td><td>{r.holidays}</td></>
   :<td colSpan={4}><span className="pill amber">Not published yet</span></td>}
   <td><button type="button" className="text-button" onClick={()=>onPick?.(s)}>Open</button></td></tr>;})}
  </tbody></table></div>
  <p className="hint">Whole-school holidays from published planners are left out of working days in Teacher 360° and School 360° reports (when “Apply saved school holiday calendars” is on).</p>
 </section>;
}

export default function AcademicPlanner({school,compact=false,schools,onPickSchool}){
 const today=istToday();
 const [state,setState]=useState({loading:true,sessions:[],planner:null,revision:null}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [stage,setStage]=useState('all'),[view,setView]=useState('month'),[month,setMonth]=useState(''),[editing,setEditing]=useState(null),[starting,setStarting]=useState(false),[confirm,setConfirm]=useState(false),[notice,setNotice]=useState('');
 const take=r=>{setState({loading:false,sessions:r.sessions||[],planner:r.planner,revision:r.revision});if(r.planner)setMonth(m=>m&&m>=r.planner.session.start.slice(0,7)&&m<=r.planner.session.end.slice(0,7)?m:openingMonth(r.planner.session,today));};
 const load=start=>{setError('');setState(s=>({...s,loading:true}));return api({action:'read',school,...(start?{start}:{})}).then(take).catch(e=>{setState(s=>({...s,loading:false}));setError(e.message);});};
 useEffect(()=>{if(school){setMonth('');setStarting(false);void load();}},[school]);
 const p=state.planner;
 const run=async(fn,done)=>{setBusy(true);setError('');setNotice('');try{take(await fn());if(done)setNotice(done);return true;}catch(e){setError(e.message);if(e.status===409&&p)void load(p.session.start);return false;}finally{setBusy(false);}};
 const saveItems=(items,done)=>run(()=>api({action:'save',school,start:p.session.start,revision:state.revision,session:p.session,items}),done);
 const items=useMemo(()=>p?p.draft.items.filter(i=>inStage(i,stage)):[],[p,stage]);
 const suggestedCount=p?p.draft.items.filter(i=>i.suggested).length:0;

 if(!school)return schools?<PlannerOverview schools={schools} onPick={onPickSchool}/>:<section className="ta-card ta-empty"><p>Choose a school in the filter bar to open its academic planner.</p></section>;
 if(state.loading&&!p)return <div className="ts-skeleton" aria-busy="true"><span/><span/></div>;
 const errorEl=error&&<div className="alert error" role="alert">{error}{!p&&<button type="button" className="text-button" onClick={()=>void load()}><RefreshCw size={14}/>Try again</button>}</div>;
 const start=(s,suggest)=>run(()=>api({action:'create',school,session:s,suggestions:suggest}),'Planner started. Check the suggested dates, add your exams and activities, then publish.').then(ok=>{if(ok)setStarting(false);});
 if(!p||starting)return <div className={'ap'+(compact?' compact':'')}>{errorEl}<StartCard school={school} first={!p} busy={busy} onStart={start} onCancel={p?()=>setStarting(false):null}/></div>;

 const pub=p.published,pending=p.pending||[];
 const blank=()=>{const from=month&&month!==today.slice(0,7)?month+'-01':today>=p.session.start&&today<=p.session.end?today:p.session.start;return {id:newId(),kind:'activity',type:TYPES.activity[0],name:'',from,to:from,tentative:false,scope:stage,grades:[],note:'',suggested:false};};
 const saveEntry=e=>{const list=p.draft.items.some(i=>i.id===e.id)?p.draft.items.map(i=>i.id===e.id?e:i):[...p.draft.items,e];return saveItems(list,'Saved as a draft. Publish when you are ready for teachers to see it.').then(ok=>{if(ok)setEditing(null);});};
 const deleteEntry=e=>saveItems(p.draft.items.filter(i=>i.id!==e.id),'Removed from the draft.').then(ok=>{if(ok)setEditing(null);});
 const changeEnd=end=>{if(end&&end>p.session.start&&end!==p.session.end)void run(()=>api({action:'save',school,start:p.session.start,revision:state.revision,session:{...p.session,end},items:p.draft.items.filter(i=>i.from<=end).map(i=>i.to>end?{...i,to:end}:i)}),'Session end date changed.');};
 const publishNow=()=>run(()=>api({action:'publish',school,start:p.session.start,revision:state.revision}),'Published. Teachers now see this calendar in their app under More → School calendar.').then(()=>setConfirm(false));

 return <div className={'ap'+(compact?' compact':'')}>
  <section className="ta-card ap-head">
   <div className="ap-head-top"><div><small>{school}</small><h2>Session {sessionName(p.session)}</h2><small>{shortDate(p.session.start)} {p.session.start.slice(0,4)} – {shortDate(p.session.end)} {p.session.end.slice(0,4)}</small></div>
    <span className={'ap-status '+(pub?(pending.length?'wait':'ok'):'draft')}>{pub?(pending.length?pending.length+' unpublished '+(pending.length===1?'change':'changes'):'Published · v'+pub.version):'Draft · not published'}</span></div>
   <div className="ap-head-row">
    {state.sessions.length>1&&<label className="field"><span>Session</span><select value={p.session.start} disabled={busy} onChange={e=>void load(e.target.value)}>{state.sessions.map(s=><option key={s.start} value={s.start}>{sessionName(s)}</option>)}</select></label>}
    <label className="field"><span>Session ends</span><input type="date" defaultValue={p.session.end} key={p.session.end} min={addDays(p.session.start,1)} disabled={busy} onBlur={e=>changeEnd(e.target.value)}/></label>
    <button type="button" className="text-button" onClick={()=>setStarting(true)}><CalendarPlus size={14}/>New session</button>
   </div>
  </section>
  {errorEl}{notice&&<p className="ap-ok" role="status">{notice}</p>}
  {(pending.length>0||!pub)&&<section className={'ta-card ap-publish'+(confirm?' open':'')}>
   <div className="ap-publish-row"><div><b>{pub?'Changes since the last publish':'Teachers cannot see this planner yet'}</b><small>{pub?'Teachers still see version '+pub.version+'.':'Check the dates, then publish it for your teachers.'}</small></div>
    {!confirm&&<button type="button" className="button primary" disabled={busy} onClick={()=>setConfirm(true)}><Send size={15}/>Publish</button>}</div>
   {confirm&&<>{pub&&<ul className="ap-changes">{pending.slice(0,12).map(c=><li key={c}>{c}</li>)}{pending.length>12&&<li>and {pending.length-12} more</li>}</ul>}
    {suggestedCount>0&&<p className="ap-hint"><TriangleAlert size={13}/> {suggestedCount} suggested {suggestedCount===1?'date is':'dates are'} not checked yet.</p>}
    <div className="ap-publish-row"><small>Teachers see it in their app straight away. Then share the PDF on WhatsApp.</small><span><button type="button" className="button" onClick={()=>setConfirm(false)}>Not yet</button> <button type="button" className="button primary" disabled={busy} onClick={()=>void publishNow()}><Send size={15}/>{busy?'Publishing…':'Publish for teachers'}</button></span></div></>}
  </section>}
  {suggestedCount>0&&<div className="ap-suggest"><span><b>{suggestedCount}</b> suggested {suggestedCount===1?'date':'dates'} marked “Check date”. Festival dates differ by state: change or delete any that do not apply.</span><button type="button" className="text-button" disabled={busy} onClick={()=>void saveItems(p.draft.items.map(i=>({...i,suggested:false})),'All suggested dates marked as checked.')}><CheckCheck size={14}/>Mark all checked</button></div>}
  <div className="ap-toolbar">
   <div className="ap-stages" role="group" aria-label="Stage">{[['all','All'],...Object.entries(STAGES).map(([k,s])=>[k,s.name])].map(([k,l])=><button type="button" key={k} aria-pressed={stage===k} className={'ta-chip'+(stage===k?' on':'')} onClick={()=>setStage(k)}>{l}</button>)}</div>
   <div className="ap-seg" role="group" aria-label="View"><button type="button" aria-pressed={view==='month'} className={view==='month'?'on':''} onClick={()=>setView('month')}>Month</button><button type="button" aria-pressed={view==='year'} className={view==='year'?'on':''} onClick={()=>setView('year')}>Whole year</button></div>
  </div>
  {stage!=='all'&&<p className="ap-hint">{STAGES[stage].name} stage ({STAGES[stage].span}): whole-school entries and this stage’s own.</p>}
  <section className="ta-card ap-cal">
   <div className="ap-cal-head"><h3>{view==='month'?'Calendar':'Whole year'}</h3><button type="button" className="button primary" disabled={busy||p.draft.items.length>=LIMITS.items} onClick={()=>setEditing(blank())}><Plus size={15}/>Add</button></div>
   {view==='month'?<MonthView items={items} session={p.session} month={month||openingMonth(p.session,today)} setMonth={setMonth} today={today} onOpen={setEditing}/>:<YearView items={items} session={p.session} onOpen={setEditing}/>}
  </section>
  <ShareBar school={school} planner={p} stage={stage}/>
  {pub&&<p className="ap-foot">Published version {pub.version} on {shortDate(pub.at.slice(0,10))} {pub.at.slice(0,4)}{pub.by?.name?' by '+pub.by.name:''}.{p.versions?' Earlier versions kept: '+p.versions+'.':''}</p>}
  {editing&&<EntrySheet key={editing.id} entry={editing} session={p.session} busy={busy} onSave={saveEntry} onDelete={deleteEntry} onClose={()=>setEditing(null)}/>}
 </div>;
}
