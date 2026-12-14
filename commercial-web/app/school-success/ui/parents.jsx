'use client';
// Parent connect screens (lib/school-success/parent-connect.js, owner decisions 13 December 2026).
//   TeacherParents: teacher More → Parents. Their classes, each child with saved parents (Call / WhatsApp open the
//                   teacher's phone), a short log after every contact, follow-ups and their own log.
//   LeaderParents:  principal, coordinator and school management More → Parent connect. Every teacher's contacts with
//                   families in the chosen dates, open follow-ups, private notes included.
import {useEffect,useState} from 'react';
import {ArrowLeft,Phone,MessageCircle,Plus,RefreshCw,ChevronDown,ChevronUp,Check,X,UserPlus,Lock,Pencil} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {RELATIONS,KINDS,OUTCOMES,TOPICS,NOTE_MAX,telLink,whatsappLink,normaliseMobile,childKey} from '@/lib/school-success/parent-connect';
import {scoreRange} from '@/lib/school-success/scorecard';

const label=(list,v,hi)=>{const r=list.find(x=>x[0]===v);return r?(hi?r[2]:r[1]):v;};
const outcomeLabel=(kind,v,hi)=>label(OUTCOMES[kind]||[],v,hi);
const short=(d,hi)=>d?new Date(d+'T00:00:00Z').toLocaleDateString(hi?'hi-IN':'en-IN',{day:'numeric',month:'short',timeZone:'UTC'}):'';
const masked=m=>m?m.slice(0,2)+'••••••'+m.slice(-2):'';

function LogSheet({t,hi,child,contact,kind:startKind,dialled,today,save,onClose}){
 const [f,setF]=useState({kind:startKind||'call',outcome:'',topic:'',note:'',happenedOn:today,followUpOn:'',private:false});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=change=>setF(x=>({...x,...change}));
 const outcomes=OUTCOMES[f.kind]||[];
 useEffect(()=>{if(outcomes.length===1)set({outcome:outcomes[0][0]});else if(!outcomes.some(o=>o[0]===f.outcome))set({outcome:''});},[f.kind]);
 async function submit(){
  if(!f.outcome){setError(t('Choose how it went.','चुनें कि कैसा रहा।'));return;}
  setBusy(true);setError('');
  try{await save({classLabel:child.classLabel,...(child.studentId?{studentId:child.studentId}:{}),studentLabel:child.studentLabel,kind:f.kind,outcome:f.outcome,
   ...(f.topic?{topic:f.topic}:{}),...(f.note.trim()?{note:f.note.trim()}:{}),private:f.private,...(contact?{contactId:contact.id}:{}),dialled:Boolean(dialled),
   happenedOn:f.happenedOn,...(f.followUpOn?{followUpOn:f.followUpOn}:{})});onClose(true);}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const chips=(list,value,pick)=><div className="pc-chips">{list.map(([v,en,h])=><button type="button" key={v} aria-pressed={value===v} className={'ta-chip'+(value===v?' on':'')} onClick={()=>pick(v)}>{hi?h:en}</button>)}</div>;
 return <><div className="ta-sheet-bg" onClick={()=>onClose(false)}/><div className="ta-sheet pc-sheet" role="dialog" aria-modal="true" aria-label={t('How did it go?','कैसा रहा?')}>
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label={t('Close','बंद करें')} onClick={()=>onClose(false)}><X size={18}/></button>
  <h2 className="ta-more-title">{t('How did it go?','कैसा रहा?')}</h2>
  <p className="pc-who">{child.studentLabel} · {child.classLabel}{contact?' · '+contact.name+' ('+label(RELATIONS,contact.relation,hi)+')':''}</p>
  <span className="pc-q">{t('What was it?','क्या था?')}</span>{chips(KINDS,f.kind,v=>set({kind:v}))}
  <span className="pc-q">{t('Result','नतीजा')}</span>{chips(outcomes,f.outcome,v=>set({outcome:v}))}
  <span className="pc-q">{t('About (optional)','विषय (वैकल्पिक)')}</span>{chips(TOPICS,f.topic,v=>set({topic:f.topic===v?'':v}))}
  <label className="pc-field"><span>{t('One line (optional)','एक पंक्ति (वैकल्पिक)')}</span><textarea rows={2} maxLength={NOTE_MAX} value={f.note} onChange={e=>set({note:e.target.value})} placeholder={t('What was discussed. No phone numbers here.','क्या बात हुई। यहाँ फ़ोन नंबर न लिखें।')}/><small>{f.note.length}/{NOTE_MAX}</small></label>
  <div className="pc-row2">
   <label className="pc-field"><span>{t('Date','तारीख़')}</span><input type="date" max={today} value={f.happenedOn} onChange={e=>set({happenedOn:e.target.value})}/></label>
   <label className="pc-field"><span>{t('Follow up on (optional)','फ़ॉलो-अप (वैकल्पिक)')}</span><input type="date" min={today} value={f.followUpOn} onChange={e=>set({followUpOn:e.target.value})}/></label>
  </div>
  <label className="pc-check"><input type="checkbox" checked={f.private} onChange={e=>set({private:e.target.checked})}/><span>{t('Private: only school leaders can read the note','निजी: नोट केवल विद्यालय प्रमुख पढ़ सकते हैं')}</span></label>
  {error&&<div className="alert error" role="alert">{error}</div>}
  <button type="button" className="button primary pc-save" disabled={busy} onClick={()=>void submit()}>{busy?t('Saving…','सहेजा जा रहा है…'):t('Save','सहेजें')}</button>
 </div></>;
}

// initial: a saved parent being corrected (People, 14 December 2026); the old entry is archived, never overwritten.
function AddParent({t,hi,child,save,onDone,initial}){
 const [f,setF]=useState(initial?{parentName:initial.name,relation:initial.relation,mobile:initial.mobile,primary:Boolean(initial.primary)}:{parentName:'',relation:'mother',mobile:'',primary:!child.parents.length}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(){
  if(!f.parentName.trim()){setError(t('Write the parent’s name.','अभिभावक का नाम लिखें।'));return;}
  if(!normaliseMobile(f.mobile)){setError(t('Enter a 10-digit mobile number.','10 अंकों का मोबाइल नंबर लिखें।'));return;}
  setBusy(true);setError('');
  try{await save({classLabel:child.classLabel,...(child.studentId?{studentId:child.studentId}:{}),studentLabel:child.studentLabel,...f});onDone(true);}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <div className="pc-add">
  <label className="pc-field"><span>{t('Parent’s name','अभिभावक का नाम')}</span><input value={f.parentName} maxLength={80} onChange={e=>setF({...f,parentName:e.target.value})}/></label>
  <div className="pc-chips">{RELATIONS.map(([v,en,h])=><button type="button" key={v} aria-pressed={f.relation===v} className={'ta-chip'+(f.relation===v?' on':'')} onClick={()=>setF({...f,relation:v})}>{hi?h:en}</button>)}</div>
  <label className="pc-field"><span>{t('Mobile number','मोबाइल नंबर')}</span><input type="tel" inputMode="numeric" autoComplete="off" maxLength={16} placeholder="98765 43210" value={f.mobile} onChange={e=>setF({...f,mobile:e.target.value})}/></label>
  <label className="pc-check"><input type="checkbox" checked={f.primary} onChange={e=>setF({...f,primary:e.target.checked})}/><span>{t('Main contact','मुख्य संपर्क')}</span></label>
  {error&&<div className="alert error" role="alert">{error}</div>}
  <div className="pc-actions"><button type="button" className="button primary" disabled={busy} onClick={()=>void submit()}>{busy?t('Saving…','सहेजा जा रहा है…'):initial?t('Save changes','बदलाव सहेजें'):t('Save parent','अभिभावक सहेजें')}</button><button type="button" className="button" onClick={()=>onDone(false)}>{t('Cancel','रद्द करें')}</button></div>
 </div>;
}

function ChildCard({t,hi,row,classLabel,open,onToggle,onLog,api,reload}){
 const [adding,setAdding]=useState(false),[editing,setEditing]=useState(''),[renaming,setRenaming]=useState(false),[newName,setNewName]=useState(row.studentLabel),[nameError,setNameError]=useState(''),[nameBusy,setNameBusy]=useState(false);
 const child={...row,classLabel};
 // A listed child's first name, fixed by the class teacher (People, 14 December 2026). The office sees who changed it.
 async function rename(){
  const n=newName.trim();if(!n||n===row.studentLabel){setRenaming(false);return;}
  setNameBusy(true);setNameError('');
  try{await api({action:'rename-student',classLabel,studentId:row.studentId,name:n});setRenaming(false);reload();}
  catch(e){setNameError(e.message);}finally{setNameBusy(false);}
 }
 const last=row.last?t('Last: ','पिछला: ')+short(row.last.on,hi)+' · '+label(KINDS,row.last.kind,hi)+' · '+outcomeLabel(row.last.kind,row.last.outcome,hi):t('Not contacted yet','अभी तक संपर्क नहीं');
 async function remove(p){if(!window.confirm(t('Remove '+p.name+'’s number? Past logs stay.',p.name+' का नंबर हटाएँ? पुराने रिकॉर्ड रहेंगे।')))return;try{await api({action:'archive-contact',id:p.id});reload();}catch(e){alert(e.message);}}
 return <li className={'pc-child'+(row.last?'':' never')}>
  <button type="button" className="pc-child-head" aria-expanded={open} onClick={onToggle}>
   <span className="ta-avatar pc-av">{row.studentLabel.slice(0,1).toUpperCase()}</span>
   <span className="pc-child-name"><b>{row.studentLabel}</b>{row.roll&&<small>{t('Roll','रोल')} {row.roll}</small>}<small className={row.last?'':'pc-never'}>{last}</small></span>
   <span className="pc-count">{row.parents.length?row.parents.length+' '+t(row.parents.length===1?'parent':'parents','अभिभावक'):''}</span>{open?<ChevronUp size={18}/>:<ChevronDown size={18}/>}
  </button>
  {open&&<div className="pc-child-body">
   {row.studentId&&(renaming?<div className="pc-add pc-rename">
    <label className="pc-field"><span>{t('Child’s first name','बच्चे का पहला नाम')}</span><input value={newName} maxLength={40} onChange={e=>setNewName(e.target.value)}/></label>
    <p className="ta-note">{t('Your class only. The office sees who changed it.','केवल आपकी कक्षा। ऑफ़िस देख सकता है कि किसने बदला।')}</p>
    {nameError&&<div className="alert error" role="alert">{nameError}</div>}
    <div className="pc-actions"><button type="button" className="button primary" disabled={nameBusy} onClick={()=>void rename()}>{nameBusy?t('Saving…','सहेजा जा रहा है…'):t('Save name','नाम सहेजें')}</button><button type="button" className="button" onClick={()=>{setRenaming(false);setNewName(row.studentLabel);setNameError('');}}>{t('Cancel','रद्द करें')}</button></div>
   </div>:<button type="button" className="text-button pc-fix" onClick={()=>setRenaming(true)}><Pencil size={14}/>{t('Fix the name','नाम ठीक करें')}</button>)}
   {row.parents.map(p=>editing===p.id?<AddParent key={p.id} t={t} hi={hi} child={child} initial={p}
     save={b=>api({action:'replace-contact',id:p.id,parentName:b.parentName,relation:b.relation,mobile:b.mobile,primary:b.primary})} onDone={saved=>{setEditing('');if(saved)reload();}}/>:<div className="pc-parent" key={p.id}>
    <span className="pc-parent-name"><b>{p.name}</b><small>{label(RELATIONS,p.relation,hi)}{p.primary?' · '+t('main contact','मुख्य संपर्क'):''} · {masked(p.mobile)}</small></span>
    <a className="button primary pc-call" href={telLink(p.mobile)} onClick={()=>onLog(child,p,'call',true)}><Phone size={16}/>{t('Call','कॉल')}</a>
    <a className="button pc-wa" href={whatsappLink(p.mobile)} target="_blank" rel="noopener noreferrer" onClick={()=>onLog(child,p,'whatsapp',true)}><MessageCircle size={16}/>WhatsApp</a>
    <button type="button" className="icon pc-x" aria-label={t('Edit','बदलें')} onClick={()=>setEditing(p.id)}><Pencil size={16}/></button>
    <button type="button" className="icon pc-x" aria-label={t('Remove number','नंबर हटाएँ')} onClick={()=>void remove(p)}><X size={16}/></button>
   </div>)}
   {!row.parents.length&&!adding&&<p className="ta-note">{t('No number saved. Add a parent to call from here, or log a call made from your own phone.','कोई नंबर नहीं। यहाँ से कॉल करने के लिए अभिभावक जोड़ें, या अपने फ़ोन से की गई कॉल दर्ज करें।')}</p>}
   {adding?<AddParent t={t} hi={hi} child={child} save={body=>api({action:'add-contact',...body})} onDone={saved=>{setAdding(false);if(saved)reload();}}/>
    :<div className="pc-actions"><button type="button" className="button" onClick={()=>setAdding(true)}><UserPlus size={16}/>{t('Add parent','अभिभावक जोड़ें')}</button>
     <button type="button" className="button" onClick={()=>onLog(child,null,'call',false)}><Plus size={16}/>{t('Log a contact','संपर्क दर्ज करें')}</button></div>}
  </div>}
 </li>;
}

function MyLog({t,hi,home,api,reload}){
 async function done(id){try{await api({action:'follow-up-done',id});reload();}catch(e){alert(e.message);}}
 async function remove(id){if(!window.confirm(t('Remove this entry? It is kept in the records but no longer shown.','यह प्रविष्टि हटाएँ? यह रिकॉर्ड में रहेगी पर दिखेगी नहीं।')))return;try{await api({action:'archive-log',id});reload();}catch(e){alert(e.message);}}
 const line=l=><><b>{l.studentLabel}</b> · {l.classLabel}<small>{short(l.happenedOn,hi)} · {label(KINDS,l.kind,hi)} · {outcomeLabel(l.kind,l.outcome,hi)}{l.topic?' · '+label(TOPICS,l.topic,hi):''}{l.private?' · '+t('private','निजी'):''}</small>{l.note&&<p>{l.note}</p>}</>;
 return <>
  <section className="ta-card"><h3 className="pc-h">{t('Follow-ups','फ़ॉलो-अप')}</h3>
   {!home.followUps.length?<p className="ta-note">{t('No follow-ups open.','कोई फ़ॉलो-अप बाकी नहीं।')}</p>:<ul className="pc-list">{home.followUps.map(l=><li key={l.id} className={l.due?'due':''}>
    <div>{line(l)}<small className="pc-due">{l.due?t('Due ','देय ')+short(l.followUpOn,hi):t('On ','को ')+short(l.followUpOn,hi)}</small></div>
    <button type="button" className="button" onClick={()=>void done(l.id)}><Check size={16}/>{t('Done','हो गया')}</button></li>)}</ul>}
  </section>
  <section className="ta-card"><h3 className="pc-h">{t('My contacts (last 100 days)','मेरे संपर्क (पिछले 100 दिन)')}</h3>
   {!home.mine.length?<p className="ta-note">{t('Nothing logged yet.','अभी कुछ दर्ज नहीं।')}</p>:<ul className="pc-list">{home.mine.map(l=><li key={l.id}><div>{line(l)}</div>
    <button type="button" className="icon" aria-label={t('Remove','हटाएँ')} onClick={()=>void remove(l.id)}><X size={16}/></button></li>)}</ul>}
  </section>
 </>;
}

export function TeacherParents({api,language='en',onBack}){
 const hi=language==='hi',t=(en,h)=>hi?h:en;
 const [home,setHome]=useState(null),[error,setError]=useState(''),[cls,setCls]=useState(''),[view,setView]=useState('class'),[open,setOpen]=useState(''),[sheet,setSheet]=useState(null),[typed,setTyped]=useState([]),[name,setName]=useState('');
 const load=c=>{setError('');api({action:'home',...(c?{classLabel:c}:{})}).then(h=>{setHome(h);setCls(h.classLabel);}).catch(e=>setError(e.message));};
 useEffect(()=>load(''),[]);
 const reload=()=>load(cls);
 const head=<div className="ta-title">{onBack&&<button type="button" className="ta-back" aria-label={t('Back','वापस')} onClick={onBack}><ArrowLeft size={18}/></button>}<h2>{t('Parents','अभिभावक')}</h2></div>;
 if(error&&!home)return <div className="pc">{head}<div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={reload}><RefreshCw size={14}/>{t('Try again','फिर से कोशिश करें')}</button></div></div>;
 if(!home)return <div className="pc">{head}<div className="ts-skeleton" aria-busy="true"><span/><span/></div></div>;
 const due=home.followUps.filter(f=>f.due).length;
 const extra=typed.filter(n=>!home.children.some(c=>childKey(c)===childKey({studentLabel:n}))).map(n=>({key:childKey({studentLabel:n}),studentId:null,studentLabel:n,roll:'',parents:[],last:null,count:0}));
 const rows=[...home.children,...extra],reached=home.children.filter(c=>c.last).length;
 return <div className="pc">{head}
  <div className="ta-filters" role="group"><button type="button" aria-pressed={view==='class'} className={'ta-chip'+(view==='class'?' on':'')} onClick={()=>setView('class')}>{t('My classes','मेरी कक्षाएँ')}</button>
   <button type="button" aria-pressed={view==='log'} className={'ta-chip'+(view==='log'?' on':'')} onClick={()=>setView('log')}>{t('Follow-ups and log','फ़ॉलो-अप और रिकॉर्ड')}{due>0&&<span className="ta-badge">{due}</span>}</button></div>
  {error&&<div className="alert error" role="alert">{error}</div>}
  {view==='log'?<MyLog t={t} hi={hi} home={home} api={api} reload={reload}/>:!home.classes.length?<div className="ta-card ta-empty"><p>{t('Your classes come from your lesson plans. Plan a lesson and your classes will show here.','आपकी कक्षाएँ आपकी पाठ योजनाओं से आती हैं। पाठ योजना बनाइए, कक्षाएँ यहाँ दिखेंगी।')}</p></div>:<>
   <div className="ta-filters pc-classes" role="group" aria-label={t('Class','कक्षा')}>{home.classes.map(c=><button type="button" key={c} aria-pressed={cls===c} className={'ta-chip'+(cls===c?' on':'')} onClick={()=>{setOpen('');setTyped([]);load(c);}}>{c}</button>)}</div>
   <p className="pc-sum">{home.listed?t(`${reached} of ${home.children.length} families contacted this year`,`${home.children.length} में से ${reached} परिवारों से इस वर्ष संपर्क`):t('This class has no student list yet. Type a child’s first name to add parents or log a contact.','इस कक्षा की छात्र सूची अभी नहीं है। अभिभावक जोड़ने या संपर्क दर्ज करने के लिए बच्चे का पहला नाम लिखें।')}</p>
   {!home.listed&&<div className="pc-typed"><input value={name} maxLength={40} placeholder={t('Child’s first name','बच्चे का पहला नाम')} onChange={e=>setName(e.target.value)}/>
    <button type="button" className="button" disabled={!name.trim()} onClick={()=>{const n=name.trim().split(/\s+/)[0];setTyped(x=>[...x,n]);setOpen(childKey({studentLabel:n}));setName('');}}><Plus size={16}/>{t('Add','जोड़ें')}</button></div>}
   <ul className="pc-children">{rows.map(r=><ChildCard key={r.key} t={t} hi={hi} row={r} classLabel={cls} open={open===r.key} onToggle={()=>setOpen(o=>o===r.key?'':r.key)} api={api} reload={reload}
    onLog={(child,contact,kind,dialled)=>setTimeout(()=>setSheet({child,contact,kind,dialled}),dialled?600:0)}/>)}</ul>
  </>}
  {sheet&&<LogSheet t={t} hi={hi} {...sheet} today={home.today} save={body=>api({action:'log',...body})} onClose={saved=>{setSheet(null);if(saved)reload();}}/>}
 </div>;
}

const RANGES=[['last30','Last 30 days'],['month','This month'],['lastMonth','Last month']];
async function leaderCall(body){
 const r=await successFetch('/api/school-success/parents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load parent connect. Please try again.');return d;
}
export function LeaderParents({school,from='',to=''}){
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
 const [kind,setKind]=useState('last30'),[teacher,setTeacher]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[n,setN]=useState(0);
 // from/to: the leader app's shared dates (step 5); without them the screen keeps its own chips.
 const shared=Boolean(from&&to),range=shared?{from,to}:scoreRange(kind,today);
 useEffect(()=>{let live=true;setError('');leaderCall({action:'school',school,from:range.from,to:range.to,...(teacher?{teacher}:{})}).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[range.from,range.to,teacher,n]);
 const line=l=><><b>{l.studentLabel}</b> · {l.classLabel} · {l.teacher}<small>{short(l.happenedOn)} · {label(KINDS,l.kind)} · {outcomeLabel(l.kind,l.outcome)}{l.topic?' · '+label(TOPICS,l.topic):''}{l.dialled?' · from the portal':''}</small>{l.note&&<p>{l.private&&<Lock size={12} aria-label="Private"/>} {l.note}</p>}</>;
 return <div className="pc pc-leader">
  {!shared&&<div className="ta-filters" role="group" aria-label="Dates">{RANGES.map(([k,l])=><button type="button" key={k} aria-pressed={kind===k} className={'ta-chip'+(kind===k?' on':'')} onClick={()=>setKind(k)}>{l}</button>)}<small className="pc-dates">{short(range.from)} – {short(range.to)}</small></div>}
  {error&&<div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>setN(x=>x+1)}><RefreshCw size={14}/>Try again</button></div>}
  {!data&&!error&&<div className="ts-skeleton" aria-busy="true"><span/><span/></div>}
  {data&&<>
   <section className="ta-card"><h3 className="pc-h">Teachers</h3>
    {!data.summary.length?<p className="ta-note">No contacts with families logged in these dates.</p>:<div className="table-scroll"><table className="sc-table pc-table"><thead><tr><th>Teacher</th><th className="n">Contacts</th><th className="n">Calls</th><th className="n">Spoke</th><th className="n">WhatsApp</th><th className="n">Families</th><th className="n">Open follow-ups</th></tr></thead>
     <tbody>{data.summary.map(r=><tr key={r.teacher} className={teacher===r.teacher?'on':''} onClick={()=>setTeacher(x=>x===r.teacher?'':r.teacher)}><td><button type="button" className="text-button">{r.teacher}</button></td><td className="n">{r.total}</td><td className="n">{r.calls}</td><td className="n">{r.spoke}</td><td className="n">{r.whatsapp}</td><td className="n">{r.families}</td><td className="n">{r.open}</td></tr>)}</tbody></table></div>}
    {teacher&&<p className="ta-note">Showing {teacher} only. <button type="button" className="text-button" onClick={()=>setTeacher('')}>Show everyone</button></p>}
   </section>
   <section className="ta-card"><h3 className="pc-h">Open follow-ups</h3>
    {!data.followUps.length?<p className="ta-note">None open.</p>:<ul className="pc-list">{data.followUps.map(l=><li key={l.id} className={l.due?'due':''}><div>{line(l)}<small className="pc-due">{l.due?'Due ':'On '}{short(l.followUpOn)}</small></div></li>)}</ul>}
   </section>
   <section className="ta-card"><h3 className="pc-h">Contacts with families</h3>
    {!data.logs.length?<p className="ta-note">Nothing logged in these dates.</p>:<ul className="pc-list">{data.logs.slice(0,300).map(l=><li key={l.id}><div>{line(l)}</div></li>)}</ul>}
    {data.logs.length>300&&<p className="ta-note">Showing the latest 300 of {data.logs.length}. Choose a teacher or shorter dates to see the rest.</p>}
   </section>
  </>}
 </div>;
}
