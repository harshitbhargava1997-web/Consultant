'use client';
import {Fragment,useEffect,useMemo,useState} from 'react';
import {ArrowLeft,ChevronDown,Volume2,PlayCircle,Maximize2,BookOpen,Music,Film,Layers,Gamepad2,CheckCircle2,X,ChevronLeft,ChevronRight,ExternalLink,CircleCheck as Check2} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {bookGroups,SECTIONS,KINDS} from '@/lib/school-success/library';
import {readLayout,pagesFor,pluralName,filled} from '@/lib/school-success/library-layout';
import './library.css';
import {day,useChecks,ClassChip,LetterCheckSheet,GroupCheck,Recheck,ClassProgress,TeachMode} from './library-checks-ui';
import {worst} from '@/lib/school-success/library-checks';
import {lessonChecked,lessonsFor} from '@/lib/school-success/library-lessons';
import {usePlanLinks,ContinueBar,LessonCards,LessonPlanSheet,AddToPlan,PlanGroup} from './library-lessons-ui';

// Library reader (owner decision, 30 November 2026). Teachers in the Library pilot, consultants and Super Admin.
// Shelf → book → group → letter (Contents · Resources · Plan · Group check) → page. Wide screens show the groups
// on the left and the group's letters as buttons; narrow screens use the letter drop-down (owner decision, 3 December 2026). Pages are drawn from the book's section template.
// The teacher strip (story, rhyme, summary video, puppet and flashcards, activity, check) is teacher-only: it is not
// drawn at all on the projector. `preview` shows one book (for example a draft) without the shelf. Pictures (3 December
// 2026) come as short-lived links in book.pics and show on the Learn page, flashcards and the story. Pages come from
// the book's layout (library-layout.js, 3 December 2026): added pages and blocks, and Chapter books with their own
// names for their parts (Chapter, Lesson); Plan and Group check stay with Reading Books.
const LOOK={a:'aodq',b:'bdpq',c:'coea',d:'dbpq',e:'eoca',f:'ftlk',g:'gqpy',h:'hnbk',i:'iljt',j:'jigy',k:'khxl',l:'lIit',m:'mnwu',n:'nmhu',o:'ocae',p:'pqbd',q:'qpgd',r:'rnvt',s:'szce',t:'tfli',u:'unvw',v:'vwyu',w:'wvmn',x:'xkzy',y:'yvgj',z:'zsxn'};
function say(t){try{if(window.speechSynthesis&&window.SpeechSynthesisUtterance){const u=new SpeechSynthesisUtterance(t);u.lang='en-IN';u.rate=.8;speechSynthesis.cancel();speechSynthesis.speak(u);}}catch{}}
const Icon=({icon:I,label,onClick,small})=><button type="button" className={'lib-ic'+(small?' sm':'')} aria-label={label} title={label} onClick={e=>{e.stopPropagation();onClick();}}><I size={small?13:16}/></button>;
const video=(href,label)=>href?<a className="lib-item" href={href} target="_blank" rel="noopener noreferrer"><span className="lib-thumb"><PlayCircle size={20}/></span><span><b>{label}</b><small>Opens the video</small></span><ExternalLink size={14}/></a>:null;
// A picture's short-lived link (book.pics, added by the server when the book is read), or ''.
export const picOf=(book,key)=>key&&book?.pics?.[key]||'';
// The book's layout (pages and blocks); null for a Writing Book.
export const layoutOf=book=>readLayout(book?.layout,book?.kind);
const added=(book,kind)=>(layoutOf(book)?.pages||[]).flatMap(p=>p.blocks.filter(b=>b.kind===kind));
function cards(l,book){return [...(book?.kind==='chapter'?[]:[{t:l.letter+' '+l.lo,k:'Letter',say:l.lo},...(l.action?[{t:l.action,k:'Action card',say:l.action,pic:picOf(book,l.pictures?.action)}]:[]),...(l.words||[]).map(w=>({t:w,k:'Picture word',say:w,pic:picOf(book,l.pictures?.words?.[w])})),...(l.blends||[]).map(b=>({t:b,k:'Blend',say:b}))]),
 ...added(book,'words').flatMap(b=>(l.extra?.[b.id]||[]).map(w=>({t:w,k:b.label,say:w})))];}

// Resources tab (owner decision, 3 December 2026): everything for the letter in one place. The teacher strip on a
// page still shows only that page's resources; both read the same letter data.
function Resources({book,l,wp,onPage,onPop,onCards}){
 const R=book.kind==='reading',xv=added(book,'video').map(b=>video(l.extra?.[b.id],b.label)),fc=cards(l,book).length;
 const v=[...(R?[video(l.videos?.action,'Action video · '+(l.action||l.letter)),video(l.videos?.summary,'Summary video'),video(l.videos?.rhyme,'Rhyme sing-along')]:book.kind==='writing'?[video(l.videos?.big,'How to write big '+l.letter),video(l.videos?.small,'How to write small '+l.lo)]:[]),...xv];
 const row=(key,thumb,title,sub,onClick)=><button type="button" key={key} className="lib-item" onClick={onClick}><span className="lib-thumb">{thumb}</span><span><b>{title}</b><small>{sub}</small></span><ChevronRight size={16}/></button>;
 return <>
  <div className="lib-gh">Videos</div>{v.some(Boolean)?v:<p className="hint">No videos for {l.name||l.letter+' '+l.lo} in this book yet.</p>}
  {(R||fc>0)&&<><div className="lib-gh">Flashcards</div>{row('fc',<Layers size={18}/>,'Flashcards · '+fc,R?'Letter, action, picture words and blends on screen':'Words on screen',onCards)}</>}
  {R&&(l.story?.length>0||l.rhyme?.length>0||l.puppet)&&<><div className="lib-gh">Story, rhyme and puppet</div>
   {l.story?.length>0&&row('st',<BookOpen size={18}/>,'Story','Read it aloud or show it',()=>onPop('story'))}
   {l.rhyme?.length>0&&row('rh',<Music size={18}/>,'Rhyme','Say or sing it together',()=>onPop('rhyme'))}
   {l.puppet&&row('pp',<Layers size={18}/>,'Puppet · '+l.puppet,'How to use the puppet',()=>onPop('pf'))}</>}
  {R&&<><div className="lib-gh">Writing pages</div>{['big','small'].filter(wp).map(k=>row(k,k==='big'?l.letter:l.lo,k==='big'?'Big '+l.letter:'Small '+l.lo,'For the Writing lesson',()=>onPage(k)))}</>}
 </>;
}

// One page, drawn from the section template. Shared by the teacher view and the projector.
// A block Super Admin added: drawn only when it holds something. Teacher-only blocks are hidden on the projector.
function Added({b,v,book}){
 if(!filled(v))return null;const t=b.teacher?' lib-tonly':'';
 if(b.admin&&b.kind!=='script')return <div className="lib-xnote lib-tonly"><b>Super Admin only · {b.label}</b>{b.kind==='picture'?(picOf(book,v)?<img className="lib-xpic" src={picOf(book,v)} alt={b.label}/>:null):<div>{Array.isArray(v)?v.map((x,i)=><div key={i}>{x}</div>):b.kind==='video'?video(v,b.label):v}</div>}</div>;
 if(b.kind==='text')return <div className={'lib-xtext'+t}>{v}</div>;
 if(b.kind==='lines')return <div className={'lib-xblock'+t}><div className="lib-sh">{b.label}</div><div className="lib-xlines">{v.map((x,i)=><div key={i}><Icon small icon={Volume2} label={'Say: '+x} onClick={()=>say(x)}/><span>{x}</span></div>)}</div></div>;
 if(b.kind==='words')return <div className={'lib-xblock'+t}><div className="lib-sh">{b.label}</div><div className="lib-blends">{v.map(w=><span key={w} className="lib-blend">{w}<Icon small icon={Volume2} label={'Say '+w} onClick={()=>say(w)}/></span>)}</div></div>;
 if(b.kind==='picture'){const src=picOf(book,v);return src?<img className={'lib-xpic'+t} src={src} alt={b.label}/>:null;}
 if(b.kind==='video')return <div className={'lib-xblock'+t}>{video(v,b.label)}</div>;
 // A teacher script (phoneme master, 4 December 2026): T:, C:, P: lines with the speaker in bold, actions in italics.
 // Super Admin only blocks reach the browser only for Super Admin (the Library route strips them for everyone else).
 const who=b.admin?'Super Admin only':'For the teacher';
 if(b.kind==='script')return <div className="lib-xnote lib-script lib-tonly"><b>{who} · {b.label}</b>{v.map((x,i)=>{const m=x.match(/^([A-Za-z][A-Za-z .'-]{0,24}):\s*(.*)$/),sp=m&&(SPEAKER[m[1].toUpperCase()]||m[1]);
  return /^\(/.test(x)?<div key={i} className="lib-sa">{x}</div>:<div key={i}>{sp?<><b>{sp}:</b> {m[2]}</>:x}</div>;})}</div>;
 return <div className="lib-xnote lib-tonly"><b>{who} · {b.label}</b><div>{Array.isArray(v)?v.map((x,i)=><div key={i}>{x}</div>):v}</div></div>;
}
const SPEAKER={T:'Teacher',C:'Children',P:'Puppet'};
// One page, drawn from the book's layout: its blocks in order. Shared by the teacher view and the projector.
export function PageBody({book,l,section}){
 const [hit,setHit]=useState({});
 const page=layoutOf(book)?.pages.find(p=>p.id===section);
 if(page){
  const part={letter:()=><div className="lib-big">{l.letter} {l.lo}<Icon icon={Volume2} label={'Say '+l.lo} onClick={()=>say(l.lo+', as in '+(l.words?.[0]||''))}/></div>,
  action:()=><div className="lib-act">{picOf(book,l.pictures?.action)&&<img className="lib-actpic" src={picOf(book,l.pictures.action)} alt=""/>}{l.action}{l.videos?.action&&<a className="lib-ic" href={l.videos.action} target="_blank" rel="noopener noreferrer" aria-label="Action video"><PlayCircle size={16}/></a>}</div>,
  words:()=><><div className="lib-sh">Say each picture word</div><div className="lib-words">{l.words.map(w=><div key={w} className="lib-word"><Icon small icon={Volume2} label={'Say '+w} onClick={()=>say(w)}/>{picOf(book,l.pictures?.words?.[w])&&<img className="lib-wpic" src={picOf(book,l.pictures.words[w])} alt=""/>}{[...w].map((c,i)=><span key={i} className={c.toLowerCase()===l.lo?'lib-hl':''}>{c}</span>)}</div>)}</div></>,
  findit:()=>{const look=(LOOK[l.lo]||l.lo+'aeo').slice(1).split('');const raw=[l.letter,l.lo,...look,l.lo,l.letter,...look.map(c=>c.toUpperCase()),l.lo,l.letter].slice(0,12);
   const set=raw.map((c,i)=>[c,(i*7+(l.i||0)*3)%12]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
   return <><div className="lib-sh">Find it: tap every {l.letter} and {l.lo}</div><div className="lib-grid">{set.map((c,i)=><button type="button" key={i} className={'lib-cell'+(hit[i]?' hit':'')} onClick={()=>setHit(h=>({...h,[i]:!h[i]}))}>{c}</button>)}</div></>;},
  blends:()=><><div className="lib-sh">Action and read</div><div className="lib-blends">{l.blends.map(b=><span key={b} className="lib-blend">{b}<Icon small icon={Volume2} label={'Say '+b} onClick={()=>say(b)}/></span>)}</div></>};
  return <>{page.blocks.map(b=>b.kind==='builtin'?<Fragment key={b.id}>{part[b.id]()}</Fragment>:<Added key={b.id} b={b} v={l.extra?.[b.id]} book={book}/>)}</>;
 }
 const c=section==='big'?l.letter:l.lo;
 return <><div className="lib-trace">{c}{l.videos?.[section]&&<a className="lib-ic lib-tr-ic" href={l.videos[section]} target="_blank" rel="noopener noreferrer" aria-label={'How to write '+c}><PlayCircle size={16}/></a>}</div><div className="lib-lines">{(c+' ').repeat(5)}</div><div className="lib-lines">{(c+' ').repeat(5)}</div></>;
}

// planApi (teachers on a school link): {save(submission), lessons, readDays(from, to), refresh()} from the teacher portal,
// used by Add to plan and Plan whole group (library-lessons-ui.jsx). Without it the Library is read and taught only.
export default function LibraryReader({preview=null,onExit,onEvidence,planApi=null}){
 const [books,setBooks]=useState(null),[book,setBook]=useState(preview),[cur,setCur]=useState(0),[tab,setTab]=useState('Contents'),[page,setPage]=useState(null),[sheet,setSheet]=useState(false),[pop,setPop]=useState(null),[proj,setProj]=useState(false),[fc,setFc]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(preview)return;successFetch('/api/school-success/library').then(async r=>{const v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'The Library could not be opened');setBooks(v);}).catch(e=>setError(e.message));},[preview]);
 async function open(id){setBusy(true);setError('');try{const r=await successFetch('/api/school-success/library?book='+encodeURIComponent(id)),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'This book could not be opened');setBook(v.book);setCur(0);setTab('Contents');setPage(null);}catch(e){setError(e.message);}finally{setBusy(false);}}
 const groups=useMemo(()=>book?bookGroups(book):[],[book]);
 const c=useChecks(book,{preview:Boolean(preview)}),[teach,setTeach]=useState(null),[lc,setLc]=useState(null),[gc,setGc]=useState(false),[rc,setRc]=useState(null);
 // Plans and checks (3 December 2026): a Reading Book's letters and a Chapter book's lessons.
 const canPlan=Boolean(planApi&&book&&(book.kind==='reading'||book.kind==='chapter')&&!book.draft),{links,reload}=usePlanLinks(canPlan?planApi:null);
 const [card,setCard]=useState(null),[addCard,setAddCard]=useState(null),[groupPlan,setGroupPlan]=useState(false),[toast,setToast]=useState('');
 const planned=msg=>{setAddCard(null);setGroupPlan(false);setCard(null);setToast(msg);reload();planApi?.refresh?.();};
 const lay=layoutOf(book),letters=groups.flatMap(g=>g.letters),l=letters[cur],secs=book?(book.kind==='writing'?SECTIONS.writing:[...pagesFor(lay,l).map(p=>[p.id,p.title]),...(book.kind==='reading'?SECTIONS.writing:[])]):[];
 const U=lay?.unit||'Group',IT=lay?.item||'Letter',count=(n,w)=>n+' '+(n===1?w:pluralName(w)).toLowerCase();
 // Printed page numbers: a Reading Book's Learn and Find and Read pages, a Writing Book's two pages. Added pages have none.
 const pno=k=>book?.kind==='reading'?(k==='learn'?l.page:k==='find'?l.page+1:null):book?.kind==='writing'?l.page+(k==='small'?1:0):null;
 const sub=k=>wp(k)?'Writing page':pno(k)!==null?KINDS[book.kind]+' p.'+pno(k):book.kind==='chapter'?KINDS.chapter:'Added page';
 // A Reading Book also shows the letter's two writing pages (owner request, 3 December 2026), so the Writing lesson
 // needs no second book; they are drawn from the letter itself and carry no Reading Book page number.
 const wp=k=>book?.kind==='reading'&&(k==='big'||k==='small');
 if(error&&!book)return <div className="lib"><div className="alert error" role="alert">{error}</div></div>;
 if(!book){
  if(!books)return <div className="lib"><p className="hint">Opening the Library…</p></div>;
  if(!books.open)return <div className="lib"><div className="lib-card"><h3>The Library is not open for you yet</h3><p className="hint">It opens when your school joins the Library pilot.</p></div></div>;
  return <div className="lib"><div className="lib-head"><h2>Library</h2><span className="lib-pilot">PILOT</span></div>
   {books.books.length===0?<div className="lib-card"><h3>No books yet</h3><p className="hint">Books appear here when they are published.</p></div>:<div className="lib-covers">{books.books.map((b,i)=><button type="button" key={b.id} className="lib-cover" disabled={busy} onClick={()=>open(b.id)}><span className={'lib-cv c'+(i%4)}><b>{b.kind==='reading'?'Aa':b.kind==='chapter'?'Ch':'✎'}</b><span>{b.grade}</span></span><span className="lib-cm"><b>{b.title}</b><small>{KINDS[b.kind]} · {b.letters} {(b.letters===1?b.item||'letter':pluralName(b.item||'letter')).toLowerCase()} · v{b.version}</small></span></button>)}</div>}
   {error&&<div className="alert error" role="alert">{error}</div>}</div>;
 }
 const back=()=>{if(page){setPage(null);setProj(false);return;}if(preview){onExit?.();return;}setBook(null);};
 const head=<div className="lib-bar"><button type="button" className="lib-back" onClick={back} aria-label="Back"><ArrowLeft size={18}/></button><div><b>{page?`${secs.find(s=>s[0]===page)?.[1]} · ${l.name}`:book.title}</b><small>{page?`${sub(page)} · ${U} ${l.group}`:`${book.grade} · ${book.draft?'Draft preview':'v'+book.version}`}</small></div></div>;
 const strip=wp(page)?[['chk',CheckCircle2,'Check & answers']]:book.kind==='reading'?[
  ...(page==='learn'&&l.story?.length?[['story',BookOpen,'Story']]:[]),...(page==='learn'&&l.rhyme?.length?[['rhyme',Music,'Rhyme']]:[]),
  ...(l.videos?.summary?[['summary',Film,'Summary video']]:[]),['pf',Layers,'Puppets & flashcards'],['act',Gamepad2,page==='find'?'Game':'Activity'],['chk',CheckCircle2,'Check & answers']]
  :book.kind==='chapter'?[]:[['act',Gamepad2,'Activity'],['chk',CheckCircle2,'Check & answers']];
 const popBody={story:<>{picOf(book,l.pictures?.story)?<img className="lib-storypic lib-storyimg" src={picOf(book,l.pictures.story)} alt="Story picture"/>:<div className="lib-storypic">Story picture</div>}<div className="lib-card lib-story">{(l.story||[]).map((s,i)=><div key={i}>{s}</div>)}</div><button type="button" className="button primary full" onClick={()=>say((l.story||[]).join(' '))}><Volume2 size={15}/>Read the story aloud</button></>,
  rhyme:<><div className="lib-card lib-story lib-rhyme">{(l.rhyme||[]).map((s,i)=><div key={i}>{s}</div>)}</div>{l.videos?.rhyme?<a className="button primary full" href={l.videos.rhyme} target="_blank" rel="noopener noreferrer"><PlayCircle size={15}/>Sing along (video)</a>:<button type="button" className="button full" onClick={()=>say((l.rhyme||[]).join(' '))}><Volume2 size={15}/>Say the rhyme</button>}</>,
  pf:<>{l.puppet&&<div className="lib-card"><b>Puppet</b><p className="hint">The {l.puppet} puppet tells the {l.letter} story and says /{l.lo}/ with the action. Children copy it; the puppet "forgets" the sound and children remind it.</p></div>}<div className="lib-card"><b>Flashcards · {cards(l,book).length}</b><div className="lib-fcgrid">{cards(l,book).map((c,i)=><button type="button" key={i} className="lib-fcmini" onClick={()=>{setPop(null);setFc(i);}}>{c.pic&&<img src={c.pic} alt=""/>}<b>{c.t}</b><small>{c.k}</small></button>)}</div><button type="button" className="button primary full" onClick={()=>{setPop(null);setFc(0);}}>Show flashcards on screen</button></div></>,
  act:<div className="lib-card">{book.kind==='reading'?(page==='find'?l.game:l.activity)||'No activity in this book yet.':l.activity||'No activity in this book yet.'}</div>,
  chk:<div className="lib-card">{wp(page)?`Each child writes ${l.letter} ${l.lo} once in their copy. Check the grip and the starting point.`:book.kind==='reading'?(page==='find'?l.checkFind:l.checkLearn)||'No check in this book yet.':l.check||'No check in this book yet.'}</div>,
  summary:<>{video(l.videos?.summary,'Summary video · '+l.letter+' '+l.lo)}</>};
 const popTitle={story:'Story',rhyme:'Rhyme',pf:'Puppets & flashcards',act:page==='find'?'Game':'Activity',chk:'Check & answers',summary:'Summary video'};
 const pages=secs.map(s=>s[0]),pi=pages.indexOf(page);
 const overlay=<>
  {pop&&<div className="lib-sheet" onClick={e=>{if(e.target===e.currentTarget)setPop(null);}}><div role="dialog" aria-label={popTitle[pop]}><div className="lib-sheet-head"><h3>{popTitle[pop]} · {l.name}</h3><button type="button" className="lib-x" aria-label="Close" onClick={()=>setPop(null)}><X size={16}/></button></div>{popBody[pop]}</div></div>}
  {fc!==null&&(()=>{const cs=cards(l,book),c=cs[fc];return <div className="lib-fcv" role="dialog" aria-label="Flashcards"><div className="lib-fcbar"><span>Flashcard {fc+1} of {cs.length} · {c.k}</span><button type="button" onClick={()=>setFc(null)}>✕ Close</button></div><div className={'lib-fccard'+(c.pic?' has-pic':'')}>{c.pic&&<img src={c.pic} alt=""/>}<b className={c.t.length>6?'long':''}>{c.t}</b></div><div className="lib-fcnav"><button type="button" disabled={!fc} onClick={()=>setFc(fc-1)}><ChevronLeft size={16}/>Back</button><button type="button" aria-label="Say it" onClick={()=>say(c.say)}><Volume2 size={16}/></button><button type="button" disabled={fc>=cs.length-1} onClick={()=>setFc(fc+1)}>Next<ChevronRight size={16}/></button></div></div>;})()}
 </>;
 if(page&&proj)return <div className="lib lib-proj" role="dialog" aria-label="Projector view"><div className="lib-pbanner">Projector view · the teacher strip is hidden</div><div className="lib-page"><div className="lib-ph">{wp(page)?'Writing page':KINDS[book.kind]} · {U} {l.group} · {l.name}</div><PageBody key={l.lo+page} book={book} l={l} section={page}/></div>
  <div className="lib-pbar">{page==='learn'&&l.story?.length>0&&<button type="button" onClick={()=>setPop('story')}>Story</button>}{page==='learn'&&l.rhyme?.length>0&&<button type="button" onClick={()=>setPop('rhyme')}>Rhyme</button>}{cards(l,book).length>0&&<button type="button" onClick={()=>setFc(0)}>Flashcards</button>}<button type="button" disabled={pi<=0} onClick={()=>setPage(pages[pi-1])}>‹ Page</button><button type="button" disabled={pi>=pages.length-1} onClick={()=>setPage(pages[pi+1])}>Page ›</button><button type="button" className="x" onClick={()=>setProj(false)}>✕ Exit projector</button></div>{overlay}</div>;
 if(page)return <div className="lib">{head}<div className="lib-page"><div className="lib-corner"><Icon icon={Maximize2} label="Projector view" onClick={()=>setProj(true)}/></div><div className="lib-ph">{wp(page)?'Writing page':KINDS[book.kind]} · {U} {l.group} · {secs.find(s=>s[0]===page)[1]} · {l.name}</div><PageBody key={l.lo+page} book={book} l={l} section={page}/>
  {strip.length>0&&<div className="lib-strip"><span>Teacher strip · teacher only · hidden on the projector</span>{strip.map(([k,I,label])=><button type="button" key={k} className={k==='story'||k==='rhyme'?'sr':k==='pf'?'pf':''} onClick={()=>setPop(k)}><I size={14}/>{label}</button>)}</div>}</div>
  <div className="lib-pnav"><button type="button" disabled={pi<=0} onClick={()=>setPage(pages[pi-1])}>← Back</button><button type="button" disabled={pi>=pages.length-1} onClick={()=>setPage(pages[pi+1])}>Next page →</button></div>{overlay}</div>;
 const C=book.kind==='chapter',grp=groups.find(x=>x.n===l.group),dots=x=>c.available?<span className="lib-dots" aria-hidden="true">{lessonsFor(book).map(k=><i key={k} className={lessonChecked(c.checks,x.lo,k)?'on':''}/>)}</span>:null;
 const gState=g=>c.checks?.groups?.[g.n]?U+' check done':g.letters.some(x=>lessonChecked(c.checks,x.lo,lessonsFor(book)[0]))?'In progress':count(g.letters.length,IT);
 return <div className="lib lib-book">{head}
  <div className="lib-split">
  <nav className="lib-groups" aria-label={pluralName(U)}><span className="lib-gh">{pluralName(U)}</span>{groups.map(g=><button type="button" key={g.n} aria-current={g.n===l.group?'true':undefined} className={'lib-gbtn'+(g.n===l.group?' on':'')} onClick={()=>setCur(g.letters[0].i)}><b>{book.kind==='chapter'?U+' '+g.n+' · '+g.letters[0].title:g.n+' · '+g.letters.map(x=>x.letter).join(' ')}</b><small>{gState(g)}</small></button>)}</nav>
  <div className="lib-main">
  <div className="lib-lrow"><b>{U} {grp.n}</b>{grp.letters.map(x=><button type="button" key={x.lo} aria-pressed={x.i===cur} className={'lib-lchip'+(book.kind==='chapter'?' t':'')+(x.i===cur?' on':'')} onClick={()=>setCur(x.i)}><b>{x.name}</b>{dots(x)}</button>)}</div>
  <button type="button" className="lib-picker" onClick={()=>setSheet(true)}><span><b>{l.name}</b>{U} {l.group}{l.action?' · '+l.action:''}</span><ChevronDown size={18}/></button>
  {c.available&&<ClassChip c={c}/>}
  {(book.kind==='reading'||C)&&!book.draft&&<ContinueBar book={book} c={c} links={links} planApi={planApi} letters={letters} onGo={(x,next)=>{setCur(x.i);setTab('Plan');setTeach({lesson:next.lesson,part:next.days>1?next:null});}}/>}
  {toast&&<div className="lib-toast" role="status"><Check2/>{toast}<button type="button" aria-label="Close" onClick={()=>setToast('')}>✕</button></div>}
  <div className="lib-tabs" role="tablist">{['Contents','Resources','Plan',...(c.available?['Group check']:[])].map(t=><button type="button" role="tab" aria-selected={tab===t||(t==='Group check'&&tab==='Class progress')} key={t} className={tab===t||(t==='Group check'&&tab==='Class progress')?'on':''} onClick={()=>setTab(t)}>{t==='Group check'?U+' check':t}</button>)}</div>
  {tab==='Contents'&&secs.map(([k,title],j)=><button type="button" key={k} className="lib-item" onClick={()=>setPage(k)}><span className="lib-thumb">{k==='small'?l.lo:k==='big'?l.letter:book.kind==='chapter'?j+1:pno(k)!==null?l.letter+l.lo:'+'}</span><span><b>{title==='Big letter'?'Big '+l.letter:title==='Small letter'?'Small '+l.lo:title}</b><small>{wp(k)?'Writing page · for the Writing lesson':sub(k)}</small></span><ChevronRight size={16}/></button>)}
  {tab==='Resources'&&<Resources book={book} l={l} wp={wp} onPage={setPage} onPop={setPop} onCards={()=>setFc(0)}/>}
  {tab==='Plan'&&(book.kind==='reading'||C?<LessonCards book={book} l={l} group={groups.find(x=>x.n===l.group)} c={c} canPlan={canPlan} onTeach={lesson=>setTeach({lesson})} onCheck={setLc} onOpen={setCard} onPlan={setAddCard} onPlanGroup={()=>setGroupPlan(true)}/>:<div className="lib-card"><h3>Write {l.letter} {l.lo}</h3><div className="lib-lbl">Activity</div><div>{l.activity||'—'}</div><div className="lib-lbl">Check</div><div>{l.check||'—'}</div><p className="hint">The Writing lesson for {l.letter} {l.lo} (six steps in copies, Add to plan and the writing check) is in the {book.grade} Reading Book → Plan.</p></div>)}
  {tab==='Group check'&&c.available&&(()=>{const g=groups.find(x=>x.n===l.group),r=c.checks.groups[g.n],due=r?Object.keys(r.marks||{}).filter(id=>c.students?.some(s=>s.id===id)).length:0;return <><div className="lib-card"><h3>{U} {g.n} check</h3><p className="hint">{C?`After the last ${IT.toLowerCase()} of ${U} ${g.n}. Each child does the lesson check of every ${IT.toLowerCase()}; you record one result per child.`:'After the last letter of the group. Each child does the action, says the sound and reads one blend for every letter.'}</p><div className="lib-ltiles">{g.letters.map(x=><div key={x.lo} className={'lib-lt'+(C?' t':'')}><b>{x.name}</b>{!C&&<small>{x.blends.at(-1)}</small>}</div>)}</div></div>
   <div className="lib-card"><h3>Results{c.cls?' · '+c.cls:''}</h3>{r?<p className="hint">Recorded {day(r.at)}{r.recheckedAt?' · last re-check '+day(r.recheckedAt):''} · {(c.students||[]).filter(s=>!worst(r.marks?.[s.id])).length} secure · {due} to re-check</p>:<p className="hint">Not recorded yet. Everyone starts Secure; you tap only the children who are not there yet.</p>}
    <button type="button" className="button primary full" onClick={()=>setGc(true)}>📝 {r?'Edit results':'Record child by child'}</button>{due>0&&<button type="button" className="button full" onClick={()=>setRc({n:g.n})}>🔁 Re-check {due} {due===1?'child':'children'}</button>}<button type="button" className="button full" onClick={()=>setTab('Class progress')}>📊 Class progress & Student 360°</button></div></>;})()}
  {tab==='Class progress'&&c.available&&<button type="button" className="lib-backlink" onClick={()=>setTab('Group check')}>‹ {U} check</button>}
  {tab==='Class progress'&&c.available&&<ClassProgress c={c} groups={groups} group={groups.find(x=>x.n===l.group)} onRecheck={(n,only)=>setRc({n,only})}/>}
  {c.error&&tab!=='Contents'&&<div className="alert error" role="alert">{c.error}</div>}
  </div></div>
  {overlay}
  {teach&&<TeachMode book={book} l={l} lesson={teach.lesson} part={teach.part} c={c} onClose={()=>setTeach(null)} onEvidence={()=>{setTeach(null);onEvidence?.();}}/>}
  {lc&&<LetterCheckSheet c={c} l={l} lesson={lc} onClose={()=>setLc(null)}/>}
  {card&&<LessonPlanSheet card={card} canTeach={c.available} canPlan={canPlan} onTeach={()=>{setCard(null);setTeach({lesson:card.lesson});}} onPlan={()=>{setCard(null);setAddCard(card);}} onClose={()=>setCard(null)}/>}
  {addCard&&canPlan&&<AddToPlan book={book} l={l} card={addCard} c={c} planApi={planApi} onClose={()=>setAddCard(null)} onSaved={planned}/>}
  {groupPlan&&canPlan&&<PlanGroup book={book} group={groups.find(x=>x.n===l.group)} l={l} c={c} planApi={planApi} onClose={()=>setGroupPlan(false)} onSaved={planned}/>}
  {gc&&<GroupCheck c={c} group={groups.find(x=>x.n===l.group)} onClose={()=>setGc(false)}/>}
  {rc&&<Recheck c={c} group={groups.find(x=>x.n===rc.n)} only={rc.only} onClose={()=>setRc(null)}/>}
  {sheet&&<div className="lib-sheet" onClick={e=>{if(e.target===e.currentTarget)setSheet(false);}}><div role="dialog" aria-label={'Choose a '+IT.toLowerCase()}><div className="lib-sheet-head"><h3>Choose a {IT.toLowerCase()}</h3><button type="button" className="lib-x" aria-label="Close" onClick={()=>setSheet(false)}><X size={16}/></button></div>{groups.map(g=><div key={g.n}><div className="lib-gh">{U} {g.n}</div><div className="lib-ltiles">{g.letters.map(x=><button type="button" key={x.lo} className={'lib-lt'+(book.kind==='chapter'?' t':'')+(x.i===cur?' on':'')} onClick={()=>{setCur(x.i);setSheet(false);}}><b>{x.name}</b>{book.kind!=='chapter'&&<small>p.{x.page}</small>}</button>)}</div></div>)}</div></div>}
  {error&&<div className="alert error" role="alert">{error}</div>}
 </div>;
}
