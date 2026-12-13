'use client';
// "My day" on the Overview (owner decision, 30 November 2026). Consultants: their own schools. Super Admin: every
// school, a Consultant filter, one card per consultant and a page per consultant.
import {useMemo,useState} from 'react';
import {successFetch} from '@/lib/school-success/client';
import {ScorecardSchools} from './scorecard';
import FeatureSwitches from './feature-switches';
import {actionItems,schoolHealth,healthLabel,dayCounts,toConnect,notReachedSchools,callsText,callsThisWeek,consultantIndex,filterSchools,phoneLinks,schoolContact,addDays,UNASSIGNED,periodActivity} from '@/lib/school-success/my-day';
import {presetRange,rangeText} from '@/lib/school-success/periods';
import {schoolWeek,closedCall} from '@/lib/school-success/crm';
import {targetFunction,planSummary,minimumFor,plannedFor} from '@/lib/school-success/connect-targets';
import {TargetsDialog,PlanDialog} from './connect-targets';

const dayName=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const short=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
const between=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const clock=t=>{if(!t)return '';const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+(h<12?' am':' pm');};
function dueText(due,today,time=''){
 if(due<today){const n=between(due,today);return plural(n,'day')+' late';}
 return (due===today?'due today':'due '+dayName(due))+(time?', '+clock(time):'');
}
function ago(day,today){if(!day)return 'Never';const n=between(day,today);return n<=0?'Today':n===1?'Yesterday':n+' days ago';}
const TYPE={followup:'Follow-up',ticket:'Ticket',call:'Call'};

function Stat({label,value,note,tone,onClick}){
 const body=<><span className="md-stat-label">{label}</span><strong>{value}</strong>{note&&<small>{note}</small>}</>;
 return onClick?<button type="button" className={'md-stat '+(tone||'')} onClick={onClick}>{body}</button>:<div className={'md-stat '+(tone||'')}>{body}</div>;
}

export default function MyDay({data,schools,school,today,onOpenRecord,onLogCall,onOpenSchool,refresh,info,infoError,reloadInfo,who:barWho,setWho:setBarWho}){
 const isSuper=Boolean(data.actor.isSuperAdmin),rows=data.entries,roster=data.roster||[];
 const extra=info,loadError=infoError;
 const [dialog,setDialog]=useState('');
 // The Consultant choice comes from the filter bar at the top of the page when the portal passes it.
 const [ownWho,setOwnWho]=useState(''),[detail,setDetail]=useState('');
 const who=setBarWho?barWho||'':ownWho,setWho=setBarWho||setOwnWho;
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const consultants=extra?.consultants||[];
 const index=useMemo(()=>consultantIndex(consultants,schools),[consultants,schools]);
 const person=detail?consultants.find(c=>c.userId===detail):null;
 const scope=school?[school]:person?filterSchools(person.userId,consultants,schools):filterSchools(who,consultants,schools);
 const week=schoolWeek(today),planners=extra?extra.planners:null;
 // Connect targets: the minimum set by Super Admin, or more where a consultant planned more this week.
 const targets=extra?.targets||null,settings=targets?.settings,plans=targets?.plans||[];
 const targetOf=targets?targetFunction(settings,plans,today):undefined;
 const items=actionItems(rows,scope,today),counts=dayCounts(rows,scope,today,targetOf),connect=toConnect(rows,scope,today,targetOf),missed=notReachedSchools(rows,scope,today,targetOf);
 const tries=targetOf?.tries||3,attempts=counts.tried+counts.connected;
 // Calls tried this week (3 December 2026): every logged attempt, connected or not.
 const triedNote=attempts?counts.connected+' connected ('+Math.round(100*counts.connected/attempts)+'%) · '+counts.tried+' not answered'+(counts.notReached?' · '+plural(counts.notReached,'school')+' tried, not reached':''):'none logged yet this week';
 const health=schoolHealth({rows,schools:scope,today,roster,planners,consultantsOf:isSuper?index.consultantsOf:()=>[],targetOf});
 const planned=s=>targets&&plannedFor(s,plans)>minimumFor(s,settings,today);
 // School health dates (1 December 2026): opens on Today; health itself stays "as of today".
 const [hRange,setHRange]=useState('today'),[hPick,setHPick]=useState({from:today,to:today});
 const hDates=hRange==='today'?{from:today,to:today}:hRange==='pick'?hPick:presetRange(hRange,today);
 const activity=periodActivity(rows,scope,hDates.from,hDates.to),act=new Map(activity.schools.map(x=>[x.school,x]));
 async function savedTargets(message){setDialog('');setNotice(message);setError('');await reloadInfo();}

 const save=(row,patch,message)=>saveData(row,{...row,...patch},message);
 async function saveData(row,data,message){
  setBusy(row.kind+':'+row.id);setError('');setNotice('');
  try{
   const r=await successFetch('/api/school-success/portal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:row.kind,id:row.id,version:row.version,data})});
   const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not save');
   await refresh();setNotice(message);
  }catch(e){setError(e.message);}finally{setBusy('');}
 }
 function snooze(item,value){
  if(!value)return;
  const to=value==='1'?addDays(today,1):value==='3'?addDays(today,3):addDays(today,7);
  save(item.row,{followup:to},'Moved to '+dayName(to)+'.');
 }
 // Close (owner request, 3 December 2026): a call or follow-up no longer needed. Not counted as connected; kept in the
 // school's CRM history, where it can be reopened.
 const closeOne=item=>saveData(item.row,closedCall(item.row,true),(item.type==='call'?'Call':'Follow-up')+' closed. It stays in the school\'s CRM history, where you can reopen it.');
 async function closeAll(list){
  const calls=list.filter(i=>i.type!=='ticket');if(!calls.length)return;
  if(!confirm('Close '+(calls.length===1?'1 overdue call or follow-up':calls.length+' overdue calls and follow-ups')+'? They leave this list and stay in each school\'s CRM history, where you can reopen them. Tickets are not changed.'))return;
  setBusy('all');setError('');setNotice('');let done=0;const failed=[];
  try{for(const i of calls){const r=i.row;
    try{const res=await successFetch('/api/school-success/portal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:r.kind,id:r.id,version:r.version,data:closedCall(r,true)})});
     const d=await res.json().catch(()=>({}));if(!res.ok)throw Error(d.error||'Could not save');done++;}catch(e){failed.push(r.school+': '+e.message);}}
   if(done)setNotice(plural(done,'item')+' closed.');if(failed.length)setError(plural(failed.length,'item')+' could not be closed. '+failed.slice(0,3).join(' · '));
  }finally{await refresh().catch(()=>{});setBusy('');}
 }

 function Contact({schoolName,entity}){
  const c=schoolContact(rows,schoolName,entity),links=c&&phoneLinks(c.phone);
  if(!links)return null;
  return <><a className="md-btn" href={links.tel} title={'Call '+c.name+' ('+c.entity+')'}>📞 Call</a><a className="md-btn wa" href={links.whatsapp} target="_blank" rel="noopener noreferrer" title={'WhatsApp '+c.name}>WhatsApp</a></>;
 }
 function Item({item}){
  const r=item.row,id=r.kind+':'+r.id,late=item.due<today,names=isSuper?index.consultantsOf(item.school):[];
  const tag=item.type==='ticket'?'Ticket · '+r.priority:TYPE[item.type];
  return <div className="md-item">
   <span className={'md-tag '+item.type+(item.type==='ticket'&&['High','Urgent'].includes(r.priority)?' high':'')}>{tag}</span>
   <div className="md-item-main"><b>{item.title}</b> <span className="md-school">· {item.school}</span><small>{item.detail}{names.length?' · '+names.join(', '):isSuper?' · Unassigned':''}</small></div>
   <span className={'md-due'+(late?' late':'')}>{dueText(item.due,today,item.time)}</span>
   <div className="md-actions">
    {item.type==='call'&&<><Contact schoolName={item.school} entity={item.entity}/><button type="button" className="md-btn" onClick={()=>onLogCall(item.school)}>Log call</button></>}
    {item.type==='followup'&&<button type="button" className="md-btn primary" disabled={busy===id} onClick={()=>save(r,{actionDone:true},'Follow-up marked done.')}>✓ Done</button>}
    {item.type!=='call'&&<button type="button" className="md-btn" onClick={()=>onOpenRecord(r)}>Open</button>}
    {item.type!=='ticket'&&<button type="button" className="md-btn" disabled={busy===id||busy==='all'} title="No longer needed: remove from this list (kept in the school's CRM history)" onClick={()=>closeOne(item)}>✕ Close</button>}
    <select className="md-snooze" aria-label="Snooze" value="" disabled={busy===id} onChange={e=>snooze(item,e.target.value)}><option value="">Snooze…</option><option value="1">Tomorrow</option><option value="3">In 3 days</option><option value="7">Next week</option></select>
   </div>
  </div>;
 }
 function Group({title,list,empty,bulk=false}){
  const closable=bulk?list.filter(i=>i.type!=='ticket').length:0;
  return <div className="md-group"><h3>{title} <span>{list.length}</span>{closable>0&&<button type="button" className="md-btn md-close-all" disabled={!!busy} onClick={()=>closeAll(list)}>{busy==='all'?'Closing…':'✕ Close all '+closable+' overdue'}</button>}</h3>{!list.length&&empty&&<p className="md-empty">{empty}</p>}{list.map(i=><Item key={i.row.kind+':'+i.row.id} item={i}/>)}</div>;
 }
 function Connect(){
  return <div className="md-group"><h3>To connect this week <span>{connect.length}</span></h3><p className="md-help">Schools still below this week's target (Monday to Sunday). {targets?'The target is the minimum set by Super Admin, or more where a consultant planned more.':'Two connected calls per school until the targets load.'}</p>
   {!connect.length&&<p className="md-empty">{counts.target>0?'Every school has met this week\'s target.':'No weekly minimum set'+(isSuper?': set one in Connect targets.':'. Plan calls in My call plan if you like.')}</p>}
   {connect.map(w=>{const names=isSuper?index.consultantsOf(w.school):[];return <div className="md-item" key={w.school}>
    <span className="md-tag call">Connect</span>
    <div className="md-item-main"><b>{w.school}</b><small>{w.completed} of {w.target} connected{w.tried?' · '+w.tried+' tried':''}{planned(w.school)?' (planned more)':''}{w.scheduled?' · '+w.scheduled+' planned':''}{isSuper?' · '+(names.length?names.join(', '):'Unassigned'):''}</small></div>
    <span className="md-due">{plural(w.remaining,'call')} needed</span>
    <div className="md-actions"><Contact schoolName={w.school}/><button type="button" className="md-btn" onClick={()=>onLogCall(w.school)}>Log call</button></div>
   </div>;})}
   {missed.length>0&&<><h3 className="md-sub">Tried, not reached <span>{missed.length}</span></h3><p className="md-help">At least {tries} unanswered attempts this week with no connected call: these schools leave the list above for the week. Two weeks in a row: escalate with a visit, the school's WhatsApp group or a ticket.</p>
    {missed.map(w=>{const names=isSuper?index.consultantsOf(w.school):[];return <div className="md-item" key={'nr:'+w.school}>
     <span className={'md-tag '+(w.escalate?'escalate':'tried')}>{w.escalate?'Escalate':'Tried'}</span>
     <div className="md-item-main"><b>{w.school}</b><small>{w.escalate?'No connected call for 2 weeks · '+w.tried+' tried this week':'Tried '+w.tried+'× this week, not reached'}{w.completed?' · '+w.completed+' connected':''}{isSuper?' · '+(names.length?names.join(', '):'Unassigned'):''}</small></div>
     <span className="md-due">{w.escalate?'escalate':'try WhatsApp'}</span>
     <div className="md-actions"><Contact schoolName={w.school}/><button type="button" className="md-btn" onClick={()=>onOpenSchool(w.school)}>Open school</button><button type="button" className="md-btn" onClick={()=>onLogCall(w.school)}>Log call</button></div>
    </div>;})}</>}
  </div>;
 }
 function Health({showConsultant}){
  const t=activity.totals,o=t.outcomes,dateLabel=hRange==='today'?'Today':rangeText(hDates.from,hDates.to);
  const outcomeLine=[o.Connected&&o.Connected+' connected',o['No answer']&&o['No answer']+' no answer',o['Callback requested']&&o['Callback requested']+' call back',o.Rescheduled&&o.Rescheduled+' rescheduled'].filter(Boolean).join(' · ')||'None yet';
  const firstOverdue=s=>items.overdue.find(i=>i.school===s);
  return <section className="card md-health"><div className="card-head"><div><h2>School health</h2><p>Tap a school to open its CRM page. Teachers active = planned at least one lesson this week ({short(week.from)} – {short(week.to)}).</p></div></div>
   <div className="md-range" role="radiogroup" aria-label="Dates">{[['today','Today'],['thisWeek','This week'],['lastWeek','Last week'],['thisMonth','This month'],['pick','Pick dates']].map(([k,l])=><button type="button" key={k} role="radio" aria-checked={hRange===k} className={hRange===k?'on':''} onClick={()=>setHRange(k)}>{l}</button>)}
    {hRange==='pick'&&<span className="md-pick"><input type="date" aria-label="From" value={hPick.from} max={hPick.to} onChange={e=>e.target.value&&setHPick(p=>({...p,from:e.target.value}))}/>–<input type="date" aria-label="To" value={hPick.to} min={hPick.from} onChange={e=>e.target.value&&setHPick(p=>({...p,to:e.target.value}))}/></span>}</div>
   <div className="md-hsum">
    <div><small>Calls made · {dateLabel}</small><b>{t.callsMade}</b><small>{outcomeLine}</small></div>
    <div><small>Follow-ups due · {dateLabel}</small><b>{t.due}</b><small>{t.dueDone} done · {t.due-t.dueDone} still to do</small></div>
    <div className={counts.overdue?'late':''}><small>Overdue now</small><b>{counts.overdue}</b><small>{counts.overdue?'from before today, not done':'Nothing overdue'}</small></div>
    <div><small>Tickets · {dateLabel}</small><b>{t.ticketsNew} new · {t.ticketsResolved} resolved</b><small>{counts.openTickets} still open</small></div>
    <div><small>Schools connected · {dateLabel}</small><b>{t.schoolsConnected} of {t.schools}</b><small>at least one connected call</small></div>
   </div>
   <div className="table-scroll"><table className="md-htable"><thead><tr className="md-hgroups"><th colSpan={showConsultant?4:3}></th><th colSpan={4} className="md-hp">{dateLabel}</th><th colSpan={3} className="md-hn">Right now</th></tr>
    <tr><th>School</th>{showConsultant&&<th>Consultant</th>}<th>Health (now)</th><th>Last connected</th><th className="md-hp">Calls made</th><th className="md-hp">Connected</th><th className="md-hp">Follow-ups due</th><th className="md-hp">Tickets</th><th>Calls this week</th><th>Teachers active</th><th>Open items</th></tr></thead>
   <tbody>{health.map(h=>{const a=act.get(h.school)||{callsMade:0,connected:0,due:0,dueDone:0,dueItems:[],ticketsNew:0,ticketsResolved:0,outcomes:{}},late=firstOverdue(h.school),next=a.dueItems[0];return <tr key={h.school} className="md-row" onClick={()=>onOpenSchool(h.school)}>
    <td><button type="button" className="md-link" onClick={e=>{e.stopPropagation();onOpenSchool(h.school);}}><i className={'md-dot '+h.health}/>{h.school}</button></td>
    {showConsultant&&<td>{h.consultants.length?h.consultants.join(', '):<span className="md-muted">Unassigned</span>}</td>}
    <td><span className={'md-pill '+h.health}>{healthLabel(h.health)}</span>{h.reason&&(late?<button type="button" className="md-reason link" title="Open the overdue item" onClick={e=>{e.stopPropagation();onOpenRecord(late.row);}}>{h.reason} →</button>:<small className="md-reason">{h.reason}</small>)}</td>
    <td>{ago(h.lastConnected,today)}</td>
    <td className="md-hp">{a.callsMade||'0'}</td>
    <td className="md-hp">{a.connected}{a.callsMade>a.connected&&<small>{[a.outcomes['No answer']&&a.outcomes['No answer']+' no answer',a.outcomes['Callback requested']&&a.outcomes['Callback requested']+' call back',a.outcomes.Rescheduled&&a.outcomes.Rescheduled+' rescheduled'].filter(Boolean).join(' · ')}</small>}</td>
    <td className="md-hp">{a.due?<>{next?<button type="button" className="md-reason link" title="Open the next one" onClick={e=>{e.stopPropagation();onOpenRecord(next.row);}}>{a.due} →</button>:a.due}<small>{a.dueDone} done</small></>:'—'}</td>
    <td className="md-hp">{a.ticketsNew||a.ticketsResolved?[a.ticketsNew&&a.ticketsNew+' new',a.ticketsResolved&&a.ticketsResolved+' resolved'].filter(Boolean).join(' · '):'—'}</td>
    <td>{callsText(h.connected,h.target,' of ')}{h.tried>0&&<small>{h.tried} tried</small>}{planned(h.school)&&<small>planned more</small>}</td>
    <td>{h.active===null?(loadError?'—':'…'):h.teachers?h.active+' of '+h.teachers:'No teachers'}</td>
    <td>{h.open}</td>
   </tr>;})}{!health.length&&<tr><td colSpan={showConsultant?11:10} className="md-muted">No schools here.</td></tr>}</tbody></table></div>
   <p className="md-help">Health is always as of today. Red: something overdue, or no connected call in the last 7 days. Grey: tried {tries} or more times this week without reaching anyone. Amber: below this week's call target. Green: on track. The shaded columns follow the dates you choose; only calls marked Connected count towards the target.{loadError?' Teachers active could not be loaded: '+loadError:''}</p>
  </section>;
 }

 const alerts=<>{error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}</>;

 // Super Admin → one consultant's page.
 if(isSuper&&person&&!school){
  const calls=callsThisWeek(rows,scope,today),teachers=new Set(roster.filter(t=>scope.includes(t.school)).map(t=>t.school+'|'+t.name)).size;
  const outcomes=Object.entries(counts.outcomes).map(([k,v])=>v+' '+k.toLowerCase()).join(' · ');
  return <div className="my-day">{alerts}
   <button type="button" className="text-button" onClick={()=>setDetail('')}>‹ All consultants</button>
   <div className="md-person"><span className="avatar">{person.name[0]}</span><div><h2>{person.name}</h2><small>Consultant · {plural(scope.length,'school')} · {plural(teachers,'teacher')} · this week {short(week.from)} – {short(week.to)}{targets?(p=>p.planned>0?' · calls: plan '+p.planned+' · minimum '+p.minimum:'')(planSummary(scope,settings,plans.find(x=>x.userId===person.userId),today)):''}</small></div></div>
   <div className="md-stats five">
    <Stat label="Overdue" value={counts.overdue} note="past their date" tone={counts.overdue?'red':''}/>
    <Stat label="To connect" value={counts.toConnect} note={counts.target>0?'calls still needed this week':'no weekly minimum set'} tone={counts.toConnect?'amber':''}/>
    <Stat label="Calls tried" value={attempts} note={triedNote}/>
    <Stat label="Schools connected" value={counts.schoolsConnected+' of '+counts.schools} note="at least one connected call this week"/>
    <Stat label="Open tickets" value={counts.openTickets} note={counts.highTickets?counts.highTickets+' high priority':'none high priority'}/>
   </div>
   <div className="grid-main"><section className="card"><Group title="Overdue" bulk list={items.overdue} empty="Nothing overdue."/><Connect/></section>
    <section className="card"><div className="md-group"><h3>Calls made this week <span>{calls.length}</span></h3><p className="md-help">Calls logged at these schools this week, newest first.</p>{!calls.length&&<p className="md-empty">No calls logged yet this week.</p>}
     {calls.map(c=><button type="button" className="md-call" key={c.id} onClick={()=>onOpenRecord(c)}><div><b>{c.school}</b> · {[c.name,c.entity].filter(Boolean).join(', ')}<small>{dayName(c.date)}{c.notes?' · “'+c.notes.slice(0,80)+(c.notes.length>80?'…':'')+'”':''}</small></div><span className={'md-pill '+(c.outcome==='Connected'?'green':'amber')}>{c.outcome}</span></button>)}
    </div></section></div>
   <Health showConsultant={false}/>
  </div>;
 }

 const cards=isSuper&&!school&&!who?consultants.map(c=>{const s=filterSchools(c.userId,consultants,schools),n=dayCounts(rows,s,today,targetOf),p=targets?planSummary(s,settings,plans.find(x=>x.userId===c.userId),today):null;return {key:c.userId,name:c.name,schools:s.length,n,p,open:()=>setDetail(c.userId)};}):[];
 const unassigned=isSuper&&!school&&!who?index.unassigned:[];
 return <div className="my-day">{alerts}
  <div className="md-head"><div><span className="eyebrow">MY DAY</span><h2>{dayName(today)}</h2><small className="md-always">My day always shows today and this week, whatever period is chosen above.</small></div>
   <div className="md-head-actions">{targets&&(isSuper?<button type="button" className="button" onClick={()=>setDialog('targets')}>Connect targets · minimum {settings.minimum}</button>:schools.length>0&&<button type="button" className="button" onClick={()=>setDialog('plan')}>My call plan</button>)}
   {isSuper&&!school&&!setBarWho&&<label className="md-filter"><span>Consultant</span><select value={who} onChange={e=>{setWho(e.target.value);setDetail('');}}><option value="">All consultants</option>{consultants.map(c=><option key={c.userId} value={c.userId}>{c.name}</option>)}<option value={UNASSIGNED}>Unassigned schools</option></select></label>}</div>
  </div>
  {dialog==='targets'&&targets&&<TargetsDialog settings={settings} schools={schools} today={today} onClose={()=>setDialog('')} onSaved={savedTargets}/>}
  {dialog==='plan'&&targets&&<PlanDialog settings={settings} myPlan={targets.myPlan} schools={schools} today={today} week={week} onClose={()=>setDialog('')} onSaved={savedTargets}/>}
  {isSuper&&!school&&!who&&<p className="md-help">{plural(schools.length,'school')} · {plural(consultants.length,'consultant')} · {plural(index.unassigned.length,'unassigned school')}</p>}
  {cards.length>0&&<div className="md-cards">{cards.map(c=><button type="button" className="md-card" key={c.key} onClick={c.open}><b>{c.name}</b><small>{plural(c.schools,'school')}</small><div><span>Overdue <strong className={c.n.overdue?'red':''}>{c.n.overdue}</strong></span><span>Today <strong>{c.n.today}</strong></span><span>Calls <strong>{callsText(c.n.connected,c.n.target,'/')}</strong></span><span>Tried <strong>{c.n.tried+c.n.connected}</strong></span><span>Schools <strong>{c.n.schoolsConnected}/{c.n.schools}</strong></span></div>{c.p&&c.p.planned>0&&<small className="md-plan">Plan {c.p.planned} · minimum {c.p.minimum}</small>}</button>)}
   {unassigned.length>0&&<button type="button" className="md-card none" onClick={()=>setWho(UNASSIGNED)}><b>Unassigned schools</b><small>No consultant allocated</small><div><span>Schools <strong>{unassigned.length}</strong></span><span>Calls <strong>{(n=>callsText(n.connected,n.target,'/'))(dayCounts(rows,unassigned,today,targetOf))}</strong></span></div></button>}
  </div>}
  {!scope.length?<section className="card"><h2>No schools yet</h2><p>{isSuper?'No schools match this filter.':'Add your schools in User management, or import your school data in Data & imports. Ask Super Admin to allocate schools to you.'}</p></section>:<>
  <div className="md-stats five">
   <Stat label="Overdue" value={counts.overdue} note="past their date" tone={counts.overdue?'red':''}/>
   <Stat label="Due today" value={counts.today} note="calls, follow-ups and tickets"/>
   <Stat label="Open tickets" value={counts.openTickets} note={counts.highTickets?counts.highTickets+' high priority':'none high priority'}/>
   <Stat label="Connected calls this week" value={callsText(counts.connected,counts.target)} note={(counts.schoolsConnected+' of '+plural(counts.schools,'school')+' connected · ')+(counts.target>0?(counts.toConnect?plural(counts.toConnect,'more call')+' to reach the target':'target met'):'no weekly minimum set')}/>
   <Stat label="Calls tried this week" value={attempts} note={triedNote} tone={counts.escalate?'red':''}/>
  </div>
  <div className="grid-main"><section className="card"><div className="card-head"><div><h2>{isSuper?'All actions':'My actions'}</h2><p>Every row can be done from here: call, WhatsApp, log the call, mark done or snooze.</p></div></div>
   <Group title="Overdue" bulk list={items.overdue} empty="Nothing overdue."/>
   <Group title="Today" list={items.today} empty="Nothing else due today."/>
   <Group title="Later this week" list={items.week}/>
  </section>
  <section className="card"><Connect/></section></div>
  <Health showConsultant={isSuper}/>
  <ScorecardSchools schools={scope}/>
  {isSuper&&<FeatureSwitches/>}</>}
 </div>;
}
