'use client';
import {Fragment,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,Plus,Trash2,ChevronUp,ChevronDown,Download,Upload,Save,Send,Eye,History,X,AlertTriangle,CheckCircle2,ImagePlus,Images,Lock,Sparkles,Printer} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {KINDS,LETTER_LIMIT,checkBookRows,parseBookText,lettersToRows,blankRow,rowsToCsv,diffLetters,missingParts,carryPictures,columnsFor,STATUSES} from '@/lib/school-success/library';
import {readLayout,BLOCK_KINDS,BUILTIN,LAYOUT_LIMITS,newBlockId,newPageId,pagesFor,pluralName,addPhonicsLayout} from '@/lib/school-success/library-layout';
import {phonicsChecks} from '@/lib/school-success/library-phonics';
import {printBookHtml} from '@/lib/school-success/library-print';
import SimpleLetter,{needsSetup} from './library-simple';
import {uploadPicture,nameTarget,wordPics,wordPicsText} from './library-pictures';
import LibraryReader,{PageBody} from './library-reader';
import './library.css';

// Super Admin book editor (owner decision, 3 December 2026). Everything the spreadsheet holds, edited letter by
// letter with a live page preview. The editor edits spreadsheet rows, so it is checked by the same rules as an upload
// and saved by the same draft step; teachers see nothing until Publish. Download gives the book as a spreadsheet
// (with unsaved edits), Upload loads one into the editor, and an older version can be loaded back to restore it.
// Pictures (3 December 2026): one slot for the action, each picture word and the story, plus bulk upload by file name.
// Pages (3 December 2026, design "Customise pages · whole book"): the book's layout. Super Admin adds pages and blocks
// (text, lines, word list, picture, video, teacher note); every letter or lesson follows them and each block is one more
// field here and one more spreadsheet column (x_<block>). A Chapter book names its parts (Chapter, Lesson…).
// Phoneme master (4 December 2026, docs/school-success-library-phonics.md): each letter of a Reading Book is its
// phoneme's master record, with its sound (IPA) and review status. Approved letters are locked (the form is read only
// until the status is set back). The ready-made Experiential phonics pages, teacher scripts, Super Admin only blocks
// and quality checks (advice only) help write it.
// [field, label, type, hint, required]. Types: text, area, chips (| list), lines (one line per line), url.
const FIELDS={
 reading:[
  ['Learn page',[['action','Action','text','What children do while they say the sound',true],['words','Picture words','chips','1 to 8 words',true]]],
  ['Find and Read page',[['blends','Blends','chips','1 to 8 blends to read',true]]],
  ['Story, rhyme and puppet',[['story','Story','lines','One line of the story on each line; the Story pop-up and the Teach Story step show it'],['rhyme','Rhyme','lines','One line of the rhyme on each line'],['puppet','Puppet','text','Who the puppet is']]],
  ['Plan: activity and game',[['activity','Class activity','area'],['game','Game','area']]],
  ['Checks',[['check_learn','Learn page check','area','What each child does'],['check_find','Find and Read check','area','What each child reads']]],
  ['Videos',[['action_video','Action video','url','https:// link'],['summary_video','Summary video','url','https:// link'],['rhyme_video','Rhyme video','url','https:// link']]]],
 chapter:[
  ['Lesson plan and check',[['objective','Objective','area','What children will be able to do. Plan uses it; empty: a general objective'],['check','Lesson check','area','What each child does or answers at the end of the lesson']]]],
 writing:[
  ['Writing',[['activity','Activity','area'],['check','Check','area','What each child writes']]],
  ['Videos',[['big_video','Big letter video','url','https:// link'],['small_video','Small letter video','url','https:// link']]]]
};
let seq=0;const keyed=rows=>rows.map(r=>({...r,_k:'r'+(++seq)}));
const clean=(rows,kind,layout)=>rows.map((r,i)=>({...Object.fromEntries(columnsFor(kind,layout).map(k=>[k,r[k]??''])),line:i+1}));
const byGroup=rows=>rows.map((r,i)=>[r,i]).sort((a,b)=>(Number(a[0].group)||99)-(Number(b[0].group)||99)||a[1]-b[1]).map(x=>x[0]);
const label=(r,item)=>{if(item){const t=String(r.title||'').trim();return t||'New '+item.toLowerCase();}const t=String(r.letter||'').trim();return t?(t.length===1?t.toUpperCase()+' '+t.toLowerCase():t):'New letter';};
const SHORT={text:'Text',lines:'Lines',words:'Word list',picture:'Picture',video:'Video link',note:'Teacher note',script:'Teacher script'};
const LONG=12000;// story, rhyme and script boxes (a teacher script runs to a few thousand characters)

// The book's pages and blocks. Built-in blocks of a Reading Book stay (plans and checks use them); added ones can be
// renamed, moved, changed and removed. Changes reach teachers with the next published version.
function LayoutEditor({layout,kind,onChange,count,onNotice}){
 const [pid,setPid]=useState(layout.pages[0]?.id||''),[bid,setBid]=useState(''),[np,setNp]=useState(''),[nb,setNb]=useState(''),[nk,setNk]=useState('words');
 const page=layout.pages.find(p=>p.id===pid)||layout.pages[0],blk=page?.blocks.find(b=>b.id===bid&&b.kind!=='builtin');
 const taken=new Set(layout.pages.flatMap(p=>p.blocks.map(b=>b.id))),C=kind==='chapter',fixed=p=>!C&&(p.id==='learn'||p.id==='find');
 const pages=fn=>onChange({...layout,pages:fn(layout.pages)});
 const blocks=fn=>pages(ps=>ps.map(p=>p.id===page.id?{...p,blocks:fn(p.blocks)}:p));
 const swap=(a,j,k)=>{if(k<0||k>=a.length)return a;const n=[...a];[n[j],n[k]]=[n[k],n[j]];return n;};
 const addPage=()=>{if(layout.pages.length>=LAYOUT_LIMITS.pages)return;const id=newPageId(np||'Page',new Set(layout.pages.map(p=>p.id)));pages(ps=>[...ps,{id,title:np.trim()||'New page',blocks:[]}]);setPid(id);setNp('');};
 const addBlock=()=>{if(page.blocks.length>=LAYOUT_LIMITS.blocks)return;const lbl=nb.trim()||SHORT[nk],id=newBlockId(lbl,taken);blocks(bs=>[...bs,{id,kind:nk,label:lbl,help:'',required:false,teacher:nk==='note'}]);setBid(id);setNb('');};
 const forced=b=>b.kind==='note'||b.kind==='script'||b.admin;// always teacher only
 const setB=(k,v)=>blocks(bs=>bs.map(b=>{if(b.id!==blk.id)return b;const n={...b,[k]:v};if(k==='admin'&&!v)delete n.admin;if(k==='admin'&&v)n.required=false;if(forced(n))n.teacher=true;return n;}));
 const phonics=()=>{const {layout:next,added}=addPhonicsLayout(layout);if(!added.length){onNotice?.('This book already has the Experiential phonics pages.');return;}onChange(next);setPid('p_experience');setBid('');onNotice?.('Added: '+added.join(', ')+'. Nothing else was changed. Save draft to keep them.');};
 return <div className="le-lay">
  <div className="le-plist" aria-label="Pages">
   {C&&<div className="le-names"><label className="field"><span>Name for a part</span><input value={layout.unit} maxLength={24} onChange={e=>onChange({...layout,unit:e.target.value})} placeholder="Chapter"/></label><label className="field"><span>Name for one item</span><input value={layout.item} maxLength={24} onChange={e=>onChange({...layout,item:e.target.value})} placeholder="Lesson"/></label></div>}
   <div className="le-gh">Pages for each {(layout.item||'letter').toLowerCase()}</div>
   {layout.pages.map((p,j)=><div key={p.id} className="le-prow"><button type="button" className={'le-lbtn'+(p.id===page?.id?' on':'')} aria-current={p.id===page?.id?'true':undefined} onClick={()=>{setPid(p.id);setBid('');}}><b>{j+1} · {p.title||'Page'}</b><small>{p.blocks.length} {p.blocks.length===1?'block':'blocks'}</small></button>
    <button type="button" className="button" aria-label={'Move '+p.title+' up'} disabled={!j} onClick={()=>pages(ps=>swap(ps,j,j-1))}><ChevronUp size={14}/></button></div>)}
   <div className="le-prow"><input aria-label="New page name" value={np} maxLength={40} placeholder="New page name" onChange={e=>setNp(e.target.value)}/><button type="button" className="button" disabled={layout.pages.length>=LAYOUT_LIMITS.pages} onClick={addPage}><Plus size={14}/>Page</button></div>
   <p className="hint">Every {(layout.item||'letter').toLowerCase()} in this book follows these pages. A page shows only when it has something in it{C?'':' (Learn and Find and Read always show)'}.</p>
   {!C&&<div className="le-phon"><button type="button" className="button" onClick={phonics}><Sparkles size={14}/>Add Experiential phonics pages</button><small>Experience page (picture, Say it right, story as a teacher script), Rhyme movements on Learn, and a Super Admin only Phoneme master page. Only adds what is missing.</small></div>}
  </div>
  {page&&<div>
   <div className="le-fhead"><label className="field" style={{flex:1}}><span>Page name</span><input value={page.title} maxLength={40} onChange={e=>pages(ps=>ps.map(p=>p.id===page.id?{...p,title:e.target.value}:p))}/></label>
    {!fixed(page)&&<button type="button" className="button" onClick={()=>{if(window.confirm('Remove the page "'+page.title+'" and its blocks? What was typed in them goes when you save.')){pages(ps=>ps.filter(p=>p.id!==page.id));setPid('');}}}><Trash2 size={15}/>Remove page</button>}</div>
   <div className="le-gh">Blocks on this page, top to bottom</div>
   {page.blocks.length===0&&<p className="hint">No blocks yet. Add one below.</p>}
   {page.blocks.map((b,j)=><div key={b.id} className={'le-blk'+(b.id===blk?.id?' on':'')}>
    <button type="button" className="le-bname" disabled={b.kind==='builtin'} onClick={()=>setBid(b.id)}><b>{b.kind==='builtin'?BUILTIN[b.id][1]:b.label}</b><small>{b.kind==='builtin'?'Built in · filled on the letter':SHORT[b.kind]+(b.required?' · required':'')+(b.admin?' · Super Admin only':b.teacher?' · teacher only':'')+' · column x_'+b.id}</small></button>
    {b.kind==='builtin'&&<span className="le-lock">Always on</span>}
    <button type="button" className="button" aria-label={'Move '+(b.label||b.id)+' up'} disabled={!j} onClick={()=>blocks(bs=>swap(bs,j,j-1))}><ChevronUp size={14}/></button>
    <button type="button" className="button" aria-label={'Move '+(b.label||b.id)+' down'} disabled={j===page.blocks.length-1} onClick={()=>blocks(bs=>swap(bs,j,j+1))}><ChevronDown size={14}/></button>
    {b.kind!=='builtin'&&<button type="button" className="button" aria-label={'Remove '+b.label} onClick={()=>{if(window.confirm('Remove the block "'+b.label+'"? What was typed in it for every '+(layout.item||'letter').toLowerCase()+' goes when you save.')){blocks(bs=>bs.filter(x=>x.id!==b.id));setBid('');}}}><Trash2 size={14}/></button>}
   </div>)}
   <div className="le-prow"><input aria-label="New block name" value={nb} maxLength={60} placeholder="New block name, for example Sight words" onChange={e=>setNb(e.target.value)}/><select aria-label="Kind of block" value={nk} onChange={e=>setNk(e.target.value)} style={{width:180}}>{Object.entries(BLOCK_KINDS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><button type="button" className="button primary" disabled={page.blocks.length>=LAYOUT_LIMITS.blocks} onClick={addBlock}><Plus size={14}/>Block</button></div>
   {blk&&<fieldset className="le-set"><legend>Block · {blk.label}</legend>
    <label className="field"><span>Label teachers see</span><input value={blk.label} maxLength={60} onChange={e=>setB('label',e.target.value)}/></label>
    <label className="field"><span>Kind</span><select value={blk.kind} onChange={e=>setB('kind',e.target.value)}>{Object.entries(BLOCK_KINDS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label className="field"><span>Help for whoever fills it in</span><input value={blk.help} maxLength={200} onChange={e=>setB('help',e.target.value)} placeholder="For example: 2 to 4 sight words"/></label>
    <label className="le-check"><input type="checkbox" checked={blk.required} disabled={Boolean(blk.admin)} onChange={e=>setB('required',e.target.checked)}/>Required for every {(layout.item||'letter').toLowerCase()}</label>
    <label className="le-check"><input type="checkbox" checked={blk.teacher} disabled={forced(blk)} onChange={e=>setB('teacher',e.target.checked)}/>Teacher only (hidden on the projector)</label>
    <label className="le-check"><input type="checkbox" checked={Boolean(blk.admin)} onChange={e=>setB('admin',e.target.checked)}/>Super Admin only (saved with the book, never sent to teachers or consultants)</label>
   </fieldset>}
   <p className="hint">Changes apply to all {count} {pluralName((layout.item||'letter').toLowerCase())} in the next version. Teachers keep the current version until you publish.</p>
  </div>}
 </div>;
}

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

export default function LibraryEditor({entry,onClose,onChanged,initialFile=null}){
 const kind=entry.kind,[rows,setRows]=useState(null),[sel,setSel]=useState(''),[base,setBase]=useState(entry.draft?.at||''),[published,setPublished]=useState([]),[from,setFrom]=useState('');
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[pub,setPub]=useState(false),[hist,setHist]=useState(false),[del,setDel]=useState(''),[full,setFull]=useState(false),[pending,setPending]=useState(Boolean(entry.draft));
 const [versions,setVersions]=useState(entry.versions||[]),fileRef=useRef(null),bulkRef=useRef(null),[pics,setPics]=useState({}),[picBusy,setPicBusy]=useState('');
 const [layout,setLayout]=useState(()=>readLayout(null,kind)),[pubLayout,setPubLayout]=useState(null),[mode,setMode]=useState(kind==='reading'?'simple':'letters'),usedFile=useRef(false);
 const C=kind==='chapter',U=layout?.unit||'Group',IT=layout?.item||'Letter',it=IT.toLowerCase();
 async function get(q){const r=await successFetch('/api/school-success/library?book='+encodeURIComponent(entry.id)+q),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'This book could not be opened');return v.book;}
 useEffect(()=>{(async()=>{try{
  const cur=entry.current?await get(''):null,start=entry.draft?await get('&draft=1'):cur;
  const lay=readLayout(start?.layout,kind);setLayout(lay);setPubLayout(cur?readLayout(cur.layout,kind):null);
  setPublished(cur?.letters||[]);setPics({...(cur?.pics||{}),...(start?.pics||{})});const r=keyed(lettersToRows(start?.letters||[],kind,lay));
  setRows(r.length?r:keyed([blankRow(kind,1,lay)]));setSel((r[0]||{})._k||'');setFrom(entry.draft?'the saved draft':cur?'published v'+entry.current:'');
 }catch(e){setError(e.message);setRows([]);}})();},[]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(!dirty)return;const f=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',f);return()=>window.removeEventListener('beforeunload',f);},[dirty]);
 // A spreadsheet chosen on the Library page opens here, ready to check before saving.
 useEffect(()=>{if(rows&&initialFile&&!usedFile.current){usedFile.current=true;upload(initialFile);}});// eslint-disable-line react-hooks/exhaustive-deps
 const checked=useMemo(()=>rows?checkBookRows(clean(rows,kind,layout),kind,layout):{letters:[],problems:[]},[rows,kind,layout]);
 const issue=useMemo(()=>{const m={};checked.problems.forEach(p=>{if(p.line)m[rows[p.line-1]?._k]=p.note;});return m;},[checked,rows]);
 const general=checked.problems.filter(p=>!p.line);
 if(!rows)return <section className="card"><p className="hint">Opening {entry.title}…</p></section>;
 const i=Math.max(0,rows.findIndex(r=>r._k===sel)),row=rows[i]||rows[0];
 const live=row?checkBookRows([{...clean([row],kind,layout)[0],line:1}],kind,layout).letters[0]:null;
 // Approved letters are read only here; the server refuses a save that changes one (lockedChange in library.js).
 const locked=kind==='reading'&&row?.status==='approved';
 const qi=live?checked.letters.findIndex(x=>x.lo===live.lo):-1,quality=kind==='reading'&&live?phonicsChecks(qi<0?[...checked.letters,live]:checked.letters,qi<0?checked.letters.length:qi,layout):[];
 const groups=[];rows.forEach(r=>{const n=Number(r.group)||0;let g=groups.find(x=>x.n===n);if(!g){g={n,rows:[]};groups.push(g);}g.rows.push(r);});
 const edit=(k,v)=>{setRows(rs=>{const next=rs.map(r=>r._k===row._k?{...r,[k]:v}:r);return k==='group'?byGroup(next):next;});setDirty(true);setNotice('');};
 const addLetter=n=>{if(rows.length>=LETTER_LIMIT){setError('At most '+LETTER_LIMIT+' '+pluralName(it)+' in one book');return;}const r=keyed([blankRow(kind,n,layout)])[0];setRows(rs=>byGroup([...rs,r]));setSel(r._k);setDirty(true);};
 const move=d=>{const j=i+d;if(j<0||j>=rows.length||rows[j].group!==row.group)return;setRows(rs=>{const n=[...rs];[n[i],n[j]]=[n[j],n[i]];return n;});setDirty(true);};
 const remove=()=>{const rest=rows.filter(r=>r._k!==row._k);setRows(rest.length?rest:keyed([blankRow(kind,1,layout)]));setSel((rest[Math.max(0,i-1)]||{})._k||'');setDel('');setDirty(true);};
 function download(){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([rowsToCsv(clean(rows,kind,layout),kind,layout)],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=entry.id+(dirty?'-unsaved':'')+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function upload(file){if(!file)return;setError('');setNotice('');
  if(file.size>1000000){setError('Choose a file under 1 MB');return;}
  const p=parseBookText(await file.text(),kind,layout);if(p.error){setError(p.error);return;}
  if(dirty&&!window.confirm('Replace your unsaved changes with '+file.name+'?'))return;
  const r=keyed(carryPictures(p.rows.map(({line,...x})=>x),rows,kind,layout));setRows(r.length?r:keyed([blankRow(kind,1,layout)]));setSel((r[0]||{})._k||'');setDirty(true);setFrom(file.name+' (not saved yet)');setNotice(file.name+' loaded: '+r.length+' '+pluralName(it)+'. Check them, then choose Save draft.');}
 async function restore(n){setBusy('v'+n);setError('');try{const b=await get('&v='+n);setPics(p=>({...p,...(b.pics||{})}));const lay=readLayout(b.layout,kind);setLayout(lay);const r=keyed(lettersToRows(b.letters,kind,lay));setRows(r);setSel(r[0]?._k||'');setDirty(true);setHist(false);setFrom('v'+n+' (not saved yet)');setNotice('Version '+n+' loaded into the editor. Save draft, then publish, to bring it back for teachers.');}catch(e){setError(e.message);}finally{setBusy('');}}
 const patch=(rk,fn)=>{setRows(rs=>rs.map(r=>r._k===rk?fn(r):r));setDirty(true);setNotice('');};
 const setPic=(r,slot,word,key)=>slot==='x'?{...r,['x_'+word]:key}:slot==='word'?{...r,word_pictures:wordPicsText({...wordPics(r),[word.toLowerCase()]:key})}:{...r,[slot+'_picture']:key};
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
 async function save(){setBusy('save');setError('');setNotice('');try{const v=await post({action:'draft',id:entry.id,rows:clean(rows,kind,layout),base,...(layout?{layout}:{})});setBase(v.book.draft.at);setPending(true);setDirty(false);setFrom('the saved draft');setNotice('Draft saved. Teachers still see '+(versions.length?'v'+versions.at(-1).n:'nothing')+' until you publish.');}catch(e){setError(e.message);}finally{setBusy('');}}
 async function publish(){setBusy('publish');setError('');try{const v=await post({action:'publish',id:entry.id});setVersions(v.book.versions);setPublished(checked.letters);setPubLayout(layout);setBase('');setPending(false);setPub(false);setFrom('published v'+v.book.current);setNotice('Version '+v.book.current+' published. Teachers in the pilot see it now.');}catch(e){setError(e.message);}finally{setBusy('');}}
 // Print book (4 December 2026): the whole book, with unsaved edits, in a new window; the browser prints or saves a PDF.
 function printBook(){const w=window.open('','_blank');if(!w){setError('Allow pop-ups for this site to print the book.');return;}w.document.open();w.document.write(printBookHtml({title:entry.title,grade:entry.grade,kind,letters:checked.letters,pics},{auto:true}));w.document.close();}
 const close=()=>{if(dirty&&!window.confirm('Leave without saving? Your changes will be lost.'))return;onClose();};
 const pagesChanged=Boolean(versions.length&&layout&&JSON.stringify(layout)!==JSON.stringify(pubLayout||readLayout(null,kind)));
 const next=(versions.at(-1)?.n||0)+1,changes=diffLetters(published,checked.letters),missing=missingParts(checked.letters,kind),ok=!checked.problems.length;
 if(full)return <section className="card"><div className="card-head"><div><h2>{entry.title} · preview</h2><p>How teachers will see the book with your changes{dirty?' (not saved yet)':''}.</p></div><button className="button" onClick={()=>setFull(false)}>Back to the editor</button></div>
  <LibraryReader preview={{id:entry.id,title:entry.title,grade:entry.grade,kind,letters:checked.letters,pics,...(layout?{layout}:{}),version:0,draft:true}} onExit={()=>setFull(false)}/></section>;
 return <section className="card le">
  <div className="le-top">
   <button type="button" className="button" onClick={close}><ArrowLeft size={15}/>Books</button>
   <div className="le-title"><b>{entry.title}</b><small>{entry.grade} · {KINDS[kind]} · {versions.length?'Teachers see v'+versions.at(-1).n:'Not published yet'}{from?' · Editing '+from:''}</small></div>
   {layout&&<div className="le-mode" role="tablist" aria-label="What to edit">{kind==='reading'&&<button type="button" role="tab" aria-selected={mode==='simple'} className={mode==='simple'?'on':''} onClick={()=>setMode('simple')}>Simple</button>}<button type="button" role="tab" aria-selected={mode==='letters'} className={mode==='letters'?'on':''} onClick={()=>setMode('letters')}>{kind==='reading'?'Advanced':pluralName(IT)}</button><button type="button" role="tab" aria-selected={mode==='pages'} className={mode==='pages'?'on':''} onClick={()=>setMode('pages')}>Pages · whole book</button></div>}
   <span className={'le-state'+(dirty?' warn':'')} role="status">{dirty?'Unsaved changes':pending?'Draft saved · not published':'All saved'}</span>
   <div className="le-actions">
    {kind==='reading'&&<button type="button" className="button" disabled={!checked.letters.length} onClick={printBook} title="Print the book in the Nursery Phonics Book design (choose Save as PDF to keep a file)"><Printer size={15}/>Print book</button>}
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
  {!ok&&<div className="le-warn" role="alert"><AlertTriangle size={15}/>{checked.problems.length} {checked.problems.length===1?it+' needs':pluralName(it)+' need'} fixing before you can save.{general.map((p,j)=><span key={j}> {p.note}.</span>)}</div>}
  {hist&&<div className="sa-panel le-hist"><h3>Versions</h3>{[...versions].reverse().map(v=><div key={v.n} className="le-hrow"><b>v{v.n}</b><span>Published {String(v.at).slice(0,10)} · {v.letters} {pluralName(it)}{v.n===versions.at(-1).n?' · teachers see this now':''}</span>{v.n!==versions.at(-1).n&&<button type="button" className="button" disabled={busy==='v'+v.n} onClick={()=>restore(v.n)}>Load into editor</button>}</div>)}<p className="hint">Loading an older version replaces what is in the editor. Teachers keep the current version until you save and publish.</p></div>}
  {pub&&<div className="la-confirm le-pub" role="dialog" aria-label={'Publish version '+next}>
   <h3>Publish v{next} of {entry.title}?</h3><p>Teachers in the Library pilot see v{next} straight away. Their plans and checks stay as they are.</p>
   <div className="le-box"><b>What changed{versions.length?' since v'+versions.at(-1).n:''}</b>{!versions.length?<span>First version · {checked.letters.length} {pluralName(it)}</span>:changes.length||pagesChanged?<>{pagesChanged&&<span><b>Pages</b> changed (every {it})</span>}{changes.map(c=><span key={c.lo+c.kind}><b>{C?c.letter:c.letter+' '+c.lo}</b> {c.kind==='added'?'added':c.kind==='removed'?'removed':c.fields.join(', ')+' changed'}</span>)}</>:<span>No changes</span>}</div>
   {missing.length>0&&<div className="le-box amber"><b>Still empty (you can publish anyway)</b>{[...new Set(missing.flatMap(m=>m.missing))].map(part=><span key={part}><b>No {part}:</b> {missing.filter(m=>m.missing.includes(part)).map(m=>m.letter).join(', ')}</span>)}</div>}
   <div className="modal-actions"><button type="button" className="button" onClick={()=>setPub(false)}>Not yet</button><button type="button" className="button primary" disabled={busy==='publish'} onClick={publish}>{busy==='publish'?'Publishing…':'Publish v'+next}</button></div></div>}
  {mode==='pages'&&layout?<LayoutEditor layout={layout} kind={kind} count={rows.length} onNotice={setNotice} onChange={v=>{setLayout(v);setDirty(true);setNotice('');}}/>:
  <div className="le-body">
   <nav className="le-list" aria-label={pluralName(IT)}>{groups.map(g=><div key={g.n} className="le-group"><div className="le-gh">{U} {g.n||'?'}</div>
    {g.rows.map(r=><button type="button" key={r._k} className={'le-lbtn'+(r._k===row._k?' on':'')} aria-current={r._k===row._k?'true':undefined} onClick={()=>{setSel(r._k);setDel('');}}><b>{label(r,C&&IT)}{!C&&r.ipa?<small className="le-ipa"> {r.ipa}</small>:null}</b>{r.status==='approved'&&<Lock size={13} className="le-ok" aria-label="Approved and locked"/>}{r.status==='review'&&<small className="le-tag">review</small>}{issue[r._k]?<AlertTriangle size={14} className="le-bad" aria-label="Needs fixing"/>:<CheckCircle2 size={14} className="le-ok" aria-hidden/>}</button>)}
    <button type="button" className="le-add" onClick={()=>addLetter(g.n||1)}><Plus size={14}/>{IT} in {U} {g.n||1}</button></div>)}
    <button type="button" className="le-add" onClick={()=>addLetter(Math.min(20,Math.max(0,...groups.map(g=>g.n))+1))}><Plus size={14}/>New {U.toLowerCase()}</button>
   </nav>
   {mode==='simple'&&row?<SimpleLetter Pic={Pic} Chips={Chips} row={row} live={live} layout={layout} pics={pics} picBusy={picBusy} locked={locked} quality={quality} issue={issue[row._k]} book={{title:entry.title,grade:entry.grade,kind,letters:checked.letters,pics,layout}} edit={edit} addPic={(slot,w,f)=>addPic(row._k,slot,w,f)} removePic={(slot,w)=>patch(row._k,r=>setPic(r,slot,w,''))} onSetup={()=>{const {layout:next,added}=addPhonicsLayout(layout);setLayout(next);setDirty(true);setNotice(added.length?'Simple mode is ready: added '+added.join(', ')+'. Save draft to keep it.':'');}}/>:<>
   {row&&<div className="le-form">
    <div className="le-fhead"><h3>{label(row,C&&IT)}</h3>
     <label className="field le-small"><span>{U}</span><select value={row.group} disabled={locked} onChange={e=>edit('group',e.target.value)}>{Array.from({length:20},(_,n)=><option key={n+1} value={String(n+1)}>{n+1}</option>)}</select></label>
     {C?<label className="field" style={{flex:1,minWidth:200,margin:0}}><span>Title</span><input value={row.title} maxLength={80} onChange={e=>edit('title',e.target.value)} placeholder="My family"/></label>
     :<label className="field le-small"><span>Letter</span><input value={row.letter} maxLength={2} disabled={locked} onChange={e=>edit('letter',e.target.value)} placeholder="A"/></label>}
     {kind==='reading'&&<><label className="field le-small"><span>Sound (IPA)</span><input value={row.ipa??''} maxLength={10} disabled={locked} onChange={e=>edit('ipa',e.target.value)} placeholder="/æ/"/></label>
      <label className="field le-small le-status"><span>Status</span><select value={row.status??''} onChange={e=>edit('status',e.target.value)}><option value="">Not set</option>{Object.entries(STATUSES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></>}
     <div className="le-move"><button type="button" className="button" aria-label="Move up" disabled={!rows[i-1]||rows[i-1].group!==row.group} onClick={()=>move(-1)}><ChevronUp size={15}/></button><button type="button" className="button" aria-label="Move down" disabled={!rows[i+1]||rows[i+1].group!==row.group} onClick={()=>move(1)}><ChevronDown size={15}/></button><button type="button" className="button" aria-label={'Delete '+label(row,C&&IT)} disabled={locked} onClick={()=>setDel(row._k)}><Trash2 size={15}/></button></div>
    </div>
    {del===row._k&&<div className="la-confirm"><p>Delete <b>{label(row,C&&IT)}</b> from the book? Teachers keep the published version until you save and publish.</p><div className="modal-actions"><button type="button" className="button" onClick={()=>setDel('')}>Cancel</button><button type="button" className="button primary" onClick={remove}>Delete</button></div></div>}
    {issue[row._k]&&<div className="le-warn" role="alert"><AlertTriangle size={15}/>{issue[row._k].replace(/, separated by \|$/,'')}</div>}
    {locked&&<div className="le-locked" role="status"><Lock size={15}/>Approved and locked. Set the status back to Draft or Ready for review to change it.</div>}
    {quality.length>0&&<details className="le-quality" open={!locked&&quality.some(q=>!q.ok)}><summary><b>Quality checks</b> · {quality.filter(q=>q.ok).length} of {quality.length} met{row.status==='approved'&&quality.some(q=>!q.ok)?' · approved with checks not met':''}</summary>
     <ul>{quality.map(q=><li key={q.id} className={q.ok?'ok':'no'}>{q.ok?<CheckCircle2 size={14} aria-hidden/>:<AlertTriangle size={14} aria-hidden/>}<span><b>{q.label}</b>{q.note&&<small> · {q.note}</small>}</span></li>)}</ul>
     <p className="hint">Advice for the review; they never stop a save.</p></details>}
    <fieldset className="le-lockset" disabled={locked}>
    {FIELDS[kind].map(([title,fields])=><Fragment key={title}>{title==='Find and Read page'&&kind==='reading'&&(()=>{const wp=wordPics(row),words=String(row.words||'').split(/\s*[|;]\s*/).filter(Boolean);
     const slot=(id,lbl,key,s,w)=><Pic key={id} label={lbl} src={pics[key]||''} saved={Boolean(key)} busy={picBusy===row._k+s+(w||'')||picBusy==='bulk'} onPick={f=>addPic(row._k,s,w,f)} onRemove={()=>patch(row._k,r=>setPic(r,s,w,''))}/>;
     return <fieldset className="le-set"><legend>Pictures</legend><div className="le-pics">{slot('a','Action',row.action_picture,'action')}{words.map(w=>slot('w'+w,w,wp[w.toLowerCase()],'word',w))}{slot('s','Story',row.story_picture,'story')}</div>
      <div className="le-bulk"><button type="button" className="button" disabled={Boolean(picBusy)} onClick={()=>bulkRef.current?.click()}><Images size={15}/>Add many pictures</button><span>Name each file after its word (apple.png) or as letter-action / letter-story (a-action.png). They attach to every matching letter in the book.</span>
       <input ref={bulkRef} type="file" hidden multiple accept="image/*" aria-label="Add many pictures" onChange={e=>{bulk(e.target.files);e.target.value='';}}/></div></fieldset>;})()}
     <fieldset className="le-set"><legend>{title}</legend>{fields.map(([k,name,type,hint,req])=><label key={k} className="field">
     <span>{name}{req&&<i className="le-req"> required</i>}{hint&&<small> · {hint}</small>}</span>
     {type==='chips'?<Chips name={name} value={row[k]} onChange={v=>edit(k,v)}/>:type==='area'||type==='lines'?<textarea rows={type==='lines'?5:2} maxLength={type==='lines'?LONG:2000} value={row[k]} onChange={e=>edit(k,e.target.value)}/>:<input type={type==='url'?'url':'text'} inputMode={type==='url'?'url':undefined} maxLength={2000} value={row[k]} onChange={e=>edit(k,e.target.value)} placeholder={type==='url'?'https://':''}/>}
    </label>)}</fieldset></Fragment>)}
    {layout?.pages.filter(p=>p.blocks.some(b=>b.kind!=='builtin')).map(p=><fieldset key={'x'+p.id} className="le-set"><legend>Page · {p.title}{!C&&(p.id==='learn'||p.id==='find')?' · added blocks':''}</legend>
     {p.blocks.filter(b=>b.kind!=='builtin').map(b=>{const k='x_'+b.id,head=<span>{b.label}{b.required&&<i className="le-req"> required</i>}{b.help&&<small> · {b.help}</small>}{b.admin?<small> · Super Admin only</small>:b.teacher&&<small> · teacher only</small>}</span>;
      if(b.kind==='picture')return <div key={k} className="field">{head}<div className="le-pics"><Pic label={b.label} src={pics[row[k]]||''} saved={Boolean(row[k])} busy={picBusy===row._k+'x'+b.id} onPick={f=>addPic(row._k,'x',b.id,f)} onRemove={()=>patch(row._k,r=>setPic(r,'x',b.id,''))}/></div></div>;
      return <label key={k} className="field">{head}{b.kind==='words'?<Chips name={b.label} max={LAYOUT_LIMITS.items} value={row[k]} onChange={v=>edit(k,v)}/>:b.kind==='video'?<input type="url" inputMode="url" maxLength={2000} value={row[k]??''} onChange={e=>edit(k,e.target.value)} placeholder="https://"/>:<textarea rows={b.kind==='script'?10:b.kind==='lines'?4:2} maxLength={b.kind==='script'||b.kind==='lines'?LONG:2000} value={row[k]??''} onChange={e=>edit(k,e.target.value)} placeholder={b.kind==='script'?'T: Children, have you ever…\nC: Yes!\n(Children pinch their arm gently.)':b.kind==='lines'?'One line on each line':''}/>}</label>;})}
    </fieldset>)}
    </fieldset>
    {C&&!layout?.pages.some(p=>p.blocks.length)&&<p className="hint">This book has no blocks yet. Open Pages · whole book to add them.</p>}
   </div>}
   <aside className="le-prev" aria-label="Page preview"><div className="le-gh">Live preview</div>
    {!live?<p className="hint">Fill in the required parts to see the page.</p>:<div className="lib">
     {(layout?pagesFor(layout,live).map(p=>[p.id,p.title]):[['big','Big letter'],['small','Small letter']]).map(([s,t])=><div key={s} className="lib-page le-page"><div className="lib-ph">{t} · {U} {live.group} · {C?live.title:live.letter+' '+live.lo}</div><PageBody key={live.lo+s+JSON.stringify(live)+JSON.stringify(layout)} book={{kind,pics,layout}} l={{...live,i}} section={s}/></div>)}
     {kind==='reading'&&(live.story.length>0||live.rhyme.length>0)&&<div className="lib-card">{live.story.length>0&&<><b>Story</b>{pics[live.pictures?.story]&&<img className="lib-storyimg" src={pics[live.pictures.story]} alt="Story picture"/>}{live.story.map((t,j)=><div key={j}>{t}</div>)}</>}{live.rhyme.length>0&&<><b className="le-mt">Rhyme</b>{live.rhyme.map((t,j)=><div key={j}>{t}</div>)}</>}</div>}
    </div>}
   </aside></>}
  </div>}
 </section>;
}
