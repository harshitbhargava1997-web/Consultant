'use client';
import {useState,useEffect} from 'react';
import {UserPlus,RotateCcw,UserMinus,CircleAlert,ShieldCheck} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';

const STARTING_PASSWORD='123456';
// Super Admin: principals and coordinators of one school. Adding a leader creates their mobile-number sign-in (or
// reuses an existing one) with School leader access to that school; they set their own password at first sign-in.
export default function SchoolLeaders({schools,initialSchool=''}){
 const [school,setSchool]=useState(initialSchool),[data,setData]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [form,setForm]=useState({name:'',title:'Principal',mobile:'',password:STARTING_PASSWORD});
 async function call(body){
  const res=await successFetch('/api/school-success/school-leaders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const out=await res.json().catch(()=>({}));if(!res.ok)throw Error(out.error||'Please try again.');return out;
 }
 async function load(s=school){if(!s){setData(null);return;}setBusy('load');setError('');try{setData(await call({action:'list',school:s}));}catch(e){setError(e.message);setData(null);}finally{setBusy('');}}
 async function add(e){
  e.preventDefault();setBusy('add');setError('');setNotice('');
  try{const r=await call({action:'add',school,...form});
   setNotice(form.name+' can now sign in at schoolsuccess.in/school-success with mobile '+form.mobile+' and the starting password '+form.password+'. At first sign-in they set their own password (at least 6 characters).');
   setForm(f=>({...f,name:'',mobile:'',password:STARTING_PASSWORD}));await load();}
  catch(err){setError(err.message);}finally{setBusy('');}
 }
 async function reset(l){
  if(!window.confirm('Reset the password for '+l.name+' to '+STARTING_PASSWORD+'? They will set a new password at their next sign-in.'))return;
  setBusy(l.userId);setError('');setNotice('');
  try{await call({action:'reset',school,userId:l.userId,password:STARTING_PASSWORD});setNotice('Password reset for '+l.name+'. Starting password: '+STARTING_PASSWORD+'.');await load();}catch(e){setError(e.message);}finally{setBusy('');}
 }
 async function remove(l){
  if(!window.confirm('Remove '+l.name+' as '+(l.title||'school leader')+' of '+school+'? Their sign-in is kept but they will no longer see this school. You can restore them later.'))return;
  setBusy(l.userId);setError('');setNotice('');
  try{await call({action:'remove',school,userId:l.userId});setNotice(l.name+' no longer has access to '+school+'.');await load();}catch(e){setError(e.message);}finally{setBusy('');}
 }
 async function restore(l){
  if(!window.confirm('Give '+(l.name||'this sign-in')+' ('+l.title+') access to '+school+' again?'))return;
  setBusy(l.userId);setError('');setNotice('');
  try{await call({action:'restore',school,userId:l.userId});setNotice((l.name||'The sign-in')+' can open '+school+' again.');await load();}catch(e){setError(e.message);}finally{setBusy('');}
 }
 useEffect(()=>{if(initialSchool)void load(initialSchool);},[]);
 const set=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
 return <section className="card leaders-admin">
  <div className="card-head"><div><h2><ShieldCheck size={18}/> School leaders</h2><p>Principals, coordinators and school management sign in at schoolsuccess.in/school-success with their mobile number and see only their school’s review dashboard: lesson plans, evidence to review, feedback and teacher PINs. An admissions counsellor sees only School Growth 360° (enquiries and campaigns), and only when Growth 360° is switched on for the school.</p></div></div>
  <label className="field"><span>School</span><select value={school} onChange={e=>{setSchool(e.target.value);setNotice('');void load(e.target.value);}}><option value="">Select school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label>
  {error&&<p className="lp-error" role="alert"><CircleAlert size={16}/>{error}</p>}
  {notice&&<div className="alert success" role="status">{notice}</div>}
  {school&&<>
   {busy==='load'&&<p role="status">Loading school leaders…</p>}
   {data&&(data.leaders.length?<ul className="pin-list">{data.leaders.map(l=><li key={l.userId}><div><b>{l.name||'(no name)'}</b><small>{[l.title,l.mobile||l.email].filter(Boolean).join(' · ')}</small></div><span className={'pill '+(l.status==='Active'?'green':'amber')}>{l.status}</span>
     {l.managed&&<button type="button" className="button" disabled={!!busy} onClick={()=>reset(l)}><RotateCcw size={14}/>{busy===l.userId?'…':'Reset password'}</button>}
     <button type="button" className="button" disabled={!!busy} onClick={()=>remove(l)}><UserMinus size={14}/>Remove</button></li>)}</ul>
    :<p className="hint">No school leader or counsellor has access to {school} yet.</p>)}
   {data?.removed?.length>0&&<><h3 className="leaders-removed">Removed from {school}</h3><p className="hint">Removed here or by the school in People. Their sign-in is kept; Restore gives them this school again.</p>
    <ul className="pin-list">{data.removed.map(l=><li key={l.userId}><div><b>{l.name||'(no name)'}</b><small>{[l.title,l.removedAt?'removed '+new Date(l.removedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}):''].filter(Boolean).join(' · ')}</small></div>
     <button type="button" className="button" disabled={!!busy} onClick={()=>restore(l)}><RotateCcw size={14}/>{busy===l.userId?'…':'Restore'}</button></li>)}</ul></>}
   <form className="leaders-form" onSubmit={add}>
    <h3><UserPlus size={16}/> Add principal, coordinator, school management or admissions counsellor</h3>
    <div className="form-grid">
     <label className="field"><span>Full name</span><input required minLength={2} maxLength={160} value={form.name} onChange={set('name')}/></label>
     <label className="field"><span>Role</span><select value={form.title} onChange={set('title')}><option>Principal</option><option>Coordinator</option><option>School management</option><option>Admissions counsellor</option></select></label>
     <label className="field"><span>Mobile number</span><input required inputMode="tel" placeholder="10-digit mobile number" value={form.mobile} onChange={set('mobile')}/></label>
     <label className="field"><span>Starting password</span><input required minLength={6} maxLength={128} value={form.password} onChange={set('password')}/><small>At first sign-in they replace it with their own password (at least 6 characters, digits are fine). Each leader needs a mobile number that is not already registered.</small></label>
    </div>
    <button type="submit" className="button primary" disabled={!!busy||!form.name.trim()||!form.mobile.trim()}>{busy==='add'?'Saving…':(form.title==='Admissions counsellor'?'Add admissions counsellor':'Add school leader')}</button>
   </form>
  </>}
 </section>;
}
