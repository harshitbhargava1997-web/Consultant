'use client';
// School Growth 360°, stage 2 screens (8 December 2026): the Families tab (Renewals: will current students return
// next season; Referring families: personal form links and the two thank-yous) and the Report tab (the month's numbers,
// Google review counts, PDF, WhatsApp share, Copy text). Counts only in the report; names stay on the school's screens.
// Renewals are hidden from admissions counsellors (server refuses them too). Server: /api/school-success/growth.
import {useEffect,useState} from 'react';
import {Plus,ArrowLeft,Copy,Check,Share2,FileDown,UserPlus,Star,ListChecks} from 'lucide-react';
import {RENEWAL_STATUSES,RENEWAL_LABELS,RENEWAL_FLAGS,EXIT_REASONS,REFERRER_KINDS} from '@/lib/school-success/growth';
import {fillMessage,playbook} from '@/lib/school-success/growth-playbooks';
import {reportText} from '@/lib/school-success/growth-report';

const day=d=>d?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}):'';
const inr=n=>n==null?'–':'₹'+Number(n).toLocaleString('en-IN');

async function copy(text){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}

// ------------------------------------------------------------------------------------------------ Families tab
export function Families({home,school,busy,act,setNotice}){
 const counsellor=Boolean(home.me?.counsellor);
 const [part,setPart]=useState(counsellor?'referrals':'renewals');
 return <>
  {!counsellor&&<div className="gr-seg" role="tablist">{[['renewals','Renewals'],['referrals','Referring families']].map(([k,l])=><button key={k} type="button" role="tab" aria-selected={part===k} className={part===k?'on':''} onClick={()=>setPart(k)}>{l}</button>)}</div>}
  {part==='renewals'&&!counsellor?<Renewals home={home} school={school} busy={busy} act={act} setNotice={setNotice}/>:<Referrals home={home} school={school} busy={busy} act={act} setNotice={setNotice}/>}
 </>;
}

function Renewals({home,school,busy,act,setNotice}){
 const [d,setD]=useState(null),[cls,setCls]=useState(''),[status,setStatus]=useState(''),[open,setOpen]=useState(null),[adding,setAdding]=useState(false);
 async function load(){const r=await act('ren',{action:'renewals'},null,true);if(r)setD(r);}
 useEffect(()=>{void load();},[school]);
 if(!d)return <p role="status">Opening renewals…</p>;
 const classes=[...new Set(d.renewals.map(r=>r.classLabel))];
 const rows=d.renewals.filter(r=>(!cls||r.classLabel===cls)&&(!status||r.status===status));
 const s=d.summary,row=d.renewals.find(r=>r.id===open);
 if(adding)return <RenewalAdd busy={busy} act={act} onBack={()=>setAdding(false)} onDone={async r=>{setAdding(false);setNotice(r.added+' added'+(r.skipped?', '+r.skipped+' already listed':'')+'.');await load();}}/>;
 if(row)return <RenewalDetail r={row} home={home} school={school} busy={busy} act={act} onBack={()=>setOpen(null)} onSaved={async()=>{setOpen(null);setNotice('Saved.');await load();}}/>;
 return <>
  <div className="gr-stats">
   <div><b>{s.byStatus.confirmed}<small>/ {s.total}</small></b><span>Confirmed{s.confirmedPct!=null?' · '+s.confirmedPct+'%':''}{d.targetPct!=null?' (target '+d.targetPct+'%)':''}</span></div>
   <div><b>{s.byStatus.undecided}</b><span>Undecided</span></div><div><b>{s.byStatus.leaving}</b><span>Leaving</span></div><div><b>{s.byStatus.unknown}</b><span>Not asked yet</span></div></div>
  <div className="gr-row"><h3>Current students</h3>
   <button type="button" className="button" disabled={!!busy} onClick={()=>void act('roster',{action:'renewal-roster'},async r=>{setNotice(r.added?r.added+' students added from the School Success student list'+(r.skipped?' ('+r.skipped+' already listed)':'')+'.':'Everyone on the student list is already here.');await load();})}><ListChecks size={16}/>Add from student list</button>
   <button type="button" className="button primary" onClick={()=>setAdding(true)}><Plus size={16}/>Add students</button></div>
  <p className="hint">Mark every student confirmed, undecided or leaving. If unsure, undecided. Only the school’s team sees names; reports show counts.</p>
  {d.renewals.length>0&&<div className="gr-filters">
   <label className="field"><span>Class</span><select value={cls} onChange={e=>setCls(e.target.value)}><option value="">All classes</option>{classes.map(c=><option key={c} value={c}>{c} ({s.byClass[c]?.total||0})</option>)}</select></label>
   <label className="field"><span>Status</span><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All</option>{RENEWAL_STATUSES.map(k=><option key={k} value={k}>{RENEWAL_LABELS[k]} ({s.byStatus[k]})</option>)}</select></label></div>}
  {!rows.length?<p className="gr-empty">{d.renewals.length?'No students for these filters.':'No students yet. Add them from the School Success student list, or type them in.'}</p>
  :<ul className="gr-list">{rows.map(r=><li key={r.id}><button type="button" className="gr-item" onClick={()=>setOpen(r.id)}>
   <span className="gr-item-main"><b>{r.student}</b><small>{r.classLabel}{r.parentName?' · '+r.parentName:''}{r.flags.length?' · '+r.flags.map(f=>RENEWAL_FLAGS[f]).join(', '):''}</small></span>
   <span className={'gr-stage ren-'+r.status}>{RENEWAL_LABELS[r.status]}</span>{r.meetingOn&&<small className="gr-due">Met {day(r.meetingOn)}</small>}</button></li>)}</ul>}
 </>;
}

// Paste or type students: one per line, "Name, Class" or "Name, Class, Parent".
function RenewalAdd({busy,act,onBack,onDone}){
 const [text,setText]=useState(''),[cls,setCls]=useState('');
 const rows=text.split('\n').map(l=>l.split(/\t|,/).map(x=>x.trim())).filter(p=>p[0]).map(p=>({student:p[0],classLabel:p[1]||cls.trim(),parentName:p[2]||null}));
 const bad=rows.filter(r=>!r.classLabel).length;
 return <form className="gr-form" onSubmit={e=>{e.preventDefault();if(rows.length&&!bad)void act('renadd',{action:'renewal-add',students:rows},onDone);}}>
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={onBack}><ArrowLeft size={18}/></button><h3>Add students</h3></div>
  <label className="field"><span>Class (used when a line has none)</span><input maxLength={40} placeholder="e.g. Grade 1 A" value={cls} onChange={e=>setCls(e.target.value)}/></label>
  <label className="field"><span>Students, one per line: Name, Class, Parent (class and parent optional)</span><textarea rows={8} value={text} placeholder={'Aarav Sharma\nDiya Verma, Grade 1 B, Sunita Verma'} onChange={e=>setText(e.target.value)}/></label>
  <p className="hint">{rows.length} student{rows.length===1?'':'s'}{bad?' · '+bad+' without a class':''}. Students already listed in the same class are skipped.</p>
  <div className="gr-actions"><button type="button" className="button" onClick={onBack}>Cancel</button><button type="submit" className="button primary" disabled={!!busy||!rows.length||bad>0||rows.length>300}>Add {rows.length||''}</button></div>
 </form>;
}

function RenewalDetail({r,home,school,busy,act,onBack,onSaved}){
 const [f,setF]=useState({status:r.status,flags:r.flags,meetingOn:r.meetingOn||'',exitReason:r.exitReason||'',note:r.note||''}),[lang,setLang]=useState('en'),[msg,setMsg]=useState('');
 const pb=playbook('renewal_meetings'),values={school,child:r.student.split(' ')[0],parent:r.parentName||'',season:home.season?.label||''};
 return <form className="gr-detail" onSubmit={e=>{e.preventDefault();void act('renup',{action:'renewal-update',id:r.id,version:r.version,status:f.status,flags:f.flags,meetingOn:f.meetingOn||null,exitReason:f.status==='leaving'?f.exitReason||null:null,note:f.note.trim()||null},onSaved);}}>
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={onBack}><ArrowLeft size={18}/></button><h3>{r.student}</h3><span className={'gr-stage ren-'+r.status}>{RENEWAL_LABELS[r.status]}</span></div>
  <p className="gr-meta">{r.classLabel}{r.parentName?' · '+r.parentName:''}</p>
  <div className="gr-update">
   <fieldset className="gr-interest"><legend>Next season</legend>{RENEWAL_STATUSES.map(k=><label key={k} className={f.status===k?'on':''}><input type="radio" name="status" checked={f.status===k} onChange={()=>setF(x=>({...x,status:k}))}/>{RENEWAL_LABELS[k]}</label>)}</fieldset>
   {f.status==='leaving'&&<label className="field"><span>Why leaving</span><select required value={f.exitReason} onChange={e=>setF(x=>({...x,exitReason:e.target.value}))}><option value="">Choose</option>{Object.entries(EXIT_REASONS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>}
   <label className="field"><span>Renewal meeting held on</span><input type="date" max={home.today} value={f.meetingOn} onChange={e=>setF(x=>({...x,meetingOn:e.target.value}))}/></label>
   <fieldset className="gr-flags gr-wide"><legend>Flags (seen only by the school’s team)</legend>{Object.entries(RENEWAL_FLAGS).map(([k,l])=><label key={k} className="gr-check"><input type="checkbox" checked={f.flags.includes(k)} onChange={e=>setF(x=>({...x,flags:e.target.checked?[...x.flags,k]:x.flags.filter(y=>y!==k)}))}/>{l}</label>)}</fieldset>
   <label className="field gr-wide"><span>Note</span><textarea rows={2} maxLength={500} value={f.note} onChange={e=>setF(x=>({...x,note:e.target.value}))}/></label>
  </div>
  <div className="gr-actions"><button type="button" className="button" onClick={onBack}>Cancel</button><button type="submit" className="button primary" disabled={!!busy||f.status==='leaving'&&!f.exitReason}>{busy==='renup'?'Saving…':'Save'}</button></div>
  {pb&&<section className="gr-msgs"><h4>Messages to copy <button type="button" className="text-button" onClick={()=>setLang(lang==='en'?'hi':'en')}>{lang==='en'?'हिन्दी':'English'}</button></h4>{msg&&<p className="hint" role="status">{msg}</p>}
   {pb.messages.map(m=>{const t=fillMessage(m,lang,values);return <div key={m.id} className="gr-msg"><b>{m.title}</b><p>{t.text}</p>{t.missing.length>0&&<small className="hint">Fill in when sending: {t.missing.join(', ')}</small>}<button type="button" className="button" onClick={async()=>setMsg(await copy(t.text)?'Copied.':'Select the text to copy it.')}><Copy size={14}/>Copy</button></div>;})}</section>}
 </form>;
}

function Referrals({home,school,busy,act,setNotice}){
 const [d,setD]=useState(null),[f,setF]=useState(null),[copied,setCopied]=useState(''),[lang,setLang]=useState('en');
 async function load(){const r=await act('refs',{action:'referrals'},null,true);if(r)setD(r);}
 useEffect(()=>{void load();},[school]);
 if(!d)return <p role="status">Opening referring families…</p>;
 const origin=typeof location!=='undefined'?location.origin:'',ask=playbook('referral_drive')?.messages.find(m=>m.id==='ask');
 if(f)return <form className="gr-form" onSubmit={e=>{e.preventDefault();void act('refadd',{action:'referral-add',name:f.name,kind:f.kind,note:f.note.trim()||undefined},async()=>{setF(null);setNotice('Added. Their personal link is ready to send.');await load();});}}>
  <div className="gr-row"><button type="button" className="ta-back" aria-label="Back" onClick={()=>setF(null)}><ArrowLeft size={18}/></button><h3>Add a referring family</h3></div>
  <p className="hint">Only families who are happy to recommend the school; leave out families with an open complaint or fee dispute. Each family gets a personal form link.</p>
  <div className="form-grid">
   <label className="field"><span>Family or person</span><input required maxLength={120} placeholder="e.g. Sunita Verma (Diya, Grade 1 B)" value={f.name} onChange={e=>setF(x=>({...x,name:e.target.value}))}/></label>
   <label className="field"><span>Who they are</span><select value={f.kind} onChange={e=>setF(x=>({...x,kind:e.target.value}))}>{Object.entries(REFERRER_KINDS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label></div>
  <label className="field"><span>Note (optional)</span><input maxLength={500} value={f.note} onChange={e=>setF(x=>({...x,note:e.target.value}))}/></label>
  <div className="gr-actions"><button type="button" className="button" onClick={()=>setF(null)}>Cancel</button><button type="submit" className="button primary" disabled={!!busy}>Add</button></div>
 </form>;
 const total=d.referrals.reduce((a,r)=>({e:a.e+r.enquiries,j:a.j+r.admitted}),{e:0,j:0});
 return <>
  <div className="gr-stats"><div><b>{d.referrals.length}</b><span>Referring families</span></div><div><b>{total.e}</b><span>Friends enquired</span></div><div><b>{total.j}</b><span>Friends joined</span></div></div>
  <div className="gr-row"><h3>Referring families</h3><button type="button" className="button primary" onClick={()=>setF({name:'',kind:'current_parent',note:''})}><UserPlus size={16}/>Add a family</button></div>
  <p className="hint">Send each family their own link. Thank them when a friend enquires; give the agreed thank-you only after the friend’s child joins. Never cash per name.
   {' '}<button type="button" className="text-button" onClick={()=>setLang(lang==='en'?'hi':'en')}>Message in {lang==='en'?'हिन्दी':'English'}</button></p>
  {!d.referrals.length?<p className="gr-empty">No referring families yet.</p>:<ul className="gr-chans">{d.referrals.map(r=>{const url=r.channel?.formPath?origin+r.channel.formPath:'';
   // "Neha Singh (Kabir, Grade 1 A)": the parent before the brackets, the child as the first word inside them.
   const filled=ask?fillMessage(ask,lang,{school,parent:r.name.split('(')[0].trim(),child:(r.name.match(/\(([^,)]+)/)?.[1]||'').trim(),season:home.season?.label||'',link:url}):{text:url,missing:[]},text=filled.text;
   return <li key={r.id}><div><b>{r.name}</b><small>{REFERRER_KINDS[r.kind]} · {r.enquiries} enquired · {r.admitted} joined{r.thankedAt?' · thanked '+day(r.thankedAt):''}{r.rewardedAt?' · thank-you given '+day(r.rewardedAt):''}</small>{url&&<code>{url}</code>}{filled.missing.length>0&&<small className="hint">The message has {filled.missing.map(m=>'{'+m+'}').join(', ')}: fill it in after pasting, or add the child’s name in brackets after the family’s name.</small>}</div>
    <div className="gr-actions">
     {url&&<button type="button" className="button" onClick={async()=>{if(await copy(text))setCopied(r.id);}}>{copied===r.id?<Check size={14}/>:<Copy size={14}/>}{copied===r.id?'Copied':'Copy message with link'}</button>}
     {!r.thankedAt&&r.enquiries>0&&<button type="button" className="button" disabled={!!busy} onClick={()=>void act('refmark',{action:'referral-mark',id:r.id,mark:'thanked'},async()=>{setNotice('Thank-you noted.');await load();})}>Thanked</button>}
     {!r.rewardedAt&&r.admitted>0&&<button type="button" className="button" disabled={!!busy} onClick={()=>void act('refmark',{action:'referral-mark',id:r.id,mark:'rewarded'},async()=>{setNotice('Thank-you given, noted.');await load();})}>Thank-you given</button>}
    </div></li>;})}</ul>}
 </>;
}

// ------------------------------------------------------------------------------------------------ Report tab
const thisMonth=today=>today.slice(0,7);
const prevMonth=m=>{const [y,n]=m.split('-').map(Number);return n===1?(y-1)+'-12':y+'-'+String(n-1).padStart(2,'0');};
export function Report({home,school,busy,act,setNotice}){
 const [month,setMonth]=useState(thisMonth(home.today)),[d,setD]=useState(null),[rev,setRev]=useState({recordedOn:home.today,reviewCount:'',rating:''}),[msg,setMsg]=useState(''),[pdf,setPdf]=useState(null);
 async function load(m=month){setD(null);setPdf(null);const r=await act('report',{action:'report',month:m},null,true);if(r)setD(r);}
 useEffect(()=>{void load(month);},[school,month]);
 useEffect(()=>{if(!d)return;let live=true;import('@/lib/school-success/growth-report-pdf').then(({createGrowthReportPdf})=>{if(live)setPdf(createGrowthReportPdf(d.report));}).catch(()=>{});return()=>{live=false;};},[d]);
 const months=[];for(let m=thisMonth(home.today),i=0;i<12;i++,m=prevMonth(m))months.push(m);
 const file=pdf?new File([pdf.blob],pdf.name,{type:'application/pdf'}):null;
 function download(){if(!pdf)return;const a=document.createElement('a');a.href=URL.createObjectURL(pdf.blob);a.download=pdf.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
 async function share(){
  const text=reportText(d.report);
  if(file&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],text});setMsg('Shared.');}catch{setMsg('Not shared.');}return;}
  download();setMsg(await copy(text)?'The PDF is downloaded and the message is copied: open WhatsApp, paste the message and attach the PDF.':'The PDF is downloaded. Use Copy text for the message.');
 }
 const r=d?.report;
 return <>
  <div className="gr-row"><h3>Monthly report</h3><label className="field gr-month"><select aria-label="Month" value={month} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{new Date(m+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})}</option>)}</select></label></div>
  {!r?<p role="status">Working out the numbers…</p>:<>
   <div className="gr-actions gr-report-actions"><button type="button" className="button primary" disabled={!pdf} onClick={()=>void share()}><Share2 size={15}/>Share on WhatsApp</button><button type="button" className="button" disabled={!pdf} onClick={download}><FileDown size={15}/>Download PDF</button><button type="button" className="button" onClick={async()=>setMsg(await copy(reportText(r))?'Copied.':'Select the text to copy it.')}><Copy size={15}/>Copy text</button></div>
   {msg&&<p className="hint" role="status">{msg}</p>}
   <div className="gr-stats">
    <div><b>{r.enquiries.month}</b><span>Enquiries ({r.enquiries.season} this season)</span></div>
    <div><b>{r.enquiries.visits}</b><span>School visits</span></div>
    <div><b>{r.enquiries.admitted}</b><span>Admitted ({r.enquiries.admittedSeason} this season)</span></div>
    <div><b>{r.response.contacted?r.response.withinTarget+'/'+r.response.contacted:'–'}</b><span>Called within {r.response.targetHours} h{r.response.medianHours!=null?' · usually '+r.response.medianHours+' h':''}</span></div></div>
   {r.response.notYet>0&&<p className="hint">{r.response.notYet} of this month’s enquiries have not been called yet.</p>}
   <ReportTable title="Where enquiries came from" rows={Object.entries(r.enquiries.sources).sort((a,b)=>b[1]-a[1])} empty="No enquiries this month."/>
   {r.campaigns.length>0&&<section><h4>Campaigns this month</h4><table className="gr-table"><thead><tr><th>Campaign</th><th>Enquiries</th><th>Joined (season)</th><th>Spend</th><th>Per enquiry</th></tr></thead>
    <tbody>{r.campaigns.map(c=><tr key={c.name}><td>{c.name}<br/><small>{c.playbook}</small></td><td>{c.enquiries}</td><td>{c.admittedSeason}</td><td>{c.spend?inr(c.spend):'–'}</td><td>{inr(c.costPerEnquiry)}</td></tr>)}</tbody></table></section>}
   {r.spend.month>0&&<p className="gr-meta">Spend recorded this month {inr(r.spend.month)} · per enquiry (all enquiries) {inr(r.spend.costPerEnquiry)} · per admission {inr(r.spend.costPerAdmission)}</p>}
   {r.seats.length>0&&<section><h4>Seats · {r.seatTotals.admitted} of {r.seatTotals.target} filled</h4><table className="gr-table"><thead><tr><th>Class</th><th>Target</th><th>Admitted</th><th>Open</th></tr></thead><tbody>{r.seats.map(s=><tr key={s.grade}><td>{s.grade}</td><td>{s.target}</td><td>{s.admitted}</td><td>{s.open}</td></tr>)}</tbody></table></section>}
   <ReportTable title="Why families were lost" rows={Object.entries(r.enquiries.lostReasons).sort((a,b)=>b[1]-a[1])} empty="None lost this month."/>
   {r.renewals&&r.renewals.total>0&&<section><h4>Renewals</h4><div className="gr-totals">
    <span><b>{r.renewals.byStatus.confirmed}/{r.renewals.total}</b>confirmed{r.renewals.confirmedPct!=null?' ('+r.renewals.confirmedPct+'%)':''}{r.renewals.targetPct!=null?' · target '+r.renewals.targetPct+'%':''}</span>
    <span><b>{r.renewals.byStatus.undecided}</b>undecided</span><span><b>{r.renewals.byStatus.leaving}</b>leaving</span><span><b>{r.renewals.meetings}</b>meetings held</span></div>
    {Object.keys(r.renewals.exits).length>0&&<p className="gr-meta">Leaving because: {Object.entries(r.renewals.exits).map(([k,n])=>EXIT_REASONS[k]+' '+n).join(' · ')}</p>}</section>}
   {r.referral.referrers>0&&<section><h4>Referrals</h4><div className="gr-totals"><span><b>{r.referral.referrers}</b>referring families</span><span><b>{r.referral.enquiriesMonth}</b>enquiries this month</span><span><b>{r.referral.admittedSeason}</b>joined this season</span></div></section>}
   <section><h4><Star size={15}/>Google reviews</h4>
    <p className="gr-meta">{r.review?<>{r.review.count} reviews{r.review.rating!=null?' · rating '+r.review.rating:''} (recorded {day(r.review.recordedOn)}){r.review.added!=null?' · '+(r.review.added>=0?'+':'')+r.review.added+' since '+day(r.review.since):''}</>:'No review count recorded yet.'}</p>
    <form className="gr-inline" onSubmit={e=>{e.preventDefault();void act('rev',{action:'review-save',recordedOn:rev.recordedOn,reviewCount:Number(rev.reviewCount),rating:rev.rating===''?null:Number(rev.rating)},async()=>{setNotice('Review count saved.');setRev(x=>({...x,reviewCount:'',rating:''}));await load();});}}>
     <input type="date" aria-label="Date" max={home.today} value={rev.recordedOn} onChange={e=>setRev(x=>({...x,recordedOn:e.target.value}))}/>
     <input type="number" min={0} aria-label="Number of reviews" placeholder="Number of reviews" value={rev.reviewCount} onChange={e=>setRev(x=>({...x,reviewCount:e.target.value}))}/>
     <input type="number" min={1} max={5} step={0.1} aria-label="Rating" placeholder="Rating (1–5)" value={rev.rating} onChange={e=>setRev(x=>({...x,rating:e.target.value}))}/>
     <button type="submit" className="button" disabled={!!busy||rev.reviewCount===''}>Save</button></form>
    <p className="hint">Read the count and rating from the school’s Google profile once a week. The portal does not connect to Google.</p></section>
   {d.expired>0&&<p className="hint">Super Admin: {d.expired} enquiries are past their delete date. Removing them is a separate step agreed with the owner.</p>}
   <p className="hint">Counts only. Numbers come from what the team recorded in Growth 360°; anything not recorded shows “–”.</p>
  </>}
 </>;
}
function ReportTable({title,rows,empty}){
 return <section><h4>{title}</h4>{!rows.length?<p className="gr-empty">{empty}</p>:<table className="gr-table"><tbody>{rows.map(([k,n])=><tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody></table>}</section>;
}

