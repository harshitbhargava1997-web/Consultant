'use client';
// Connect targets (owner decision, 30 November 2026): Super Admin sets the minimum and special schools; a consultant
// plans more calls for their schools this week ("My call plan"), never fewer than the minimum.
import {useState} from 'react';
import {successFetch} from '@/lib/school-success/client';
import {minimumFor,specialFor,MAX_CALLS} from '@/lib/school-success/connect-targets';

const short=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
async function post(body){
 const r=await successFetch('/api/school-success/connect-targets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not save');return d;
}
export function Stepper({value,min=0,max=MAX_CALLS,onChange,label}){
 return <span className="ct-stepper" role="group" aria-label={label}>
  <button type="button" aria-label={'Fewer: '+label} disabled={value<=min} onClick={()=>onChange(value-1)}>−</button>
  <b aria-live="polite">{value}</b>
  <button type="button" aria-label={'More: '+label} disabled={value>=max} onClick={()=>onChange(value+1)}>+</button>
 </span>;
}
function Dialog({title,children,onClose,busy,onSave,error,saveLabel='Save'}){
 return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section role="dialog" aria-modal="true" aria-label={title} className="modal ct-modal">
   <div className="card-head"><h2>{title}</h2><button type="button" className="icon" aria-label="Close" disabled={busy} onClick={onClose}>✕</button></div>
   {error&&<div role="alert" className="alert error">{error}</div>}
   {children}
   <div className="modal-actions"><button type="button" className="button" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="button primary" disabled={busy} onClick={onSave}>{busy?'Saving…':saveLabel}</button></div>
  </section>
 </div>;
}

// Super Admin → Connect targets.
export function TargetsDialog({settings,schools,today,onClose,onSaved}){
 const [minimum,setMinimum]=useState(settings.minimum),[tries,setTries]=useState(settings.tries||3),[special,setSpecial]=useState(settings.special.map(s=>({...s})));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const free=schools.filter(s=>!special.some(x=>x.school===s));
 const change=(i,patch)=>setSpecial(list=>list.map((x,j)=>j===i?{...x,...patch}:x));
 async function save(){
  setBusy(true);setError('');
  try{if(special.some(s=>!s.school))throw Error('Choose a school for each special school, or remove the empty row');await post({action:'settings',minimum,tries,special});await onSaved('Connect targets saved.');}
  catch(e){setError(e.message);setBusy(false);}
 }
 return <Dialog title="Connect targets" onClose={onClose} busy={busy} onSave={save} error={error}>
  <div className="ct-block"><h3>Minimum calls per school, every week</h3>
   <div className="ct-line"><Stepper label="Minimum for every school" value={minimum} onChange={setMinimum}/><span>connected {minimum===1?'call':'calls'} per school, Monday to Sunday</span></div>
   <p className="ct-help">Only calls logged as Connected count. Consultants can plan more calls for a school, never fewer. {minimum===0?'0 means no weekly minimum.':''}</p>
  </div>
  <div className="ct-block"><h3>Tried enough</h3>
   <div className="ct-line"><Stepper label="Unanswered attempts" value={tries} min={1} onChange={setTries}/><span>unanswered {tries===1?'attempt':'attempts'} in a week (no answer, call back, rescheduled)</span></div>
   <p className="ct-help">After this many, a school below its target shows as "Tried, not reached" instead of below target, and leaves the To connect list for the week. Two weeks in a row without a connected call: it is flagged to escalate.</p>
  </div>
  <div className="ct-block"><h3>Special schools</h3><p className="ct-help">A different minimum for particular schools, for example a new school that needs more calls, or a settled school that needs fewer. Leave "Until" empty to keep it.</p>
   {special.length>0&&<table className="ct-table"><thead><tr><th>School</th><th>Minimum</th><th>Until</th><th/></tr></thead><tbody>
    {special.map((s,i)=><tr key={i}>
     <td><select aria-label="Special school" value={s.school} onChange={e=>change(i,{school:e.target.value})}><option value="">Choose a school…</option>{[s.school,...free].filter(Boolean).map(x=><option key={x}>{x}</option>)}</select>{s.until&&s.until<today&&<small className="ct-ended">Ended {short(s.until)}: the minimum for every school applies again</small>}</td>
     <td><Stepper label={'Minimum for '+(s.school||'this school')} value={s.minimum} onChange={n=>change(i,{minimum:n})}/></td>
     <td><input type="date" aria-label="Until" value={s.until} min={today} onChange={e=>change(i,{until:e.target.value})}/></td>
     <td><button type="button" className="text-button" onClick={()=>setSpecial(list=>list.filter((_,j)=>j!==i))}>Remove</button></td>
    </tr>)}
   </tbody></table>}
   <button type="button" className="button" disabled={!free.length} onClick={()=>setSpecial(list=>[...list,{school:'',minimum:Math.min(MAX_CALLS,minimum+1),until:''}])}>+ Add special school</button>
  </div>
 </Dialog>;
}

// Consultant → My call plan (this week).
export function PlanDialog({settings,myPlan,schools,today,week,onClose,onSaved}){
 const [plan,setPlan]=useState(()=>Object.fromEntries(schools.map(s=>[s,Math.max(minimumFor(s,settings,today),Number(myPlan?.[s])||0)])));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const minTotal=schools.reduce((n,s)=>n+minimumFor(s,settings,today),0),total=schools.reduce((n,s)=>n+plan[s],0);
 async function save(){
  setBusy(true);setError('');
  try{await post({action:'plan',week:week.from,schools:plan});await onSaved('Your call plan for this week is saved.');}
  catch(e){setError(e.message);setBusy(false);}
 }
 return <Dialog title={'My call plan · '+short(week.from)+' – '+short(week.to)} onClose={onClose} busy={busy} onSave={save} error={error}>
  <p className="ct-help">How many connected calls you plan for each school this week. It starts at the minimum Super Admin set. Tap + to plan more; − stops at the minimum.</p>
  <table className="ct-table"><thead><tr><th>School</th><th>My plan</th></tr></thead><tbody>
   {schools.map(s=>{const min=minimumFor(s,settings,today),sp=specialFor(s,settings,today);return <tr key={s}>
    <td><b>{s}</b><small>Minimum {min}{sp?' · special school'+(sp.until?' until '+short(sp.until):''):''}{plan[s]>min?' · planned more':''}</small></td>
    <td><Stepper label={'Plan for '+s} value={plan[s]} min={min} onChange={n=>setPlan(p=>({...p,[s]:n}))}/></td>
   </tr>;})}
  </tbody></table>
  <p className="ct-total">Total this week: <b>{total}</b> {total===1?'call':'calls'} · minimum {minTotal}</p>
 </Dialog>;
}
