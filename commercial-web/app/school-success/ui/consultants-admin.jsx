'use client';
// User management → Consultants (owner decision, 30 November 2026), Super Admin only. Every consultant with the
// schools Super Admin allocated and the schools they added or imported themselves; allocate schools, remove a
// consultant's own school, switch "Can add new schools" or access on and off. Saved through the existing module
// access endpoint, which keeps an audit record of every change. Removing a school only removes access: the school,
// its teachers and their evidence stay.
import {useEffect,useMemo,useState} from 'react';
import {Pencil,Plus,X} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';

async function api(path,body){
 const r=await successFetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined),v=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(v.error||'Could not load consultants.');return v;
}
const day=at=>{const d=String(at||'').slice(0,10);return d?new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}):'';};
const Chip=({kind,children,onRemove,label})=><span className={'ca-chip '+kind}>{children}{onRemove&&<button type="button" aria-label={label} onClick={onRemove}><X size={11}/></button>}</span>;

function Editor({data,grant,onClose,onSaved}){
 const isNew=!grant;
 const [userId,setUser]=useState(grant?.userId||''),[enabled,setEnabled]=useState(grant?grant.enabled:true),[schools,setSchools]=useState(grant?.schools||[]);
 const [added,setAdded]=useState(grant?.added||[]),[canAdd,setCanAdd]=useState(grant?grant.canAddSchools!==false:true),[query,setQuery]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reset,setReset]=useState(null),[resetDone,setResetDone]=useState('');
 async function resetPassword(){
  setError('');setResetDone('');
  if((reset.pass||'').length<6)return setError('Use a new initial password with at least 6 characters.');
  if(reset.pass!==reset.again)return setError('The two passwords do not match.');
  setBusy(true);
  try{await api('/api/school-success/access',{action:'resetPassword',userId,password:reset.pass});setReset(null);setResetDone('New initial password set. Share it privately: they will choose their own at next sign-in.');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const taken=new Set(data.assignments.map(a=>a.userId)),people=data.users.filter(u=>!isNew||!taken.has(u.id));
 const own=new Set(added.map(a=>a.school)),shown=data.schools.filter(s=>!own.has(s)&&s.toLowerCase().includes(query.toLowerCase()));
 async function save(){
  setBusy(true);setError('');
  try{await api('/api/school-success/access',{userId,enabled,schools,role:'consultant',canAddSchools:canAdd,added});onSaved(isNew?'Consultant added.':'Consultant saved.');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const who=data.users.find(u=>u.id===userId);
 return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}><section role="dialog" aria-modal="true" aria-labelledby="ca-title" className="modal ca-modal">
  <div className="card-head"><h2 id="ca-title">{isNew?'Add consultant':'Edit consultant · '+(who?.name||who?.label||'')}</h2><button type="button" className="icon" aria-label="Close" disabled={busy} onClick={onClose}><X/></button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  <label className="field"><span>Account</span>{isNew?<select value={userId} onChange={e=>setUser(e.target.value)}><option value="">Choose a signed-up account</option>{people.map(u=><option key={u.id} value={u.id}>{u.name?u.name+' · ':''}{u.label}</option>)}</select>:<b>{who?.name?who.name+' · ':''}{who?.label||grant.userId}</b>}</label>
  <label className="ca-check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/><span><b>Access on</b><small>Off keeps the consultant's schools listed here but stops their sign-in to School Success.</small></span></label>
  <div className="field"><span>Allocated schools · {schools.length}</span>
   <div className="ca-chips">{schools.length?schools.map(s=><Chip key={s} kind="al" label={'Remove '+s} onRemove={()=>setSchools(v=>v.filter(x=>x!==s))}>{s}</Chip>):<small>None yet</small>}</div>
   <input type="search" placeholder="Find a school to allocate" value={query} onChange={e=>setQuery(e.target.value)}/>
   <div className="ca-list">{shown.slice(0,200).map(s=><label key={s}><input type="checkbox" checked={schools.includes(s)} onChange={e=>setSchools(v=>e.target.checked?[...v,s]:v.filter(x=>x!==s))}/>{s}</label>)}{!shown.length&&<small>No school matches.</small>}</div>
  </div>
  <div className="field"><span>Added by the consultant · {added.length}</span>
   <div className="ca-chips">{added.length?added.map(a=><Chip key={a.school} kind={a.via==='import'?'im':'ad'} label={'Remove '+a.school} onRemove={()=>setAdded(v=>v.filter(x=>x.school!==a.school))}>{a.school} · {a.via==='import'?'from import':'added'}{a.at?' '+day(a.at):''}</Chip>):<small>None</small>}</div>
  </div>
  <label className="ca-check"><input type="checkbox" checked={canAdd} onChange={e=>setCanAdd(e.target.checked)}/><span><b>Can add new schools</b><small>The consultant can add schools that are new to School Success, and import usage data for new schools. Schools already in School Success are always allocated here.</small></span></label>
  {!isNew&&<div className="field ca-reset"><span>Password</span>
   {resetDone&&<p className="alert success" role="status">{resetDone}</p>}
   {reset?<div className="form-grid"><label className="field"><span>New initial password</span><input type="password" autoComplete="new-password" maxLength={128} value={reset.pass||''} onChange={e=>setReset(r=>({...r,pass:e.target.value}))}/></label>
    <label className="field"><span>Confirm</span><input type="password" autoComplete="new-password" maxLength={128} value={reset.again||''} onChange={e=>setReset(r=>({...r,again:e.target.value}))}/></label>
    <div className="actions"><button type="button" className="button" disabled={busy} onClick={()=>setReset(null)}>Cancel</button><button type="button" className="button primary" disabled={busy} onClick={()=>void resetPassword()}>Set new password</button></div></div>
   :<button type="button" className="button" onClick={()=>{setResetDone('');setReset({});}}>Reset password</button>}</div>}
  <p className="hint">Removing a school only removes this consultant's access. The school, its teachers and all evidence stay. Every change is recorded.</p>
  <div className="modal-actions"><button type="button" className="button" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="button primary" disabled={busy||!userId||(enabled&&!schools.length&&!added.length&&!canAdd)} onClick={()=>void save()}>{busy?'Saving…':'Save'}</button></div>
 </section></div>;
}

// A new consultant's sign-in (name, email, initial password) with their schools, in one step (30 November 2026).
function NewLogin({data,onClose,onSaved}){
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[pass,setPass]=useState(''),[again,setAgain]=useState('');
 const [schools,setSchools]=useState([]),[canAdd,setCanAdd]=useState(true),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const shown=data.schools.filter(s=>s.toLowerCase().includes(query.toLowerCase()));
 async function save(){
  setError('');
  if(pass.length<6)return setError('Use an initial password with at least 6 characters.');
  if(pass!==again)return setError('The two passwords do not match.');
  setBusy(true);
  try{await api('/api/school-success/access',{action:'createLogin',name,email,password:pass,schools,canAddSchools:canAdd});
   onSaved('Login created for '+email.trim().toLowerCase()+'. Share the initial password privately: '+name.trim().split(' ')[0]+' will set their own password at first sign-in.');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}><section role="dialog" aria-modal="true" aria-labelledby="ca-new-title" className="modal ca-modal">
  <div className="card-head"><h2 id="ca-new-title">Create consultant login</h2><button type="button" className="icon" aria-label="Close" disabled={busy} onClick={onClose}><X/></button></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  <div className="form-grid">
   <label className="field"><span>Full name</span><input value={name} maxLength={160} autoComplete="off" onChange={e=>setName(e.target.value)}/></label>
   <label className="field"><span>Email (their sign-in)</span><input type="email" value={email} maxLength={254} autoComplete="off" onChange={e=>setEmail(e.target.value)}/></label>
   <label className="field"><span>Initial password</span><input type="password" value={pass} maxLength={128} autoComplete="new-password" onChange={e=>setPass(e.target.value)}/></label>
   <label className="field"><span>Confirm initial password</span><input type="password" value={again} maxLength={128} autoComplete="new-password" onChange={e=>setAgain(e.target.value)}/></label>
  </div>
  <div className="field"><span>Allocated schools · {schools.length} (optional)</span>
   <div className="ca-chips">{schools.map(s=><Chip key={s} kind="al" label={'Remove '+s} onRemove={()=>setSchools(v=>v.filter(x=>x!==s))}>{s}</Chip>)}</div>
   <input type="search" placeholder="Find a school to allocate" value={query} onChange={e=>setQuery(e.target.value)}/>
   <div className="ca-list">{shown.slice(0,200).map(s=><label key={s}><input type="checkbox" checked={schools.includes(s)} onChange={e=>setSchools(v=>e.target.checked?[...v,s]:v.filter(x=>x!==s))}/>{s}</label>)}</div>
  </div>
  <label className="ca-check"><input type="checkbox" checked={canAdd} onChange={e=>setCanAdd(e.target.checked)}/><span><b>Can add new schools</b><small>They can add schools new to School Success and import usage data for new schools.</small></span></label>
  <p className="hint">This creates a School Success sign-in only: no Vision literacy school or role. At first sign-in the consultant must choose their own password. The initial password is not shown again or stored by School Success.</p>
  <div className="modal-actions"><button type="button" className="button" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="button primary" disabled={busy||name.trim().length<2||!email.includes('@')||!pass||(!schools.length&&!canAdd)} onClick={()=>void save()}>{busy?'Creating…':'Create login'}</button></div>
 </section></div>;
}

export default function ConsultantsAdmin(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[edit,setEdit]=useState(null);
 async function load(){setError('');try{setData(await api('/api/school-success/access?manage=1'));}catch(e){setError(e.message);}}
 useEffect(()=>{void load();},[]);
 const rows=useMemo(()=>(data?.assignments||[]).filter(a=>a.role!=='leader').map(a=>({...a,user:data.users.find(u=>u.id===a.userId)}))
  .sort((x,y)=>(y.enabled-x.enabled)||String(x.user?.name||x.user?.label).localeCompare(String(y.user?.name||y.user?.label))),[data]);
 const recent=rows.flatMap(r=>(r.added||[]).map(a=>({...a,who:r.user?.name||r.user?.label||''}))).sort((x,y)=>String(y.at).localeCompare(String(x.at))).slice(0,5);
 if(!data)return <section className="card">{error?<p className="alert error" role="alert">{error}</p>:<p role="status">Loading consultants…</p>}</section>;
 return <section className="card consultants-admin">
  <div className="card-head"><div><h2>Consultants</h2><p>Each consultant works on the schools allocated here and the schools they add or import themselves. Schools already in School Success are only allocated here.</p></div>
   <div className="actions"><button type="button" className="button primary" onClick={()=>{setNotice('');setEdit('login');}}><Plus size={16}/>Create consultant login</button><button type="button" className="button" onClick={()=>{setNotice('');setEdit('new');}}><Plus size={16}/>Add existing account</button></div></div>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {notice&&<p className="alert success" role="status">{notice}</p>}
  {recent.length>0&&<p className="hint">Recently added by consultants: {recent.map(a=>a.school+' ('+a.who+(a.at?', '+day(a.at):'')+')').join(' · ')}</p>}
  <div className="table-scroll"><table><thead><tr><th>Consultant</th><th>Schools</th><th>New schools</th><th>Access</th><th/></tr></thead><tbody>
   {rows.map(r=><tr key={r.userId}><td><b>{r.user?.name||r.user?.label||'Account'}</b>{r.user?.name&&<small>{r.user.label}</small>}</td>
    <td><div className="ca-chips">{r.schools.map(s=><Chip key={s} kind="al">{s}</Chip>)}{(r.added||[]).map(a=><Chip key={a.school} kind={a.via==='import'?'im':'ad'}>{a.school} · {a.via==='import'?'import':'added'}</Chip>)}{!r.schools.length&&!(r.added||[]).length&&<small>No schools yet</small>}</div></td>
    <td>{r.canAddSchools!==false?'Can add':'Off'}</td><td><span className={'pill '+(r.enabled?'green':'amber')}>{r.enabled?'On':'Off'}</span></td>
    <td><button type="button" className="text-button" onClick={()=>{setNotice('');setEdit(r);}}><Pencil size={13}/>Edit</button></td></tr>)}
   {!rows.length&&<tr><td colSpan={5}>No consultants yet.</td></tr>}
  </tbody></table></div>
  <p className="hint"><Chip kind="al">Allocated</Chip> by Super Admin · <Chip kind="ad">added</Chip> by the consultant · <Chip kind="im">import</Chip> from the consultant's usage data</p>
  {edit==='login'&&<NewLogin data={data} onClose={()=>setEdit(null)} onSaved={async m=>{setEdit(null);setNotice(m);await load();}}/>}
  {edit&&edit!=='login'&&<Editor data={data} grant={edit==='new'?null:edit} onClose={()=>setEdit(null)} onSaved={async m=>{setEdit(null);setNotice(m);await load();}}/>}
 </section>;
}
