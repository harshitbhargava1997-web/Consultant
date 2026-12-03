'use client';
import {Fragment,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,Plus,Trash2,ChevronUp,ChevronDown,Download,Upload,Save,Send,Eye,History,X,AlertTriangle,CheckCircle2,ImagePlus,Images} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {KINDS,COLUMNS,LETTER_LIMIT,checkBookRows,parseBookText,lettersToRows,blankRow,rowsToCsv,diffLetters,missingParts,carryPictures} from '@/lib/school-success/library';
import {uploadPicture,nameTarget,wordPics,wordPicsText} from './library-pictures';
import LibraryReader,{PageBody} from './library-reader';
import './library.css';

// Super Admin book editor (owner decision, 3 December 2026). Everything the spreadsheet holds, edited letter by
// letter with a live page preview. The editor edits spreadsheet rows, so it is checked by the same rules as an upload
// and saved by the same draft step; teachers see nothing until Publish. Download gives the book as a spreadsheet
// (with unsaved edits), Upload loads one into the editor, and an older version can be loaded back to restore it.
// Pictures (3 December 2026): one slot for the action, each picture word and the story, plus bulk upload by file name.
// [field, label, type, hint, required]. Types: text, area, chips (| list), lines (one line per line), url.
const FIELDS={
 reading:[
  ['Learn page',[['action','Action','text','What children do while they say the sound',true],['words','Picture words','chips','1 to 8 words',true]]],
  ['Find and Read page',[['blends','Blends','chips','1 to 8 blends to read',true]]],
  ['Story, rhyme and puppet',[['story','Story','lines','One line of the story on each line'],['rhyme','Rhyme','lines','One line of the rhyme on each line'],['puppet','Puppet','text','Who the puppet is']]],
  ['Plan: activity and game',[['activity','Class activity','area'],['game','Game','area']]],
  ['Checks',[['check_learn','Learn page check','area','What each child does'],['check_find','Find and Read check','area','What each child reads']]],
  ['Videos',[['action_video','Action video','url','https:// link'],['summary_video','Summary video','url','https:// link'],['rhyme_video','Rhyme video','url','https:// link']]]],
 writing:[
  ['Writing',[['activity','Activity','area'],['check','Check','area','What each child writes']]],
  ['Videos',[['big_video','Big letter video','url','https:// link'],['small_video','Small letter video','url','https:// link']]]]
};
let seq=0;const keyed=rows=>rows.map(r=>({...r,_k:'r'+(++seq)}));
const clean=(rows,kind)=>rows.map((r,i)=>({...Object.fromEntries(COLUMNS[kind].map(k=>[k,r[k]??''])),line:i+1}));
const byGroup=rows=>rows.map((r,i)=>[r,i]).sort((a,b)=>(Number(a[0].group)||99)-(Number(b[0].group)||99)||a[1]-b[1]).map(x=>x[0]);
const label=r=>{const t=String(r.letter||'').trim();return t?(t.length===1?t.toUpperCase()+' '+t.toLowerCase():t):'New letter';};

function Pic({src,saved,label,busy,onPick,onRemove}){
 const ref=useRef(null);
 return <div className="le-pic">{src?<img src={src} alt={'Picture: '+label}/>:<span className="le-pic-empty">{saved?'Picture saved':<ImagePlus size={22}/>}</span>}<b>{label}</b>
  <div className="le-pic-act"><button type="button" className="button" disabled={busy} onClick={()=>ref.current?.click()}>{busy?'Adding…':src||saved?'Replace':'Add'}</button>{(src||saved)&&<button type="button" className="button" aria-label={'Remove picture: '+label} disabled={busy} onClick={onRemove}><X size={14}/></button>}</div>
  <input ref={ref} type="file" hidden accept="image/*" aria-label={'Picture for '+label} onChange={e=>{onPick(e.target.files?.[0]);e.target.value='';}}/></div>;
}
function Chips({value,onChange,name,max=8}){
 const items=String(value||'').split(/\s*[|;]\s*/).map(s=>s.trim()).filter(Boolean),[t,setT]=useState('');
 const add=v=>{const w=String(v).replace(/[|;,]/g,' ').replace(/\s+/g,' ').trim();if(w&&items.length<max)onChange([...items,w].join('|'));setT('');};
 return <div className="le-chips">{items.map((w,i)=><span key={i} className="le-chip">{w}<button type="button" aria-label={'Remove '+w} onClick={()=>onChange(items.filter((_,j)=>j!==i).join('|'))}><X size={13}/></button></span>)}
  {items.length<max&&<input aria-label={'Add '+name} value={t} placeholder={items.length?'Add another':'Type a word and press Enter'} onChange={e=>{const v=e.target.value;if(/[|;,]$/.test(v))add(v.slice(0,-1));else setT(v);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add(t);}else if(e.key==='Backspace'&&!t&&items.length)onChange(items.slice(0,-1).join('|'));}} onBlur={()=>t&&add(t)}/>}
  <small className="le-count">{items.length}/{max}</small></div>;
}

export default function LibraryEditor({entry,onClose,onChanged}){
 const kind=entry.kind,[rows,setRows]=useState(null),[sel,setSel]=useState(''),[base,setBase]=useState(entry.draft?.at||''),[published,setPublished]=useState([]),[from,setFrom]=useState('');
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[pub,setPub]=useState(false),[hist,setHist]=useState(false),[del,setDel]=useState(''),[full,setFull]=useState(false),[pending,setPending]=useState(Boolean(entry.draft));
 const [versions,setVersions]=useState(entry.versions||[]),fileRef=useRef(null),bulkRef=useRef(null),[pics,setPics]=useState({}),[picBusy,setPicBusy]=useState('');
 async function get(q){const r=await successFetch('/api/school-success/library?book='+encodeURIComponent(entry.id)+q),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'This book could not be opened');return v.book;}
 useEffect(()=>{(async()=>{try{
  const cur=entry.current?await get(''):null,start=entry.draft?await get('&draft=1'):cur;
  setPublished(cur?.letters||[]);setPics({...(cur?.pics||{}),...(start?.pics||{})});const r=keyed(lettersToRows(start?.letters||[],kind));
  setRows(r.length?r:keyed([blankRow(kind,1)]));setSel((r[0]||{})._k||'');setFrom(entry.draft?'the saved draft':cur?'published v'+entry.current:'');
 }catch(e){setError(e.message);setRows([]);}})();},[]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(!dirty)return;const f=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',f);return()=>window.removeEventListener('beforeunload',f);},[dirty]);
 const checked=useMemo(()=>rows?checkBookRows(clean(rows,kind),kind):{letters:[],problems:[]},[rows,kind]);
 const issue=useMemo(()=>{const m={};checked.problems.forEach(p=>{if(p.line)m[rows[p.line-1]?._k]=p.note;});return m;},[checked,rows]);
 const general=checked.problems.filter(p=>!p.line);
 if(!rows)return <section className="card"><p className="hint">Opening {entry.title}…</p></section>;
 const i=Math.max(0,rows.findIndex(r=>r._k===sel)),row=rows[i]||rows[0];
 const live=row?checkBookRows([{...clean([row],kind)[0],line:1}],kind).letters[0]:null;
 const groups=[];rows.forEach(r=>{const n=Number(r.group)||0;let g=groups.find(x=>x.n===n);if(!g){g={n,rows:[]};groups.push(g);}g.rows.push(r);});
 const edit=(k,v)=>{setRows(rs=>{const next=rs.map(r=>r._k===row._k?{...r,[k]:v}:r);return k==='group'?byGroup(next):next;});setDirty(true);setNotice('');};
 const addLetter=n=>{if(rows.length>=LETTER_LIMIT){setError('At most '+LETTER_LIMIT+' letters in one book');return;}const r=keyed([blankRow(kind,n)])[0];setRows(rs=>byGroup([...rs,r]));setSel(r._k);setDirty(true);};
 const move=d=>{const j=i+d;if(j<0||j>=rows.length||rows[j].group!==row.group)return;setRows(rs=>{const n=[...rs];[n[i],n[j]]=[n[j],n[i]];return n;});setDirty(true);};
 const remove=()=>{const rest=rows.filter(r=>r._k!==row._k);setRows(rest.length?rest:keyed([blankRow(kind,1)]));setSel((rest[Math.max(0,i-1)]||{})._k||'');setDel('');setDirty(true);};
 function download(){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([rowsToCsv(clean(rows,kind),kind)],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=entry.id+(dirty?'-unsaved':'')+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function upload(file){if(!file)return;setError('');setNotice('');
  if(file.size>1000000){setError('Choose a file under 1 MB');return;}
  const p=parseBookText(await file.text(),kind);if(p.error){setError(p.error);return;}
  if(dirty&&!window.confirm('Replace your unsaved changes with '+file.name+'?'))return;
  const r=keyed(carryPictures(p.rows.map(({line,...x})=>x),rows,kind));setRows(r.length?r:keyed([blankRow(kind,1)]));setSel((r[0]||{})._k||'');setDirty(true);setFrom(file.name+' (not saved yet)');setNotice(file.name+' loaded: '+r.length+' letters. Check them, then choose Save draft.');}
 async function restore(n){setBusy('v'+n);setError('');try{const b=await get('&v='+n);setPics(p=>({...p,...(b.pics||{})}));const r=keyed(lettersToRows(b.letters,kind));setRows(r);setSel(r[0]?._k||'');setDirty(true);setHist(false);setFrom('v'+n+' (not saved yet)');setNotice('Version '+n+' loaded into the editor. Save draft, then publish, to bring it back for teachers.');}catch(e){setError(e.message);}finally{setBusy('');}}
 const patch=(rk,fn)=>{setRows(rs=>rs.map(r=>r._k===rk?fn(r):r));setDirty(true);setNotice('');};
 const setPic=(r,slot,word,key)=>slot==='word'?{...r,word_pictures:wordPicsText({...wordPics(r),[word.toLowerCase()]:key})}:{...r,[slot+'_picture']:key};
 async function addPic(rk,slot,word,file){if(!file)return;const id=rk+slot+(word||'');setPicBusy(id);setError('');
  try{const {key,url}=await uploadPicture(entry.id,file);setPics(p=>({...p,[key]:url}));patch(rk,r=>setPic(r,slot,word,key));}catch(e){setError(e.message);}finally{setPicBusy('');}}
 // Bulk: "apple.png" goes on every letter with the picture word apple; "a-action.png" / "a-story.png" on letter A.
 async function bulk(list){const files=[...(list||[])].slice(0,150);if(!files.length)return;setError('');setNotice('');let done=0;const missed=[],failed=[];
  for(const [n,f] of files.entries()){setPicBusy('bulk');setNotice('Adding pictures: '+(n+1)+' of '+files.length+'…');
   const t=nameTarget(f.name),hits=[];
   rows.forEach(r=>{const lo=String(r.letter||'').trim().toLowerCase(),words=String(r.words||'').split(/\s*[|;]\s*/).filter(Boolean);
    if(t?.slot&&lo===t.letter)hits.push([r._k,t.slot,'']);
    if(t?.word){const w=words.find(x=>x.toLowerCase().replace(/[-_\s]+/g,' ')===t.word);if(w)hits.push([r._k,'word',w]);}});
   if(!hits.length){missed.push(f.name);continue;}
   try{const {key,url}=await uploadPicture(entry.id,f);setPics(p=>({...p,[key]:url}));hits.forEach(([rk,slot,w])=>patch(rk,r=>setPic(r,slot,w,key)));done++;}catch(e){failed.push(f.name+' ('+e.message+')');}}
  setPicBusy('');setNotice(done+' of '+files.length+' pictures added. Save draft to keep them.'+(missed.length?' No matching word or letter: '+missed.slice(0,10).join(', ')+(missed.length>10?' and '+(missed.length-10)+' more':'')+'.':''));
  if(failed.length)setError('Not added: '+failed.slice(0,5).join('; '));}
 async function post(body){const r=await successFetch('/api/school-success/library',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Please try again.');onChanged?.();return v;}
 async function save(){setBusy('save');setError('');setNotice('');try{const v=await post({action:'draft',id:entry.id,rows:clean(rows,kind),base});setBase(v.book.draft.at);setPending(true);setDirty(false);setFrom('the saved draft');setNotice('Draft saved. Teachers still see '+(versions.length?'v'+versions.at(-1).n:'nothing')+' until you publish.');}catch(e){setError(e.message);}finally{setBusy('');}}
 async function publish(){setBusy('publish');setError('');try{const v=await post({action:'publish',id:entry.id});setVersions(v.book.versions);setPublished(checked.letters);setBase('');setPending(false);setPub(false);setFrom('published v'+v.book.current);setNotice('Version '+v.book.current+' published. Teachers in the pilot see it now.');}catch(e){setError(e.message);}finally{setBusy('');}}
 const close=()=>{if(dirty&&!window.confirm('Leave without saving? Your changes will be lost.'))return;onClose();};
 const next=(versions.at(-1)?.n||0)+1,changes=diffLetters(published,checked.letters),missing=missingParts(checked.letters,kind),ok=!checked.problems.length;
 if(full)return <section className="card"><div className="card-head"><div><h2>{entry.title} · preview</h2><p>How teachers will see the book with your changes{dirty?' (not saved yet)':''}.</p></div><button className="button" onClick={()=>setFull(false)}>Back to the editor</button></div>
  <LibraryReader preview={{id:entry.id,title:entry.title,grade:entry.grade,kind,letters:checked.letters,pics,version:0,draft:true}} onExit={()=>setFull(false)}/></section>;
 return <section className="card le">
  <div className="le-top">
   <button type="button" className="button" onClick={close}><ArrowLeft size={15}/>Books</button>
   <div className="le-title"><b>{entry.title}</b><small>{entry.grade} · {KINDS[kind]} · {versions.length?'Teachers see v'+versions.at(-1).n:'Not published yet'}{from?' · Editing '+from:''}</small></div>
   <span className={'le-state'+(dirty?' warn':'')} role="status">{dirty?'Unsaved changes':pending?'Draft saved · not published':'All saved'}</span>
   <div className="le-actions">
    <button type="button" className="button" onClick={download} title="Download the book as a spreadsheet (opens in Excel)"><Download size={15}/>Download</button>
    <button type="button" className="button" onClick={()=>fileRef.current?.click()}><Upload size={15}/>Upload</button>
    <input ref={fileRef} type="file" hidden accept=".csv,.tsv,.txt,text/csv" aria-label="Upload a spreadsheet" onChange={e=>{upload(e.target.files?.[0]);e.target.value='';}}/>
    {versions.length>0&&<button type="button" className="button" onClick={()=>setHist(h=>!h)}><History size={15}/>Versions</button>}
    <button type="button" className="button" disabled={!ok} onClick={()=>setFull(true)}><Eye size={15}/>Preview</button>
    <button type="button" className="button primary" disabled={!dirty||!ok||busy==='save'} onClick={save}><Save size={15}/>{busy==='save'?'Saving…':'Save draft'}</button>
    <button type="button" className="button primary" disabled={dirty||!pending} title={dirty?'Save the draft first':!pending?'Nothing new to publish':''} onClick={()=>setPub(true)}><Send size={15}/>Publish v{next}</button>
   </div>
  </div>
  {error&&<div role="alert" className="alert error">{error}</div>}{notice&&<div role="status" className="alert success">{notice}</div>}
  {!ok&&<div className="le-warn" role="alert"><AlertTriangle size={15}/>{checked.problems.length} {checked.problems.length===1?'letter needs':'letters need'} fixing before you can save.{general.map((p,j)=><span key={j}> {p.note}.</span>)}</div>}
  {hist&&<div className="sa-panel le-hist"><h3>Versions</h3>{[...versions].reverse().map(v=><div key={v.n} className="le-hrow"><b>v{v.n}</b><span>Published {String(v.at).slice(0,10)} · {v.letters} letters{v.n===versions.at(-1).n?' · teachers see this now':''}</span>{v.n!==versions.at(-1).n&&<button type="button" className="button" disabled={busy==='v'+v.n} onClick={()=>restore(v.n)}>Load into editor</button>}</div>)}<p className="hint">Loading an older version replaces what is in the editor. Teachers keep the current version until you save and publish.</p></div>}
  {pub&&<div className="la-confirm le-pub" role="dialog" aria-label={'Publish version '+next}>
   <h3>Publish v{next} of {entry.title}?</h3><p>Teachers in the Library pilot see v{next} straight away. Their plans and checks stay as they are.</p>
   <div className="le-box"><b>What changed{versions.length?' since v'+versions.at(-1).n:''}</b>{!versions.length?<span>First version · {checked.letters.length} letters</span>:changes.length?changes.map(c=><span key={c.lo+c.kind}><b>{c.letter} {c.lo}</b> {c.kind==='added'?'added':c.kind==='removed'?'removed':c.fields.join(', ')+' changed'}</span>):<span>No changes</span>}</div>
   {missing.length>0&&<div className="le-box amber"><b>Still empty (you can publish anyway)</b>{[...new Set(missing.flatMap(m=>m.missing))].map(part=><span key={part}><b>No {part}:</b> {missing.filter(m=>m.missing.includes(part)).map(m=>m.letter).join(', ')}</span>)}</div>}
   <div className="modal-actions"><button type="button" className="button" onClick={()=>setPub(false)}>Not yet</button><button type="button" className="button primary" disabled={busy==='publish'} onClick={publish}>{busy==='publish'?'Publishing…':'Publish v'+next}</button></div></div>}
  <div className="le-body">
   <nav className="le-list" aria-label="Letters">{groups.map(g=><div key={g.n} className="le-group"><div className="le-gh">Group {g.n||'?'}</div>
    {g.rows.map(r=><button type="button" key={r._k} className={'le-lbtn'+(r._k===row._k?' on':'')} aria-current={r._k===row._k?'true':undefined} onClick={()=>{setSel(r._k);setDel('');}}><b>{label(r)}</b>{issue[r._k]?<AlertTriangle size={14} className="le-bad" aria-label="Needs fixing"/>:<CheckCircle2 size={14} className="le-ok" aria-hidden/>}</button>)}
    <button type="button" className="le-add" onClick={()=>addLetter(g.n||1)}><Plus size={14}/>Letter in Group {g.n||1}</button></div>)}
    <button type="button" className="le-add" onClick={()=>addLetter(Math.min(20,Math.max(0,...groups.map(g=>g.n))+1))}><Plus size={14}/>New group</button>
   </nav>
   {row&&<div className="le-form">
    <div className="le-fhead"><h3>{label(row)}</h3>
     <label className="field le-small"><span>Group</span><select value={row.group} onChange={e=>edit('group',e.target.value)}>{Array.from({length:20},(_,n)=><option key={n+1} value={String(n+1)}>{n+1}</option>)}</select></label>
     <label className="field le-small"><span>Letter</span><input value={row.letter} maxLength={2} onChange={e=>edit('letter',e.target.value)} placeholder="A"/></label>
     <div className="le-move"><button type="button" className="button" aria-label="Move up" disabled={!rows[i-1]||rows[i-1].group!==row.group} onClick={()=>move(-1)}><ChevronUp size={15}/></button><button type="button" className="button" aria-label="Move down" disabled={!rows[i+1]||rows[i+1].group!==row.group} onClick={()=>move(1)}><ChevronDown size={15}/></button><button type="button" className="button" aria-label={'Delete '+label(row)} onClick={()=>setDel(row._k)}><Trash2 size={15}/></button></div>
    </div>
    {del===row._k&&<div className="la-confirm"><p>Delete <b>{label(row)}</b> from the book? Teachers keep the published version until you save and publish.</p><div className="modal-actions"><button type="button" className="button" onClick={()=>setDel('')}>Cancel</button><button type="button" className="button primary" onClick={remove}>Delete</button></div></div>}
    {issue[row._k]&&<div className="le-warn" role="alert"><AlertTriangle size={15}/>{issue[row._k].replace(/, separated by \|$/,'')}</div>}
    {FIELDS[kind].map(([title,fields])=><Fragment key={title}>{title==='Find and Read page'&&kind==='reading'&&(()=>{const wp=wordPics(row),words=String(row.words||'').split(/\s*[|;]\s*/).filter(Boolean);
     const slot=(id,lbl,key,s,w)=><Pic key={id} label={lbl} src={pics[key]||''} saved={Boolean(key)} busy={picBusy===row._k+s+(w||'')||picBusy==='bulk'} onPick={f=>addPic(row._k,s,w,f)} onRemove={()=>patch(row._k,r=>setPic(r,s,w,''))}/>;
     return <fieldset className="le-set"><legend>Pictures</legend><div className="le-pics">{slot('a','Action',row.action_picture,'action')}{words.map(w=>slot('w'+w,w,wp[w.toLowerCase()],'word',w))}{slot('s','Story',row.story_picture,'story')}</div>
      <div className="le-bulk"><button type="button" className="button" disabled={Boolean(picBusy)} onClick={()=>bulkRef.current?.click()}><Images size={15}/>Add many pictures</button><span>Name each file after its word (apple.png) or as letter-action / letter-story (a-action.png). They attach to every matching letter in the book.</span>
       <input ref={bulkRef} type="file" hidden multiple accept="image/*" aria-label="Add many pictures" onChange={e=>{bulk(e.target.files);e.target.value='';}}/></div></fieldset>;})()}
     <fieldset className="le-set"><legend>{title}</legend>{fields.map(([k,name,type,hint,req])=><label key={k} className="field">
     <span>{name}{req&&<i className="le-req"> required</i>}{hint&&<small> · {hint}</small>}</span>
     {type==='chips'?<Chips name={name} value={row[k]} onChange={v=>edit(k,v)}/>:type==='area'||type==='lines'?<textarea rows={type==='lines'?5:2} maxLength={2000} value={row[k]} onChange={e=>edit(k,e.target.value)}/>:<input type={type==='url'?'url':'text'} inputMode={type==='url'?'url':undefined} maxLength={2000} value={row[k]} onChange={e=>edit(k,e.target.value)} placeholder={type==='url'?'https://':''}/>}
    </label>)}</fieldset></Fragment>)}
   </div>}
   <aside className="le-prev" aria-label="Page preview"><div className="le-gh">Live preview</div>
    {!live?<p className="hint">Fill in the required parts to see the page.</p>:<div className="lib">
     {(kind==='reading'?[['learn','Learn'],['find','Find and Read']]:[['big','Big letter'],['small','Small letter']]).map(([s,t])=><div key={s} className="lib-page le-page"><div className="lib-ph">{t} · Group {live.group} · {live.letter} {live.lo}</div><PageBody key={live.lo+s+JSON.stringify(live)} book={{kind,pics}} l={{...live,i}} section={s}/></div>)}
     {kind==='reading'&&(live.story.length>0||live.rhyme.length>0)&&<div className="lib-card">{live.story.length>0&&<><b>Story</b>{pics[live.pictures?.story]&&<img className="lib-storyimg" src={pics[live.pictures.story]} alt="Story picture"/>}{live.story.map((t,j)=><div key={j}>{t}</div>)}</>}{live.rhyme.length>0&&<><b className="le-mt">Rhyme</b>{live.rhyme.map((t,j)=><div key={j}>{t}</div>)}</>}</div>}
    </div>}
   </aside>
  </div>
 </section>;
}
