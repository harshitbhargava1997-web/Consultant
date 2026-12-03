'use client';
import {useEffect,useState} from 'react';
import {Plus,Upload,Eye,Send,Download,BookOpen,PencilLine} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {GRADES} from '@/lib/school-success/students';
import {KINDS,TEMPLATES,parseBookText,checkBookRows} from '@/lib/school-success/library';
import LibraryReader from './library-reader';
import LibraryEditor from './library-editor';

// School Success → Library (owner decision, 30 November 2026). Super Admin creates a book, uploads its spreadsheet
// (one row per letter; checked before saving), previews the draft in the reader and publishes it as a numbered
// version, or edits it in the book editor (library-editor.jsx, 3 December 2026). Consultants open published books read only. Teachers see published books only when the pilot is on.
export default function LibraryAdmin({isSuper}){
 const [data,setData]=useState(null),[form,setForm]=useState(null),[upload,setUpload]=useState(null),[preview,setPreview]=useState(null),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[editing,setEditing]=useState(null);
 async function load(){const r=await successFetch('/api/school-success/library'),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'The Library could not be opened');setData(v);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function post(body,message){setBusy(body.action+(body.id||''));setError('');setNotice('');
  try{const r=await successFetch('/api/school-success/library',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Please try again.');await load();setNotice(message(v.book));return true;}
  catch(e){setError(e.message);return false;}finally{setBusy('');}}
 async function open(id,draft){setBusy('open'+id);setError('');try{const r=await successFetch('/api/school-success/library?book='+encodeURIComponent(id)+(draft?'&draft=1':'')),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'This book could not be opened');setPreview(v.book);}catch(e){setError(e.message);}finally{setBusy('');}}
 async function readFile(book,file){if(!file)return;if(file.size>1000000){setError('Choose a file under 1 MB');return;}
  const parsed=parseBookText(await file.text(),book.kind);if(parsed.error){setUpload({book,name:file.name,error:parsed.error,rows:[],letters:[],problems:[]});return;}
  const {letters,problems}=checkBookRows(parsed.rows,book.kind);setUpload({book,name:file.name,rows:parsed.rows,letters,problems});}
 if(preview)return <section className="card"><div className="card-head"><div><h2>{preview.title}{preview.draft?' · draft preview':' · v'+preview.version}</h2><p>{preview.draft?'This is how teachers will see the book once it is published.':'The published version teachers see.'}</p></div><button className="button" onClick={()=>setPreview(null)}>Close preview</button></div><LibraryReader preview={preview} onExit={()=>setPreview(null)}/></section>;
 if(editing&&isSuper&&data)return <LibraryEditor key={editing} entry={data.index.books.find(b=>b.id===editing)} onClose={()=>{setEditing(null);load().catch(e=>setError(e.message));}} onChanged={()=>load().catch(()=>{})}/>;
 if(!data)return <section className="card"><h2>Library</h2>{error?<div role="alert" className="alert error">{error}</div>:<p className="hint">Loading…</p>}</section>;
 const books=isSuper?data.index.books:data.books.map(b=>({...b,current:b.version,versions:[{n:b.version,letters:b.letters}]}));
 return <section className="card library-admin">
  <div className="card-head"><div><h2>Library books</h2><p>{isSuper?'Edit a book letter by letter (Edit book) or upload it as a spreadsheet (one row per letter), preview the draft, then publish it. A published version never changes: a fix is a new version. Teachers see published books only when the Library pilot is on for them (User Management → Library pilot).':'Published books, as teachers in the pilot see them.'}</p></div>{isSuper&&<button className="button primary" onClick={()=>setForm({title:'',grade:'LKG',kind:'reading'})}><Plus size={15}/>New book</button>}</div>
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  {form&&<form className="sa-panel" onSubmit={async e=>{e.preventDefault();if(await post({action:'create',...form},b=>b.title+' added. Upload its spreadsheet next.'))setForm(null);}}>
   <h3>New book</h3><div className="form-grid la-form"><label className="field"><span>Title</span><input required maxLength={80} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Reading Book"/></label>
   <label className="field"><span>Class</span><select value={form.grade} onChange={e=>setForm({...form,grade:e.target.value})}>{GRADES.map(g=><option key={g}>{g}</option>)}</select></label>
   <label className="field"><span>Kind</span><select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}>{Object.entries(KINDS).map(([k,l])=><option key={k} value={k}>{l} ({k==='reading'?'Reading and Writing lessons for each letter':'Big · Small letter pages'})</option>)}</select></label></div>
   <div className="modal-actions"><button type="button" className="button" onClick={()=>setForm(null)}>Cancel</button><button className="button primary" disabled={busy==='create'}>Add book</button></div></form>}
  {books.length===0?<div className="empty"><div className="empty-icon"><BookOpen size={25}/></div><h3>No books yet</h3><p>{isSuper?'Add a book, then upload its spreadsheet.':'Books appear here when Super Admin publishes them.'}</p></div>:
  <div className="la-books">{books.map(b=><div key={b.id} className="la-book">
   <div className="la-main"><div><b>{b.title}</b><small>{b.grade} · {KINDS[b.kind]} · {b.current?`Published v${b.current} (${b.versions.find(v=>v.n===b.current)?.letters||0} letters)`:'Not published'}{isSuper&&b.draft?` · Draft saved ${String(b.draft.at).slice(0,10)} (${b.draft.letters} letters)`:''}</small></div>
    <div className="actions">{b.current>0&&<button className="button" disabled={busy==='open'+b.id} onClick={()=>open(b.id,false)}><BookOpen size={14}/>Open v{b.current}</button>}
     {isSuper&&<><button className="button primary" onClick={()=>{setUpload(null);setConfirm('');setEditing(b.id);}}><PencilLine size={14}/>Edit book</button><a className="button" download={b.id+'-template.csv'} href={'data:text/csv;charset=utf-8,'+encodeURIComponent(TEMPLATES[b.kind])}><Download size={14}/>Template</a><button className="button" onClick={()=>{setUpload({book:b,rows:[],letters:[],problems:[]});setConfirm('');}}><Upload size={14}/>Upload spreadsheet</button>
     {b.draft&&<><button className="button" disabled={busy==='open'+b.id} onClick={()=>open(b.id,true)}><Eye size={14}/>Preview draft</button><button className="button primary" onClick={()=>setConfirm(b.id)}><Send size={14}/>Publish v{(b.versions.at(-1)?.n||0)+1}</button></>}</>}</div></div>
   {confirm===b.id&&<div className="la-confirm"><p>Publish the draft of <b>{b.title}</b> as version {(b.versions.at(-1)?.n||0)+1}? Teachers in the pilot see it straight away. Lesson plans made from older versions keep their version.</p><div className="modal-actions"><button className="button" onClick={()=>setConfirm('')}>Cancel</button><button className="button primary" disabled={busy==='publish'+b.id} onClick={async()=>{if(await post({action:'publish',id:b.id},x=>`${x.title} v${x.current} published`))setConfirm('');}}>Publish</button></div></div>}
   {upload?.book.id===b.id&&<div className="sa-panel"><h3>Upload spreadsheet · {b.title}</h3><p className="hint">Use the template's headings. Lists (words, blends) are separated by <code>|</code>; story and rhyme lines by <code>//</code>. Video links must start with https://. Nothing is saved until you choose Save draft; publishing is a separate step.</p>
    <input type="file" accept=".csv,.tsv,.txt,text/csv" aria-label="Book spreadsheet" onChange={e=>readFile(b,e.target.files?.[0])}/>
    {upload.error&&<div role="alert" className="alert error">{upload.error}</div>}
    {(upload.letters.length>0||upload.problems.length>0)&&<><p className="sa-count"><b>{upload.letters.length}</b> letters ready · <b className={upload.problems.length?'sa-bad':''}>{upload.problems.length}</b> with problems</p>
     {upload.problems.length>0&&<ul className="la-problems">{upload.problems.slice(0,20).map((p,i)=><li key={i}>{p.line?'Row '+p.line+': ':''}{p.note}</li>)}</ul>}
     <div className="table-scroll sa-preview"><table><thead><tr><th>Group</th><th>Letter</th>{b.kind==='reading'?<><th>Action</th><th>Words</th><th>Blends</th><th>Story · Rhyme</th></>:<><th>Activity</th><th>Check</th></>}<th>Videos</th></tr></thead><tbody>{upload.letters.map(l=><tr key={l.lo}><td>{l.group}</td><td><b>{l.letter} {l.lo}</b></td>{b.kind==='reading'?<><td>{l.action}</td><td>{l.words.join(', ')}</td><td>{l.blends.join(', ')}</td><td>{l.story.length?'✓':'—'} · {l.rhyme.length?'✓':'—'}</td></>:<><td>{l.activity||'—'}</td><td>{l.check||'—'}</td></>}<td>{Object.keys(l.videos).length}</td></tr>)}</tbody></table></div></>}
    <div className="modal-actions"><button className="button" onClick={()=>setUpload(null)}>Cancel</button><button className="button primary" disabled={!upload.letters.length||upload.problems.length>0||busy==='draft'+b.id} onClick={async()=>{if(await post({action:'draft',id:b.id,rows:upload.rows},x=>`Draft of ${x.title} saved (${x.draft.letters} letters). Preview it, then publish.`))setUpload(null);}}>Save draft</button></div></div>}
  </div>)}</div>}
 </section>;
}
