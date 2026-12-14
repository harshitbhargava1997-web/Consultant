'use client';
// Teacher scorecard screens (owner decision, 13 December 2026; lib/school-success/scorecard.js).
//   ScorecardTeachers: principal and coordinator More → Teachers; school management's Teachers tab (read-only).
//   ScorecardSchool:   school management's first tab, School.
//   ScorecardSchools:  the School Success team's Overview, every school side by side (loaded on request).
import {useEffect,useState} from 'react';
import {ChevronRight,ArrowLeft,RefreshCw} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {AREAS,DEFAULT_WEIGHTS,scoreRange} from '@/lib/school-success/scorecard';

const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const RANGES=[['last30','Last 30 days'],['month','This month'],['lastMonth','Last month']];
const short=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
const initials=n=>String(n||'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
async function load(body){
 const r=await successFetch('/api/school-success/scorecard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not count the scorecard. Please try again.');return d;
}
function useRange(){
 const [kind,setKind]=useState('last30'),today=istToday();
 return {kind,setKind,...scoreRange(kind,today)};
}
function RangeChips({r}){
 return <div className="ta-filters sc-range" role="group" aria-label="Dates">{RANGES.map(([k,l])=><button type="button" key={k} aria-pressed={r.kind===k} className={'ta-chip'+(r.kind===k?' on':'')} onClick={()=>r.setKind(k)}>{l}</button>)}
  <small>{short(r.from)} – {short(r.to)}</small></div>;
}
function useScore(body,deps){
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[n,setN]=useState(0);
 useEffect(()=>{if(!body)return;let live=true;setLoading(true);setError('');
  load(body).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};},[...deps,n]);
 return {data,error,loading,retry:()=>setN(x=>x+1)};
}
const Score=({v,colour})=><span className={'sc-score '+colour}>{v==null?'–':v}</span>;
export function AreaBars({areas}){
 return <div className="sc-bars">{AREAS.map(([k,l])=>{const a=areas[k];return <div className={'sc-bar'+(a.pending?' pending':'')} key={k}>
  <span className="sc-bar-l">{l}</span>
  <span className="sc-track" aria-hidden="true"><i className={a.score==null?'none':a.score>=75?'green':a.score>=50?'amber':'red'} style={{width:(a.score||0)+'%'}}/></span>
  <b>{a.score==null?'–':a.score}</b><small>{a.detail}</small></div>;})}</div>;
}
function Failed({error,retry}){return <div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={retry}><RefreshCw size={14}/>Try again</button></div>;}
const Note=()=><p className="sc-note">Counted from lesson plans, evidence, reviews and classroom visits. It measures teaching work, not children’s results. Parent connect is coming next.</p>;

export function ScorecardTeachers({school,readOnly=false,onOpenFeedback,onOpenDay}){
 const r=useRange(),[open,setOpen]=useState('');
 const {data,error,loading,retry}=useScore(school?{action:'school',school,from:r.from,to:r.to}:null,[school,r.from,r.to]);
 const t=data?.teachers?.find(x=>x.teacher===open);
 if(t)return <div className="sc">
  <button type="button" className="text-button sc-back" onClick={()=>setOpen('')}><ArrowLeft size={14}/>All teachers</button>
  <section className="ta-card"><div className="sc-head"><span className="la-face c1">{initials(t.teacher)}</span><div><h3>{t.teacher}</h3><small>{t.lessons} lessons · {short(data.from)} – {short(data.to)}</small></div><Score v={t.overall} colour={t.colour}/></div>
   <p className={'sc-reason '+t.colour}>{t.reason}</p><AreaBars areas={t.areas}/></section>
  {!readOnly&&<div className="sc-actions">
   <button type="button" className="ta-opt" onClick={()=>onOpenFeedback?.(t.teacher)}><span className="ta-opt-label">Feedback given to {t.teacher.split(' ')[0]}<small>Reviews and whether they tapped Noted</small></span><ChevronRight size={18}/></button>
   <button type="button" className="ta-opt" onClick={()=>onOpenDay?.(t.teacher)}><span className="ta-opt-label">Review their lessons<small>Day-wise review</small></span><ChevronRight size={18}/></button></div>}
  <Note/></div>;
 return <div className="sc">
  <RangeChips r={r}/>
  {error?<Failed error={error} retry={retry}/>:loading&&!data?<div className="ts-skeleton" aria-busy="true"><span/><span/></div>:
  !data.teachers.length?<div className="ta-card ta-empty"><p>No teachers yet.</p></div>:
  <section className="ta-card sc-list" aria-busy={loading}>{data.teachers.map(x=><button type="button" className="sc-row" key={x.teacher} onClick={()=>setOpen(x.teacher)}>
   <span className="sc-row-t"><b>{x.teacher}</b><small>{x.reason}</small></span><Score v={x.overall} colour={x.colour}/><ChevronRight size={16}/></button>)}</section>}
  <Note/></div>;
}

export function ScorecardSchool({school,onOpenTeachers,from='',to=''}){
 // from/to: the leader app's shared dates (step 5); without them the screen keeps its own chips.
 const own=useRange(),r=from&&to?{from,to}:own;
 const {data,error,loading,retry}=useScore(school?{action:'school',school,from:r.from,to:r.to}:null,[school,r.from,r.to]);
 return <div className="sc">
  {!(from&&to)&&<RangeChips r={own}/>}
  {error?<Failed error={error} retry={retry}/>:loading&&!data?<div className="ts-skeleton" aria-busy="true"><span/><span/></div>:<>
   <section className="ta-card" aria-busy={loading}><div className="sc-head"><div><h3>School score</h3><small>{data.school.teachers} teachers · {data.school.needSupport} need support</small></div><Score v={data.school.overall} colour={data.school.colour}/></div>
    <p className={'sc-reason '+data.school.colour}>{data.school.reason}</p><AreaBars areas={data.school.areas}/></section>
   <section className="ta-card"><div className="ta-card-head"><h3>Teachers</h3><button type="button" className="text-button" onClick={onOpenTeachers}>Open<ChevronRight size={14}/></button></div>
    <div className="sc-list">{data.teachers.map(x=><div className="sc-row" key={x.teacher}><span className="sc-row-t"><b>{x.teacher}</b><small>{x.reason}</small></span><Score v={x.overall} colour={x.colour}/></div>)}</div></section>
   <p className="sc-note">Weights: {AREAS.map(([k,l])=>l+' '+DEFAULT_WEIGHTS[k]).join(' · ')}. Areas with too little data are left out and their weight is shared by the others.</p>
  </>}
 </div>;
}

export function ScorecardSchools({schools}){
 const r=useRange(),[asked,setAsked]=useState(false),[sort,setSort]=useState({k:'overall',dir:1});
 const list=[...new Set(schools||[])].slice(0,40);
 const {data,error,loading,retry}=useScore(asked&&list.length?{action:'schools',schools:list,from:r.from,to:r.to}:null,[asked,r.from,r.to,list.join('|')]);
 const val=(row,k)=>k==='school'?row.school:k==='overall'?row.overall:row.areas?.[k]?.score;
 const off=(data?.schools||[]).filter(x=>x.off).map(x=>x.school),rows=(data?.schools||[]).filter(x=>!x.off).sort((a,b)=>{const x=val(a,sort.k),y=val(b,sort.k);if(sort.k==='school')return String(x).localeCompare(String(y))*sort.dir;return ((x??999)-(y??999))*sort.dir||a.school.localeCompare(b.school);});
 const by=k=>setSort(s=>({k,dir:s.k===k?-s.dir:1}));
 const head=(k,l)=><th className={k==='school'?'':'n'}><button type="button" className="sc-sort" onClick={()=>by(k)}>{l}{sort.k===k?(sort.dir>0?' ↑':' ↓'):''}</button></th>;
 return <section className="card sc sc-team"><div className="card-head"><div><h2>Teacher scorecards</h2><p>Every school side by side, weakest first. Counted from lesson plans, evidence, reviews and visits; parent connect is coming next.</p></div>
  {(schools||[]).length>40&&<small className="sc-why">Showing the first 40 schools. Choose a consultant above to narrow the list.</small>}
  {!asked&&<button type="button" className="button" disabled={!list.length} onClick={()=>setAsked(true)}>Show scorecards</button>}</div>
  {asked&&<><RangeChips r={r}/>
   {error?<Failed error={error} retry={retry}/>:loading&&!data?<div className="ts-skeleton" aria-busy="true"><span/><span/></div>:
   <>{off.length>0&&<p className="sc-note">Switched off for {off.length===1?'1 school':off.length+' schools'}: {off.join(', ')}. Super Admin switches it on per school in School switches.</p>}
   {rows.length>0&&<div className="table-scroll"><table className="sc-table"><thead><tr>{head('school','School')}{AREAS.filter(([k])=>k!=='parent').map(([k,l])=>head(k,l.split(' ')[0]))}{head('overall','Overall')}<th>Teachers</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.school}>{row.error?<><td>{row.school}</td><td colSpan={6} className="md-muted">{row.error}</td></>:<>
     <td><i className={'sc-dot '+row.colour}/>{row.school}<small className="sc-why">{row.reason}</small></td>
     {AREAS.filter(([k])=>k!=='parent').map(([k])=><td key={k} className={'n'+(row.areas[k].score!=null&&row.areas[k].score<50?' low':'')} title={row.areas[k].detail}>{row.areas[k].score??'–'}</td>)}
     <td className="n"><Score v={row.overall} colour={row.colour}/></td><td>{row.teachers}{row.needSupport?<small className="sc-why">{row.needSupport} need support</small>:null}</td></>}</tr>)}</tbody></table></div>}</>}
  </>}
 </section>;
}
