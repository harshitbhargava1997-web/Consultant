'use client';
// Classroom visits (owner decisions, 7 December 2026). One screen for the School Success team (staff portal,
// Classroom visits page) and school leaders (principal app, More → Classroom visits): record a visit in the order
// Flow of class → High points → Recommendations → Overall feedback, rate the same A/B/C rubric, agree up to three
// next steps, save a draft and Share with the teacher. Shared visits can still be edited; the teacher is then asked
// to read them again. Download one visit or the list as a PDF. The teacher's card (VisitFeedback) is in their
// Feedback tab. Rules: lib/school-success/classroom-visits.js; the API checks who may see and edit what.
import {useEffect,useMemo,useState} from 'react';
import {Plus,X,FileDown,Send,Pencil,CircleCheck,ThumbsUp,ChevronRight,Eye,Trash2,ClipboardCheck,RefreshCw} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {requestJson} from '@/lib/school-success/request-json';
import {RUBRIC,LIMITS,shareProblems,classLabel,unnotedCount} from '@/lib/school-success/classroom-visits';
import {rubricConfig} from '@/lib/school-success/rubrics';
import {buildLessonRecords} from '@/lib/school-success/lesson-records';
import './classroom-visits.css';

const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_HI=['जन','फ़र','मार्च','अप्रै','मई','जून','जुला','अग','सित','अक्टू','नव','दिस'];
export const showDate=(d,hi=false)=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?Number(m[3])+' '+(hi?MONTHS_HI:MONTHS)[Number(m[2])-1]+' '+m[1]:'';};
const api=(body,headers={})=>requestJson(()=>successFetch('/api/school-success/classroom-visits',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)}),{attempts:['list','mine'].includes(body.action)?3:1});
const SECTIONS=[['flow','Flow of class','How the lesson moved: warm-up, teaching, practice and wrap-up.','प्रवाह'],['highPoints','High points','What went well, with an example you saw.','अच्छी बातें'],['recommendations','Recommendations','One or two specific things to try next.','सुझाव'],['overall','Overall feedback','A short summary for the teacher.','समग्र प्रतिक्रिया']];
const SECTION_HI={flow:'कक्षा का प्रवाह',highPoints:'अच्छी बातें',recommendations:'सुझाव',overall:'समग्र प्रतिक्रिया'};
function saveFile(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}
async function downloadPdf(visits,options){const {createVisitPdf,visitPdfName}=await import('@/lib/school-success/classroom-visit-pdf');saveFile(createVisitPdf({visits,subtitle:options.subtitle||''}).output('blob'),visitPdfName(visits,options));}
const monthStart=d=>d.slice(0,8)+'01';
const blank=(school,teacher='')=>({teacher,date:istToday(),grade:'',section:'',subject:'',topic:'',lessonId:'',flow:'',highPoints:'',recommendations:'',overall:'',rubrics:{},steps:[]});
const draftKey=(school,id)=>'school-success:visit-draft:'+JSON.stringify([school,id||'new']);

// Status line on a card or in the visit: Draft / Shared · Noted.
function Status({v}){
 if(v.status==='draft')return <span className="cv-pill draft">Draft · not shared</span>;
 return <><span className="cv-pill shared">Shared {showDate(v.sharedAt)}</span>{v.editedAt&&<span className="cv-pill edited">Edited {showDate(v.editedAt)} · version {v.version}</span>}
  {v.notedAt?<span className="cv-pill noted"><CircleCheck size={12}/>Noted {showDate(v.notedAt)}</span>:<span className="cv-pill wait">{v.notedBefore?'Asked to read the update':'Not noted yet'}</span>}</>;
}
// Downloads (leader app, step 5): every visit in the shared dates as one PDF, for one teacher or all.
export function VisitsPdf({school,from,to,teachers=[]}){
 const [visits,setVisits]=useState(null),[error,setError]=useState(''),[teacher,setTeacher]=useState(''),[shared,setShared]=useState(true),[n,setN]=useState(0);
 useEffect(()=>{if(!school||!from||!to)return;let live=true;setVisits(null);setError('');
  api({action:'list',school,from,to}).then(r=>{if(live)setVisits(r.visits||[]);}).catch(e=>{if(live)setError(e.message||'Visits could not be loaded.');});return()=>{live=false;};},[school,from,to,n]);
 const list=(visits||[]).filter(v=>(!teacher||v.teacher===teacher)&&(!shared||v.status==='shared'));
 const names=[...new Set((visits||[]).map(v=>v.teacher).concat(teachers))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
 return <div className="cv-pdf">
  <label className="field"><span>Teacher</span><select value={teacher} onChange={e=>setTeacher(e.target.value)}><option value="">All teachers</option>{names.map(t=><option key={t}>{t}</option>)}</select></label>
  <label className="wo-pdf-reviews"><input type="checkbox" checked={shared} onChange={e=>setShared(e.target.checked)}/> Shared visits only (leave out drafts)</label>
  {error&&<p className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>setN(x=>x+1)}><RefreshCw size={14}/>Try again</button></p>}
  <button type="button" className="button" disabled={!visits||!list.length} onClick={()=>void downloadPdf([...list].reverse(),{school,from,to,subtitle:(teacher||school)+' · '+showDate(from)+' – '+showDate(to)})}><FileDown size={15}/>{!visits&&!error?'Loading visits…':list.length?'Visits PDF ('+list.length+')':'No visits in these dates'}</button>
 </div>;
}

export function VisitBody({v,hi=false}){
 const c=v.content,t=(en,h)=>hi?h:en,rated=RUBRIC.filter(k=>c.rubrics?.[k]);
 return <div className="cv-body">
  {SECTIONS.filter(([k])=>c[k]).map(([k,l])=><section key={k}><h4>{t(l,SECTION_HI[k])}</h4><p>{c[k]}</p></section>)}
  {rated.length>0&&<section><h4>{t('Classroom rubric','कक्षा रूब्रिक')}</h4><ul className="cv-rubric-list">{rated.map(k=><li key={k}><b className={'cv-grade g'+c.rubrics[k]}>{c.rubrics[k]}</b><span><b>{k}</b><small>{rubricConfig[k][c.rubrics[k]]}</small></span></li>)}</ul></section>}
  {c.steps?.length>0&&<section><h4>{t('Agreed next steps','तय अगले कदम')}</h4><ol className="cv-steps-list">{c.steps.map((s,i)=><li key={i}>{s.text}{s.due&&<small> · {t('by ','तक ')}{showDate(s.due,hi)}</small>}</li>)}</ol></section>}
 </div>;
}

function VisitForm({school,visit,teachers,lessons,onSaved,onClose}){
 const key=draftKey(school,visit?.id);
 const [c,setC]=useState(()=>{try{const kept=JSON.parse(localStorage.getItem(key)||'null');if(kept?.teacher!==undefined)return kept;}catch{}return visit?{...blank(school),...visit.content}:blank(school,teachers.length===1?teachers[0]:'');});
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[restored]=useState(()=>{try{return Boolean(localStorage.getItem(key));}catch{return false;}});
 const set=change=>setC(x=>({...x,...change}));
 // Kept on this phone while typing, so a weak signal or a closed tab loses nothing.
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(c));}catch{}},[c]);
 useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose();};addEventListener('keydown',k);return()=>removeEventListener('keydown',k);},[]);
 const planned=useMemo(()=>(lessons||[]).filter(l=>l.school===school&&l.teacher===c.teacher&&(l.plannedDate||l.firstDate||'').slice(0,10)===c.date),[lessons,school,c.teacher,c.date]);
 const shared=visit?.status==='shared',problems=shareProblems(c),missing=!c.teacher?'Choose the teacher you observed.':!c.date?'Choose the date of the visit.':'';
 async function save(share){
  setBusy(share?'share':'save');setError('');
  try{const body={action:'save',school,content:{...c,steps:c.steps.filter(s=>s.text.trim())},share};if(visit)Object.assign(body,{id:visit.id,month:visit.month,rev:visit.rev});
   const r=await api(body);try{localStorage.removeItem(key);}catch{}onSaved(r.visit,share||shared);}
  catch(e){setError(e.message||'Could not save. Try again.');}finally{setBusy('');}
 }
 function discard(){try{localStorage.removeItem(key);}catch{}onClose();}
 return <><div className="ta-sheet-bg" onClick={onClose}/><div className="ta-sheet cv-sheet" role="dialog" aria-modal="true" aria-label={visit?'Edit classroom visit':'Record a classroom visit'}>
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={onClose}><X size={18}/></button>
  <h2>{visit?shared?'Edit shared visit':'Edit draft visit':'Record a classroom visit'}</h2>
  <p className="cv-sub">{school}{restored&&' · restored what you were writing on this device'}</p>
  <div className="cv-two">
   <label className="field"><span>Teacher</span>{shared?<input value={c.teacher} disabled/>:<select value={c.teacher} onChange={e=>set({teacher:e.target.value,lessonId:''})}><option value="">Choose a teacher</option>{teachers.map(n=><option key={n}>{n}</option>)}</select>}</label>
   <label className="field"><span>Date of the visit</span><input type="date" value={c.date} max={istToday()} onChange={e=>set({date:e.target.value,lessonId:''})}/></label>
  </div>
  {planned.length>0&&<div className="cv-planned"><span>Lessons planned that day: tap to fill in</span><div className="cv-chips">{planned.map(l=><button type="button" key={l.key} aria-pressed={c.lessonId===l.recordId} className={'ta-chip'+(c.lessonId===l.recordId?' on':'')} onClick={()=>set({grade:l.grade,section:l.section==='Not Applicable'?'':l.section,subject:l.subject,topic:l.topic==='Classroom practice'?'':l.topic,lessonId:l.recordId||''})}>{classLabel(l)}{l.periodNumber?' · P'+l.periodNumber:''}</button>)}</div></div>}
  <div className="cv-three">
   <label className="field"><span>Class</span><input value={c.grade} maxLength={40} placeholder="Grade 2" onChange={e=>set({grade:e.target.value})}/></label>
   <label className="field"><span>Section</span><input value={c.section} maxLength={40} placeholder="A" onChange={e=>set({section:e.target.value})}/></label>
   <label className="field"><span>Subject</span><input value={c.subject} maxLength={80} placeholder="English" onChange={e=>set({subject:e.target.value})}/></label>
  </div>
  <label className="field"><span>Lesson or topic</span><input value={c.topic} maxLength={200} placeholder="Naming words" onChange={e=>set({topic:e.target.value})}/></label>
  {SECTIONS.map(([k,l,hint])=><label className="field cv-text" key={k}><span>{l}</span><textarea rows={k==='overall'?3:4} maxLength={LIMITS.text} value={c[k]} placeholder={hint} onChange={e=>set({[k]:e.target.value})}/></label>)}
  <div className="cv-rubric"><h3>Classroom rubric</h3><p className="cv-sub">A: strong practice · B: developing · C: needs support · leave “–” for what you did not observe.</p>
   {RUBRIC.map(k=>{const g=c.rubrics[k]||'';return <div className="cv-rrow" key={k}><div className="cv-rname"><b>{k}</b>{g&&<small>{rubricConfig[k][g]}</small>}</div>
    <div className="cv-seg" role="radiogroup" aria-label={k}>{['A','B','C',''].map(x=><button type="button" key={x||'none'} role="radio" aria-checked={g===x} className={(g===x?'on ':'')+(x?'g'+x:'')} onClick={()=>set({rubrics:Object.fromEntries(Object.entries({...c.rubrics,[k]:x}).filter(([,v])=>v))})}>{x||'–'}</button>)}</div></div>;})}
  </div>
  <div className="cv-steps"><h3>Agreed next steps</h3><p className="cv-sub">Up to three, each with a date to check back.</p>
   {c.steps.map((s,i)=><div className="cv-step" key={i}><input value={s.text} maxLength={LIMITS.step} placeholder="Use exit tickets in the last five minutes" aria-label={'Next step '+(i+1)} onChange={e=>set({steps:c.steps.map((x,j)=>j===i?{...x,text:e.target.value}:x)})}/><input type="date" value={s.due} aria-label={'Check back on, step '+(i+1)} min={c.date} onChange={e=>set({steps:c.steps.map((x,j)=>j===i?{...x,due:e.target.value}:x)})}/><button type="button" className="icon" aria-label={'Remove step '+(i+1)} onClick={()=>set({steps:c.steps.filter((_,j)=>j!==i)})}><Trash2 size={15}/></button></div>)}
   {c.steps.length<LIMITS.steps&&<button type="button" className="text-button" onClick={()=>set({steps:[...c.steps,{text:'',due:''}]})}><Plus size={14}/>Add a next step</button>}
  </div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {(missing||(!shared&&problems.length>0))&&<p className="cv-hint">{missing||'To share: '+problems[problems.length-1]}</p>}
  {shared&&<p className="cv-hint">Saving creates version {visit.version+1}. The teacher sees “Updated” and is asked to read it again; the earlier version is kept.</p>}
  <div className="cv-actions">{!visit&&<button type="button" className="text-button" onClick={discard}>Discard</button>}<span/>
   {shared?<button type="button" className="button primary" disabled={!!busy||!!missing||problems.length>0} onClick={()=>save(false)}>{busy?'Saving…':'Save changes'}</button>
   :<><button type="button" className="button" disabled={!!busy||!!missing} onClick={()=>save(false)}>{busy==='save'?'Saving…':'Save draft'}</button><button type="button" className="button primary" disabled={!!busy||!!missing||problems.length>0} onClick={()=>save(true)}><Send size={15}/>{busy==='share'?'Sharing…':'Share with teacher'}</button></>}
  </div>
 </div></>;
}

function VisitSheet({v,onClose,onEdit,onShare,busy,error}){
 useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose();};addEventListener('keydown',k);return()=>removeEventListener('keydown',k);},[]);
 return <><div className="ta-sheet-bg" onClick={onClose}/><div className="ta-sheet cv-sheet" role="dialog" aria-modal="true" aria-label="Classroom visit">
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={onClose}><X size={18}/></button>
  <h2>{v.teacher}</h2><p className="cv-sub">{[classLabel(v.content),v.content.topic].filter(Boolean).join(' · ')}<br/>{showDate(v.content.date)} · observed by {v.observer.name} ({v.observer.role})</p>
  <div className="cv-pills"><Status v={v}/></div>
  <VisitBody v={v}/>
  {error&&<p className="alert error" role="alert">{error}</p>}
  <div className="cv-actions"><button type="button" className="button" onClick={()=>void downloadPdf([v],{})}><FileDown size={15}/>Download PDF</button><span/>
   {v.canEdit&&<button type="button" className="button" onClick={onEdit}><Pencil size={15}/>Edit</button>}
   {v.canEdit&&v.status==='draft'&&<button type="button" className="button primary" disabled={busy||shareProblems(v.content).length>0} onClick={onShare}><Send size={15}/>{busy?'Sharing…':'Share with teacher'}</button>}
  </div>
  {v.canEdit&&v.status==='draft'&&shareProblems(v.content).length>0&&<p className="cv-hint">To share: {shareProblems(v.content).at(-1)} Tap Edit.</p>}
 </div></>;
}

// school: the chosen school ('' = every school the person may see; recording then asks for one). from/to: dates
// from the staff filter bar; without them the screen has its own date fields (principal app).
export default function ClassroomVisits({school,schools=[],roster=[],lessons:given,entries,from:fromProp,to:toProp,earlier=[],compact=false,initialTeacher=''}){
 const today=istToday(),[own,setOwn]=useState({from:monthStart(today),to:today});
 const from=fromProp||own.from,to=toProp||own.to;
 const [visits,setVisits]=useState(null),[error,setError]=useState(''),[teacher,setTeacher]=useState(initialTeacher),[status,setStatus]=useState('all');
 const [form,setForm]=useState(null),[open,setOpen]=useState(null),[pickSchool,setPickSchool]=useState(''),[busy,setBusy]=useState(false),[sheetError,setSheetError]=useState(''),[notice,setNotice]=useState('');
 const ready=Boolean(from&&to&&to>=from);
 // Lessons planned on the visit day, to fill in class, subject and topic (staff portal: built from the loaded entries).
 const lessons=useMemo(()=>given||(entries?buildLessonRecords(entries,from||'0001-01-01',to||'9999-12-31',{scope:'all'}):[]),[given,entries,from,to]);
 const load=()=>{if(!ready)return;setError('');setVisits(null);api({action:'list',school:school||'',from,to}).then(r=>setVisits(r.visits.filter(v=>!schools.length||schools.includes(v.school)))).catch(e=>setError(e.message||'Visits could not be loaded.'));};
 useEffect(load,[school,from,to,schools.join('|')]);
 const recordSchool=school||pickSchool;
 const teachersOf=s=>[...new Set(roster.filter(r=>r.school===s).map(r=>r.name))].sort((a,b)=>a.localeCompare(b));
 const list=(visits||[]).filter(v=>(!teacher||v.teacher===teacher)&&(status==='all'||status==='draft'&&v.status==='draft'||status==='shared'&&v.status==='shared'||status==='waiting'&&v.status==='shared'&&!v.notedAt));
 const names=[...new Set((visits||[]).map(v=>v.teacher).concat(school?teachersOf(school):[]))].sort((a,b)=>a.localeCompare(b));
 const old=earlier.filter(r=>(!teacher||r.teacher===teacher)&&r.date>=from&&r.date<=to);
 function saved(v,shared){setForm(null);setOpen(null);setNotice(shared?(v.version>1?'Saved as version '+v.version+'. '+v.teacher+' will see it as updated.':'Shared with '+v.teacher+'. It is in their Feedback tab now.'):'Draft saved. Only you and the School Success team can see it until you share it.');
  setVisits(list=>{const rest=(list||[]).filter(x=>x.id!==v.id);return v.content.date>=from&&v.content.date<=to?[v,...rest].sort((a,b)=>b.content.date.localeCompare(a.content.date)):rest;});}
 async function share(v){setBusy(true);setSheetError('');try{const r=await api({action:'share',school:v.school,id:v.id,month:v.month,rev:v.rev});saved(r.visit,true);}catch(e){setSheetError(e.message||'Could not share. Try again.');}finally{setBusy(false);}}
 const counts={all:(visits||[]).length,shared:(visits||[]).filter(v=>v.status==='shared').length,waiting:(visits||[]).filter(v=>v.status==='shared'&&!v.notedAt).length,draft:(visits||[]).filter(v=>v.status==='draft').length};
 return <div className={'cv'+(compact?' compact':'')}>
  <section className={compact?'ta-card cv-bar':'card cv-bar'}>
   <div className="cv-bar-row">
    {!school&&<label className="field"><span>School for a new visit</span><select value={pickSchool} onChange={e=>setPickSchool(e.target.value)}><option value="">Choose a school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label>}
    <button type="button" className="button primary" disabled={!recordSchool} onClick={()=>{setNotice('');setForm({school:recordSchool,visit:null});}}><Plus size={16}/>Record a visit</button>
    <button type="button" className="button" disabled={!list.length} onClick={()=>void downloadPdf([...list].reverse(),{school:school||'',from,to,subtitle:(school||'Your schools')+' · '+showDate(from)+' – '+showDate(to)})}><FileDown size={16}/>Download PDF{list.length?' ('+list.length+')':''}</button>
   </div>
   <div className="cv-bar-row">
    {!fromProp&&<><label className="field"><span>From</span><input type="date" value={own.from} max={own.to} onChange={e=>setOwn(x=>({...x,from:e.target.value}))}/></label><label className="field"><span>To</span><input type="date" value={own.to} min={own.from} max={today} onChange={e=>setOwn(x=>({...x,to:e.target.value}))}/></label></>}
    <label className="field"><span>Teacher</span><select value={teacher} onChange={e=>setTeacher(e.target.value)}><option value="">All teachers</option>{names.map(n=><option key={n}>{n}</option>)}</select></label>
   </div>
   <div className="ta-filters cv-status" role="group" aria-label="Show">{[['all','All'],['shared','Shared'],['waiting','Not noted yet'],['draft','Drafts']].map(([k,l])=><button type="button" key={k} aria-pressed={status===k} className={'ta-chip'+(status===k?' on':'')} onClick={()=>setStatus(k)}>{l} {visits?counts[k]:''}</button>)}</div>
  </section>
  {notice&&<p className="cv-ok" role="status">{notice}</p>}
  {error?<section className="ta-card ta-empty"><p>{error}</p><button type="button" className="button" onClick={load}><RefreshCw size={15}/>Try again</button></section>
  :!ready?<section className="ta-card ta-empty"><p>Choose the dates.</p></section>
  :!visits?<div className="ts-skeleton" aria-busy="true"><span/><span/></div>
  :!list.length?<section className="ta-card ta-empty cv-empty"><ClipboardCheck size={26}/><p>{visits.length?'No visits match these filters.':'No classroom visits in these dates yet. Tap “Record a visit” when you observe a class.'}</p></section>
  :<ul className="cv-list">{list.map(v=><li key={v.id}><button type="button" className="cv-card" onClick={()=>{setSheetError('');setOpen(v);}}>
    <span className="cv-date"><b>{Number(v.content.date.slice(8))}</b><small>{MONTHS[Number(v.content.date.slice(5,7))-1]}</small></span>
    <span className="cv-main"><b>{v.teacher}{!school&&<small> · {v.school}</small>}</b><small>{[classLabel(v.content),v.content.topic].filter(Boolean).join(' · ')||'Classroom visit'}</small><small className="cv-by">{v.observer.name} · {v.observer.role}</small><span className="cv-pills"><Status v={v}/></span></span>
    <ChevronRight size={18} className="cv-chev"/></button></li>)}</ul>}
  {old.length>0&&<section className={compact?'ta-card cv-earlier':'card cv-earlier'}><h3>Earlier visits</h3><p className="cv-sub">Recorded before 7 December 2026 · read only · teachers do not see these in their app</p>
   {old.map(r=><details key={r.id}><summary><b>{r.teacher}</b> · {showDate(r.date)} · {[r.grade,r.subject].filter(Boolean).join(' · ')}</summary><div className="cv-body">{r.topic&&<p><b>{r.topic}</b></p>}{r.strengths&&<section><h4>Strengths</h4><p>{r.strengths}</p></section>}{r.improvements&&<section><h4>Areas for growth</h4><p>{r.improvements}</p></section>}{r.actions&&<section><h4>Agreed actions</h4><p>{r.actions}</p></section>}{Object.keys(r.rubrics||{}).length>0&&<div className="rubric-summary">{Object.entries(r.rubrics).map(([k,g])=><span key={k}>{k}<b className={'grade grade'+g}>{String(g)}</b></span>)}</div>}{r.pdfUrl&&<a className="text-button" href={r.pdfUrl} target="_blank" rel="noopener noreferrer"><Eye size={14}/>Open the saved report</a>}</div></details>)}
  </section>}
  {open&&!form&&<VisitSheet v={open} busy={busy} error={sheetError} onClose={()=>setOpen(null)} onEdit={()=>setForm({school:open.school,visit:open})} onShare={()=>void share(open)}/>}
  {form&&<VisitForm school={form.school} visit={form.visit} teachers={teachersOf(form.school).length?teachersOf(form.school):[form.visit?.teacher].filter(Boolean)} lessons={lessons} onSaved={saved} onClose={()=>setForm(null)}/>}
 </div>;
}

// The teacher's Feedback tab: their shared classroom visits with "Noted". language 'hi' shows Hindi labels; the
// observer's own words are shown as written.
export function VisitFeedback({language,contextHeaders,onCount}){
 const hi=language==='hi',t=(en,h)=>hi?h:en;
 const [visits,setVisits]=useState(null),[error,setError]=useState(''),[open,setOpen]=useState(''),[noting,setNoting]=useState(''),[noteError,setNoteError]=useState('');
 const headers=()=>contextHeaders?.()||{};
 const load=()=>{setError('');api({action:'mine'},headers()).then(r=>{setVisits(r.visits);onCount?.(unnotedCount(r.visits));}).catch(e=>setError(e.message||''));};
 useEffect(load,[]);
 async function note(v){setNoting(v.id);setNoteError('');try{const r=await api({action:'note',id:v.id,month:v.month,version:v.version},headers());setVisits(list=>{const next=list.map(x=>x.id===v.id?{...x,notedAt:r.notedAt,notedBefore:false}:x);onCount?.(unnotedCount(next));return next;});}
  catch(e){setNoteError(e.message||t('Could not save. Please try again.','सहेजा नहीं जा सका। फिर कोशिश करें।'));if(/updated/i.test(e.message||''))load();}finally{setNoting('');}}
 if(error)return <section className="ts-card"><div className="ts-card-head"><h3>{t('Classroom observations','कक्षा अवलोकन')}</h3></div><p className="hint">{t('Could not load your classroom observations.','आपके कक्षा अवलोकन नहीं खुल सके।')}</p><button type="button" className="button" onClick={load}><RefreshCw size={15}/>{t('Try again','फिर कोशिश करें')}</button></section>;
 if(!visits||!visits.length)return null;
 return <section className="ts-card cv-teacher">
  <div className="ts-card-head"><div><h3>{t('Classroom observations','कक्षा अवलोकन')}</h3><p>{t('Feedback from visits to your class.','आपकी कक्षा के अवलोकन पर प्रतिक्रिया।')}</p></div>{unnotedCount(visits)>0&&<span className="ts-new">{unnotedCount(visits)} {t('new','नई')}</span>}</div>
  <ul className="ts-feed">{visits.map(v=><li key={v.id} className={v.notedAt?'':'new'}>
   <div className="ts-feed-head"><b>{classLabel(v.content)||t('Classroom visit','कक्षा अवलोकन')}</b>{v.notedBefore&&!v.notedAt?<span className="ts-new small">{t('Updated','अपडेट')}</span>:!v.notedAt&&<span className="ts-new small">{t('New','नई')}</span>}<small>{showDate(v.content.date,hi)}</small></div>
   {v.content.topic&&<p className="ts-topic">{v.content.topic}</p>}
   <p className="ts-by">{t('Observed by ','अवलोकनकर्ता: ')}{v.observer.name} · {v.observer.role}{v.editedAt&&<span className="ts-updated">{t('Updated ','अपडेट ')}{showDate(v.editedAt,hi)}</span>}</p>
   {open===v.id?<VisitBody v={v} hi={hi}/>:<p className="ts-feed-text">{v.content.overall}</p>}
   <div className="ts-feed-actions">{v.notedAt?<span className="ts-noted done"><CircleCheck size={14}/>{t('Noted on ','नोट किया · ')+showDate(v.notedAt,hi)}</span>:<button type="button" className="ts-noted" disabled={!!noting} onClick={()=>void note(v)}><ThumbsUp size={14}/>{noting===v.id?t('Saving…','सहेजा जा रहा है…'):t('Noted','नोट किया')}</button>}
    <button type="button" className="text-button" onClick={()=>setOpen(open===v.id?'':v.id)}>{open===v.id?t('Show less','कम दिखाएँ'):t('Read full feedback','पूरी प्रतिक्रिया पढ़ें')}<ChevronRight size={14}/></button>
    <button type="button" className="text-button" onClick={()=>void downloadPdf([v],{})}><FileDown size={14}/>PDF</button></div>
  </li>)}</ul>
  {noteError&&<p className="alert error" role="alert">{noteError}</p>}
 </section>;
}
