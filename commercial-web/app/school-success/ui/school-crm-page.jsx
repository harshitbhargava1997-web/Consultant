'use client';
// One page per school in the School CRM (owner decision, 30 November 2026): schools on the left with health and due
// counts; the chosen school's calls, follow-ups, tickets, notes and visits on one timeline; on the right the school's
// WhatsApp group, its contacts (one-tap Call and WhatsApp) and a quick "Log a call".
import {useEffect,useMemo,useState} from 'react';
import {successFetch} from '@/lib/school-success/client';
import {actionItems,schoolHealth,lastConnected,phoneLinks,addDays} from '@/lib/school-success/my-day';
import {connectDone} from '@/lib/school-success/crm';
import {schoolTimeline,groupMessage} from '@/lib/school-success/school-crm';
import {inPeriod,rangeText} from '@/lib/school-success/periods';

const short=d=>d?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}):'';
const ENTITIES=['Owner','Principal','Coordinator'];
const OUTCOMES=[['Connected','Connected'],['No answer','No answer'],['Callback requested','Call back'],['Rescheduled','Rescheduled']];
const WHEN=[['1','Tomorrow'],['3','In 3 days'],['7','Next week']];
async function post(url,body){
 const r=await successFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not save');return d;
}
async function copy(text){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}

function Chips({options,value,onChange,label}){
 return <div className="sc-chips" role="radiogroup" aria-label={label}>{options.map(([v,l])=><button type="button" key={v} role="radio" aria-checked={value===v} className={value===v?'on':''} onClick={()=>onChange(value===v?'':v)}>{l}</button>)}</div>;
}
function FollowUp({value,onChange,today}){
 const quick=WHEN.find(([n])=>addDays(today,Number(n))===value)?.[0]||'';
 return <div><Chips label="Follow up" options={[...WHEN,['pick','Pick date']]} value={value&&!quick?'pick':quick} onChange={v=>onChange(v==='pick'?(value||addDays(today,1)):v?addDays(today,Number(v)):'')}/>
  {value&&!quick&&<input type="date" aria-label="Follow-up date" min={today} value={value} onChange={e=>onChange(e.target.value)}/>}</div>;
}

// ---- WhatsApp group card ----
function WhatsAppGroup({school,info,busy,onChange,message}){
 const [edit,setEdit]=useState(false),[name,setName]=useState(''),[url,setUrl]=useState(''),[text,setText]=useState(message),[note,setNote]=useState('');
 useEffect(()=>{setText(message);},[message]);
 useEffect(()=>{setEdit(false);setNote('');},[school]);
 const group=info?.whatsapp;
 function start(){setName(group?.name||'');setUrl(group?.url||'');setEdit(true);}
 async function save(e){e.preventDefault();if(await onChange({action:'setGroup',name,url}))setEdit(false);}
 async function say(t){setNote(t);setTimeout(()=>setNote(''),2500);}
 return <section className="card sc-wa"><h3>💬 School WhatsApp group</h3>
  {!info?<p className="sc-muted">Loading…</p>:edit?<form onSubmit={save} className="sc-form">
   <label>Group name<input value={name} maxLength={120} placeholder={school+' · Teachers & Leaders'} onChange={e=>setName(e.target.value)}/></label>
   <label>Invite link<input value={url} required placeholder="https://chat.whatsapp.com/…" onChange={e=>setUrl(e.target.value)}/></label>
   <small className="sc-muted">In WhatsApp: open the group → Invite via link → Copy link.</small>
   <div className="sc-row"><button className="sc-btn primary" disabled={busy}>Save</button><button type="button" className="sc-btn" disabled={busy} onClick={()=>setEdit(false)}>Cancel</button>{group&&<button type="button" className="sc-btn danger" disabled={busy} onClick={async()=>{if(confirm('Remove the WhatsApp group link for '+school+'?')&&await onChange({action:'removeGroup'}))setEdit(false);}}>Remove link</button>}</div>
  </form>:group?<>
   <div className="sc-muted">{group.name||school}</div>
   <div className="sc-link" title={group.url}>{group.url}</div>
   <div className="sc-row"><a className="sc-btn wa" href={group.url} target="_blank" rel="noopener noreferrer">Open group</a><button type="button" className="sc-btn" onClick={async()=>say(await copy(group.url)?'Link copied.':'Could not copy. Select the link and copy it.')}>Copy link</button><button type="button" className="sc-btn" onClick={start}>Edit</button></div>
   <label className="sc-label">Message for the group<textarea rows={5} value={text} onChange={e=>setText(e.target.value)}/></label>
   <button type="button" className="sc-btn wa" onClick={async()=>{const ok=await copy(text);window.open(group.url,'_blank','noopener,noreferrer');say(ok?'Message copied: paste it in the group and send.':'Could not copy the message. Select it and copy it.');}}>Copy message &amp; open group</button>
   <small className="sc-muted">WhatsApp does not let a website post into a group: the message is copied for you to paste and send.</small>
  </>:<><p className="sc-muted">No group link saved for this school yet.</p><button type="button" className="sc-btn" onClick={start}>+ Add group link</button></>}
  {note&&<p role="status" className="sc-ok">{note}</p>}
 </section>;
}

// ---- Quick "Log a call" ----
function LogCall({school,contacts,actorName,today,onSaved,focusKey}){
 const blank=()=>({entity:'Principal',name:'',outcome:'',notes:'',nextAction:'',followup:''});
 const [f,setF]=useState(blank),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{setF(blank());setError('');},[school]);
 useEffect(()=>{if(focusKey)document.getElementById('sc-log')?.scrollIntoView({behavior:'smooth',block:'center'});},[focusKey]);
 const contactName=e=>contacts.find(c=>c.entity===e)?.name||'';
 const name=f.name||contactName(f.entity);
 async function save(e){
  e.preventDefault();setError('');
  if(!f.outcome)return setError('Choose how the call went.');
  if(!name.trim())return setError('Add the name of the person you called.');
  if(!f.notes.trim())return setError('Write what was discussed.');
  if(f.outcome!=='Connected'&&!f.followup)return setError('Choose when to call again.');
  if(f.nextAction.trim()&&!f.followup)return setError('Choose a follow-up date for the next action.');
  setBusy(true);
  try{
   await post('/api/school-success/portal',{kind:'call',data:{school,entity:f.entity,name:name.trim(),module:'School CRM',date:today,followup:f.followup,notes:f.notes.trim(),outcome:f.outcome,nextAction:f.nextAction.trim(),actionOwner:f.nextAction.trim()?actorName:'',actionDone:false,status:'Open Action Item',recordType:'Connect call',ticketId:''}});
   setF(blank());await onSaved('Call saved.');
  }catch(err){setError(err.message);}finally{setBusy(false);}
 }
 return <section className="card" id="sc-log"><h3>Log a call</h3><form onSubmit={save} className="sc-form">
  <span className="sc-label">Who</span><Chips label="Who" options={ENTITIES.map(e=>[e,e])} value={f.entity} onChange={v=>setF(x=>({...x,entity:v||x.entity,name:''}))}/>
  <input aria-label="Name" value={name} placeholder={'Name of the '+f.entity.toLowerCase()} onChange={e=>setF(x=>({...x,name:e.target.value}))}/>
  <span className="sc-label">Outcome</span><Chips label="Outcome" options={OUTCOMES} value={f.outcome} onChange={v=>setF(x=>({...x,outcome:v}))}/>
  <label className="sc-label">Note<textarea rows={3} maxLength={1000} value={f.notes} placeholder="What was discussed…" onChange={e=>setF(x=>({...x,notes:e.target.value}))}/></label>
  <label className="sc-label">Next action (optional)<input maxLength={1000} value={f.nextAction} placeholder="e.g. Share Teacher 360° PDF" onChange={e=>setF(x=>({...x,nextAction:e.target.value}))}/></label>
  <span className="sc-label">Follow up{f.outcome&&f.outcome!=='Connected'?' (needed)':''}</span><FollowUp value={f.followup} today={today} onChange={v=>setF(x=>({...x,followup:v}))}/>
  {error&&<p role="alert" className="sc-error">{error}</p>}
  <div className="sc-row end"><button className="sc-btn primary" disabled={busy}>{busy?'Saving…':'Save'}</button></div>
 </form></section>;
}

// ---- New ticket ----
function TicketDialog({school,today,onClose,onSaved}){
 const [f,setF]=useState({title:'',description:'',priority:'Normal',followup:addDays(today,1)}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(e){
  e.preventDefault();setBusy(true);setError('');
  try{await post('/api/school-success/portal',{kind:'ticket',data:{school,title:f.title,description:f.description,status:'Open',priority:f.priority,date:today,followup:f.followup,resolution:'',archived:false}});await onSaved('Ticket saved.');}
  catch(err){setError(err.message);setBusy(false);}
 }
 return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}><section role="dialog" aria-modal="true" aria-label="New ticket" className="modal sc-modal">
  <div className="card-head"><h2>New ticket · {school}</h2><button type="button" className="icon" aria-label="Close" onClick={onClose} disabled={busy}>✕</button></div>
  <form onSubmit={save} className="sc-form">
   <label className="sc-label">Title<input required maxLength={200} value={f.title} placeholder="e.g. Teacher PIN reset for 3 teachers" onChange={e=>setF(x=>({...x,title:e.target.value}))}/></label>
   <label className="sc-label">What is needed<textarea required rows={4} maxLength={10000} value={f.description} onChange={e=>setF(x=>({...x,description:e.target.value}))}/></label>
   <span className="sc-label">Priority</span><Chips label="Priority" options={['Low','Normal','High','Urgent'].map(p=>[p,p])} value={f.priority} onChange={v=>setF(x=>({...x,priority:v||x.priority}))}/>
   <span className="sc-label">Next action by</span><FollowUp value={f.followup} today={today} onChange={v=>setF(x=>({...x,followup:v||x.followup}))}/>
   {error&&<p role="alert" className="sc-error">{error}</p>}
   <div className="modal-actions"><button type="button" className="button" onClick={onClose} disabled={busy}>Cancel</button><button className="button primary" disabled={busy}>{busy?'Saving…':'Save ticket'}</button></div>
  </form>
 </section></div>;
}

export default function SchoolCRMPage({data,from='',to='',schools,school,setSchool,today,dayInfo,targetOf,refresh,onOpenRecord,onContact,onAllRecords,focusLog}){
 const rows=data.entries,roster=data.roster||[],actorName=data.actor.name||'';
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[info,setInfo]=useState(null),[infoError,setInfoError]=useState('');
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(''),[ticket,setTicket]=useState(false);
 const [noteText,setNoteText]=useState(''),[notePinned,setNotePinned]=useState(false),[noteOpen,setNoteOpen]=useState(false);
 // The timeline shows the filter bar's period; pinned notes always show; "Show all history" shows everything.
 const [allHistory,setAllHistory]=useState(false);
 const planners=dayInfo?.planners||null;
 const health=useMemo(()=>new Map(schoolHealth({rows,schools,today,roster,planners,targetOf}).map(h=>[h.school,h])),[rows,schools,today,roster,planners,targetOf]);
 const due=useMemo(()=>{const a=actionItems(rows,schools,today),m=new Map();for(const i of [...a.overdue,...a.today])m.set(i.school,(m.get(i.school)||0)+1);return m;},[rows,schools,today]);
 const order={red:0,amber:1,green:2};
 const list=schools.filter(s=>s.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(order[health.get(a)?.health]??3)-(order[health.get(b)?.health]??3)||(due.get(b)||0)-(due.get(a)||0)||a.localeCompare(b));
 const current=school&&schools.includes(school)?school:list[0]||'';
 useEffect(()=>{
  if(!current)return;let live=true;setInfo(null);setInfoError('');
  successFetch('/api/school-success/school-crm?school='+encodeURIComponent(current)).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load');if(live)setInfo(d);}).catch(e=>{if(live)setInfoError(e.message);});
  return()=>{live=false;};
 },[current]);
 if(!current)return <section className="card"><h2>No schools yet</h2><p>Add your schools in User management, or import your school data.</p></section>;

 const h=health.get(current),contacts=rows.filter(r=>r.kind==='contact'&&r.school===current);
 const inRange=i=>allHistory||!from||i.pinned||inPeriod(i.date,from,to);
 const items=schoolTimeline({entries:rows,notes:info?.notes||[],school:current,filter}).filter(inRange);
 const counts=schoolTimeline({entries:rows,notes:info?.notes||[],school:current}).filter(inRange).reduce((m,i)=>({...m,[i.type]:(m[i.type]||0)+1}),{});
 const message=groupMessage({school:current,active:h?.active,teachers:h?.teachers||0,consultant:actorName});
 async function act(fn,done){setBusy(true);setError('');setNotice('');try{const r=await fn();if(done)setNotice(done);return r||true;}catch(e){setError(e.message);return false;}finally{setBusy(false);}}
 const crm=change=>act(async()=>{const d=await post('/api/school-success/school-crm',{school:current,...change});setInfo(d);},{setGroup:'WhatsApp group saved.',removeGroup:'WhatsApp group link removed.',addNote:'Note saved.',pinNote:change.pinned?'Note pinned.':'Note unpinned.',archiveNote:'Note archived.'}[change.action]);
 const saved=async msg=>{setTicket(false);setNotice(msg);setError('');await refresh();};
 async function addNote(e){e.preventDefault();if(await crm({action:'addNote',id:crypto.randomUUID(),text:noteText,pinned:notePinned})){setNoteText('');setNotePinned(false);setNoteOpen(false);}}

 function Item({i}){
  const r=i.row;
  if(i.type==='ticket')return <li className="sc-item"><span className={'sc-tag ticket'+(['High','Urgent'].includes(r.priority)?' high':'')}>Ticket · {r.priority} · {r.status}</span><div><b>{r.title}</b> <small>{short(r.date)}{r.status!=='Resolved'&&r.followup?' · next action '+short(r.followup):''}</small><p>{r.description}</p>{r.resolution&&<p className="sc-muted">Resolution: {r.resolution}</p>}<button type="button" className="sc-btn" onClick={()=>onOpenRecord(r)}>Open</button></div></li>;
  if(i.type==='call')return <li className="sc-item"><span className={'sc-tag call'+(r.outcome==='Connected'||connectDone(r)?' ok':'')}>Call · {r.outcome||(connectDone(r)?'Completed':'Pending')}</span><div><b>{[r.name,r.entity].filter(Boolean).join(', ')}</b> <small>{short(r.date)}{!connectDone(r)&&r.followup?' · call again '+short(r.followup):''}</small>{r.notes&&<p>{r.notes}</p>}
   {r.nextAction&&<div className="sc-follow"><span className="sc-tag follow">Follow-up</span> {r.nextAction}{r.actionOwner?' · '+r.actionOwner:''}{r.followup?' · due '+short(r.followup):''} {r.actionDone?<span className="sc-done">✓ Done</span>:<button type="button" className="sc-btn" disabled={busy} onClick={()=>act(async()=>{await post('/api/school-success/portal',{kind:'call',id:r.id,version:r.version,data:{...r,actionDone:true}});await refresh();},'Follow-up marked done.')}>✓ Done</button>}</div>}
   <button type="button" className="sc-btn ghost" onClick={()=>onOpenRecord(r)}>Open</button></div></li>;
  if(i.type==='note')return <li className={'sc-item'+(r.pinned?' pinned':'')}><span className="sc-tag note">Note{r.pinned?' · pinned 📌':''}</span><div><b className="sc-note">{r.text}</b> <small>{r.by}{r.at?' · '+short(r.at):''}</small><div className="sc-row"><button type="button" className="sc-btn ghost" disabled={busy} onClick={()=>crm({action:'pinNote',id:r.id,pinned:!r.pinned})}>{r.pinned?'Unpin':'Pin to top'}</button><button type="button" className="sc-btn ghost" disabled={busy} onClick={()=>{if(confirm('Archive this note? It will be hidden from the page and kept in the history.'))crm({action:'archiveNote',id:r.id});}}>Archive</button></div></div></li>;
  return <li className="sc-item"><span className="sc-tag visit">Visit</span><div><b>Classroom visit{r.grade?', '+r.grade:''}{r.subject?' '+r.subject:''}</b> <small>{short(r.date)}{r.teacher?' · '+r.teacher:''}</small>{r.topic&&<p>{r.topic}</p>}{r.pdfUrl&&<a className="sc-btn ghost" href={r.pdfUrl} target="_blank" rel="noopener noreferrer">Visit PDF</a>}</div></li>;
 }

 return <div className="school-crm">
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  <div className="sc-grid">
   <aside className="card sc-list">
    <input aria-label="Search schools" placeholder="Search schools…" value={search} onChange={e=>setSearch(e.target.value)}/>
    <select className="sc-picker" aria-label="School" value={current} onChange={e=>setSchool(e.target.value)}>{list.map(s=><option key={s}>{s}</option>)}</select>
    <ul>{list.map(s=>{const x=health.get(s),n=due.get(s)||0;return <li key={s}><button type="button" className={s===current?'on':''} onClick={()=>setSchool(s)}><i className={'md-dot '+(x?.health||'')}/><span>{s}</span>{n>0&&<b>{n}</b>}</button></li>;})}{!list.length&&<li className="sc-muted">No school matches.</li>}</ul>
    <button type="button" className="text-button" onClick={onAllRecords}>All records, templates & archive →</button>
   </aside>
   <section className="card sc-main">
    <div className="sc-head"><div><h2>{current}</h2><small>{h?.teachers?h.teachers+' teachers':'No teachers yet'}{h&&h.active!==null&&h.teachers?' · '+h.active+' active this week':''} · {h?.lastConnected?'last connected '+short(h.lastConnected):'not connected yet'} · {h?.open||0} open {h?.open===1?'item':'items'}</small></div>
     <div className="sc-row"><button type="button" className="sc-btn primary" onClick={()=>document.getElementById('sc-log')?.scrollIntoView({behavior:'smooth',block:'center'})}>+ Log call</button><button type="button" className="sc-btn" onClick={()=>setTicket(true)}>+ Ticket</button><button type="button" className="sc-btn" onClick={()=>setNoteOpen(o=>!o)}>+ Note</button></div></div>
    {noteOpen&&<form className="sc-noteform" onSubmit={addNote}><textarea rows={2} maxLength={1000} required placeholder="A short note about this school, e.g. Owner prefers WhatsApp after 4 pm" value={noteText} onChange={e=>setNoteText(e.target.value)}/><label className="sc-check"><input type="checkbox" checked={notePinned} onChange={e=>setNotePinned(e.target.checked)}/> Pin to the top</label><div className="sc-row"><button className="sc-btn primary" disabled={busy||!info}>Save note</button><button type="button" className="sc-btn" onClick={()=>setNoteOpen(false)}>Cancel</button></div></form>}
    <Chips label="Show" options={[['all','All'],['call','Calls'+(counts.call?' '+counts.call:'')],['ticket','Tickets'+(counts.ticket?' '+counts.ticket:'')],['note','Notes'+(counts.note?' '+counts.note:'')],['visit','Visits'+(counts.visit?' '+counts.visit:'')]]} value={filter} onChange={v=>setFilter(v||'all')}/>
    {from&&<div className="sc-range"><span className="sc-muted">{allHistory?'Showing all history':'Showing '+rangeText(from,to)+' (from the filter bar) · pinned notes always show'}</span><label className="sc-check"><input type="checkbox" checked={allHistory} onChange={e=>setAllHistory(e.target.checked)}/> Show all history</label></div>}
    {infoError&&<p className="sc-error">Notes and the WhatsApp group could not be loaded: {infoError}</p>}
    <ul className="sc-timeline">{items.map(i=><Item key={i.type+':'+(i.row.id||i.row.at)} i={i}/>)}</ul>
    {!items.length&&<p className="sc-muted">{allHistory||!from?'Nothing here yet. Log a call, add a ticket or write a note.':'Nothing in this period. Tick "Show all history" to see older items.'}</p>}
   </section>
   <div className="sc-side">
    <WhatsAppGroup school={current} info={info} busy={busy} onChange={crm} message={message}/>
    <section className="card"><h3>Contacts</h3><ul className="sc-contacts">{ENTITIES.map(e=>{const c=contacts.find(x=>x.entity===e),l=c&&phoneLinks(c.phone);return <li key={e}><div><b>{c?.name||e}</b><small>{e}{c?.phone?' · '+c.phone:' · not added'}</small></div><div className="sc-row">{l&&<a className="sc-btn" href={l.tel} aria-label={'Call '+c.name}>📞</a>}{l&&<a className="sc-btn wa" href={l.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={'WhatsApp '+c.name}>WA</a>}<button type="button" className="sc-btn ghost" onClick={()=>onContact(e,c,current)}>{c?'Edit':'+ Add'}</button></div></li>;})}</ul></section>
    <LogCall school={current} contacts={contacts} actorName={actorName} today={today} onSaved={saved} focusKey={focusLog}/>
   </div>
  </div>
  {ticket&&<TicketDialog school={current} today={today} onClose={()=>setTicket(false)} onSaved={saved}/>}
 </div>;
}
