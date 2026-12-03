'use client';
import {useEffect,useState} from 'react';
import {Plus,Upload,Eye,Send,Download,BookOpen,PencilLine} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {GRADES} from '@/lib/school-success/students';
import {KINDS,TEMPLATES} from '@/lib/school-success/library';
import {pluralName} from '@/lib/school-success/library-layout';
import LibraryReader from './library-reader';
import LibraryEditor from './library-editor';

// School Success → Library (owner decision, 30 November 2026). Super Admin creates a book, uploads its spreadsheet
// (one row per letter; checked before saving), previews the draft in the reader and publishes it as a numbered
// version, or edits it in the book editor (library-editor.jsx, 3 December 2026). Consultants open published books read only. Teachers see published books only when the pilot is on.
export default function LibraryAdmin({isSuper}){
 const [data,setData]=useState(null),[form,setForm]=useState(null),[file,setFile]=useState(null),[preview,setPreview]=useState(null),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[editing,setEditing]=useState(null);
 async function load(){const r=await successFetch('/api/school-success/library'),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'The Library could not be opened');setData(v);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function post(body,message){setBusy(body.action+(body.id||''));setError('');setNotice('');
  try{const r=await successFetch('/api/school-success/library',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Please try again.');await load();setNotice(message(v.book));return true;}
  catch(e){setError(e.message);return false;}finally{setBusy('');}}
 async function open(id,draft){setBusy('open'+id);setError('');try{const r=await successFetch('/api/school-success/library?book='+encodeURIComponent(id)+(draft?'&draft=1':'')),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'This book could not be opened');setPreview(v.book);}catch(e){setError(e.message);}finally{setBusy('');}}
 // A spreadsheet opens in the editor, so it is checked, previewed and saved in one place (3 December 2026).
 function pickFile(id,f){if(!f)return;if(f.size>1000000){setError('Choose a file under 1 MB');return;}setError('');setNotice('');setConfirm('');setFile(f);setEditing(id);}
 const n=(c,item)=>c+' '+(c===1?(item||'Letter').toLowerCase():pluralName((item||'Letter').toLowerCase()));
 if(preview)return <section className="card"><div className="card-head"><div><h2>{preview.title}{preview.draft?' · draft preview':' · v'+preview.version}</h2><p>{preview.draft?'This is how teachers will see the book once it is published.':'The published version teachers see.'}</p></div><button className="button" onClick={()=>setPreview(null)}>Close preview</button></div><LibraryReader preview={preview} onExit={()=>setPreview(null)}/></section>;
 if(editing&&isSuper&&data)return <LibraryEditor key={editing} entry={data.index.books.find(b=>b.id===editing)} initialFile={file} onClose={()=>{setEditing(null);setFile(null);load().catch(e=>setError(e.message));}} onChanged={()=>load().catch(()=>{})}/>;
 if(!data)return <section className="card"><h2>Library</h2>{error?<div role="alert" className="alert error">{error}</div>:<p className="hint">Loading…</p>}</section>;
 const books=isSuper?data.index.books:data.books.map(b=>({...b,current:b.version,versions:[{n:b.version,letters:b.letters}]}));
 return <section className="card library-admin">
  <div className="card-head"><div><h2>Library books</h2><p>{isSuper?'Edit a book page by page (Edit book) or upload it as a spreadsheet (one row per letter or lesson), check it in the editor, then publish it. A Chapter book has your own chapters, lessons and pages. A published version never changes: a fix is a new version. Teachers see published books only when the Library pilot is on for them (User Management → Library pilot).':'Published books, as teachers in the pilot see them.'}</p></div>{isSuper&&<button className="button primary" onClick={()=>setForm({title:'',grade:'LKG',kind:'reading'})}><Plus size={15}/>New book</button>}</div>
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  {form&&<form className="sa-panel" onSubmit={async e=>{e.preventDefault();if(await post({action:'create',...form},b=>b.title+' added. Upload its spreadsheet next.'))setForm(null);}}>
   <h3>New book</h3><div className="form-grid la-form"><label className="field"><span>Title</span><input required maxLength={80} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Reading Book"/></label>
   <label className="field"><span>Class</span><select value={form.grade} onChange={e=>setForm({...form,grade:e.target.value})}>{GRADES.map(g=><option key={g}>{g}</option>)}</select></label>
   <label className="field"><span>Kind</span><select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}>{Object.entries(KINDS).map(([k,l])=><option key={k} value={k}>{l} ({k==='reading'?'Reading and Writing lessons for each letter':k==='chapter'?'your own chapters, lessons and pages':'Big · Small letter pages'})</option>)}</select></label></div>
   <div className="modal-actions"><button type="button" className="button" onClick={()=>setForm(null)}>Cancel</button><button className="button primary" disabled={busy==='create'}>Add book</button></div></form>}
  {books.length===0?<div className="empty"><div className="empty-icon"><BookOpen size={25}/></div><h3>No books yet</h3><p>{isSuper?'Add a book, then upload its spreadsheet.':'Books appear here when Super Admin publishes them.'}</p></div>:
  <div className="la-books">{books.map(b=><div key={b.id} className="la-book">
   <div className="la-main"><div><b>{b.title}</b><small>{b.grade} · {KINDS[b.kind]} · {b.current?`Published v${b.current} (${n(b.versions.find(v=>v.n===b.current)?.letters||0,b.versions.find(v=>v.n===b.current)?.item)})`:'Not published'}{isSuper&&b.draft?` · Draft saved ${String(b.draft.at).slice(0,10)} (${n(b.draft.letters,b.draft.item)})`:''}</small></div>
    <div className="actions">{b.current>0&&<button className="button" disabled={busy==='open'+b.id} onClick={()=>open(b.id,false)}><BookOpen size={14}/>Open v{b.current}</button>}
     {isSuper&&<><button className="button primary" onClick={()=>{setFile(null);setConfirm('');setEditing(b.id);}}><PencilLine size={14}/>Edit book</button><a className="button" download={b.id+'-template.csv'} href={'data:text/csv;charset=utf-8,'+encodeURIComponent(TEMPLATES[b.kind])}><Download size={14}/>Template</a><label className="button"><Upload size={14}/>Upload spreadsheet<input type="file" hidden accept=".csv,.tsv,.txt,text/csv" aria-label={'Spreadsheet for '+b.title} onChange={e=>{pickFile(b.id,e.target.files?.[0]);e.target.value='';}}/></label>
     {b.draft&&<><button className="button" disabled={busy==='open'+b.id} onClick={()=>open(b.id,true)}><Eye size={14}/>Preview draft</button><button className="button primary" onClick={()=>setConfirm(b.id)}><Send size={14}/>Publish v{(b.versions.at(-1)?.n||0)+1}</button></>}</>}</div></div>
   {confirm===b.id&&<div className="la-confirm"><p>Publish the draft of <b>{b.title}</b> as version {(b.versions.at(-1)?.n||0)+1}? Teachers in the pilot see it straight away. Lesson plans made from older versions keep their version.</p><div className="modal-actions"><button className="button" onClick={()=>setConfirm('')}>Cancel</button><button className="button primary" disabled={busy==='publish'+b.id} onClick={async()=>{if(await post({action:'publish',id:b.id},x=>`${x.title} v${x.current} published`))setConfirm('');}}>Publish</button></div></div>}
  </div>)}</div>}
 </section>;
}
