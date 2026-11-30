'use client';
import {useEffect,useMemo,useState} from 'react';
import {X} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {overview,classStats,checkEvents,inRange,worst,groupMarks,groupScore,letterScore,average,describe,levelOf,SK} from '@/lib/school-success/student360';
import {periodLabel} from '@/lib/school-success/periods';

// School Success → Student 360° (owner decision, 30 November 2026): the Library pilot's letter and group checks
// for staff. Pilot overview (all classes shown by the filter bar) and Class (child by child), with a child's
// Student 360° panel. Read only: checks are recorded by teachers in the Library.
const MARK=['Secure','Developing','Needs help'],MK=['✓','~','✗'],SN={s:'Sound',b:'Read',w:'Write'};
const band=v=>v===null||v===undefined?'n':v>=80?0:v>=50?1:2;
const day=v=>{const t=Date.parse(v);return Number.isFinite(t)?new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'}):'';};
const plural=(n,w)=>n+' '+(n===1?w:w==='child'?'children':w.endsWith('s')?w+'es':w+'s');
const Cell=({v})=><span className={'s3-cell c'+band(v)}>{v??''}</span>;
const name=c=>c.school+' · '+c.cls;

export default function Student360Admin({schools,school,from,to,today}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[tab,setTab]=useState('overview'),[cls,setCls]=useState(''),[view,setView]=useState('groups'),[stu,setStu]=useState(null);
 useEffect(()=>{successFetch('/api/school-success/student360').then(async r=>{const v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Student 360° could not be loaded');setData(v);}).catch(e=>setError(e.message));},[]);
 const classes=useMemo(()=>(data?.classes||[]).filter(c=>schools.includes(c.school)&&(!school||c.school===school)),[data,schools,school]);
 const o=useMemo(()=>overview(classes,from,to),[classes,from,to]);
 if(error)return <div role="alert" className="alert error">{error}</div>;
 if(!data)return <section className="card"><p className="hint">Loading Student 360°…</p></section>;
 const period=periodLabel(from,to,today);
 if(!classes.length)return <section className="card"><div className="empty"><h3>No pilot classes here yet</h3><p>Student 360° shows classes in the Library pilot that have children in User Management → Students. Turn the pilot on in User Management → Library pilot.</p></div></section>;
 const c=classes.find(x=>name(x)===cls)||classes[0];
 const panel=stu&&(()=>{const k=stu.c.students.find(s=>s.id===stu.id);if(!k)return null;const r=stu.c.checks,letters=stu.c.book.groups.flatMap(g=>g.letters),ls=letters.map(lo=>[lo,letterScore(r,lo,k.id)]),la=average(ls.map(x=>x[1])),gs=stu.c.book.groups.map(g=>g.n),ga=average(gs.map(n=>groupScore(r,n,k.id)));
  return <><div className="s3-dim" onClick={()=>setStu(null)}/><aside className="s3-drawer" role="dialog" aria-label="Student 360°"><div className="s3-dh"><div><h2>{k.name} · Student 360°</h2><small>{name(stu.c)} · Roll {k.roll} · {stu.c.book.title}</small></div><button type="button" className="s3-x" aria-label="Close" onClick={()=>setStu(null)}><X size={16}/></button></div>
   <div className="s3-lvl">{levelOf(r,k.id).replace(/^./,m=>m.toUpperCase())}</div>
   <div className="s3-two"><div className={'c'+band(la)}><b>{la??'–'}{la!==null&&'%'}</b><small>Letter checks · {plural(ls.filter(x=>x[1]!==null).length,'letter')}</small></div><div className={'c'+band(ga)}><b>{ga??'–'}{ga!==null&&'%'}</b><small>Group checks · {plural(gs.filter(n=>r.groups[n]).length,'group')}</small></div></div>
   <h3 className="s3-lbl">Letters</h3><div className="s3-lets">{ls.map(([lo,v])=><div key={lo} className={'c'+band(v)}><b>{lo}</b><small>{v??'·'}</small></div>)}</div>
   <h3 className="s3-lbl">Groups</h3>{gs.map(n=>{const g=r.groups[n];if(!g)return <div key={n} className="s3-gc off"><b>Group {n}</b><small>Not checked yet</small></div>;const x=groupMarks(r,n,k.id),h=g.hist?.[k.id]||[];return <div key={n} className="s3-gc"><div className="s3-gct"><b>Group {n} · {groupScore(r,n,k.id)}%</b><small>Checked {day(g.at)}</small></div><div>{SK.map(q=><span key={q} className={'s3-mk c'+x[q]}>{MK[x[q]]} {SN[q]}</span>)}</div>{g.unsure?.[k.id]?.length>0&&<p>Unsure of: <b>{g.unsure[k.id].join(', ')}</b></p>}{h.length>0&&<p>History: {h.map(z=>day(z[0])+': '+z[1]).join(' → ')}</p>}</div>;})}
   <p className="s3-priv">Score: ✓ Secure 100 · ~ Developing 50 · ✗ Needs help 0, averaged over the skills checked. Recorded by the class teacher in the Library. Visible to the class teacher, the school's consultant and Super Admin. Not parents in the pilot.</p></aside></>;})();
 return <div className="student360">
  <div className="um-tabs" role="tablist" aria-label="Student 360°">{[['overview','Pilot overview'],['class','Class']].map(([k,l])=><button key={k} type="button" role="tab" aria-selected={tab===k} className={'um-tab'+(tab===k?' on':'')} onClick={()=>setTab(k)}>{l}</button>)}</div>
  {tab==='overview'?<>
   <section className="s3-head"><h2>{o.securePct===null?'No group checks yet':`${o.securePct}% secure in their latest group check`}</h2><p>{plural(classes.length,'class')} in {plural(new Set(classes.map(x=>x.school)).size,'school')} · {plural(o.kids,'child')} · {o.recheck.length} to re-check · checks counted for {period}</p></section>
   <div className="stats s3-stats"><div className="stat"><div className="stat-title">Children in the pilot</div><strong>{o.kids}</strong><small>roll no. and first name only</small></div>
    <div className="stat"><div className="stat-title">Letter-check score</div><strong>{o.letterScore??'–'}{o.letterScore!==null&&<small>%</small>}</strong><small>every child's letters, latest result</small></div>
    <div className="stat"><div className="stat-title">Group-check score</div><strong>{o.groupScore??'–'}{o.groupScore!==null&&<small>%</small>}</strong><small>every child's groups, latest result</small></div>
    <div className="stat"><div className="stat-title">To re-check</div><strong className="s3-amber">{o.recheck.length}</strong><small>not secure in the latest group</small></div>
    <div className="stat"><div className="stat-title">Checks in the period</div><strong>{o.letterChecks+o.groupChecks+o.rechecks}</strong><small>{plural(o.letterChecks,'letter check')} · {plural(o.groupChecks,'group check')} · {plural(o.rechecks,'re-check')}{o.late?` · ${o.late} late`:''}</small></div></div>
   <div className="grid-main"><div>
    <section className="card"><div className="card-head"><div><h2>Latest group check by class</h2><p>Children by result in the most recent group check, and each group's class score out of 100.</p></div></div>
     <div className="table-scroll"><table className="s3-board"><thead><tr><th>Class</th><th>Group</th><th>Children · latest group</th>{[1,2,3,4,5].map(n=><th key={n}>G{n}</th>)}</tr></thead><tbody>
      {o.stats.map(({c:x,s})=><tr key={name(x)} className="s3-click" onClick={()=>{setCls(name(x));setTab('class');}}><td><b>{x.school}</b><small>{x.cls} · {plural(x.students.length,'child')}</small></td><td className="s3-g">{s.latest?'G'+s.latest:'–'}</td>
       <td><div className="s3-stack">{s.latest?s.counts.map((v,i)=>v?<i key={i} className={'s'+i} style={{width:v/x.students.length*100+'%'}}>{v}</i>:null):<i className="sn" style={{width:'100%'}}>No group check yet</i>}</div></td>{[1,2,3,4,5].map(n=><td key={n}><Cell v={x.book.groups.some(g=>g.n===n)?s.groupAvg[n]:null}/></td>)}</tr>)}</tbody></table></div>
     <div className="s3-legend"><span><i className="s0"/>Secure</span><span><i className="s1"/>Developing</span><span><i className="s2"/>Needs help</span><span>Scores: ✓ 100 · ~ 50 · ✗ 0</span></div></section>
    <section className="card"><div className="card-head"><div><h2>{o.weakest.length?'Letters that need attention: '+o.weakest.join(', '):'Letters'}</h2><p>Class average letter-check score for every letter checked so far. Blank: not checked yet.</p></div></div>
     <div className="table-scroll"><table className="s3-strip"><thead><tr><th/>{o.allLetters.map(lo=><th key={lo} className={o.weakest.includes(lo)?'weak':''}>{lo}</th>)}</tr></thead><tbody>{o.stats.map(({c:x,s})=><tr key={name(x)}><td>{x.school.split(' ')[0]} · {x.cls}</td>{o.allLetters.map(lo=><td key={lo}><span className={'s3-sq c'+band(s.letterAvg[lo]??null)} title={lo+': '+(s.letterAvg[lo]??'not checked')}/></td>)}</tr>)}</tbody></table></div>
     {o.weakest.length>0&&<p className="hint">Lowest across these classes: {o.weakest.map(lo=>`${lo} ${o.letterAvg[lo]}%`).join(' · ')}.{o.weakest.some(lo=>'bdpq'.includes(lo))?' b, d, p and q are often confused at this age: worth a shared flashcard routine at the next visit.':''}</p>}</section>
   </div><div>
    <section className="card"><div className="card-head"><div><h2>To re-check · {o.recheck.length}</h2><p>Not secure in their class's latest group check. Needs help first.</p></div></div>
     {o.recheck.length?o.recheck.slice(0,12).map(({c:x,k,w,g})=><button key={name(x)+k.id} type="button" className="s3-row" onClick={()=>setStu({c:x,id:k.id})}><span><b>{k.name}</b><small>{name(x)} · Group {g}: {describe(groupMarks(x.checks,g,k.id))}</small></span><span className={'s3-pill c'+w}>{MARK[w]}</span></button>):<p className="hint">Nobody to re-check.</p>}{o.recheck.length>12&&<p className="hint">{o.recheck.length-12} more: open a class to see all.</p>}</section>
    <section className="card"><div className="card-head"><div><h2>Group checks on time</h2><p>Within 3 school days of the group's last Find and Read class. Checks in {period}.</p></div></div>
     {o.events.filter(e=>e.kind==='group').length?o.events.filter(e=>e.kind==='group').map((e,i)=><div key={i} className="s3-row static"><span><b>{name(e.c)}</b><small>{e.label} · {day(e.at)}</small></span><span className={'s3-pill c'+(e.onTime===false?1:0)}>{e.onTime===false?`${e.late} days late`:e.onTime?'On time':'Done'}</span></div>):<p className="hint">No group checks in this period.</p>}</section>
   </div></div></>
  :<>{(()=>{const s=classStats(c),rev=s.recheck,taughtG=c.book.groups.filter(g=>g.letters.some(lo=>c.checks.letters[lo])).map(g=>g.n),lg=taughtG.includes(view)?view:null;
    const cols=lg?c.book.groups.find(g=>g.n===lg).letters.map(lo=>({h:lo.toUpperCase()+lo,f:id=>letterScore(c.checks,lo,id)})):c.book.groups.map(g=>({h:'G'+g.n,f:id=>groupScore(c.checks,g.n,id)}));
    const log=checkEvents(c).filter(e=>inRange(e.at,from,to));
    return <>
     <div className="s3-classes">{classes.map(x=><button key={name(x)} type="button" className={'chip'+(name(x)===name(c)?' on':'')} onClick={()=>{setCls(name(x));setView('groups');}}>{x.school.split(' ')[0]} · {x.cls}</button>)}</div>
     <section className="s3-head"><h2>{name(c)}</h2><p>{c.book.title} · {plural(c.students.length,'child')} · {plural(s.taught,'letter')} checked · {plural(Object.keys(c.checks.groups).length,'group check')}{c.pilot?'':' · Library pilot now off'}</p></section>
     <div className="stats s3-stats"><div className="stat"><div className="stat-title">Letter-check score</div><strong>{s.letterScore??'–'}{s.letterScore!==null&&<small>%</small>}</strong><small>{plural(s.taught,'letter')}</small></div><div className="stat"><div className="stat-title">Group-check score</div><strong>{s.groupScore??'–'}{s.groupScore!==null&&<small>%</small>}</strong><small>{plural(Object.keys(c.checks.groups).length,'group')}</small></div>
      <div className="stat"><div className="stat-title">Secure in Group {s.latest||'–'}</div><strong>{s.latest?s.counts[0]:'–'}<small> of {c.students.length}</small></strong><small>latest group check</small></div><div className="stat"><div className="stat-title">To re-check</div><strong className="s3-amber">{rev.length}</strong><small>{rev.slice(0,4).map(k=>k.name).join(', ')}{rev.length>4?'…':''}</small></div></div>
     <div className="grid-main"><section className="card"><div className="card-head"><div><h2>{lg?`Letter checks · Group ${lg}`:'Group checks'} · child by child</h2><p>Scores out of 100. Click a child for their Student 360°.</p></div></div>
      <div className="s3-classes"><button type="button" className={'chip'+(!lg?' on':'')} onClick={()=>setView('groups')}>Groups</button>{taughtG.map(n=><button key={n} type="button" className={'chip'+(lg===n?' on':'')} onClick={()=>setView(n)}>Letters G{n}</button>)}</div>
      <div className="table-scroll"><table className="s3-mat"><thead><tr><th>Child</th>{cols.map(x=><th key={x.h}>{x.h}</th>)}</tr></thead><tbody><tr><td className="s3-avg">Class average</td>{cols.map(x=><td key={x.h} className="s3-avg">{average(c.students.map(k=>x.f(k.id)))??'–'}</td>)}</tr>
       {c.students.map(k=><tr key={k.id} className="s3-click" onClick={()=>setStu({c,id:k.id})}><td><b>{k.roll}. {k.name}</b></td>{cols.map(x=><td key={x.h}><Cell v={x.f(k.id)}/></td>)}</tr>)}</tbody></table></div></section>
      <div><section className="card"><div className="card-head"><h2>To re-check · {rev.length}</h2></div>{rev.length?rev.map(k=>{const w=worst(groupMarks(c.checks,s.latest,k.id)),u=c.checks.groups[s.latest]?.unsure?.[k.id]||[];return <button key={k.id} type="button" className="s3-row" onClick={()=>setStu({c,id:k.id})}><span><b>{k.name}</b><small>Group {s.latest}: {describe(groupMarks(c.checks,s.latest,k.id))}{u.length?' · unsure: '+u.join(', '):''}</small></span><span className={'s3-pill c'+w}>{MARK[w]}</span></button>;}):<p className="hint">Every child is secure.</p>}</section>
       <section className="card"><div className="card-head"><h2>Checks in {period}</h2></div>{log.length?log.map((e,i)=><div key={i} className="s3-row static"><span><b>{e.label}</b><small>{day(e.at)}</small></span>{e.kind==='group'&&<span className={'s3-pill c'+(e.onTime===false?1:0)}>{e.onTime===false?`${e.late} days late`:'On time'}</span>}</div>):<p className="hint">No checks in this period.</p>}</section></div></div></>;})()}</>}
  {panel}
 </div>;
}
