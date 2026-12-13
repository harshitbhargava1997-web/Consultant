'use client';
// Super Admin: per-school feature switches (lib/school-success/features.js). Everything new is off until switched on.
import {useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';

async function call(body){
 const r=await successFetch('/api/school-success/features',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load the switches. Please try again.');return d;
}

// Every school in the School Success directory is listed (new schools too), whatever the Overview filter shows.
export default function FeatureSwitches(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(''),[open,setOpen]=useState(false),[q,setQ]=useState('');
 const load=()=>{setError('');setOpen(true);call({action:'list'}).then(setData).catch(e=>setError(e.message));};
 async function flip(school,feature,enabled){
  const label=data.features.find(f=>f.id===feature)?.label||feature;
  if(!enabled&&!window.confirm('Switch '+label+' off for '+school+'? Their screens stop showing it; nothing saved is removed.'))return;
  const f=data.features.find(x=>x.id===feature),consent=enabled&&f?.consent?window.confirm('Switch '+label+' on for '+school+'?\n\n'+f.consent+'\n\nPress OK to confirm.'):null;
  if(enabled&&f?.consent&&!consent)return;
  setBusy(school+'|'+feature);setError('');
  try{await call({action:'set',school,feature,enabled,...(consent?{consent:true}:{})});
   setData(d=>({...d,schools:d.schools.map(s=>s.school===school?{...s,on:{...s.on,[feature]:enabled}}:s)}));}
  catch(e){setError(e.message);}finally{setBusy('');}
 }
 const needle=q.trim().toLowerCase(),rows=(data?.schools||[]).filter(s=>!needle||s.school.toLowerCase().includes(needle));
 return <section className="card fs"><div className="card-head"><div><h2>School switches</h2><p>New features are off for every school until you switch them on here. Switching off hides the screens; nothing saved is removed.</p></div>
  {!open&&<button type="button" className="button" onClick={load}>Show switches</button>}</div>
  {error&&<div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={load}><RefreshCw size={14}/>Try again</button></div>}
  {open&&!data&&!error&&<div className="ts-skeleton" aria-busy="true"><span/><span/></div>}
  {data&&<>
   <ul className="fs-help">{data.features.map(f=><li key={f.id}><b>{f.label}:</b> {f.help}</li>)}</ul>
   <input className="fs-search" type="search" placeholder="Find a school" aria-label="Find a school" value={q} onChange={e=>setQ(e.target.value)}/>
   <div className="table-scroll"><table className="sc-table fs-table"><thead><tr><th>School</th>{data.features.map(f=><th key={f.id}>{f.label}</th>)}</tr></thead>
    <tbody>{rows.map(s=><tr key={s.school}><td>{s.school}</td>{data.features.map(f=>{const on=Boolean(s.on[f.id]),b=busy===s.school+'|'+f.id;
     return <td key={f.id}><label className="fs-toggle"><input type="checkbox" role="switch" checked={on} disabled={!!busy} aria-label={f.label+' for '+s.school} onChange={e=>void flip(s.school,f.id,e.target.checked)}/><span>{b?'Saving…':on?'On':'Off'}</span></label></td>;})}</tr>)}
     {!rows.length&&<tr><td colSpan={1+data.features.length} className="md-muted">No schools match.</td></tr>}</tbody></table></div>
  </>}
 </section>;
}
