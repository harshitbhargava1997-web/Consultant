'use client';
// One page per school in the School CRM (owner decision, 30 November 2026): schools on the left with health and due
// counts; the chosen school's calls, follow-ups, tickets, notes and visits on one timeline; on the right the school's
// WhatsApp group, its contacts (one-tap Call and WhatsApp) and a quick "Log a call".
// 1 December 2026: the former "All records, templates & archive" screen is folded in here. Tickets and calls are
// updated in place on the timeline; the header shows this week's connect calls against target, open tickets and
// follow-ups due; archived records show under "Archived" (read only); call scripts and WhatsApp templates are a card
// on the right; Export downloads the school's calls and tickets. Schools can be pinned to the top of the list.
import {useEffect,useMemo,useState} from 'react';
import {successFetch} from '@/lib/school-success/client';
import {actionItems,schoolHealth,lastConnected,phoneLinks,addDays} from '@/lib/school-success/my-day';
import {connectDone,callOpen,closedCall} from '@/lib/school-success/crm';
import {schoolTimeline,groupMessage,schoolCounts,crmExportRows} from '@/lib/school-success/school-crm';
import {pinnedFirst} from '@/lib/school-success/crm-pins';
import {fillTemplate,missingFields} from '@/lib/school-success/crm-templates';
import {csv} from '@/lib/school-success/domain';
import CRMTemplates from './crm-templates';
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
// Follow-up date (3 December 2026): "Pick date" opens the calendar and stays open, even when the date picked is
// tomorrow (it used to switch straight back to "Tomorrow"). An optional time, when onTime is given.
function FollowUp({value,onChange,today,time,onTime}){
 const [picking,setPicking]=useState(false);
 useEffect(()=>{if(!value)setPicking(false);},[value]);
 const quick=picking?'':WHEN.find(([n])=>addDays(today,Number(n))===value)?.[0]||'';
 const showDate=picking||(value&&!quick);
 return <div className="sc-followup"><Chips label="Follow up" options={[...WHEN,['pick','Pick date']]} value={showDate?'pick':quick} onChange={v=>{setPicking(v==='pick');onChange(v==='pick'?(value||addDays(today,1)):v?addDays(today,Number(v)):'');if(!v&&onTime)onTime('');}}/>
  {(showDate||(onTime&&value))&&<div className="sc-when">{showDate&&<label>Date<input type="date" aria-label="Follow-up date" min={today} value={value} onChange={e=>onChange(e.target.value)}/></label>}
   {onTime&&value&&<label>Time (optional)<input type="time" aria-label="Follow-up time" value={time||''} onChange={e=>onTime(e.target.value)}/></label>}
   {onTime&&time&&<button type="button" className="sc-btn ghost" onClick={()=>onTime('')}>No time</button>}</div>}</div>;
}
const clock=t=>{if(!t)return '';const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+(h<12?' am':' pm');};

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
 const blank=()=>({entity:'Principal',name:'',outcome:'',notes:'',nextAction:'',followup:'',followupTime:''});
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
   await post('/api/school-success/portal',{kind:'call',data:{school,entity:f.entity,name:name.trim(),module:'School CRM',date:today,followup:f.followup,followupTime:f.followup?f.followupTime:'',notes:f.notes.trim(),outcome:f.outcome,nextAction:f.nextAction.trim(),actionOwner:f.nextAction.trim()?actorName:'',actionDone:false,status:'Open Action Item',recordType:'Connect call',ticketId:''}});
   setF(blank());await onSaved('Call saved.');
  }catch(err){setError(err.message);}finally{setBusy(false);}
 }
 return <section className="card" id="sc-log"><h3>Log a call</h3><form onSubmit={save} className="sc-form">
  <span className="sc-label">Who</span><Chips label="Who" options={ENTITIES.map(e=>[e,e])} value={f.entity} onChange={v=>setF(x=>({...x,entity:v||x.entity,name:''}))}/>
  <input aria-label="Name" value={name} placeholder={'Name of the '+f.entity.toLowerCase()} onChange={e=>setF(x=>({...x,name:e.target.value}))}/>
  <span className="sc-label">Outcome</span><Chips label="Outcome" options={OUTCOMES} value={f.outcome} onChange={v=>setF(x=>({...x,outcome:v}))}/>
  <label className="sc-label">Note<textarea rows={3} maxLength={1000} value={f.notes} placeholder="What was discussed…" onChange={e=>setF(x=>({...x,notes:e.target.value}))}/></label>
  <label className="sc-label">Next action (optional)<input maxLength={1000} value={f.nextAction} placeholder="e.g. Share Teacher 360° PDF" onChange={e=>setF(x=>({...x,nextAction:e.target.value}))}/></label>
  <span className="sc-label">Follow up{f.outcome&&f.outcome!=='Connected'?' (needed)':''}</span><FollowUp value={f.followup} today={today} onChange={v=>setF(x=>({...x,followup:v}))} time={f.followupTime} onTime={v=>setF(x=>({...x,followupTime:v}))}/>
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


// ---- Update a ticket or a call in place on the timeline ----
const TICKET_STATUS=['Open','In Progress','Resolved'];
function TicketEdit({r,today,onSaved,onCancel}){
 const [f,setF]=useState({status:TICKET_STATUS.includes(r.status)?r.status:'Open',priority:r.priority||'Normal',followup:r.followup||'',resolution:r.resolution||''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(e){
  e.preventDefault();setError('');
  if(f.status==='Resolved'&&!f.resolution.trim())return setError('Write how it was resolved before closing the ticket.');
  if(f.status!=='Resolved'&&!f.followup)return setError('Set the next action date for an open ticket.');
  setBusy(true);
  try{await post('/api/school-success/portal',{kind:'ticket',id:r.id,version:r.version,data:{school:r.school,title:r.title,description:r.description,status:f.status,priority:f.priority,date:r.date,followup:f.followup,resolution:f.resolution.trim(),archived:false}});await onSaved(f.status==='Resolved'?'Ticket resolved.':'Ticket updated.');}
  catch(err){setError(err.message);setBusy(false);}
 }
 return <form className="sc-edit" onSubmit={save}><div className="sc-edit-head"><b>Update ticket</b><small className="sc-muted">Saved on this school page</small></div>
  <span className="sc-label">Status</span><Chips label="Status" options={TICKET_STATUS.map(v=>[v,v])} value={f.status} onChange={v=>setF(x=>({...x,status:v||x.status}))}/>
  <span className="sc-label">Priority</span><Chips label="Priority" options={['Low','Normal','High','Urgent'].map(v=>[v,v])} value={f.priority} onChange={v=>setF(x=>({...x,priority:v||x.priority}))}/>
  {f.status!=='Resolved'&&<label className="sc-label">Next action date<input type="date" value={f.followup} onChange={e=>setF(x=>({...x,followup:e.target.value}))}/></label>}
  <label className="sc-label">{f.status==='Resolved'?'Resolution (needed)':'Update / resolution'}<textarea rows={2} maxLength={1000} value={f.resolution} placeholder="What was done, or how it was resolved" onChange={e=>setF(x=>({...x,resolution:e.target.value}))}/></label>
  {error&&<p role="alert" className="sc-error">{error}</p>}
  <div className="sc-row"><button className="sc-btn primary" disabled={busy}>{busy?'Saving…':'Save update'}</button><button type="button" className="sc-btn" disabled={busy} onClick={onCancel}>Cancel</button></div>
 </form>;
}
function CallEdit({r,today,onSaved,onCancel}){
 const [f,setF]=useState({outcome:r.outcome||'',notes:r.notes||'',nextAction:r.nextAction||'',actionOwner:r.actionOwner||'',actionDone:Boolean(r.actionDone),followup:r.followup&&r.followup>=today?r.followup:'',followupTime:r.followup&&r.followup>=today?r.followupTime||'':''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(e){
  e.preventDefault();setError('');
  if(!f.outcome)return setError('Choose how the call went.');
  if(!f.notes.trim())return setError('Write what was discussed.');
  if(f.outcome!=='Connected'&&!f.followup)return setError('Choose when to call again.');
  if(f.nextAction.trim()&&!f.followup)return setError('Choose a follow-up date for the next action.');
  const done=f.outcome==='Connected';
  setBusy(true);
  try{await post('/api/school-success/portal',{kind:'call',id:r.id,version:r.version,data:{school:r.school,entity:r.entity,name:r.name,module:r.module||'School CRM',date:done&&r.date>today?today:r.date,followup:f.followup,followupTime:f.followup?f.followupTime:'',notes:f.notes.trim(),outcome:f.outcome,nextAction:f.nextAction.trim(),actionOwner:f.nextAction.trim()?f.actionOwner.trim():'',actionDone:Boolean(f.nextAction.trim())&&f.actionDone,status:done?'Successfully Resolved':'Open Action Item',archived:false,recordType:r.recordType||'Connect call',ticketId:r.ticketId||''}});await onSaved('Call updated.');}
  catch(err){setError(err.message);setBusy(false);}
 }
 return <form className="sc-edit" onSubmit={save}><div className="sc-edit-head"><b>Update call</b><small className="sc-muted">{[r.name,r.entity].filter(Boolean).join(', ')} · {short(r.date)}</small></div>
  <span className="sc-label">Outcome</span><Chips label="Outcome" options={OUTCOMES} value={f.outcome} onChange={v=>setF(x=>({...x,outcome:v}))}/>
  <label className="sc-label">Note<textarea rows={2} maxLength={1000} value={f.notes} onChange={e=>setF(x=>({...x,notes:e.target.value}))}/></label>
  <label className="sc-label">Next action (optional)<input maxLength={1000} value={f.nextAction} onChange={e=>setF(x=>({...x,nextAction:e.target.value}))}/></label>
  {f.nextAction.trim()&&<><label className="sc-label">Responsible person<input maxLength={200} value={f.actionOwner} onChange={e=>setF(x=>({...x,actionOwner:e.target.value}))}/></label><label className="sc-check"><input type="checkbox" checked={f.actionDone} onChange={e=>setF(x=>({...x,actionDone:e.target.checked}))}/> Next action done</label></>}
  <span className="sc-label">Follow up{f.outcome&&f.outcome!=='Connected'?' (needed)':''}</span><FollowUp value={f.followup} today={today} onChange={v=>setF(x=>({...x,followup:v}))} time={f.followupTime} onTime={v=>setF(x=>({...x,followupTime:v}))}/>
  {error&&<p role="alert" className="sc-error">{error}</p>}
  <div className="sc-row"><button className="sc-btn primary" disabled={busy}>{busy?'Saving…':'Save update'}</button><button type="button" className="sc-btn" disabled={busy} onClick={onCancel}>Cancel</button></div>
 </form>;
}

// ---- Call script & WhatsApp (formerly the Templates tab) ----
const FOCUS={English:{Owner:'Overall implementation, school priorities and support needed.',Coordinator:'Teacher preparation, classroom use and practical implementation support.',Principal:'School progress, teacher participation and concerns requiring attention.'},
 Hinglish:{Owner:'Overall implementation, school priorities aur support ki zarurat.',Coordinator:'Teacher preparation, classroom use aur practical implementation support.',Principal:'School progress, teacher participation aur dhyan dene layak concerns.'}};
function ScriptCard({school,rows,contacts,actorName}){
 const [templates,setTemplates]=useState(null),[language,setLanguage]=useState('English'),[id,setId]=useState(''),[role,setRole]=useState('Principal'),[call,setCall]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[note,setNote]=useState(''),[editing,setEditing]=useState(false);
 const load=()=>successFetch('/api/school-success/crm-templates').then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load templates');setTemplates(d.templates||[]);}).catch(e=>setError(e.message));
 useEffect(()=>{load();},[]);
 const list=(templates||[]).filter(t=>t.language===language),item=list.find(t=>t.id===id)||list[0];
 const contact=contacts.find(c=>c.entity===role);
 const last=rows.filter(r=>r.kind==='call'&&!r.archived&&r.school===school&&r.notes).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
 useEffect(()=>{
  if(!item)return;
  const v={school,consultant:actorName,stakeholder:contact?.name||'',summary:last?.notes||'',action:last?.nextAction||'',owner:last?.actionOwner||'',followup:last?.followup||'',usage:'',issue:'',training:'',focus:FOCUS[language]?.[role]||''};
  setCall(fillTemplate(item.call,v));setMessage(fillTemplate(item.whatsapp,v));
 },[item?.id,item?.call,item?.whatsapp,school,role,contact?.name,last?.id,language,actorName]);
 const say=t=>{setNote(t);setTimeout(()=>setNote(''),2500);};
 const phone=String(contact?.phone||'').replace(/\D/g,''),wa=phone?'https://wa.me/'+(phone.length===10?'91':'')+phone+'?text='+encodeURIComponent(message):'';
 const missing=missingFields(call+' '+message);
 return <section className="card sc-script"><h3>Call script &amp; WhatsApp</h3>
  {error&&<p role="alert" className="sc-error">{error}</p>}
  {!templates?<p className="sc-muted">Loading templates…</p>:<>
   <Chips label="Language" options={[['English','English'],['Hinglish','Hinglish']]} value={language} onChange={v=>{if(v){setLanguage(v);setId('');}}}/>
   <label className="sc-label">Template<select value={item?.id||''} onChange={e=>setId(e.target.value)}>{list.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
   <span className="sc-label">For</span><Chips label="For" options={ENTITIES.map(e=>{const n=String(contacts.find(c=>c.entity===e)?.name||'').replace(/^(mr|mrs|ms|miss|dr|shri|smt)\.?\s+/i,'').split(' ')[0];return [e,e+(n?' · '+n:'')];})} value={role} onChange={v=>v&&setRole(v)}/>
   {last&&<small className="sc-muted">Filled from the last call on {short(last.date)}. Edit before sending.</small>}
   {missing.length>0&&<small className="sc-muted">Still to fill in: {missing.join(' ')}</small>}
   <label className="sc-label">WhatsApp message<textarea rows={6} value={message} onChange={e=>setMessage(e.target.value)}/></label>
   <div className="sc-row">{wa?<a className="sc-btn wa" href={wa} target="_blank" rel="noopener noreferrer">Review in WhatsApp</a>:<span className="sc-muted">Add the {role.toLowerCase()}'s number to send on WhatsApp.</span>}<button type="button" className="sc-btn" onClick={async()=>say(await copy(message)?'Message copied.':'Could not copy. Select the text and copy it.')}>Copy message</button></div>
   <details className="sc-callscript"><summary>Call script</summary><textarea rows={8} value={call} onChange={e=>setCall(e.target.value)}/><button type="button" className="sc-btn" onClick={async()=>say(await copy(call)?'Call script copied.':'Could not copy. Select the text and copy it.')}>Copy call script</button></details>
   <div className="sc-row end"><button type="button" className="sc-btn ghost" onClick={()=>setEditing(true)}>Edit templates</button></div>
  </>}
  {note&&<p role="status" className="sc-ok">{note}</p>}
  {editing&&<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget){setEditing(false);load();}}}><section role="dialog" aria-modal="true" aria-label="Edit templates" className="modal sc-modal sc-templates-modal">
   <div className="card-head"><h2>Edit templates</h2><button type="button" className="icon" aria-label="Close" onClick={()=>{setEditing(false);load();}}>✕</button></div>
   <CRMTemplates entries={rows} school={school}/>
  </section></div>}
 </section>;
}
function download(rows,name){
 const url=URL.createObjectURL(new Blob(['\uFEFF'+csv(rows)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function SchoolCRMPage({data,from='',to='',schools,school,setSchool,today,dayInfo,targetOf,refresh,onContact,focusLog,focusRecord=null,pins=[],onPin}){
 const rows=data.entries,roster=data.roster||[],actorName=data.actor.name||'';
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[info,setInfo]=useState(null),[infoError,setInfoError]=useState('');
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(''),[ticket,setTicket]=useState(false);
 const [noteText,setNoteText]=useState(''),[notePinned,setNotePinned]=useState(false),[noteOpen,setNoteOpen]=useState(false);
 // The timeline shows the filter bar's period; pinned notes always show; "Show all history" shows everything.
 const [allHistory,setAllHistory]=useState(false),[editing,setEditing]=useState('');
 const planners=dayInfo?.planners||null;
 const health=useMemo(()=>new Map(schoolHealth({rows,schools,today,roster,planners,targetOf}).map(h=>[h.school,h])),[rows,schools,today,roster,planners,targetOf]);
 const due=useMemo(()=>{const a=actionItems(rows,schools,today),m=new Map();for(const i of [...a.overdue,...a.today])m.set(i.school,(m.get(i.school)||0)+1);return m;},[rows,schools,today]);
 const order={red:0,amber:1,green:2};
 const list=schools.filter(s=>s.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(order[health.get(a)?.health]??3)-(order[health.get(b)?.health]??3)||(due.get(b)||0)-(due.get(a)||0)||a.localeCompare(b));
 const {pinned,others}=pinnedFirst(list,pins);
 const current=school&&schools.includes(school)?school:pinned[0]||list[0]||'';
 useEffect(()=>{
  if(!current)return;let live=true;setInfo(null);setInfoError('');
  successFetch('/api/school-success/school-crm?school='+encodeURIComponent(current)).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load');if(live)setInfo(d);}).catch(e=>{if(live)setInfoError(e.message);});
  return()=>{live=false;};
 },[current]);
 useEffect(()=>{if(!focusRecord?.id)return;setFilter('all');setAllHistory(true);setEditing(focusRecord.kind+':'+focusRecord.id);setTimeout(()=>document.getElementById('sc-item-'+focusRecord.kind+'-'+focusRecord.id)?.scrollIntoView({behavior:'smooth',block:'center'}),300);},[focusRecord]);
 // A new school closes any open editor, except the item just opened from the Overview.
 useEffect(()=>{setEditing(e=>focusRecord&&focusRecord.school===current&&e===focusRecord.kind+':'+focusRecord.id?e:'');},[current]);
 if(!current)return <section className="card"><h2>No schools yet</h2><p>Add your schools in User management, or import your school data.</p></section>;

 const h=health.get(current),contacts=rows.filter(r=>r.kind==='contact'&&r.school===current);
 // Open tickets and calls still to do always show, whatever the period, so they can be updated here (1 December 2026).
 const open=i=>i.type==='ticket'&&i.row.status!=='Resolved'||i.type==='call'&&!i.row.closed&&(!connectDone(i.row)||Boolean(i.row.nextAction)&&!i.row.actionDone);
 const inRange=i=>allHistory||filter==='archived'||!from||i.pinned||open(i)||inPeriod(i.date,from,to);
 const c=schoolCounts({entries:rows,school:current,today,targetOf});
 const items=schoolTimeline({entries:rows,notes:info?.notes||[],school:current,filter}).filter(inRange);
 const counts=schoolTimeline({entries:rows,notes:info?.notes||[],school:current}).filter(inRange).reduce((m,i)=>({...m,[i.type]:(m[i.type]||0)+1}),{});
 counts.archived=schoolTimeline({entries:rows,notes:info?.notes||[],school:current,filter:'archived'}).length;
 const message=groupMessage({school:current,active:h?.active,teachers:h?.teachers||0,consultant:actorName});
 async function act(fn,done){setBusy(true);setError('');setNotice('');try{const r=await fn();if(done)setNotice(done);return r||true;}catch(e){setError(e.message);return false;}finally{setBusy(false);}}
 const crm=change=>act(async()=>{const d=await post('/api/school-success/school-crm',{school:current,...change});setInfo(d);},{setGroup:'WhatsApp group saved.',removeGroup:'WhatsApp group link removed.',addNote:'Note saved.',pinNote:change.pinned?'Note pinned.':'Note unpinned.',archiveNote:'Note archived.'}[change.action]);
 const saved=async msg=>{setTicket(false);setEditing('');setNotice(msg);setError('');await refresh();};
 async function addNote(e){e.preventDefault();if(await crm({action:'addNote',id:crypto.randomUUID(),text:noteText,pinned:notePinned})){setNoteText('');setNotePinned(false);setNoteOpen(false);}}

 function Item({i}){
  const r=i.row;
  if(i.type==='archived')return <li className="sc-item archived"><span className="sc-tag old">Archived · {r.kind==='ticket'?'Ticket':r.kind==='note'?'Note':'Call'}</span><div><b>{r.kind==='ticket'?r.title:r.kind==='note'?r.text:[r.name,r.entity].filter(Boolean).join(', ')}</b> <small>{short(r.date||String(r.at||'').slice(0,10))}{r.kind==='ticket'?' · '+r.status:r.outcome?' · '+r.outcome:''}</small>{(r.description||r.notes)&&<p>{r.description||r.notes}</p>}{r.resolution&&<p className="sc-muted">Resolution: {r.resolution}</p>}<div className="sc-ro">Read-only history</div></div></li>;
  const key=r.kind+':'+r.id,isEditing=editing===key;
  if(i.type==='ticket')return <li className="sc-item" id={'sc-item-ticket-'+r.id}><span className={'sc-tag ticket'+(['High','Urgent'].includes(r.priority)?' high':'')}>Ticket · {r.priority} · {r.status}</span><div><b>{r.title}</b> <small>{short(r.date)}{r.status!=='Resolved'&&r.followup?' · next action '+short(r.followup):''}</small><p>{r.description}</p>{r.resolution&&<p className="sc-muted">{r.status==='Resolved'?'Resolution':'Update'}: {r.resolution}</p>}{isEditing?<TicketEdit r={r} today={today} onSaved={saved} onCancel={()=>setEditing('')}/>:<button type="button" className="sc-btn" onClick={()=>setEditing(key)}>Update</button>}</div></li>;
  if(i.type==='call')return <li className="sc-item" id={'sc-item-call-'+r.id}><span className={'sc-tag call'+(r.outcome==='Connected'||connectDone(r)?' ok':'')}>Call · {r.outcome||(connectDone(r)?'Completed':'Pending')}</span>{r.closed&&<span className="sc-tag old">Closed</span>}<div><b>{[r.name,r.entity].filter(Boolean).join(', ')}</b> <small>{short(r.date)}{callOpen(r)&&r.followup?' · call again '+short(r.followup)+(r.followupTime?', '+clock(r.followupTime):''):''}</small>{r.notes&&<p>{r.notes}</p>}
   {r.nextAction&&<div className="sc-follow"><span className="sc-tag follow">Follow-up</span> {r.nextAction}{r.actionOwner?' · '+r.actionOwner:''}{r.followup?' · due '+short(r.followup)+(r.followupTime?', '+clock(r.followupTime):''):''} {r.actionDone?<span className="sc-done">✓ Done</span>:r.closed?null:<button type="button" className="sc-btn" disabled={busy} onClick={()=>act(async()=>{await post('/api/school-success/portal',{kind:'call',id:r.id,version:r.version,data:{...r,actionDone:true}});await refresh();},'Follow-up marked done.')}>✓ Done</button>}</div>}
   {isEditing?<CallEdit r={r} today={today} onSaved={saved} onCancel={()=>setEditing('')}/>:<div className="sc-row"><button type="button" className="sc-btn ghost" onClick={()=>setEditing(key)}>Edit</button>
    {r.closed?<button type="button" className="sc-btn ghost" disabled={busy} onClick={()=>act(async()=>{await post('/api/school-success/portal',{kind:'call',id:r.id,version:r.version,data:closedCall(r,false)});await refresh();},'Reopened: it is back in the Overview list.')}>Reopen</button>
    :(callOpen(r)||r.nextAction&&!r.actionDone)&&<button type="button" className="sc-btn ghost" disabled={busy} title="No longer needed: remove from the Overview list (kept here)" onClick={()=>act(async()=>{await post('/api/school-success/portal',{kind:'call',id:r.id,version:r.version,data:closedCall(r,true)});await refresh();},'Closed. It stays here in the history.')}>✕ Close</button>}</div>}</div></li>;
  if(i.type==='note')return <li className={'sc-item'+(r.pinned?' pinned':'')}><span className="sc-tag note">Note{r.pinned?' · pinned 📌':''}</span><div><b className="sc-note">{r.text}</b> <small>{r.by}{r.at?' · '+short(r.at):''}</small><div className="sc-row"><button type="button" className="sc-btn ghost" disabled={busy} onClick={()=>crm({action:'pinNote',id:r.id,pinned:!r.pinned})}>{r.pinned?'Unpin':'Pin to top'}</button><button type="button" className="sc-btn ghost" disabled={busy} onClick={()=>{if(confirm('Archive this note? It will be hidden from the page and kept in the history.'))crm({action:'archiveNote',id:r.id});}}>Archive</button></div></div></li>;
  return <li className="sc-item"><span className="sc-tag visit">Visit</span><div><b>Classroom visit{r.grade?', '+r.grade:''}{r.subject?' '+r.subject:''}</b> <small>{short(r.date)}{r.teacher?' · '+r.teacher:''}</small>{r.topic&&<p>{r.topic}</p>}{r.pdfUrl&&<a className="sc-btn ghost" href={r.pdfUrl} target="_blank" rel="noopener noreferrer">Visit PDF</a>}</div></li>;
 }

 return <div className="school-crm">
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  <div className="sc-grid">
   <aside className="card sc-list">
    <input aria-label="Search schools" placeholder="Search schools…" value={search} onChange={e=>setSearch(e.target.value)}/>
    <select className="sc-picker" aria-label="School" value={current} onChange={e=>setSchool(e.target.value)}>{[...pinned,...others].map(s=><option key={s} value={s}>{pins.includes(s)?'📌 '+s:s}</option>)}</select>
    {[['Pinned',pinned],[pinned.length?'All schools':'',others]].map(([title,group])=>group.length>0&&<div key={title||'all'}>{title&&<div className="sc-list-head"><span>{title==='Pinned'?'📌 Pinned':title}</span><span>{group.length}</span></div>}
     <ul>{group.map(s=>{const x=health.get(s),n=due.get(s)||0,isPinned=pins.includes(s);return <li key={s} className="sc-school"><button type="button" className={s===current?'on':''} onClick={()=>setSchool(s)}><i className={'md-dot '+(x?.health||'')}/><span>{s}</span>{n>0&&<b>{n}</b>}</button>{onPin&&<button type="button" className={'sc-pin'+(isPinned?' on':'')} aria-pressed={isPinned} aria-label={(isPinned?'Unpin ':'Pin ')+s} title={isPinned?'Unpin':'Pin to the top'} onClick={()=>onPin(s,!isPinned)}>📌</button>}</li>;})}</ul></div>)}
    {!list.length&&<p className="sc-muted">No school matches.</p>}
    {onPin&&<small className="sc-muted sc-pin-help">Tap 📌 to keep a school at the top. Pinned schools also come first in the School filter at the top of every page.</small>}
   </aside>
   <section className="card sc-main">
    <div className="sc-head"><div><h2>{current}{onPin&&<button type="button" className={'sc-pin head'+(pins.includes(current)?' on':'')} aria-pressed={pins.includes(current)} aria-label={(pins.includes(current)?'Unpin ':'Pin ')+current} title={pins.includes(current)?'Unpin':'Pin to the top'} onClick={()=>onPin(current,!pins.includes(current))}>📌</button>}</h2><small>{h?.teachers?h.teachers+(h.teachers===1?' teacher':' teachers'):'No teachers yet'}{h&&h.active!==null&&h.teachers?' · '+h.active+' active this week':''} · {h?.lastConnected?'last connected '+short(h.lastConnected):'not connected yet'} · {h?.open||0} open {h?.open===1?'item':'items'}</small></div>
     <div className="sc-row"><button type="button" className="sc-btn primary" onClick={()=>document.getElementById('sc-log')?.scrollIntoView({behavior:'smooth',block:'center'})}>+ Log call</button><button type="button" className="sc-btn" onClick={()=>setTicket(true)}>+ Ticket</button><button type="button" className="sc-btn" onClick={()=>setNoteOpen(o=>!o)}>+ Note</button><button type="button" className="sc-btn ghost" onClick={()=>{const r=crmExportRows([...rows,...(data.archivedEntries||[])],current);if(!r.length){setNotice('');setError('No calls or tickets to export for this school yet.');return;}download(r,'school-crm-'+current.replace(/[^A-Za-z0-9]+/g,'-').toLowerCase());}}>⬇ Export</button></div></div>
    <div className="sc-kpis"><div><small>Connect calls this week</small><b>{c.target?c.connected+' / '+c.target:c.connected}</b><small>{c.target?c.remaining?c.remaining+' more to target':'Target met':'Connected calls'}</small></div><div className={c.escalate?'late':''}><small>Calls tried this week</small><b>{c.attempts}</b><small>{c.escalate?'Not reached 2 weeks: escalate':c.notReached?'Tried '+c.tried+'×, not reached':c.tried?c.tried+' not answered':c.attempts?'All connected':'None yet'}</small></div><div><small>Open tickets</small><b>{c.openTickets}</b><small>{c.ticketsDue?c.ticketsDue+' due by today':'None due today'}</small></div><div className={c.overdue?'late':''}><small>Follow-ups due</small><b>{c.due}</b><small>{c.overdue?c.overdue+' overdue':c.next?c.next.title.slice(0,40)+' · '+short(c.next.due):'Nothing due today'}</small></div></div>
    {noteOpen&&<form className="sc-noteform" onSubmit={addNote}><textarea rows={2} maxLength={1000} required placeholder="A short note about this school, e.g. Owner prefers WhatsApp after 4 pm" value={noteText} onChange={e=>setNoteText(e.target.value)}/><label className="sc-check"><input type="checkbox" checked={notePinned} onChange={e=>setNotePinned(e.target.checked)}/> Pin to the top</label><div className="sc-row"><button className="sc-btn primary" disabled={busy||!info}>Save note</button><button type="button" className="sc-btn" onClick={()=>setNoteOpen(false)}>Cancel</button></div></form>}
    <Chips label="Show" options={[['all','All'],['call','Calls'+(counts.call?' '+counts.call:'')],['ticket','Tickets'+(counts.ticket?' '+counts.ticket:'')],['note','Notes'+(counts.note?' '+counts.note:'')],['visit','Visits'+(counts.visit?' '+counts.visit:'')],['archived','Archived'+(counts.archived?' '+counts.archived:'')]]} value={filter} onChange={v=>setFilter(v||'all')}/>
    {from&&filter!=='archived'&&<div className="sc-range"><span className="sc-muted">{allHistory?'Showing all history':'Showing '+rangeText(from,to)+' (from the filter bar) · open items and pinned notes always show'}</span><label className="sc-check"><input type="checkbox" checked={allHistory} onChange={e=>setAllHistory(e.target.checked)}/> Show all history</label></div>}
    {infoError&&<p className="sc-error">Notes and the WhatsApp group could not be loaded: {infoError}</p>}
    {filter==='archived'&&<p className="sc-muted">Calls, tickets and notes moved to the archive. Read only.</p>}
    <ul className="sc-timeline">{items.map(i=><Item key={i.type+':'+(i.row.kind||'')+':'+(i.row.id||i.row.at)} i={i}/>)}</ul>
    {!items.length&&<p className="sc-muted">{allHistory||!from?'Nothing here yet. Log a call, add a ticket or write a note.':'Nothing in this period. Tick "Show all history" to see older items.'}</p>}
   </section>
   <div className="sc-side">
    <WhatsAppGroup school={current} info={info} busy={busy} onChange={crm} message={message}/>
    <section className="card"><h3>Contacts</h3><ul className="sc-contacts">{ENTITIES.map(e=>{const c=contacts.find(x=>x.entity===e),l=c&&phoneLinks(c.phone);return <li key={e}><div><b>{c?.name||e}</b><small>{e}{c?.phone?' · '+c.phone:' · not added'}</small></div><div className="sc-row">{l&&<a className="sc-btn" href={l.tel} aria-label={'Call '+c.name}>📞</a>}{l&&<a className="sc-btn wa" href={l.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={'WhatsApp '+c.name}>WA</a>}<button type="button" className="sc-btn ghost" onClick={()=>onContact(e,c,current)}>{c?'Edit':'+ Add'}</button></div></li>;})}</ul></section>
    <ScriptCard school={current} rows={rows} contacts={contacts} actorName={actorName}/>
    <LogCall school={current} contacts={contacts} actorName={actorName} today={today} onSaved={saved} focusKey={focusLog}/>
   </div>
  </div>
  {ticket&&<TicketDialog school={current} today={today} onClose={()=>setTicket(false)} onSaved={saved}/>}
 </div>;
}
