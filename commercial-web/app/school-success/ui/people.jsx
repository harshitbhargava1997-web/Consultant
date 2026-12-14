'use client';
// People (owner decisions, 14 December 2026; step 6a of the leader-app design). Leader app → Teachers → People.
//   Students and parents: the school's children by class, each with their parents' names and numbers. Leaders add,
//   edit and archive children (never delete), upload an Excel register, and add, change or remove parents. Class
//   teachers can fix these too for their own classes (Parent connect). Every change shows who made it.
//   Teachers (step 6b): add a teacher, archive the ones who leave, reset a PIN, an optional mobile (masked in the list).
//   Fixing the spelling of a name stays with the School Success team: lesson plans and reviews are filed under it.
//   Principals and coordinators (step 6c): School management and principals add, edit, reset and remove the school's
//   leader and admissions counsellor sign-ins (rules: lib/school-success/leaders.js); everyone fixes their own name.
// Server: /api/school-success/people (lib/school-success/people.js).
import {useEffect,useMemo,useRef,useState} from 'react';
import {Upload,UserPlus,Pencil,X,RefreshCw,Download,Archive,RotateCcw,Plus,KeyRound} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {parseRosterText,previewImport,classLabel,GRADES,SECTIONS} from '@/lib/school-success/students';
import {RELATIONS,normaliseMobile} from '@/lib/school-success/parent-connect';
import {peopleRows,maskMobile} from '@/lib/school-success/people';
import {LEADER_TITLES,managedTitles} from '@/lib/school-success/leaders';

const TEMPLATE='roll_no,first_name,class,parent_name,relation,mobile\n1,Aarav,LKG A,Sunita,Mother,9876543210\n2,Diya,LKG A,Ramesh,Father,9812345678\n';
const relationLabel=v=>(RELATIONS.find(r=>r[0]===v)||[v,v])[1];
const when=iso=>iso?new Date(iso).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'}):'';
const CLASSES=GRADES.flatMap(g=>['',...SECTIONS.slice(0,4)].map(s=>[g,s].filter(Boolean).join(' ')));

async function call(school,body){
 const r=await successFetch('/api/school-success/people',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({school,...body})});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not save just now. Please try again.');return d;
}

// An Excel (.xlsx, .xls) or CSV register → the text parseRosterText reads. The Excel reader loads only when needed.
async function readRegister(file){
 if(file.size>5*1024*1024)throw Error('Choose a file of at most 5 MB.');
 if(/\.(csv|txt|tsv)$/i.test(file.name))return file.text();
 if(!/\.(xlsx|xls)$/i.test(file.name))throw Error('Choose an Excel (.xlsx) or .csv file.');
 const XLSX=await import('xlsx');
 const book=XLSX.read(await file.arrayBuffer(),{type:'array'}),sheet=book.Sheets[book.SheetNames[0]];
 if(!sheet)throw Error('This file has no sheet.');
 return XLSX.utils.sheet_to_csv(sheet,{blankrows:false});
}

function ParentForm({initial,busy,onSave,onCancel}){
 const [f,setF]=useState(initial?{parentName:initial.name,relation:initial.relation,mobile:initial.mobile,primary:Boolean(initial.primary)}:{parentName:'',relation:'mother',mobile:'',primary:false});
 const [error,setError]=useState('');
 function save(){
  if(!f.parentName.trim()){setError('Write the parent’s name.');return;}
  if(!normaliseMobile(f.mobile)){setError('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9).');return;}
  setError('');onSave(f).catch(e=>setError(e.message));
 }
 return <div className="pc-add pp-parent-form">
  <label className="pc-field"><span>Parent’s name</span><input value={f.parentName} maxLength={80} onChange={e=>setF({...f,parentName:e.target.value})}/></label>
  <div className="pc-chips" role="group" aria-label="Relation">{RELATIONS.map(([v,en])=><button type="button" key={v} aria-pressed={f.relation===v} className={'ta-chip'+(f.relation===v?' on':'')} onClick={()=>setF({...f,relation:v})}>{en}</button>)}</div>
  <label className="pc-field"><span>Mobile number</span><input type="tel" inputMode="numeric" autoComplete="off" maxLength={16} placeholder="98765 43210" value={f.mobile} onChange={e=>setF({...f,mobile:e.target.value})}/></label>
  <label className="pc-check"><input type="checkbox" checked={f.primary} onChange={e=>setF({...f,primary:e.target.checked})}/><span>Main contact</span></label>
  {error&&<div className="alert error" role="alert">{error}</div>}
  <div className="pc-actions"><button type="button" className="button primary" disabled={busy} onClick={save}>{busy?'Saving…':initial?'Save changes':'Save parent'}</button><button type="button" className="button" onClick={onCancel}>Cancel</button></div>
 </div>;
}

// The edit sheet: a child's roll, first name and class, archive or restore, and their parents.
function StudentSheet({school,student,cls,parentConnect,onSaved,onClose}){
 const isNew=!student;
 const [f,setF]=useState({roll:student?.roll||'',name:student?.name||'',cls:student?classLabel(student):cls||''});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[parentEdit,setParentEdit]=useState('');
 async function run(body,close){
  setBusy(true);setError('');
  try{const d=await call(school,body);onSaved(d);if(close)onClose();return d;}catch(e){setError(e.message);throw e;}finally{setBusy(false);}
 }
 const saveStudent=()=>run(isNew?{action:'student-add',...f}:{action:'student-edit',id:student.id,...f},true).catch(()=>{});
 const archive=()=>{if(window.confirm(student.archived?'Bring '+student.name+' back to the class list?':'Archive '+student.name+'? They leave the class list; their records are kept.'))run({action:student.archived?'student-restore':'student-archive',ids:[student.id]},true).catch(()=>{});};
 const removeParent=p=>{if(window.confirm('Remove '+p.name+'’s number? Past call logs stay.'))run({action:'parent-archive',id:p.id}).catch(()=>{});};
 const saveParent=(p,body)=>run({action:'parent-save',...(p?{id:p.id}:{}),studentId:student.id,...body}).then(()=>setParentEdit(''));
 return <><div className="ta-sheet-bg" onClick={onClose}/><div className="ta-sheet pc-sheet pp-sheet" role="dialog" aria-modal="true" aria-label={isNew?'Add student':'Edit: '+student.name}>
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={onClose}><X size={18}/></button>
  <h2 className="ta-more-title">{isNew?'Add student':'Edit: '+student.name}</h2>
  {student?.changedBy&&<p className="pc-who">Last changed {when(student.changedAt)} by {student.changedBy}</p>}
  <div className="pp-grid">
   <label className="pc-field"><span>Roll no.</span><input value={f.roll} maxLength={10} onChange={e=>setF({...f,roll:e.target.value})}/></label>
   <label className="pc-field"><span>First name</span><input value={f.name} maxLength={40} onChange={e=>setF({...f,name:e.target.value})}/></label>
   <label className="pc-field"><span>Class</span><input value={f.cls} maxLength={20} list="pp-classes" placeholder="LKG A" onChange={e=>setF({...f,cls:e.target.value})}/></label>
   <datalist id="pp-classes">{CLASSES.map(c=><option key={c} value={c}/>)}</datalist>
  </div>
  {error&&<div className="alert error" role="alert">{error}</div>}
  <div className="pc-actions"><button type="button" className="button primary" disabled={busy} onClick={()=>void saveStudent()}>{busy?'Saving…':isNew?'Add student':'Save'}</button>
   {!isNew&&<button type="button" className="button" disabled={busy} onClick={archive}>{student.archived?<><RotateCcw size={15}/>Restore</>:<><Archive size={15}/>Archive</>}</button>}</div>
  {!isNew&&!student.archived&&<section className="pp-parents"><h3 className="pc-h">Parents</h3>
   {!parentConnect?<p className="ta-note">Parents’ numbers are kept only after Parent connect is switched on for your school (it records the families’ consent). Ask School Success.</p>:<>
    {student.parents.map(p=>parentEdit===p.id?<ParentForm key={p.id} initial={p} busy={busy} onSave={b=>saveParent(p,b)} onCancel={()=>setParentEdit('')}/>:
     <div className="pc-parent" key={p.id}><span className="pc-parent-name"><b>{p.name}</b><small>{relationLabel(p.relation)}{p.primary?' · main contact':''} · {p.mobile}</small></span>
      <button type="button" className="icon" aria-label={'Edit '+p.name} onClick={()=>setParentEdit(p.id)}><Pencil size={16}/></button>
      <button type="button" className="icon" aria-label={'Remove '+p.name} onClick={()=>removeParent(p)}><X size={16}/></button></div>)}
    {!student.parents.length&&parentEdit!=='new'&&<p className="ta-note">No parent saved yet.</p>}
    {parentEdit==='new'?<ParentForm busy={busy} onSave={b=>saveParent(null,{...b,primary:b.primary||!student.parents.length})} onCancel={()=>setParentEdit('')}/>
     :<div className="pc-actions"><button type="button" className="button" onClick={()=>setParentEdit('new')}><UserPlus size={15}/>Add parent</button></div>}
   </>}
  </section>}
 </div></>;
}

// Upload register: read the file in the browser, show what it would do, then save.
function UploadPanel({school,record,parentConnect,onSaved,onClose}){
 const [preview,setPreview]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(null);
 const input=useRef(null);
 async function pick(file){
  if(!file)return;setError('');setPreview(null);setDone(null);
  try{
   const parsed=parseRosterText(await readRegister(file));
   if(parsed.error)throw Error(parsed.error+' (and optionally parent_name, relation and mobile).');
   const rows=parsed.rows.filter(r=>r.roll||r.name||r.cls);
   if(!rows.length)throw Error('No children found in this file.');
   const p=previewImport(record,rows);if(p.error)throw Error(p.error);
   const extra=new Map(rows.map(r=>[r.line,r]));
   setPreview({rows:p.rows.map(r=>({...r,parentName:extra.get(r.line)?.parentName||'',mobile:extra.get(r.line)?.mobile||'',relation:extra.get(r.line)?.relation||''})),parentColumns:parsed.parentColumns});
  }catch(e){setError(e.message);}finally{if(input.current)input.current.value='';}
 }
 const count=s=>preview?.rows.filter(r=>r.status===s).length||0;
 const withMobile=preview?.rows.filter(r=>r.status!=='error'&&String(r.mobile).trim()).length||0;
 async function save(){
  setBusy(true);setError('');
  try{
   const rows=preview.rows.filter(r=>r.status!=='error').map(({line,roll,name,cls,parentName,mobile,relation})=>({line,roll,name,cls,...(preview.parentColumns?{parentName,mobile,relation}:{})}));
   const d=await call(school,{action:'import',rows});onSaved(d);setDone(d);setPreview(null);
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <section className="ta-card pp-upload" aria-label="Upload register">
  <div className="pp-upload-head"><h3 className="pc-h">Upload register</h3><button type="button" className="icon" aria-label="Close" onClick={onClose}><X size={18}/></button></div>
  <p className="ta-note">An Excel or CSV sheet with the columns <b>roll_no</b>, <b>first_name</b> and <b>class</b> (for example “LKG A”). Optional: <b>parent_name</b>, <b>relation</b> and <b>mobile</b>. Only first names are kept. Nothing is saved until you check and confirm.</p>
  <div className="pc-actions"><label className="button primary pp-file"><Upload size={15}/>Choose file<input ref={input} type="file" accept=".xlsx,.xls,.csv,text/csv" aria-label="Register file" onChange={e=>void pick(e.target.files?.[0])}/></label>
   <a className="button" download="register-template.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(TEMPLATE)}><Download size={15}/>Template</a></div>
  {error&&<div className="alert error" role="alert">{error}</div>}
  {done&&<div className="alert success" role="status">Saved: {done.summary?.added||0} added, {done.summary?.updated||0} names updated{done.parents?(done.parents.off?'. Parents’ numbers were not saved: Parent connect is off for your school.':`, ${done.parents.added} parents added${done.parents.skipped.length?` (${done.parents.skipped.length} skipped)`:''}`):''}.</div>}
  {preview&&<>
   <p className="pp-counts"><b>{count('new')}</b> new · <b>{count('update')}</b> name changes · <b>{count('same')}</b> already listed · <b className={count('error')?'pp-bad':''}>{count('error')}</b> with problems{preview.parentColumns?<> · <b>{withMobile}</b> with a parent’s number</>:null}</p>
   {preview.parentColumns&&!parentConnect&&withMobile>0&&<p className="ta-note">Parent connect is off for your school, so parents’ numbers in this file will not be saved.</p>}
   <div className="table-scroll"><table className="sc-table pp-table"><thead><tr><th>Line</th><th>Roll</th><th>Student</th><th>Class</th>{preview.parentColumns&&<><th>Parent</th><th>Mobile</th></>}<th>What happens</th></tr></thead>
    <tbody>{preview.rows.slice(0,200).map(r=><tr key={r.line} className={'pp-'+r.status}><td>{r.line}</td><td>{r.roll}</td><td>{r.name}</td><td>{r.cls}</td>{preview.parentColumns&&<><td>{r.parentName}</td><td>{maskMobile(normaliseMobile(r.mobile))||(r.mobile?'Not a mobile':'')}</td></>}
     <td>{r.status==='new'?'Added':r.status==='update'?'Name updated':r.status==='same'?'Already listed':'Not saved'}{r.note&&r.status!=='same'?' · '+r.note:''}</td></tr>)}</tbody></table></div>
   {preview.rows.length>200&&<p className="ta-note">Showing the first 200 lines.</p>}
   <div className="pc-actions"><button type="button" className="button primary" disabled={busy||count('error')===preview.rows.length} onClick={()=>void save()}>{busy?'Saving…':'Save '+(preview.rows.length-count('error'))+' lines'}</button><button type="button" className="button" onClick={()=>setPreview(null)}>Cancel</button></div>
  </>}
 </section>;
}

function StudentsTab({school}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[cls,setCls]=useState(''),[archived,setArchived]=useState(false),[sheet,setSheet]=useState(null),[upload,setUpload]=useState(false),[n,setN]=useState(0),[picked,setPicked]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{let live=true;setError('');call(school,{action:'list'}).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[school,n]);
 const merge=d=>setData(x=>({...x,...(d.students?{students:d.students,classes:d.classes}:{}),...(d.contacts?{contacts:d.contacts}:{})}));
 const classes=useMemo(()=>(data?.classes||[]).filter(c=>archived?c.archived:c.active),[data,archived]);
 const shown=classes.some(c=>c.cls===cls)?cls:classes[0]?.cls||'';
 const rows=useMemo(()=>data?peopleRows(data.students.filter(s=>s.archived===archived),data.contacts,shown):[],[data,shown,archived]);
 if(error&&!data)return <div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>setN(x=>x+1)}><RefreshCw size={14}/>Try again</button></div>;
 if(!data)return <div className="ts-skeleton" aria-busy="true"><span/><span/></div>;
 const withParent=rows.filter(r=>r.parents.length).length;
 const ids=rows.map(r=>r.id),chosen=picked.filter(id=>ids.includes(id));
 const toggle=id=>setPicked(x=>x.includes(id)?x.filter(y=>y!==id):[...x,id]);
 // Many children at once (for example at the end of the year): archive or restore the ticked ones.
 async function many(){
  if(!window.confirm((archived?'Restore ':'Archive ')+chosen.length+(chosen.length===1?' child':' children')+'?'+(archived?'':' They leave the class list; their records are kept.')))return;
  setBusy(true);setError('');setNotice('');
  try{const d=await call(school,{action:archived?'student-restore':'student-archive',ids:chosen});merge(d);setPicked([]);setNotice((d.summary?.changed||0)+(archived?' restored.':' archived.'));}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const sheetStudent=sheet&&sheet!=='new'?rows.find(r=>r.id===sheet)||null:null;
 return <div className="pp">
  <div className="pp-bar">
   <div className="ta-filters pc-classes" role="group" aria-label="Class">{classes.map(c=><button type="button" key={c.cls} aria-pressed={shown===c.cls} className={'ta-chip'+(shown===c.cls?' on':'')} onClick={()=>{setCls(c.cls);setPicked([]);}}>{c.cls}</button>)}</div>
   <div className="pc-actions pp-tools">
    {!archived&&<><button type="button" className="button" onClick={()=>setUpload(u=>!u)}><Upload size={15}/>Upload register</button>
     <button type="button" className="button primary" onClick={()=>setSheet('new')}><Plus size={15}/>Add student</button></>}
    {chosen.length>0&&<button type="button" className="button" disabled={busy} onClick={()=>void many()}>{archived?<><RotateCcw size={15}/>Restore {chosen.length}</>:<><Archive size={15}/>Archive {chosen.length}</>}</button>}
    <button type="button" className="text-button" aria-pressed={archived} onClick={()=>{setArchived(a=>!a);setUpload(false);setPicked([]);setNotice('');}}>{archived?'Back to current students':'Archived students'}</button>
   </div>
  </div>
  {error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert success" role="status">{notice}</div>}
  {upload&&<UploadPanel school={school} record={{students:data.students}} parentConnect={data.parentConnect} onSaved={merge} onClose={()=>setUpload(false)}/>}
  {!classes.length?<div className="ta-card ta-empty"><p>{archived?'No archived students.':'No students yet. Upload your register or add students one by one.'}</p></div>:<section className="ta-card">
   <p className="pc-sum"><b>{shown}</b> · {rows.length} {rows.length===1?'student':'students'}{data.parentConnect&&!archived?` · ${withParent} with a parent’s number`:''}</p>
   <div className="table-scroll"><table className="sc-table pp-table pp-list"><thead><tr><th className="pp-pick"><input type="checkbox" aria-label="Tick every child in this class" checked={chosen.length>0&&chosen.length===ids.length} onChange={e=>setPicked(e.target.checked?ids:[])}/></th><th>Roll</th><th>Student</th>{data.parentConnect&&<><th>Parent</th><th>Mobile</th></>}<th>Last changed</th><th aria-label="Edit"/></tr></thead>
    <tbody>{rows.map(r=>{const p=r.parents[0];return <tr key={r.id}><td className="pp-pick"><input type="checkbox" aria-label={'Tick '+r.name} checked={chosen.includes(r.id)} onChange={()=>toggle(r.id)}/></td><td data-label="Roll">{r.roll}</td><td data-label="Student"><b>{r.name}</b></td>
     {data.parentConnect&&<><td data-label="Parent">{p?<>{p.name} <small>({relationLabel(p.relation)}){r.parents.length>1?' +'+(r.parents.length-1):''}</small></>:<small className="pp-none">Not added</small>}</td><td data-label="Mobile">{p?p.masked:''}</td></>}
     <td data-label="Last changed"><small>{r.changedBy?when(r.changedAt)+' · '+r.changedBy:r.addedAt?'Added '+when(r.addedAt):''}</small></td>
     <td className="pp-edit"><button type="button" className="button" aria-label={'Edit '+r.name} onClick={()=>setSheet(r.id)}><Pencil size={14}/>Edit</button></td></tr>;})}</tbody></table></div>
  </section>}
  <p className="ta-note pp-foot">Class teachers can fix names and parents’ numbers too, for their own classes. Every change shows who made it. Children who leave are archived, never deleted.{data.parentConnect?'':' Parents’ numbers are kept only after Parent connect is switched on for your school (it records the families’ consent).'}</p>
  {sheet&&(sheet==='new'||sheetStudent)&&<StudentSheet key={sheet} school={school} student={sheetStudent} cls={shown} parentConnect={data.parentConnect} onSaved={merge} onClose={()=>setSheet(null)}/>}
 </div>;
}

const PIN_LABEL={active:'Own PIN',default:'Default PIN',locked:'Locked (too many tries)'};
function TeacherSheet({school,teacher,onSaved,onClose}){
 const isNew=!teacher;
 const [f,setF]=useState({name:'',email:'',mobile:teacher?.mobile||''});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function run(body,close,message){
  setBusy(true);setError('');setNotice('');
  try{const d=await call(school,body);onSaved(d);if(close)onClose();else if(message)setNotice(message);}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const add=()=>run({action:'teacher-add',name:f.name,...(f.email.trim()?{email:f.email.trim()}:{}),...(f.mobile.trim()?{mobile:f.mobile}:{})},true);
 const saveMobile=()=>{if(f.mobile.trim()&&!normaliseMobile(f.mobile)){setError('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9), or leave it empty.');return;}run({action:'teacher-mobile',teacher:teacher.name,mobile:f.mobile.trim()},false,'Mobile saved.');};
 const reset=()=>{if(window.confirm('Reset '+teacher.name+'’s PIN? They sign in with the school’s default PIN next time and choose a new one. They are signed out on every phone.'))run({action:'teacher-pin-reset',teacher:teacher.name},false,'PIN reset. They sign in with the default PIN and choose a new one.');};
 const archive=()=>{if(window.confirm(teacher.archived?'Bring '+teacher.name+' back? They show on the school link again.':'Archive '+teacher.name+'? They leave the school link and lists. Their lesson plans, evidence and reviews are kept.'))run({action:teacher.archived?'teacher-restore':'teacher-archive',teachers:[teacher.name]},true);};
 return <><div className="ta-sheet-bg" onClick={onClose}/><div className="ta-sheet pc-sheet pp-sheet" role="dialog" aria-modal="true" aria-label={isNew?'Add teacher':'Edit: '+teacher.name}>
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={onClose}><X size={18}/></button>
  <h2 className="ta-more-title">{isNew?'Add teacher':teacher.name}</h2>
  {isNew?<>
   <label className="pc-field"><span>Full name (as it should show everywhere)</span><input value={f.name} maxLength={80} onChange={e=>setF({...f,name:e.target.value})}/></label>
   <label className="pc-field"><span>Email (optional)</span><input type="email" value={f.email} maxLength={200} autoComplete="off" onChange={e=>setF({...f,email:e.target.value})}/></label>
   <label className="pc-field"><span>Mobile (optional; they can then sign in at schoolsuccess.in with it and their PIN)</span><input type="tel" inputMode="numeric" autoComplete="off" maxLength={16} placeholder="98765 43210" value={f.mobile} onChange={e=>setF({...f,mobile:e.target.value})}/></label>
   <p className="ta-note">They show on the school’s teacher link straight away and sign in with the school’s default PIN, then choose their own.</p>
   {error&&<div className="alert error" role="alert">{error}</div>}
   <div className="pc-actions"><button type="button" className="button primary" disabled={busy||!f.name.trim()} onClick={()=>void add()}>{busy?'Saving…':'Add teacher'}</button></div>
  </>:<>
   <p className="pc-who">{teacher.archived?'Archived':'Sign-in: '+(PIN_LABEL[teacher.pin]||PIN_LABEL.default)}{teacher.email?' · '+teacher.email:''}</p>
   <p className="ta-note">To fix the spelling of a name, ask School Success: their lesson plans, evidence and reviews are filed under it.</p>
   {!teacher.archived&&<><label className="pc-field"><span>Mobile (optional; for signing in with mobile + PIN)</span><input type="tel" inputMode="numeric" autoComplete="off" maxLength={16} placeholder="98765 43210" value={f.mobile} onChange={e=>setF({...f,mobile:e.target.value})}/></label>
    {teacher.changedBy&&<small>Mobile last changed {when(teacher.changedAt)} by {teacher.changedBy}</small>}</>}
   {error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert success" role="status">{notice}</div>}
   <div className="pc-actions">{!teacher.archived&&<><button type="button" className="button primary" disabled={busy} onClick={saveMobile}>Save mobile</button>
    <button type="button" className="button" disabled={busy} onClick={reset}><KeyRound size={15}/>Reset PIN</button></>}
    <button type="button" className="button" disabled={busy} onClick={archive}>{teacher.archived?<><RotateCcw size={15}/>Restore</>:<><Archive size={15}/>Archive</>}</button></div>
  </>}
 </div></>;
}

function TeachersTab({school}){
 const [list,setList]=useState(null),[error,setError]=useState(''),[archived,setArchived]=useState(false),[sheet,setSheet]=useState(null),[picked,setPicked]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[n,setN]=useState(0);
 useEffect(()=>{let live=true;setError('');call(school,{action:'teachers'}).then(d=>{if(live)setList(d.teachers);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[school,n]);
 if(error&&!list)return <div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>setN(x=>x+1)}><RefreshCw size={14}/>Try again</button></div>;
 if(!list)return <div className="ts-skeleton" aria-busy="true"><span/><span/></div>;
 const rows=list.filter(t=>t.archived===archived),names=rows.map(t=>t.name),chosen=picked.filter(x=>names.includes(x));
 const saved=d=>{if(d.teachers)setList(d.teachers);};
 async function many(){
  if(!window.confirm((archived?'Restore ':'Archive ')+chosen.length+(chosen.length===1?' teacher':' teachers')+'?'+(archived?'':' Their lesson plans, evidence and reviews are kept.')))return;
  setBusy(true);setError('');setNotice('');
  try{const d=await call(school,{action:archived?'teacher-restore':'teacher-archive',teachers:chosen});saved(d);setPicked([]);setNotice((d.changed||0)+(archived?' restored.':' archived.'));}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const sheetTeacher=sheet&&sheet!=='new'?list.find(t=>t.name===sheet)||null:null;
 return <div className="pp">
  <div className="pp-bar"><p className="pc-sum pp-count"><b>{rows.length}</b> {archived?'archived':''} {rows.length===1?'teacher':'teachers'}</p>
   <div className="pc-actions pp-tools">
    {!archived&&<button type="button" className="button primary" onClick={()=>setSheet('new')}><Plus size={15}/>Add teacher</button>}
    {chosen.length>0&&<button type="button" className="button" disabled={busy} onClick={()=>void many()}>{archived?<><RotateCcw size={15}/>Restore {chosen.length}</>:<><Archive size={15}/>Archive {chosen.length}</>}</button>}
    <button type="button" className="text-button" aria-pressed={archived} onClick={()=>{setArchived(a=>!a);setPicked([]);setNotice('');}}>{archived?'Back to current teachers':'Archived teachers'}</button>
   </div></div>
  {error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert success" role="status">{notice}</div>}
  {!rows.length?<div className="ta-card ta-empty"><p>{archived?'No archived teachers.':'No teachers yet. Add your teachers so they can sign in on the school link.'}</p></div>:<section className="ta-card">
   <div className="table-scroll"><table className="sc-table pp-table pp-list pp-teachers"><thead><tr><th className="pp-pick"><input type="checkbox" aria-label="Tick every teacher" checked={chosen.length>0&&chosen.length===names.length} onChange={e=>setPicked(e.target.checked?names:[])}/></th><th>Teacher</th><th>Mobile</th><th>Sign-in</th><th aria-label="Edit"/></tr></thead>
    <tbody>{rows.map(t=><tr key={t.name}><td className="pp-pick"><input type="checkbox" aria-label={'Tick '+t.name} checked={chosen.includes(t.name)} onChange={()=>setPicked(x=>x.includes(t.name)?x.filter(y=>y!==t.name):[...x,t.name])}/></td>
     <td data-label="Student"><b>{t.name}</b>{!t.added&&<small>From usage reports</small>}</td><td data-label="Mobile">{t.masked||<small className="pp-none">Not added</small>}</td>
     <td data-label="Last changed"><small>{t.archived?'Archived':PIN_LABEL[t.pin]||PIN_LABEL.default}</small></td>
     <td className="pp-edit"><button type="button" className="button" aria-label={'Edit '+t.name} onClick={()=>setSheet(t.name)}><Pencil size={14}/>Edit</button></td></tr>)}</tbody></table></div>
  </section>}
  <p className="ta-note pp-foot">Archived teachers leave the school link and lists; their lesson plans, evidence and reviews are kept. A PIN reset sends them back to the school’s default PIN. Mobiles are seen by school leaders and School Success only. A teacher with a saved mobile who has set their own PIN can also sign in at schoolsuccess.in with mobile + PIN.</p>
  {sheet&&(sheet==='new'||sheetTeacher)&&<TeacherSheet key={sheet} school={school} teacher={sheetTeacher} onSaved={saved} onClose={()=>setSheet(null)}/>}
 </div>;
}

const ROLE_NOTE={'School management':'Everything a principal sees, for the whole school.','Principal':'The school’s review dashboard: lessons, evidence, feedback, visits and teacher PINs.','Coordinator':'The same review dashboard as the principal.','Admissions counsellor':'School Growth 360° only (enquiries and campaigns), when it is switched on.'};
function LeaderSheet({school,leader,viewer,startingPassword,onSaved,onClose}){
 const isNew=!leader,titles=isNew||leader.canChangeTitle?LEADER_TITLES.filter(t=>viewer.includes(t)):[];
 const [f,setF]=useState({name:leader?.name||'',title:leader?.title||titles.find(t=>t==='Coordinator')||titles[0]||'',mobile:'',password:startingPassword});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function run(body,message,close){
  setBusy(true);setError('');setNotice('');
  try{const d=await call(school,body);onSaved(d);if(close)onClose(message);else setNotice(message);}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const add=()=>{
  if(!normaliseMobile(f.mobile)){setError('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9).');return;}
  run({action:'leader-add',name:f.name,title:f.title,mobile:f.mobile,password:f.password},f.name.trim()+' can now sign in at schoolsuccess.in with mobile '+normaliseMobile(f.mobile)+' and the starting password '+f.password+'. At first sign-in they choose their own password.',true);
 };
 const save=()=>{const body={action:'leader-edit',userId:leader.userId};if(f.name.trim()!==leader.name)body.name=f.name;if(leader.canChangeTitle&&f.title!==leader.title)body.title=f.title;
  if(!body.name&&!body.title){onClose();return;}run(body,'Saved.',true);};
 const reset=()=>{if(window.confirm('Reset '+leader.name+'’s password to '+startingPassword+'? They choose a new one at their next sign-in.'))run({action:'leader-reset',userId:leader.userId,password:startingPassword},'Password reset. '+leader.name+' signs in with '+startingPassword+' and chooses a new one.');};
 const remove=()=>{if(window.confirm('Remove '+leader.name+' ('+leader.title+') from '+school+'? They can no longer open your school. Their sign-in is kept, and School Success can restore it.'))run({action:'leader-remove',userId:leader.userId},leader.name+' was removed. School Success can restore them if needed.',true);};
 return <><div className="ta-sheet-bg" onClick={()=>onClose()}/><div className="ta-sheet pc-sheet pp-sheet" role="dialog" aria-modal="true" aria-label={isNew?'Add a leader':'Edit: '+leader.name}>
  <div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={()=>onClose()}><X size={18}/></button>
  <h2 className="ta-more-title">{isNew?'Add a leader':leader.self?'Your details':leader.name}</h2>
  {!isNew&&<p className="pc-who">{leader.title} · {leader.masked||'No mobile'} · {leader.status}</p>}
  {leader?.shared&&<p className="ta-note">{leader.self?'You are':'This person is'} also a leader at another school, so School Success changes {leader.self?'your':'their'} details.</p>}
  {(isNew||leader.canEdit)&&<label className="pc-field"><span>Full name</span><input value={f.name} maxLength={160} onChange={e=>setF({...f,name:e.target.value})}/></label>}
  {titles.length>0&&<div className="pp-roles" role="radiogroup" aria-label="Role">{titles.map(t=><label key={t} className={'pp-role'+(f.title===t?' on':'')}><input type="radio" name="pp-role" checked={f.title===t} onChange={()=>setF({...f,title:t})}/><span><b>{t}</b><small>{ROLE_NOTE[t]}</small></span></label>)}</div>}
  {isNew&&<>
   <label className="pc-field"><span>Mobile number (they sign in with it)</span><input type="tel" inputMode="numeric" autoComplete="off" maxLength={16} placeholder="98765 43210" value={f.mobile} onChange={e=>setF({...f,mobile:e.target.value})}/></label>
   <label className="pc-field"><span>Starting password</span><input value={f.password} minLength={6} maxLength={128} autoComplete="off" onChange={e=>setF({...f,password:e.target.value})}/></label>
   <p className="ta-note">They sign in at schoolsuccess.in with this mobile number and starting password, then choose their own password. A mobile number that already has a sign-in cannot be used again.</p>
  </>}
  {error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert success" role="status">{notice}</div>}
  <div className="pc-actions">
   {isNew?<button type="button" className="button primary" disabled={busy||f.name.trim().length<2||!f.mobile.trim()||f.password.length<6} onClick={add}>{busy?'Saving…':'Add '+(f.title==='Admissions counsellor'?'counsellor':'leader')}</button>:<>
    {leader.canEdit&&<button type="button" className="button primary" disabled={busy||f.name.trim().length<2} onClick={save}>{busy?'Saving…':'Save'}</button>}
    {leader.canReset&&<button type="button" className="button" disabled={busy} onClick={reset}><KeyRound size={15}/>Reset password</button>}
    {leader.canRemove&&<button type="button" className="button" disabled={busy} onClick={remove}><Archive size={15}/>Remove</button>}</>}
  </div>
 </div></>;
}

function LeadersTab({school,viewer}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[sheet,setSheet]=useState(null),[notice,setNotice]=useState(''),[n,setN]=useState(0);
 useEffect(()=>{let live=true;setError('');call(school,{action:'leaders'}).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[school,n]);
 if(error&&!data)return <div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>setN(x=>x+1)}><RefreshCw size={14}/>Try again</button></div>;
 if(!data)return <div className="ts-skeleton" aria-busy="true"><span/><span/></div>;
 const can=managedTitles(viewer),rows=data.leaders;
 const saved=d=>{if(d.leaders)setData(x=>({...x,leaders:d.leaders}));};
 const open=rows.find(l=>l.userId===sheet)||null;
 return <div className="pp">
  <div className="pp-bar"><p className="pc-sum pp-count"><b>{rows.length}</b> {rows.length===1?'sign-in':'sign-ins'}</p>
   <div className="pc-actions pp-tools">{can.length>0&&<button type="button" className="button primary" onClick={()=>{setNotice('');setSheet('new');}}><Plus size={15}/>Add a leader</button>}</div></div>
  {notice&&<div className="alert success" role="status">{notice}</div>}
  {!rows.length?<div className="ta-card ta-empty"><p>No principal or coordinator sign-ins yet.</p></div>:<section className="ta-card">
   <div className="table-scroll"><table className="sc-table pp-table pp-list pp-leaders"><thead><tr><th>Name</th><th>Role</th><th>Mobile</th><th>Sign-in</th><th aria-label="Edit"/></tr></thead>
    <tbody>{rows.map(l=><tr key={l.userId}><td data-label="Name"><b>{l.name||'(no name)'}</b>{l.self&&<small>You</small>}</td><td data-label="Role">{l.title||'School leader'}</td>
     <td data-label="Mobile">{l.masked||<small className="pp-none">Not on file</small>}</td><td data-label="Sign-in"><small>{l.status}</small></td>
     <td className="pp-edit">{(l.canEdit||l.canReset||l.canRemove)?<button type="button" className="button" aria-label={'Edit '+(l.name||'leader')} onClick={()=>{setNotice('');setSheet(l.userId);}}><Pencil size={14}/>{l.self?'My details':'Edit'}</button>:null}</td></tr>)}</tbody></table></div>
  </section>}
  <p className="ta-note pp-foot">{can.includes('School management')?'You can add, change and remove every role.':can.length?'You can add, change and remove principals, coordinators and admissions counsellors. School management sign-ins are changed by School management.':'School management and the principal add and remove leaders. You can fix your own name.'} Nobody can remove themselves, and the school always keeps at least one Principal or School management sign-in. Removed sign-ins are kept; School Success can restore them.</p>
  {sheet&&(sheet==='new'||open)&&<LeaderSheet key={sheet} school={school} leader={open} viewer={can} startingPassword={data.startingPassword||'123456'} onSaved={saved} onClose={m=>{setSheet(null);if(m)setNotice(m);}}/>}
 </div>;
}

// People: Students and parents · Teachers · Principals and coordinators.
export default function People({school,only='',viewer=null}){
 const [tab,setTab]=useState('students');
 if(only==='students')return <StudentsTab school={school}/>;
 // Team › Teachers and Team › Principals and coordinators (five areas, 14 December 2026).
 if(only==='teachers')return <TeachersTab school={school}/>;
 if(only==='leaders'&&viewer)return <LeadersTab school={school} viewer={viewer}/>;
 const tabs=[['students','Students and parents'],['teachers','Teachers'],...(viewer?[['leaders','Principals and coordinators']]:[])];
 return <>
  <div className="ta-filters pp-tabs" role="tablist" aria-label="People">{tabs.map(([k,l])=><button type="button" role="tab" key={k} aria-selected={tab===k} className={'ta-chip'+(tab===k?' on':'')} onClick={()=>setTab(k)}>{l}</button>)}</div>
  {tab==='teachers'?<TeachersTab school={school}/>:tab==='leaders'&&viewer?<LeadersTab school={school} viewer={viewer}/>:<StudentsTab school={school}/>}
 </>;
}

// User management › Students and parents (owner decision, 14 December 2026): Super Admin and consultants see the same
// screen as school leaders, for one school at a time (consultants: their assigned schools). Same list, same rules.
export function PeopleAdmin({schools,initialSchool=''}){
 const [school,setSchool]=useState(initialSchool&&schools.includes(initialSchool)?initialSchool:schools.length===1?schools[0]:'');
 return <section className="card students-admin pp-admin">
  <div className="card-head"><div><h2>Students and parents</h2><p>The same list the school’s principal, coordinators and class teachers see. Roll number, first name and class, and parents’ names and mobiles where Parent connect is on. Children who leave are archived, never deleted.</p></div></div>
  <div className="sa-bar"><label className="field"><span>School</span><select value={school} onChange={e=>setSchool(e.target.value)}><option value="">Choose a school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label></div>
  {school?<People key={school} school={school} only="students"/>:<p className="hint">Choose a school to see its students and parents.</p>}
 </section>;
}
