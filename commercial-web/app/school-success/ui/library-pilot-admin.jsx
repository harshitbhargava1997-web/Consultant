'use client';
import {useEffect,useState} from 'react';
import {Search} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';

// User Management → Library pilot (Super Admin, owner decision, 30 November 2026). Turn the Library pilot on or off
// per school, for every teacher of the school or for chosen teachers. Schools with the pilot on are listed first.
export default function LibraryPilotAdmin(){
 const [data,setData]=useState(null),[query,setQuery]=useState(''),[open,setOpen]=useState(''),[teachers,setTeachers]=useState({}),[draft,setDraft]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){const res=await successFetch('/api/school-success/library-pilot'),out=await res.json().catch(()=>({}));if(!res.ok)throw Error(out.error||'Please try again.');setData(out);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function save(school,on,list){setBusy(school);setError('');setNotice('');
  try{const res=await successFetch('/api/school-success/library-pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({school,on,teachers:list})});const out=await res.json().catch(()=>({}));if(!res.ok)throw Error(out.error||'Please try again.');
   setData(d=>({...d,pilot:out.pilot}));setNotice(on?`Library pilot on for ${school} (${list==='all'?'every teacher':list.length+' '+(list.length===1?'teacher':'teachers')})`:`Library pilot off for ${school}. Results and students are kept.`);return true;}
  catch(e){setError(e.message);return false;}finally{setBusy('');}}
 async function choose(school){if(open===school){setOpen('');return;}setOpen(school);const s=data.pilot.schools[school];setDraft({mode:s?.teachers&&s.teachers!=='all'?'chosen':'all',list:new Set(s?.teachers&&s.teachers!=='all'?s.teachers:[])});
  if(!teachers[school]){try{const res=await successFetch('/api/school-success/library-pilot?school='+encodeURIComponent(school)),out=await res.json();if(!res.ok)throw Error(out.error);setTeachers(t=>({...t,[school]:out.teachers}));}catch(e){setError(e.message||'Could not load teachers');}}}
 if(!data)return <section className="card"><h2>Library pilot</h2>{error?<div role="alert" className="alert error">{error}</div>:<p className="hint">Loading…</p>}</section>;
 const st=s=>data.pilot.schools[s],q=query.trim().toLowerCase();
 const list=data.schools.filter(s=>!q||s.toLowerCase().includes(q)).sort((a,b)=>(st(b)?.on?1:0)-(st(a)?.on?1:0)||a.localeCompare(b));
 const onCount=data.schools.filter(s=>st(s)?.on).length;
 return <section className="card library-pilot-admin">
  <div className="card-head"><div><h2>Library pilot</h2><p>Turn the Library on for a school's teachers: every teacher, or chosen teachers only. Turning it off hides the Library for them; students and results are kept. {onCount} of {data.schools.length} schools on.</p></div></div>
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  <label className="lp-search"><Search size={15}/><input placeholder="Find a school" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Find a school"/></label>
  <div className="lp-list">{list.map(s=>{const v=st(s),on=Boolean(v?.on);return <div key={s} className={'lp-row'+(on?' on':'')}>
   <div className="lp-main"><div><b>{s}</b><small>{on?(v.teachers==='all'?'Every teacher':v.teachers.length+' chosen '+(v.teachers.length===1?'teacher':'teachers')):'Off'}{v?.updatedAt?' · changed '+v.updatedAt.slice(0,10):''}</small></div>
    <button className="text-button" onClick={()=>choose(s)}>{open===s?'Close':'Teachers'}</button>
    <button role="switch" aria-checked={on} aria-label={'Library pilot for '+s} className={'lp-toggle'+(on?' on':'')} disabled={busy===s} onClick={()=>save(s,!on,v?.teachers||'all')}/></div>
   {open===s&&draft&&<div className="lp-teachers">
    <div className="tabs compact">{[['all','Every teacher'],['chosen','Chosen teachers']].map(([k,l])=><button key={k} className={draft.mode===k?'selected':''} onClick={()=>setDraft({...draft,mode:k})}>{l}</button>)}</div>
    {draft.mode==='chosen'&&(!teachers[s]?<p className="hint">Loading teachers…</p>:teachers[s].length===0?<p className="hint">No active teachers in this school yet.</p>:<div className="lp-checks">{teachers[s].map(t=><label key={t}><input type="checkbox" checked={draft.list.has(t)} onChange={()=>setDraft(d=>{const n=new Set(d.list);n.has(t)?n.delete(t):n.add(t);return {...d,list:n};})}/>{t}</label>)}</div>)}
    <div className="modal-actions"><button className="button" onClick={()=>setOpen('')}>Cancel</button><button className="button primary" disabled={busy===s||draft.mode==='chosen'&&!draft.list.size} onClick={async()=>{if(await save(s,true,draft.mode==='all'?'all':[...draft.list]))setOpen('');}}>{on?'Save teachers':'Turn on for '+(draft.mode==='all'?'every teacher':draft.list.size+' '+(draft.list.size===1?'teacher':'teachers'))}</button></div>
   </div>}
  </div>;})}{!list.length&&<p className="hint">No schools match.</p>}</div>
 </section>;
}
