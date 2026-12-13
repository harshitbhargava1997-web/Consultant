'use client';
// School Growth 360°, stage 1 screens (owner decisions, 7 and 8 December 2026). One workspace for one school, used by
// the School Success team (portal → Growth 360°), principals (More → School Growth 360°) and admissions counsellors
// (their own app). Tabs: Today (calls due) · Enquiries · Campaigns · Families (stage 2) · Report (stage 2) · Setup. Messages are copied or opened in
// WhatsApp on the staff member's own phone; nothing is sent by the server. Server: /api/school-success/growth.
import {useEffect,useMemo,useState} from 'react';
import {Phone,MessageCircle,Plus,ChevronRight,ArrowLeft,Copy,RefreshCw,Check,X,Megaphone,CalendarClock,Users,Settings2,Link2,Archive,Ban,History,LogOut,HeartHandshake,ChartColumn,Inbox,Eye,Target,UserPlus,DoorOpen,Gift,GraduationCap,Mic,Store,PhoneCall,Star,MousePointerClick,Handshake,Newspaper,CalendarCheck,Sparkles,WandSparkles,ClipboardList} from 'lucide-react';
import {Families,Report} from './growth-families';
import {Promote} from './growth-promote';
import {RoutinePanel} from './growth-routine';
import {successFetch} from '@/lib/school-success/client';
import {PLAYBOOKS,METRICS,playbook,fillMessage} from '@/lib/school-success/growth-playbooks';
import {STAGES,STAGE_LABELS,OPEN_STAGES,INTERESTS,LOST_REASONS,CHANNEL_KINDS} from '@/lib/school-success/growth';
import {browserClient} from '@/lib/supabase';
import './growth.css';

const day=d=>d?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}):'';
const when=d=>d?new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}):'';
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const digits=p=>{const d=String(p||'').replace(/\D/g,'');return d.length===10?'91'+d:d;};
async function post(body){
 const r=await successFetch('/api/school-success/growth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Please try again.');return d;
}
// One icon and colour tone per playbook card (look only; ids are the playbook ids).
const PB_LOOK={door_to_door:[DoorOpen,1],referral_drive:[Gift,2],open_day:[GraduationCap,3],public_speaking:[Mic,4],society_stall:[Store,5],warm_calling:[PhoneCall,1],google_reviews:[Star,4],online_ads:[MousePointerClick,2],feeder_partners:[Handshake,3],print_outdoor:[Newspaper,5],renewal_meetings:[CalendarCheck,1],parent_routine:[ClipboardList,2]};
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
async function copy(text){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}

export default function Growth({school,compact=false}){
 const [home,setHome]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState('');
 const [tab,setTab]=useState('today'),[open,setOpen]=useState(null),[camp,setCamp]=useState(null),[adding,setAdding]=useState(false);
 async function load(){if(!school){setHome(null);return;}setError('');try{setHome(await post({action:'home',school}));}catch(e){setError(e.message);setHome(null);}}
 useEffect(()=>{setHome(null);setOpen(null);setCamp(null);setTab('today');void load();},[school]);
 // keep: a background reload (keeps the message just shown).
 async function act(name,body,done,keep=false){setBusy(name);if(!keep){setError('');setNotice('');}try{const r=await post({school,...body});if(done)await done(r);return r;}catch(e){setError(e.message);return null;}finally{setBusy('');}}
 const byId=useMemo(()=>new Map((home?.enquiries||[]).map(e=>[e.id,e])),[home]);
 if(!school)return <section className="card gr"><p className="hint">Choose a school to open School Growth 360°.</p></section>;
 if(!home)return <section className="card gr">{error?<div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>void load()}><RefreshCw size={14}/>Try again</button></div>:<p role="status">Opening School Growth 360°…</p>}</section>;
 if(!home.addon)return <section className="card gr gr-off"><Megaphone size={22}/><h2>School Growth 360° is not switched on for {school}</h2>
  <p>Growth 360° is an add-on: enquiries and Today’s calls, ready-made campaigns with teachers, and a form link for every poster, banner or referral. {home.isSuperAdmin?'Switch it on for this school when the school has agreed to the add-on.':'Ask School Success to switch it on for your school.'}</p>
  {error&&<div className="alert error" role="alert">{error}</div>}
  {home.isSuperAdmin&&<button type="button" className="button primary" disabled={!!busy} onClick={()=>void act('addon',{action:'addon',enabled:true},load)}>{busy?'Switching on…':'Switch on for '+school}</button>}</section>;
 const msgs={notice,error};
 const head=<div className="gr-head">
  <div className="gr-title"><span className="gr-mark" aria-hidden="true"><Megaphone size={20}/></span><div><small>{school}</small><h2>School Growth 360°</h2></div></div>
  <div className="gr-head-r">{home.season&&<span className="gr-season"><CalendarCheck size={13}/>Season {home.season.label}</span>}<button type="button" className="icon" aria-label="Refresh" onClick={()=>void load()}><RefreshCw size={16}/></button></div></div>;
 const tabs=<nav className="gr-tabs" aria-label="Growth 360°">{[['today',CalendarClock,'Today'],['enquiries',Users,'Enquiries'],['campaigns',Megaphone,'Campaigns'],['families',HeartHandshake,'Families'],['report',ChartColumn,'Report'],['promote',WandSparkles,'Promote'],['setup',Settings2,'Setup']].map(([k,Icon,l])=><button type="button" key={k} aria-current={tab===k?'page':undefined} className={tab===k?'on':''} onClick={()=>{setTab(k);setOpen(null);setCamp(null);setAdding(false);}}><Icon size={16}/>{l}{k==='today'&&home.calls?.length>0&&<b className="gr-count">{home.calls.length}</b>}</button>)}</nav>;
 const alerts=<>{error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert success" role="status">{notice}</div>}</>;
 const wrap=body=><section className={'card gr'+(compact?' compact':'')}>{head}{tabs}{alerts}{body}</section>;
 if(!home.season&&tab!=='setup'&&tab!=='promote')return wrap(<div className="gr-empty"><p>Start by setting the admission season and seats to fill.</p><button type="button" className="button primary" onClick={()=>setTab('setup')}>Set up the season</button></div>);

 if(open){const e=byId.get(open);if(e)return wrap(<EnquiryDetail e={e} home={home} school={school} busy={busy} act={act} onBack={()=>setOpen(null)} reload={load} setNotice={setNotice}/>);}
 if(camp)return wrap(<CampaignDetail id={camp} home={home} school={school} busy={busy} act={act} onBack={()=>{setCamp(null);void load();}} setNotice={setNotice}/>);
 if(adding)return wrap(<EnquiryForm home={home} school={school} onCancel={()=>setAdding(false)} onDone={async stage=>{setAdding(false);setNotice(stage==='prospect'?'Prospect added. Move it to New when the family is ready for a call.':'Enquiry added. It is on Today’s calls.');await load();}}/>);

 if(tab==='today'){
  const calls=home.calls.map(id=>byId.get(id)).filter(Boolean),f=home.funnel||{byStage:{}};
  const visits=['visited','interaction','offer','admitted'].reduce((n,s)=>n+(f.byStage[s]||0),0);
  const seats=(home.targets||[]).reduce((n,t)=>n+t.seats_target,0);
  return wrap(<>
   <div className="gr-stats">
    <div className="t-blue"><i><Inbox size={16}/></i><b>{f.total||0}</b><span>Enquiries</span></div>
    <div className="t-purple"><i><Eye size={16}/></i><b>{visits}</b><span>Visited</span></div>
    <div className="t-green"><i><Target size={16}/></i><b>{f.byStage.admitted||0}{seats?<small> / {seats}</small>:null}</b><span>Admitted{seats?' of seats':''}</span>{seats>0&&<em className="gr-meter" aria-hidden="true"><u style={{width:Math.min(100,Math.round(100*(f.byStage.admitted||0)/seats))+'%'}}/></em>}</div>
    <div className="t-grey"><i><UserPlus size={16}/></i><b>{f.prospects||0}</b><span>Prospects</span></div></div>
   <div className="gr-row"><h3>Today’s calls</h3><button type="button" className="button primary" onClick={()=>setAdding(true)}><Plus size={16}/>Add enquiry</button></div>
   {!calls.length?<div className="gr-empty gr-empty-ic"><span aria-hidden="true"><Sparkles size={20}/></span><p>No calls due today. New enquiries appear here the day they come in.</p></div>:<ul className="gr-list">{calls.map(e=><EnquiryRow key={e.id} e={e} today={home.today} onOpen={()=>setOpen(e.id)}/>)}</ul>}
  </>);
 }
 if(tab==='enquiries')return wrap(<EnquiryList home={home} onOpen={setOpen} onAdd={()=>setAdding(true)}/>);
 if(tab==='campaigns')return wrap(<Campaigns home={home} busy={busy} act={act} onOpen={setCamp} reload={load} setNotice={setNotice}/>);
 if(tab==='families')return wrap(<Families home={home} school={school} busy={busy} act={act} setNotice={setNotice}/>);
 if(tab==='promote')return wrap(<Promote home={home} school={school} busy={busy} act={act} setNotice={setNotice}/>);
 if(tab==='report')return wrap(<Report home={home} school={school} busy={busy} act={act} setNotice={setNotice}/>);
 return wrap(<Setup home={home} school={school} busy={busy} act={act} reload={load} setNotice={setNotice}/>);
}

function EnquiryRow({e,today,onOpen}){
 const late=e.nextFollowUpOn&&e.nextFollowUpOn<today;
 return <li><button type="button" className="gr-item" onClick={onOpen}>
  <span className="gr-av" aria-hidden="true">{initials(e.parentName)}</span>
  <span className="gr-item-main"><b>{e.parentName}</b><small>{e.childFirstName} · {e.childGrade}{e.interest?' · '+INTERESTS[e.interest]:''}</small>
   {e.nextFollowUpOn&&OPEN_STAGES.includes(e.stage)&&<small className={'gr-due'+(late?' late':'')}>{late?'Overdue · call by ':'Call on '}{day(e.nextFollowUpOn)}</small>}</span>
  <span className={'gr-stage '+e.stage}>{STAGE_LABELS[e.stage]}</span>
  <ChevronRight size={16} className="gr-go"/></button></li>;
}

function EnquiryList({home,onOpen,onAdd}){
 const [stage,setStage]=useState(''),[q,setQ]=useState(''),[campaign,setCampaign]=useState('');
 const rows=home.enquiries.filter(e=>(!stage||e.stage===stage)&&(!campaign||e.campaignId===campaign)&&(!q||(e.parentName+' '+e.childFirstName+' '+e.phone).toLowerCase().includes(q.toLowerCase())));
 return <>
  <div className="gr-row"><h3>Enquiries</h3><button type="button" className="button primary" onClick={onAdd}><Plus size={16}/>Add enquiry</button></div>
  <div className="gr-filters">
   <label className="field"><span>Stage</span><select value={stage} onChange={e=>setStage(e.target.value)}><option value="">All stages</option>{STAGES.map(s=><option key={s} value={s}>{STAGE_LABELS[s]} ({home.funnel?.byStage?.[s]||0})</option>)}</select></label>
   <label className="field"><span>Campaign</span><select value={campaign} onChange={e=>setCampaign(e.target.value)}><option value="">All</option>{home.campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label className="field"><span>Find</span><input type="search" value={q} placeholder="Name or phone" onChange={e=>setQ(e.target.value)}/></label>
  </div>
  {!rows.length?<p className="gr-empty">No enquiries{stage||q||campaign?' for these filters':' yet'}.</p>:<ul className="gr-list">{rows.map(e=><EnquiryRow key={e.id} e={e} today={home.today} onOpen={()=>onOpen(e.id)}/>)}</ul>}
 </>;
}

function Consent({home}){
 const [hi,setHi]=useState(false);
 return <div className="gr-consent"><b>Read this to the family first</b><p>{hi?home.consent.hi:home.consent.en}</p><button type="button" className="text-button" onClick={()=>setHi(!hi)}>{hi?'English':'हिन्दी'}</button></div>;
}

function EnquiryForm({home,school,onCancel,onDone}){
 const [f,setF]=useState({parentName:'',phone:'',childFirstName:'',childGrade:(home.targets||[])[0]?.grade||'',interest:'',stage:'new',channelId:'',campaignId:'',nextFollowUpOn:home.today,note:'',consent:false});
 const [dup,setDup]=useState(null),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const set=k=>e=>setF(x=>({...x,[k]:e.target.type==='checkbox'?e.target.checked:e.target.value}));
 const grades=[...new Set((home.targets||[]).map(t=>t.grade))];
 async function save(e,allowDuplicate=false){
  e?.preventDefault();
  const body={...f,interest:f.interest||null,channelId:f.channelId||null,campaignId:f.campaignId||null,nextFollowUpOn:f.stage==='prospect'?null:f.nextFollowUpOn||null,note:f.note.trim()||undefined,allowDuplicate};
  setBusy(true);setErr('');
  try{const r=await post({action:'enquiry-add',school,...body});if(r.duplicate){setDup(r.duplicate);return;}await onDone(f.stage);}
  catch(x){setErr(x.message);}finally{setBusy(false);}
 }
 return <form className="gr-form" onSubmit={e=>void save(e)}>
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={onCancel}><ArrowLeft size={18}/></button><h3>Add enquiry</h3></div>
  <Consent home={home}/>
  <div className="form-grid">
   <label className="field"><span>Parent’s name</span><input required maxLength={120} value={f.parentName} onChange={set('parentName')}/></label>
   <label className="field"><span>Mobile number</span><input required inputMode="tel" placeholder="10-digit mobile" value={f.phone} onChange={set('phone')}/></label>
   <label className="field"><span>Child’s first name</span><input required maxLength={60} value={f.childFirstName} onChange={set('childFirstName')}/></label>
   <label className="field"><span>Class wanted</span>{grades.length?<select required value={f.childGrade} onChange={set('childGrade')}>{grades.map(g=><option key={g}>{g}</option>)}</select>:<input required maxLength={40} value={f.childGrade} onChange={set('childGrade')}/>}</label>
   <label className="field"><span>Interest</span><select value={f.interest} onChange={set('interest')}><option value="">Not asked</option>{Object.entries(INTERESTS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
   <label className="field"><span>Add as</span><select value={f.stage} onChange={set('stage')}><option value="new">Enquiry (on Today’s calls)</option><option value="prospect">Prospect (just looking, no calls yet)</option></select></label>
   <label className="field"><span>Where they heard of us</span><select value={f.channelId} onChange={set('channelId')}><option value="">Not known</option>{home.channels.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label className="field"><span>Campaign</span><select value={f.campaignId} onChange={set('campaignId')}><option value="">None</option>{home.campaigns.filter(c=>!c.archived).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   {f.stage==='new'&&<label className="field"><span>First call on</span><input type="date" required min={home.today} value={f.nextFollowUpOn} onChange={set('nextFollowUpOn')}/></label>}
  </div>
  <label className="field"><span>Note (optional)</span><textarea maxLength={1000} rows={2} value={f.note} onChange={set('note')}/></label>
  <label className="gr-check"><input type="checkbox" checked={f.consent} onChange={set('consent')}/>The family agreed to the consent line above.</label>
  {err&&<div className="alert error" role="alert">{err}</div>}
  {dup&&<div className="alert" role="alert"><b>This mobile number is already in this season:</b> {dup.map(d=>d.child+' ('+d.grade+', '+d.stageLabel+')').join(', ')}. Add it again only for a different child. <button type="button" className="text-button" disabled={busy} onClick={()=>void save(null,true)}>Add for a different child</button></div>}
  <div className="gr-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button primary" disabled={busy||!f.consent}>{busy?'Saving…':'Save enquiry'}</button></div>
 </form>;
}

function EnquiryDetail({e,home,school,busy,act,onBack,reload,setNotice}){
 const [stage,setStage]=useState(e.stage),[reason,setReason]=useState(LOST_REASONS[0]),[next,setNext]=useState(e.nextFollowUpOn||addDays(home.today,2)),[note,setNote]=useState('');
 const [hist,setHist]=useState(null),[msg,setMsg]=useState('');
 useEffect(()=>{setStage(e.stage);setNext(e.nextFollowUpOn||addDays(home.today,2));},[e.version]);
 const camp=home.campaigns.find(c=>c.id===e.campaignId),chan=home.channels.find(c=>c.id===e.channelId);
 const values={school,parent:e.parentName,child:e.childFirstName,season:home.season?.label||''};
 const followUp={id:'follow',title:'Follow-up after a call',en:'Hello {parent}, thank you for speaking with us about {child}’s admission at {school}. You are welcome to visit the school; please tell us a day and time that suits you.',hi:'नमस्ते {parent} जी, {school} में {child} के एडमिशन के बारे में बात करने के लिए धन्यवाद। आप स्कूल देखने आ सकते हैं; कृपया अपनी सुविधा का दिन और समय बताएँ।'};
 const messages=[followUp,...(playbook(camp?.playbook)?.messages||[])].map(m=>({...m,filled:fillMessage(m,'en',values)}));
 const changed=stage!==e.stage||OPEN_STAGES.includes(stage)&&next!==e.nextFollowUpOn||note.trim();
 async function save(){
  await act('save',{action:'enquiry-update',id:e.id,version:e.version,...(stage!==e.stage?{stage}:{}),...(stage==='lost'?{lostReason:reason}:{}),...(OPEN_STAGES.includes(stage)?{nextFollowUpOn:next}:{}),...(note.trim()?{note:note.trim()}:{})},async()=>{setNote('');setNotice('Saved.');setHist(null);await reload();});
 }
 async function showHistory(){const r=await act('history',{action:'enquiry-history',id:e.id},null,true);if(r)setHist(r.history);}
 async function share(m,how){
  if(e.optedOut)return;
  const text=m.filled.text;
  if(how==='copy'){if(await copy(text))setMsg('Copied. Paste it in WhatsApp or SMS.');else setMsg(text);}
  else window.open('https://wa.me/'+digits(e.phone)+'?text='+encodeURIComponent(text),'_blank','noopener');
  void post({action:'enquiry-log',school,id:e.id,kind:'message_copied',note:m.title}).catch(()=>{});
 }
 return <div className="gr-detail">
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={onBack}><ArrowLeft size={18}/></button><h3>{e.parentName}</h3><span className={'gr-stage '+e.stage}>{STAGE_LABELS[e.stage]}</span></div>
  <p className="gr-meta">{e.childFirstName} · {e.childGrade}{e.interest?' · '+INTERESTS[e.interest]:''}{chan?' · via '+chan.name:''}{camp?' · '+camp.name:''} · added {when(e.createdAt)}{e.source==='teacher_recorded'?' by a teacher':e.source==='public_form'?' through the form':''}</p>
  {e.optedOut?<div className="alert" role="status"><Ban size={15}/> This family asked not to be contacted. No calls or messages.</div>
  :<div className="gr-contact"><a className="button" href={'tel:'+e.phone}><Phone size={16}/>Call {e.phone}</a>
   <button type="button" className="button" disabled={!!busy} onClick={()=>void act('log',{action:'enquiry-log',id:e.id,kind:'call',note:'Call made'},()=>setNotice('Call noted.'))}>Note a call</button></div>}
  <div className="gr-update">
   <label className="field"><span>Stage</span><select value={stage} onChange={x=>setStage(x.target.value)}>{STAGES.map(s=><option key={s} value={s}>{STAGE_LABELS[s]}</option>)}</select></label>
   {stage==='lost'&&<label className="field"><span>Why lost</span><select value={reason} onChange={x=>setReason(x.target.value)}>{LOST_REASONS.map(r=><option key={r}>{r}</option>)}</select></label>}
   {OPEN_STAGES.includes(stage)&&<label className="field"><span>Next follow-up</span><input type="date" value={next} onChange={x=>setNext(x.target.value)}/></label>}
   <label className="field gr-wide"><span>Note</span><textarea rows={2} maxLength={1000} value={note} placeholder="What was said, what was agreed" onChange={x=>setNote(x.target.value)}/></label>
   <button type="button" className="button primary" disabled={!!busy||!changed} onClick={()=>void save()}>{busy==='save'?'Saving…':'Save'}</button>
  </div>
  {!e.optedOut&&<section className="gr-msgs"><h4>Messages (sent from your phone)</h4>{msg&&<p className="hint" role="status">{msg}</p>}
   {messages.map(m=><div key={m.id} className="gr-msg"><b>{m.title}</b><p>{m.filled.text}</p>
    {m.filled.missing.length?<small className="hint">Fill in before sending: {m.filled.missing.join(', ')}</small>:<div className="gr-actions"><button type="button" className="button" onClick={()=>void share(m,'copy')}><Copy size={14}/>Copy</button><button type="button" className="button" onClick={()=>void share(m,'wa')}><MessageCircle size={14}/>WhatsApp</button></div>}</div>)}
  </section>}
  <div className="gr-actions gr-foot">
   <button type="button" className="text-button" onClick={()=>void showHistory()}><History size={14}/>History</button>
   {!e.optedOut&&<button type="button" className="text-button danger" disabled={!!busy} onClick={()=>{if(window.confirm('Record that '+e.parentName+' asked not to be contacted? The school will not call or message this number again, and the enquiry is closed.'))void act('optout',{action:'opt-out',id:e.id},async()=>{setNotice('Recorded. This number will not be contacted again.');await reload();});}}><Ban size={14}/>Asked not to be contacted</button>}
  </div>
  {hist&&<ol className="gr-history">{hist.map((h,i)=><li key={i}><small>{when(h.created_at)}</small> {h.kind==='stage'?(h.from_stage?STAGE_LABELS[h.from_stage]+' → ':'')+STAGE_LABELS[h.to_stage]:h.kind==='created'?'Added':h.kind==='call'?'Call':h.kind==='message_copied'?'Message':h.kind==='follow_up'?'Follow-up date':'Note'}{h.note?': '+h.note:''}{h.actor.startsWith('teacher:')?' · '+h.actor.slice(8):''}</li>)}</ol>}
  {e.purgeAfter&&<p className="hint">Personal details are deleted after {day(e.purgeAfter)}.</p>}
 </div>;
}

function Campaigns({home,busy,act,onOpen,reload,setNotice}){
 const [start,setStart]=useState(null);
 if(start){const p=playbook(start.playbook);return <form className="gr-form" onSubmit={e=>{e.preventDefault();void act('start',{action:'campaign-start',...start,budgetInr:start.budgetInr===''?null:Number(start.budgetInr)},async r=>{setStart(null);setNotice('Campaign started. Add the team and tick the checklist as you go.');await reload();onOpen(r.id);});}}>
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={()=>setStart(null)}><ArrowLeft size={18}/></button><h3>{p.name}</h3></div>
  <p className="gr-meta">{p.summary}</p><p className="gr-meta"><b>Best for:</b> {p.bestFor} · <b>When:</b> {p.when} · <b>Team:</b> {p.team}</p>
  <div className="form-grid">
   <label className="field"><span>Campaign name</span><input required maxLength={120} value={start.name} onChange={e=>setStart(s=>({...s,name:e.target.value}))}/></label>
   <label className="field"><span>Area or audience (optional)</span><input maxLength={160} value={start.area} onChange={e=>setStart(s=>({...s,area:e.target.value}))}/></label>
   <label className="field"><span>Starts</span><input type="date" required value={start.startsOn} onChange={e=>setStart(s=>({...s,startsOn:e.target.value}))}/></label>
   <label className="field"><span>Ends</span><input type="date" required min={start.startsOn} value={start.endsOn} onChange={e=>setStart(s=>({...s,endsOn:e.target.value}))}/></label>
   <label className="field"><span>Budget in ₹ (optional)</span><input type="number" min={0} value={start.budgetInr} onChange={e=>setStart(s=>({...s,budgetInr:e.target.value}))}/></label>
  </div>
  <div className="gr-actions"><button type="button" className="button" onClick={()=>setStart(null)}>Cancel</button><button type="submit" className="button primary" disabled={!!busy}>Start campaign</button></div>
 </form>;}
 const live=home.campaigns.filter(c=>!c.archived),done=home.campaigns.filter(c=>c.archived);
 const results=id=>home.funnel?.byCampaign?.[id]||{enquiries:0,visits:0,admitted:0};
 return <>
  <div className="gr-row"><h3>Your campaigns</h3></div>
  {!live.length?<p className="gr-empty">No campaigns yet. Choose a playbook below to start one.</p>:<ul className="gr-list">{live.map(c=>{const r=results(c.id),running=c.startsOn<=home.today&&home.today<=c.endsOn;return <li key={c.id}><button type="button" className="gr-item" onClick={()=>onOpen(c.id)}>
   {(()=>{const [Ic,tone]=PB_LOOK[c.playbook]||[Megaphone,1];return <span className={'gr-pb-ic t'+tone} aria-hidden="true"><Ic size={18}/></span>;})()}
   <span className="gr-item-main"><b>{c.name}</b><small>{playbook(c.playbook)?.name} · {day(c.startsOn)} – {day(c.endsOn)}{c.teachers?' · '+c.teachers+' teachers':''}</small><small className="gr-due">{r.enquiries} enquiries · {r.admitted} admitted</small></span>
   <span className={'gr-stage '+(running?'visited':c.endsOn<home.today?'lost':'new')}>{running?'Running':c.endsOn<home.today?'Ended':'Planned'}</span>
   <ChevronRight size={16} className="gr-go"/></button></li>;})}</ul>}
  <div className="gr-row gr-row-sub"><h3>Start from a playbook</h3><small>Ready-made plans with steps, messages and counts</small></div>
  <div className="gr-playbooks">{PLAYBOOKS.map(p=><button type="button" key={p.id} className="gr-pb" onClick={()=>setStart({playbook:p.id,name:p.name,area:'',startsOn:home.today,endsOn:addDays(home.today,27),budgetInr:''})}>{(()=>{const [Ic,tone]=PB_LOOK[p.id]||[Megaphone,1];return <span className={'gr-pb-ic t'+tone} aria-hidden="true"><Ic size={18}/></span>;})()}<b>{p.name}</b><small>{p.summary}</small><span className="gr-pb-meta"><i>{p.when}</i>{p.growthButton&&<em>Teachers record families</em>}</span></button>)}</div>
  {done.length>0&&<details className="gr-archived"><summary>Archived campaigns ({done.length})</summary><ul className="gr-list">{done.map(c=><li key={c.id}><button type="button" className="gr-item" onClick={()=>onOpen(c.id)}><span className="gr-item-main"><b>{c.name}</b><small>{day(c.startsOn)} – {day(c.endsOn)}</small></span><ChevronRight size={16}/></button></li>)}</ul></details>}
 </>;
}

function CampaignDetail({id,home,school,busy,act,onBack,setNotice}){
 const [d,setD]=useState(null),[team,setTeam]=useState(null),[count,setCount]=useState({metric:'',delta:''}),[chan,setChan]=useState({name:'',kind:'qr'}),[lang,setLang]=useState('en'),[msg,setMsg]=useState('');
 async function load(){const r=await act('load',{action:'campaign',id},null,true);if(r){setD(r);setTeam(null);}}
 useEffect(()=>{void load();},[id]);
 if(!d)return <p role="status">Opening the campaign…</p>;
 const c=d.campaign,p=playbook(c.playbook),metrics=[...new Set([...(p?.metrics||[]),'spend_inr'])];
 const values={school,season:home.season?.label||'',area:c.area||'',date:'',link:''};
 const origin=typeof location!=='undefined'?location.origin:'';
 return <div className="gr-detail">
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={onBack}><ArrowLeft size={18}/></button><h3>{c.name}</h3></div>
  <p className="gr-meta">{p?.name} · {day(c.starts_on)} – {day(c.ends_on)}{c.area?' · '+c.area:''}{c.budget_inr!=null?' · budget ₹'+c.budget_inr.toLocaleString('en-IN'):''}</p>
  <div className="gr-stats"><div><b>{d.results.enquiries}</b><span>Enquiries</span></div><div><b>{d.results.visits}</b><span>Visited</span></div><div><b>{d.results.admitted}</b><span>Admitted</span></div>{d.totals.spend_inr>0&&<div><b>₹{d.totals.spend_inr.toLocaleString('en-IN')}</b><span>{d.results.enquiries?'₹'+Math.round(d.totals.spend_inr/d.results.enquiries).toLocaleString('en-IN')+' per enquiry':'Spent'}</span></div>}</div>

  <section><h4>Checklist · {d.checklist.done} of {d.checklist.total}</h4><ol className="gr-steps">{d.checklist.steps.map(s=><li key={s.no} className={s.done?'done':''}><label><input type="checkbox" checked={s.done} disabled={!!busy} onChange={e=>void act('step',{action:'campaign-step',id,step:s.no,done:e.target.checked},load)}/><span><b>{s.title}</b><small>{s.detail}</small></span></label></li>)}</ol></section>

  <section><h4>Counts</h4>
   <div className="gr-totals">{metrics.map(m=><span key={m}><b>{(d.totals[m]||0).toLocaleString('en-IN')}</b>{METRICS[m]}</span>)}</div>
   <form className="gr-inline" onSubmit={e=>{e.preventDefault();const n=Number(count.delta);if(!count.metric||!n)return;void act('tally',{action:'campaign-tally',id,metric:count.metric,delta:n},async()=>{setCount({metric:count.metric,delta:''});await load();});}}>
    <select value={count.metric} onChange={e=>setCount(x=>({...x,metric:e.target.value}))} aria-label="Count"><option value="">Add to a count…</option>{metrics.map(m=><option key={m} value={m}>{METRICS[m]}</option>)}</select>
    <input type="number" aria-label="Number" placeholder="+ or −" value={count.delta} onChange={e=>setCount(x=>({...x,delta:e.target.value}))}/>
    <button type="submit" className="button" disabled={!!busy||!count.metric||!Number(count.delta)}>Add</button></form>
   {Object.keys(d.byTeacher).length>0&&<table className="gr-table"><thead><tr><th>Teacher</th>{(p?.metrics||[]).map(m=><th key={m}>{METRICS[m]}</th>)}</tr></thead><tbody>{Object.entries(d.byTeacher).map(([t,v])=><tr key={t}><td>{t}</td>{(p?.metrics||[]).map(m=><td key={m}>{Math.max(0,v[m]||0)}</td>)}</tr>)}</tbody></table>}
  </section>

  {c.playbook==='parent_routine'&&<RoutinePanel home={home} school={school} campaign={c} channels={d.channels} act={act} setNotice={setNotice}/>}

  {p?.growthButton&&<section><h4>Teachers on this campaign</h4><p className="hint">While the campaign runs, these teachers see a Growth button in their app to record families who agree and to count homes visited.</p>
   {team===null?<><p>{d.teachers.length?d.teachers.join(', '):'No teachers yet.'}</p><button type="button" className="button" onClick={()=>setTeam(d.teachers)}><Users size={14}/>Choose teachers</button></>
   :<><div className="gr-team">{(home.teachers||[]).map(t=><label key={t} className="gr-check"><input type="checkbox" checked={team.includes(t)} onChange={e=>setTeam(x=>e.target.checked?[...x,t]:x.filter(y=>y!==t))}/>{t}</label>)}</div>
    <div className="gr-actions"><button type="button" className="button" onClick={()=>setTeam(null)}>Cancel</button><button type="button" className="button primary" disabled={!!busy} onClick={()=>void act('team',{action:'campaign-team',id,teachers:team},async()=>{setNotice('Team saved.');await load();})}>Save team</button></div></>}
  </section>}

  <section><h4>Form links for this campaign</h4><p className="hint">One link per poster, banner, ad or partner, so you can see which one brings families. Print it as a QR code or share it.</p>
   <Channels list={d.channels} busy={busy} act={act} reload={load} origin={origin}/>
   <form className="gr-inline" onSubmit={e=>{e.preventDefault();void act('chan',{action:'channel-add',name:chan.name,kind:chan.kind,campaignId:id},async()=>{setChan({name:'',kind:chan.kind});await load();});}}>
    <input required maxLength={80} placeholder="e.g. Green Park gate banner" value={chan.name} onChange={e=>setChan(x=>({...x,name:e.target.value}))} aria-label="Link name"/>
    <select value={chan.kind} onChange={e=>setChan(x=>({...x,kind:e.target.value}))} aria-label="Kind">{Object.entries(CHANNEL_KINDS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
    <button type="submit" className="button" disabled={!!busy||!chan.name.trim()}><Link2 size={14}/>Add link</button></form>
  </section>

  {p?.messages?.length>0&&<section className="gr-msgs"><h4>Messages to copy <button type="button" className="text-button" onClick={()=>setLang(lang==='en'?'hi':'en')}>{lang==='en'?'हिन्दी':'English'}</button></h4>{msg&&<p className="hint" role="status">{msg}</p>}
   {p.messages.map(m=>{const f=fillMessage(m,lang,values);return <div key={m.id} className="gr-msg"><b>{m.title}</b><p>{f.text}</p>{f.missing.length>0&&<small className="hint">Fill in when sending: {f.missing.join(', ')}</small>}<button type="button" className="button" onClick={async()=>setMsg(await copy(f.text)?'Copied.':'Select the text to copy it.')}><Copy size={14}/>Copy</button></div>;})}</section>}
  {p?.rules?.length>0&&<section><h4>Rules for the team</h4><ul className="gr-rules">{p.rules.map(r=><li key={r}>{r}</li>)}</ul></section>}
  <div className="gr-actions gr-foot"><button type="button" className="text-button" disabled={!!busy} onClick={()=>void act('arch',{action:'campaign-update',id,version:c.version,name:c.name,area:c.area,startsOn:c.starts_on,endsOn:c.ends_on,budgetInr:c.budget_inr,archived:!c.archived_at},async()=>{setNotice(c.archived_at?'Campaign restored.':'Campaign archived. Its numbers are kept.');await load();})}><Archive size={14}/>{c.archived_at?'Restore campaign':'Archive campaign'}</button></div>
 </div>;
}

function Channels({list,busy,act,reload,origin}){
 const [copied,setCopied]=useState('');
 const live=list.filter(c=>c.active);
 if(!live.length)return <p className="gr-empty">No form links yet.</p>;
 return <ul className="gr-chans">{live.map(c=>{const url=origin+c.formPath;return <li key={c.id}>
  <div><b>{c.name}</b><small>{CHANNEL_KINDS[c.kind]}</small><code>{url}</code></div>
  <div className="gr-actions">
   <button type="button" className="button" onClick={async()=>{if(await copy(url))setCopied(c.id);}}>{copied===c.id?<Check size={14}/>:<Copy size={14}/>}{copied===c.id?'Copied':'Copy link'}</button>
   <a className="button" href={url} target="_blank" rel="noopener">Open form</a>
   <button type="button" className="text-button" disabled={!!busy} title="Old prints stop working" onClick={()=>{if(window.confirm('Replace the link for '+c.name+'? Posters and QR codes already printed with the old link will stop working.'))void act('rot',{action:'channel-rotate',id:c.id},reload);}}><RefreshCw size={14}/>Replace link</button>
   <button type="button" className="text-button" disabled={!!busy} onClick={()=>{if(window.confirm('Retire '+c.name+'? Its form stops working; its counts are kept.'))void act('archch',{action:'channel-archive',id:c.id},reload);}}><X size={14}/>Retire</button>
  </div></li>;})}</ul>;
}

function Setup({home,school,busy,act,reload,setNotice}){
 const s=home.season,sug=home.suggested;
 const [f,setF]=useState(()=>({label:s?.label||sug.label,startsOn:s?.starts_on||sug.startsOn,endsOn:s?.ends_on||sug.endsOn,renewalTargetPct:s?.renewal_target_pct??'',targets:(home.targets||[]).length?home.targets.map(t=>({grade:t.grade,seats:String(t.seats_target)})):['Nursery','LKG','UKG','Grade 1'].map(grade=>({grade,seats:''}))}));
 const [chan,setChan]=useState({name:'',kind:'website'});
 const setT=(i,k,v)=>setF(x=>({...x,targets:x.targets.map((t,j)=>j===i?{...t,[k]:v}:t)}));
 const general=(home.channels||[]).filter(c=>!c.campaignId&&c.kind!=='referral');
 const origin=typeof location!=='undefined'?location.origin:'';
 return <>
  <form className="gr-form" onSubmit={e=>{e.preventDefault();void act('season',{action:'season-save',...(s?{id:s.id}:{}),label:f.label,startsOn:f.startsOn,endsOn:f.endsOn,renewalTargetPct:f.renewalTargetPct===''?null:Number(f.renewalTargetPct),targets:f.targets.filter(t=>t.grade.trim()&&t.seats!=='').map(t=>({grade:t.grade.trim(),seats:Number(t.seats)}))},async()=>{setNotice('Season saved.');await reload();});}}>
   <h3>Admission season and seats</h3>
   <div className="form-grid">
    <label className="field"><span>Season</span><input required pattern="\d{4}-\d{2}" placeholder="2027-28" value={f.label} onChange={e=>setF(x=>({...x,label:e.target.value}))}/></label>
    <label className="field"><span>Admissions open from</span><input type="date" required value={f.startsOn} onChange={e=>setF(x=>({...x,startsOn:e.target.value}))}/></label>
    <label className="field"><span>Until</span><input type="date" required value={f.endsOn} onChange={e=>setF(x=>({...x,endsOn:e.target.value}))}/></label>
    <label className="field"><span>Renewal target % (optional)</span><input type="number" min={0} max={100} value={f.renewalTargetPct} onChange={e=>setF(x=>({...x,renewalTargetPct:e.target.value}))}/></label>
   </div>
   <table className="gr-table"><thead><tr><th>Class</th><th>Seats to fill</th><th/></tr></thead><tbody>{f.targets.map((t,i)=><tr key={i}><td><input aria-label="Class" maxLength={40} value={t.grade} onChange={e=>setT(i,'grade',e.target.value)}/></td><td><input aria-label="Seats" type="number" min={0} max={2000} value={t.seats} onChange={e=>setT(i,'seats',e.target.value)}/></td><td><button type="button" className="icon" aria-label="Remove class" onClick={()=>setF(x=>({...x,targets:x.targets.filter((_,j)=>j!==i)}))}><X size={14}/></button></td></tr>)}</tbody></table>
   <div className="gr-actions"><button type="button" className="text-button" onClick={()=>setF(x=>({...x,targets:[...x.targets,{grade:'',seats:''}]}))}><Plus size={14}/>Add a class</button><button type="submit" className="button primary" disabled={!!busy}>{s?'Save season':'Start the season'}</button></div>
  </form>
  {s&&<section><h3>School-wide form links</h3><p className="hint">For the website, the walk-in desk, the phone line or anything not tied to one campaign.</p>
   <Channels list={general} busy={busy} act={act} reload={reload} origin={origin}/>
   <form className="gr-inline" onSubmit={e=>{e.preventDefault();void act('chan',{action:'channel-add',name:chan.name,kind:chan.kind},async()=>{setChan({name:'',kind:chan.kind});await reload();});}}>
    <input required maxLength={80} placeholder="e.g. School website" value={chan.name} onChange={e=>setChan(x=>({...x,name:e.target.value}))} aria-label="Link name"/>
    <select value={chan.kind} onChange={e=>setChan(x=>({...x,kind:e.target.value}))} aria-label="Kind">{Object.entries(CHANNEL_KINDS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
    <button type="submit" className="button" disabled={!!busy||!chan.name.trim()}><Link2 size={14}/>Add link</button></form></section>}
  {home.me?.isSuperAdmin&&<section className="gr-sa"><h3>Add-on</h3><p className="hint">Switching off hides Growth 360° from this school’s team, counsellor and teachers and closes its forms. Nothing is deleted.</p>
   <button type="button" className="button" disabled={!!busy} onClick={()=>{if(window.confirm('Switch School Growth 360° off for '+school+'?'))void act('addon',{action:'addon',enabled:false},reload);}}>Switch off for {school}</button></section>}
 </>;
}

// The admissions counsellor's own app: Growth 360° only, for their school (or a choice when they have several).
export function CounsellorApp({me}){
 const schools=me.schools||[],[school,setSchool]=useState(schools[0]||'');
 async function signOut(){try{await browserClient()?.auth.signOut();}catch{}location.href='/school-success';}
 return <div className="gr-app">
  <div className="ta-top"><div className="ta-brand"><i>S</i>School Success</div><button type="button" className="icon" aria-label="Sign out" title="Sign out" onClick={()=>void signOut()}><LogOut size={18}/></button></div>
  <div className="ta-hello"><small>Admissions counsellor · {me.name}</small><h1>Admissions</h1></div>
  {schools.length>1&&<label className="field"><span>School</span><select value={school} onChange={e=>setSchool(e.target.value)}>{schools.map(s=><option key={s}>{s}</option>)}</select></label>}
  {schools.length?<Growth school={school} compact/>:<section className="card"><p>No school is assigned to your sign-in yet. Ask School Success.</p></section>}
 </div>;
}
