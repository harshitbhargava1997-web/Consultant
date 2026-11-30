'use client';
// "My day" on the Overview (owner decision, 30 November 2026). Consultants: their own schools. Super Admin: every
// school, a Consultant filter, one card per consultant and a page per consultant.
import {useMemo,useState} from 'react';
import {successFetch} from '@/lib/school-success/client';
import {actionItems,schoolHealth,healthLabel,dayCounts,toConnect,callsText,callsThisWeek,consultantIndex,filterSchools,phoneLinks,schoolContact,addDays,UNASSIGNED} from '@/lib/school-success/my-day';
import {schoolWeek} from '@/lib/school-success/crm';
import {targetFunction,planSummary,minimumFor,plannedFor} from '@/lib/school-success/connect-targets';
import {TargetsDialog,PlanDialog} from './connect-targets';

const dayName=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const short=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
const between=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
function dueText(due,today){
 if(due<today){const n=between(due,today);return plural(n,'day')+' late';}
 return due===today?'due today':'due '+dayName(due);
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
 const items=actionItems(rows,scope,today),counts=dayCounts(rows,scope,today,targetOf),connect=toConnect(rows,scope,today,targetOf);
 const health=schoolHealth({rows,schools:scope,today,roster,planners,consultantsOf:isSuper?index.consultantsOf:()=>[],targetOf});
 const planned=s=>targets&&plannedFor(s,plans)>minimumFor(s,settings,today);
 async function savedTargets(message){setDialog('');setNotice(message);setError('');await reloadInfo();}

 async function save(row,patch,message){
  setBusy(row.kind+':'+row.id);setError('');setNotice('');
  try{
   const r=await successFetch('/api/school-success/portal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:row.kind,id:row.id,version:row.version,data:{...row,...patch}})});
   const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not save');
   await refresh();setNotice(message);
  }catch(e){setError(e.message);}finally{setBusy('');}
 }
 function snooze(item,value){
  if(!value)return;
  const to=value==='1'?addDays(today,1):value==='3'?addDays(today,3):addDays(today,7);
  save(item.row,{followup:to},'Moved to '+dayName(to)+'.');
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
   <span className={'md-due'+(late?' late':'')}>{dueText(item.due,today)}</span>
   <div className="md-actions">
    {item.type==='call'&&<><Contact schoolName={item.school} entity={item.entity}/><button type="button" className="md-btn" onClick={()=>onLogCall(item.school)}>Log call</button></>}
    {item.type==='followup'&&<button type="button" className="md-btn primary" disabled={busy===id} onClick={()=>save(r,{actionDone:true},'Follow-up marked done.')}>✓ Done</button>}
    {item.type!=='call'&&<button type="button" className="md-btn" onClick={()=>onOpenRecord(r)}>Open</button>}
    <select className="md-snooze" aria-label="Snooze" value="" disabled={busy===id} onChange={e=>snooze(item,e.target.value)}><option value="">Snooze…</option><option value="1">Tomorrow</option><option value="3">In 3 days</option><option value="7">Next week</option></select>
   </div>
  </div>;
 }
 function Group({title,list,empty}){
  return <div className="md-group"><h3>{title} <span>{list.length}</span></h3>{!list.length&&empty&&<p className="md-empty">{empty}</p>}{list.map(i=><Item key={i.row.kind+':'+i.row.id} item={i}/>)}</div>;
 }
 function Connect(){
  return <div className="md-group"><h3>To connect this week <span>{connect.length}</span></h3><p className="md-help">Schools still below this week's target (Monday to Sunday). {targets?'The target is the minimum set by Super Admin, or more where a consultant planned more.':'Two connected calls per school until the targets load.'}</p>
   {!connect.length&&<p className="md-empty">{counts.target>0?'Every school has met this week\'s target.':'No weekly minimum set'+(isSuper?': set one in Connect targets.':'. Plan calls in My call plan if you like.')}</p>}
   {connect.map(w=>{const names=isSuper?index.consultantsOf(w.school):[];return <div className="md-item" key={w.school}>
    <span className="md-tag call">Connect</span>
    <div className="md-item-main"><b>{w.school}</b><small>{w.completed} of {w.target} connected{planned(w.school)?' (planned more)':''}{w.scheduled?' · '+w.scheduled+' planned':''}{isSuper?' · '+(names.length?names.join(', '):'Unassigned'):''}</small></div>
    <span className="md-due">{plural(w.remaining,'call')} needed</span>
    <div className="md-actions"><Contact schoolName={w.school}/><button type="button" className="md-btn" onClick={()=>onLogCall(w.school)}>Log call</button></div>
   </div>;})}
  </div>;
 }
 function Health({showConsultant}){
  return <section className="card md-health"><div className="card-head"><div><h2>School health</h2><p>Tap a school to open its CRM page. Teachers active = planned at least one lesson this week ({short(week.from)} – {short(week.to)}).</p></div></div>
   <div className="table-scroll"><table><thead><tr><th>School</th>{showConsultant&&<th>Consultant</th>}<th>Health</th><th>Last connected</th><th>Calls this week</th><th>Teachers active</th><th>Open items</th></tr></thead>
   <tbody>{health.map(h=><tr key={h.school} className="md-row" onClick={()=>onOpenSchool(h.school)}>
    <td><button type="button" className="md-link" onClick={e=>{e.stopPropagation();onOpenSchool(h.school);}}><i className={'md-dot '+h.health}/>{h.school}</button></td>
    {showConsultant&&<td>{h.consultants.length?h.consultants.join(', '):<span className="md-muted">Unassigned</span>}</td>}
    <td><span className={'md-pill '+h.health}>{healthLabel(h.health)}</span></td>
    <td>{ago(h.lastConnected,today)}</td>
    <td>{callsText(h.connected,h.target,' of ')}{planned(h.school)&&<small>planned more</small>}</td>
    <td>{h.active===null?(loadError?'—':'…'):h.teachers?h.active+' of '+h.teachers:'No teachers'}</td>
    <td>{h.open}</td>
   </tr>)}{!health.length&&<tr><td colSpan={showConsultant?7:6} className="md-muted">No schools here.</td></tr>}</tbody></table></div>
   <p className="md-help">Red: an overdue item, or no connected call in the last 7 days. Amber: below this week's call target. Green: on track.{loadError?' Teachers active could not be loaded: '+loadError:''}</p>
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
    <Stat label="Calls made" value={counts.callsMade} note={outcomes||'none logged yet this week'}/>
    <Stat label="Schools connected" value={counts.schoolsConnected+' of '+counts.schools} note="at least one connected call this week"/>
    <Stat label="Open tickets" value={counts.openTickets} note={counts.highTickets?counts.highTickets+' high priority':'none high priority'}/>
   </div>
   <div className="grid-main"><section className="card"><Group title="Overdue" list={items.overdue} empty="Nothing overdue."/><Connect/></section>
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
  {cards.length>0&&<div className="md-cards">{cards.map(c=><button type="button" className="md-card" key={c.key} onClick={c.open}><b>{c.name}</b><small>{plural(c.schools,'school')}</small><div><span>Overdue <strong className={c.n.overdue?'red':''}>{c.n.overdue}</strong></span><span>Today <strong>{c.n.today}</strong></span><span>Calls <strong>{callsText(c.n.connected,c.n.target,'/')}</strong></span><span>Schools <strong>{c.n.schoolsConnected}/{c.n.schools}</strong></span></div>{c.p&&c.p.planned>0&&<small className="md-plan">Plan {c.p.planned} · minimum {c.p.minimum}</small>}</button>)}
   {unassigned.length>0&&<button type="button" className="md-card none" onClick={()=>setWho(UNASSIGNED)}><b>Unassigned schools</b><small>No consultant allocated</small><div><span>Schools <strong>{unassigned.length}</strong></span><span>Calls <strong>{(n=>callsText(n.connected,n.target,'/'))(dayCounts(rows,unassigned,today,targetOf))}</strong></span></div></button>}
  </div>}
  {!scope.length?<section className="card"><h2>No schools yet</h2><p>{isSuper?'No schools match this filter.':'Add your schools in User management, or import your school data in Data & imports. Ask Super Admin to allocate schools to you.'}</p></section>:<>
  <div className="md-stats">
   <Stat label="Overdue" value={counts.overdue} note="past their date" tone={counts.overdue?'red':''}/>
   <Stat label="Due today" value={counts.today} note="calls, follow-ups and tickets"/>
   <Stat label="Open tickets" value={counts.openTickets} note={counts.highTickets?counts.highTickets+' high priority':'none high priority'}/>
   <Stat label="Connected calls this week" value={callsText(counts.connected,counts.target)} note={(counts.schoolsConnected+' of '+plural(counts.schools,'school')+' connected · ')+(counts.target>0?(counts.toConnect?plural(counts.toConnect,'more call')+' to reach the target':'target met'):'no weekly minimum set')}/>
  </div>
  <div className="grid-main"><section className="card"><div className="card-head"><div><h2>{isSuper?'All actions':'My actions'}</h2><p>Every row can be done from here: call, WhatsApp, log the call, mark done or snooze.</p></div></div>
   <Group title="Overdue" list={items.overdue} empty="Nothing overdue."/>
   <Group title="Today" list={items.today} empty="Nothing else due today."/>
   <Group title="Later this week" list={items.week}/>
  </section>
  <section className="card"><Connect/></section></div>
  <Health showConsultant={isSuper}/></>}
 </div>;
}
