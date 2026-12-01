'use client';
// One filter bar on every School Success page (owner decision, 30 November 2026): Consultant (Super Admin only),
// School, Period (This week by default; quick choices or a custom range of up to 100 days) and Search.
import {useEffect,useRef,useState} from 'react';
import {Search,School,Users,Calendar,ChevronDown} from 'lucide-react';
import {PRESETS,presetRange,presetOf,periodLabel,rangeProblem,MAX_DAYS} from '@/lib/school-success/periods';
import {UNASSIGNED} from '@/lib/school-success/my-day';

function PeriodPicker({from,to,today,busy,onChange}){
 const [open,setOpen]=useState(false),[custom,setCustom]=useState({from,to}),[problem,setProblem]=useState(''),box=useRef(null);
 const current=presetOf(from,to,today);
 useEffect(()=>{if(!open)return;setCustom({from,to});setProblem('');
  const away=e=>{if(box.current&&!box.current.contains(e.target))setOpen(false);},key=e=>{if(e.key==='Escape')setOpen(false);};
  document.addEventListener('mousedown',away);document.addEventListener('keydown',key);
  return()=>{document.removeEventListener('mousedown',away);document.removeEventListener('keydown',key);};},[open]);
 function pick(range){setOpen(false);if(range.from!==from||range.to!==to)onChange(range);}
 function apply(e){e.preventDefault();const p=rangeProblem(custom.from,custom.to);if(p)return setProblem(p);pick(custom);}
 return <div className="fb-period" ref={box}>
  <button type="button" className={'fb-field'+(open?' on':'')} aria-haspopup="dialog" aria-expanded={open} disabled={busy} onClick={()=>setOpen(o=>!o)}><Calendar size={15}/><small>Period</small><b>{busy?'Loading…':periodLabel(from,to,today)}</b><ChevronDown size={14}/></button>
  {open&&<div className="fb-menu" role="dialog" aria-label="Choose a period">
   {PRESETS.map(([k,l],i)=>{const r=presetRange(k,today);return <button type="button" key={k} className={(current===k?'sel ':'')+(i===4?'sep':'')} onClick={()=>pick(r)}><span>{l}{current===k?' ✓':''}</span><small>{periodLabel(r.from,r.to,today).split(' · ')[1]}</small></button>;})}
   <form onSubmit={apply} className="fb-custom"><span className={current==='custom'?'sel':''}>Custom{current==='custom'?' ✓':''}</span>
    <div><label>From<input type="date" value={custom.from} onChange={e=>setCustom(c=>({...c,from:e.target.value}))}/></label><label>To<input type="date" value={custom.to} min={custom.from} onChange={e=>setCustom(c=>({...c,to:e.target.value}))}/></label></div>
    {problem&&<p role="alert" className="fb-problem">{problem}</p>}
    <button className="button primary">Apply</button>
    <small>Up to {MAX_DAYS} days. Longer periods take a little longer to load.</small>
   </form>
  </div>}
 </div>;
}

export default function FilterBar({isSuper,consultants,consultant,setConsultant,schools,pins=[],school,setSchool,from,to,today,busy,onPeriod,query,setQuery,unassigned}){
 // Pinned schools first (1 December 2026).
 const pinned=pins.filter(s=>schools.includes(s)),others=schools.filter(s=>!pinned.includes(s));
 const who=consultants.find(c=>c.userId===consultant);
 const allLabel=consultant===UNASSIGNED?'All unassigned schools':who?'All '+who.name.split(' ')[0]+"'s schools":isSuper?'All schools':'All my schools';
 return <div className="filterbar fb">
  {isSuper&&<label className="fb-field"><Users size={15}/><small>Consultant</small><select aria-label="Filter consultant" value={consultant} onChange={e=>setConsultant(e.target.value)}><option value="">All consultants</option>{consultants.map(c=><option key={c.userId} value={c.userId}>{c.name}</option>)}{unassigned>0&&<option value={UNASSIGNED}>Unassigned schools ({unassigned})</option>}</select></label>}
  <label className="fb-field"><School size={15}/><small>School</small><select aria-label="Filter school" value={school} onChange={e=>setSchool(e.target.value)}><option value="">{allLabel} ({schools.length})</option>{pinned.length?<><optgroup label="📌 Pinned">{pinned.map(s=><option key={'p:'+s} value={s}>{s}</option>)}</optgroup><optgroup label="All schools">{others.map(s=><option key={s}>{s}</option>)}</optgroup></>:schools.map(s=><option key={s}>{s}</option>)}</select></label>
  <PeriodPicker from={from} to={to} today={today} busy={busy} onChange={onPeriod}/>
  <div className="search"><Search size={16}/><input aria-label="Search records" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this view…"/></div>
 </div>;
}
