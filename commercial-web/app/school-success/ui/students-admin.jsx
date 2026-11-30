'use client';
import {useEffect,useState} from 'react';
import {Upload,UserPlus,Archive,RotateCcw,Pencil,Download,ShieldCheck} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {parseRosterText,previewImport,ROSTER_TEMPLATE,GRADES,SECTIONS,classLabel} from '@/lib/school-success/students';
import {pilotOpen} from '@/lib/school-success/library-pilot';

const STATUS={new:['New','green'],update:['Name update','blue'],same:['Already on the list','muted'],error:['Not added','red']};
// User Management → Students (owner decision, 30 November 2026). Children of one school for the Library pilot:
// roll number, first name and class only. Upload a spreadsheet (checked before anything is saved), add one child,
// edit, archive and restore. Children are never deleted.
export default function StudentsAdmin({schools,initialSchool=''}){
 const [school,setSchool]=useState(initialSchool&&schools.includes(initialSchool)?initialSchool:schools.length===1?schools[0]:'');
 const [data,setData]=useState(null),[pilot,setPilot]=useState(null),[cls,setCls]=useState(''),[view,setView]=useState('active'),[picked,setPicked]=useState(new Set());
 const [upload,setUpload]=useState(null),[form,setForm]=useState(null),[edit,setEdit]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function call(method,body){
  const res=await successFetch('/api/school-success/students'+(method==='GET'?'?school='+encodeURIComponent(school):''),method==='GET'?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({school,...body})});
  const out=await res.json().catch(()=>({}));if(!res.ok)throw Error(out.error||'Please try again.');return out;
 }
 useEffect(()=>{successFetch('/api/school-success/library-pilot').then(r=>r.ok?r.json():null).then(v=>setPilot(v?.pilot||null)).catch(()=>{});},[]);
 useEffect(()=>{setData(null);setPicked(new Set());setUpload(null);setForm(null);setEdit(null);setError('');setNotice('');if(!school)return;
  let live=true;setBusy('load');call('GET').then(v=>{if(live){setData(v);setCls(c=>v.classes.some(x=>x.cls===c)?c:(v.classes[0]?.cls||''));}}).catch(e=>live&&setError(e.message)).finally(()=>live&&setBusy(''));return()=>{live=false;};
 },[school]);// eslint-disable-line react-hooks/exhaustive-deps
 async function change(body,message){setBusy(body.action);setError('');setNotice('');
  try{const v=await call('POST',body);setData(v);setPicked(new Set());if(!v.classes.some(x=>x.cls===cls))setCls(v.classes[0]?.cls||'');setNotice(message(v.summary||{}));return true;}
  catch(e){setError(e.message);return false;}finally{setBusy('');}}
 async function readFile(file){if(!file)return;if(file.size>500000){setError('Choose a file under 500 KB');return;}
  const parsed=parseRosterText(await file.text());
  if(parsed.error){setUpload({name:file.name,rows:[],error:parsed.error});return;}
  const p=previewImport(data,parsed.rows);setUpload({name:file.name,source:parsed.rows,rows:p.rows,error:p.error||'',extra:parsed.extraColumns});}
 const students=(data?.students||[]).filter(s=>(view==='archived')===s.archived&&(!cls||classLabel(s)===cls)).sort((a,b)=>a.roll.localeCompare(b.roll,undefined,{numeric:true}));
 const count=st=>(upload?.rows||[]).filter(r=>r.status===st).length,canImport=upload&&!upload.error&&!count('error')&&(count('new')+count('update'))>0;
 const p=pilot?.schools?.[school],pilotText=!pilot?'':!p?.on?'Library pilot is off for this school':p.teachers==='all'?'Library pilot is on for every teacher':'Library pilot is on for '+p.teachers.length+' chosen '+(p.teachers.length===1?'teacher':'teachers');
 const toggle=id=>setPicked(s=>{const n=new Set(s);n.has(id)?n.delete(id):n.add(id);return n;});
 return <section className="card students-admin">
  <div className="card-head"><div><h2>Students</h2><p>For the Library pilot's letter and group checks. Roll number, first name and class only: no surnames, phone numbers, addresses, dates of birth or photos. Children who leave are archived, never deleted.</p></div></div>
  <div className="sa-bar"><label className="field"><span>School</span><select value={school} onChange={e=>setSchool(e.target.value)}><option value="">Choose a school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label>
   {school&&pilotText&&<span className={'pill '+(pilotOpen(pilot,school)?'green':'amber')}><ShieldCheck size={12}/> {pilotText}</span>}</div>
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  {!school?<p className="hint">Choose a school to see and upload its children.</p>:busy==='load'&&!data?<p className="hint">Loading…</p>:data&&<>
   <div className="section-actions">
    <button className="button primary" onClick={()=>{setUpload({rows:[]});setForm(null);}}><Upload size={15}/>Upload students</button>
    <button className="button" onClick={()=>{setForm({roll:'',name:'',grade:'LKG',section:'A'});setUpload(null);}}><UserPlus size={15}/>Add one child</button>
    <a className="button" download="students-template.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(ROSTER_TEMPLATE)}><Download size={15}/>Template</a>
   </div>
   {upload&&<div className="sa-panel"><h3>Upload students · {school}</h3><p className="hint">A CSV with the headings <code>roll_no</code>, <code>first_name</code> and <code>class</code> (for example "LKG A"). Nothing is saved until you confirm. A child already in the class with the same roll number keeps their record; only a changed first name is updated.</p>
    <input type="file" accept=".csv,.txt,.tsv,text/csv" aria-label="Students file" onChange={e=>readFile(e.target.files?.[0])}/>
    {upload.error&&<div role="alert" className="alert error">{upload.error}</div>}
    {upload.extra&&<p className="hint">Other columns in the file are ignored and not stored.</p>}
    {upload.rows.length>0&&<><p className="sa-count"><b>{count('new')}</b> new · <b>{count('update')}</b> name updates · <b>{count('same')}</b> already on the list · <b className={count('error')?'sa-bad':''}>{count('error')}</b> with problems</p>
     <div className="table-scroll sa-preview"><table><thead><tr><th>Row</th><th>Roll</th><th>First name</th><th>Class</th><th>Result</th></tr></thead><tbody>{upload.rows.map(r=><tr key={r.line}><td>{r.line}</td><td>{r.roll}</td><td>{r.name}</td><td>{r.cls}</td><td><span className={'pill sa-'+STATUS[r.status][1]}>{STATUS[r.status][0]}</span>{r.note&&<small>{r.note}</small>}</td></tr>)}</tbody></table></div>
     {count('error')>0&&<p className="hint">Fix the rows marked "Not added" in your file and choose it again.</p>}</>}
    <div className="modal-actions"><button className="button" onClick={()=>setUpload(null)}>Cancel</button><button className="button primary" disabled={!canImport||busy==='import'} onClick={async()=>{if(await change({action:'import',rows:upload.source},s=>`${s.added} added · ${s.updated} updated in ${school}`))setUpload(null);}}>{busy==='import'?'Saving…':`Add ${count('new')} · update ${count('update')}`}</button></div></div>}
   {form&&<form className="sa-panel" onSubmit={async e=>{e.preventDefault();if(await change({action:'add',roll:form.roll,name:form.name,cls:form.grade+' '+form.section},()=>`${form.name.trim().split(' ')[0]} added to ${form.grade} ${form.section}`.trim()))setForm(null);}}>
    <h3>Add one child</h3><div className="form-grid sa-form"><label className="field"><span>Roll number</span><input required maxLength={10} value={form.roll} onChange={e=>setForm({...form,roll:e.target.value})}/></label><label className="field"><span>First name</span><input required maxLength={40} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
     <label className="field"><span>Class</span><select value={form.grade} onChange={e=>setForm({...form,grade:e.target.value})}>{GRADES.map(g=><option key={g}>{g}</option>)}</select></label><label className="field"><span>Section</span><select value={form.section} onChange={e=>setForm({...form,section:e.target.value})}><option value="">None</option>{SECTIONS.map(s=><option key={s}>{s}</option>)}</select></label></div>
    <div className="modal-actions"><button type="button" className="button" onClick={()=>setForm(null)}>Cancel</button><button className="button primary" disabled={busy==='add'}>{busy==='add'?'Saving…':'Add child'}</button></div></form>}
   {data.classes.length===0?<div className="empty"><h3>No children yet</h3><p>Upload a spreadsheet or add children one at a time.</p></div>:<>
    <div className="sa-classes" role="tablist" aria-label="Classes">{data.classes.map(c=><button key={c.cls} role="tab" aria-selected={cls===c.cls} className={'chip'+(cls===c.cls?' on':'')} onClick={()=>{setCls(c.cls);setPicked(new Set());}}>{c.cls} · {c.active}</button>)}</div>
    <div className="sa-tools"><div className="tabs compact">{[['active','Active'],['archived','Archived']].map(([k,l])=><button key={k} className={view===k?'selected':''} onClick={()=>{setView(k);setPicked(new Set());}}>{l} ({(data.students||[]).filter(s=>(k==='archived')===s.archived&&(!cls||classLabel(s)===cls)).length})</button>)}</div>
     {picked.size>0&&<button className="button" disabled={Boolean(busy)} onClick={()=>change({action:view==='active'?'archive':'restore',ids:[...picked]},s=>`${s.changed} ${s.changed===1?'child':'children'} ${view==='active'?'archived':'restored'}`)}>{view==='active'?<><Archive size={14}/>Archive {picked.size}</>:<><RotateCcw size={14}/>Restore {picked.size}</>}</button>}</div>
    {students.length===0?<p className="hint">{view==='archived'?'No archived children in this class.':'No active children in this class.'}</p>:<div className="table-scroll"><table className="sa-table"><thead><tr><th><input type="checkbox" aria-label="Select all" checked={students.length>0&&students.every(s=>picked.has(s.id))} onChange={e=>setPicked(e.target.checked?new Set(students.map(s=>s.id)):new Set())}/></th><th>Roll</th><th>First name</th><th>Class</th><th>Added</th><th></th></tr></thead>
     <tbody>{students.map(s=>edit?.id===s.id?<tr key={s.id}><td/><td><input aria-label="Roll number" value={edit.roll} maxLength={10} onChange={e=>setEdit({...edit,roll:e.target.value})}/></td><td><input aria-label="First name" value={edit.name} maxLength={40} onChange={e=>setEdit({...edit,name:e.target.value})}/></td><td><input aria-label="Class" value={edit.cls} maxLength={20} onChange={e=>setEdit({...edit,cls:e.target.value})}/></td><td/><td className="sa-row-actions"><button className="button" onClick={()=>setEdit(null)}>Cancel</button><button className="button primary" disabled={busy==='edit'} onClick={async()=>{if(await change({action:'edit',...edit},()=>'Saved'))setEdit(null);}}>Save</button></td></tr>
      :<tr key={s.id}><td><input type="checkbox" aria-label={'Select roll '+s.roll} checked={picked.has(s.id)} onChange={()=>toggle(s.id)}/></td><td>{s.roll}</td><td><b>{s.name}</b></td><td>{classLabel(s)}</td><td><small>{s.archived?'Archived '+(s.archivedAt||'').slice(0,10):(s.addedAt||'').slice(0,10)}</small></td><td className="sa-row-actions">{!s.archived&&<button className="text-button" onClick={()=>setEdit({id:s.id,roll:s.roll,name:s.name,cls:classLabel(s)})}><Pencil size={13}/>Edit</button>}</td></tr>)}</tbody></table></div>}
   </>}
  </>}
 </section>;
}
