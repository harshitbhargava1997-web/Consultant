'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {X,Users,Play,Pause,RotateCcw,Monitor,ChevronLeft,ChevronRight,Check} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {SK,SKILL_NAMES,MARK_NAMES,LESSON_SKILLS,worst,describe,letterMarks,letterScore,groupMarks,groupScore,average,band,flaggedLetters,levelOf} from '@/lib/school-success/library-checks';
import {PageBody} from './library-reader';

// Library checks in the teacher app (owner decision, 30 November 2026): the class picker, letter checks after each
// class, the child-by-child group check, re-checks, Class progress with Student 360° and Teach this lesson.
const MK=['✓','~','✗'];
export const day=v=>{const t=Date.parse(v);return Number.isFinite(t)?new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'}):'';};
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const keyFor=id=>'school-success:library-class:'+id;
export function useChecks(book){
 const ok=Boolean(book&&!book.draft&&book.kind==='reading');
 const [classes,setClasses]=useState(null),[cls,setCls]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const url=q=>'/api/school-success/library-checks?book='+encodeURIComponent(book?.id||'')+q;
 useEffect(()=>{setClasses(null);setCls('');if(!ok)return;let live=true;successFetch(url('&classes=1')).then(async r=>{const v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Classes could not be loaded');if(!live)return;
  setClasses(v.classes);let saved='';try{saved=localStorage.getItem(keyFor(book.id))||'';}catch{}setCls(v.classes.includes(saved)?saved:v.classes.length===1?v.classes[0]:'');}).catch(e=>live&&setError(e.message));return()=>{live=false;};
 },[book?.id,ok]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{setData(null);if(!cls||!ok)return;try{localStorage.setItem(keyFor(book.id),cls);}catch{}let live=true;
  successFetch(url('&cls='+encodeURIComponent(cls))).then(async r=>{const v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Children could not be loaded');if(live)setData(v);}).catch(e=>live&&setError(e.message));return()=>{live=false;};
 },[cls,book?.id,ok]);// eslint-disable-line react-hooks/exhaustive-deps
 const save=useCallback(async body=>{setBusy(true);setError('');try{const r=await successFetch('/api/school-success/library-checks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book:book?.id,cls,...body})}),v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Not saved. Try again.');setData(d=>({...d,checks:v.checks}));return true;}catch(e){setError(e.message);return false;}finally{setBusy(false);}},[book?.id,cls]);
 return {available:ok,classes,cls,setCls,students:data?.students||null,checks:data?.checks||{letters:{},groups:{}},error,setError,busy,save};
}
const Sheet=({title,onClose,children})=><div className="lib-sheet" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div role="dialog" aria-label={title}><div className="lib-sheet-head"><h3>{title}</h3><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button></div>{children}</div></div>;
export function ClassChip({c}){
 const [open,setOpen]=useState(false);
 if(!c.available)return null;
 return <><button type="button" className="lib-class" onClick={()=>setOpen(true)}><Users size={14}/>{c.cls?'Class '+c.cls:'Choose your class'}{c.students?` · ${c.students.length} children`:''}</button>
  {open&&<Sheet title="Your class" onClose={()=>setOpen(false)}>{c.classes===null?<p className="hint">Loading…</p>:c.classes.length===0?<p className="hint">No children are on the list for this class yet. Ask your school or consultant to add them in User Management → Students.</p>:<div className="lib-ltiles">{c.classes.map(x=><button type="button" key={x} className={'lib-lt'+(x===c.cls?' on':'')} onClick={()=>{c.setCls(x);setOpen(false);}}><b className="lib-cls">{x}</b></button>)}</div>}</Sheet>}</>;
}
const needClass=c=>!c.cls?<p className="hint">Choose your class first (the class button above).</p>:!c.students?<p className="hint">Loading the children…</p>:!c.students.length?<p className="hint">No children in {c.cls} yet. They are added in User Management → Students.</p>:null;
function Mark({v,onClick,label}){return <button type="button" className={'lib-mk m'+v} aria-label={label+': '+MARK_NAMES[v]} onClick={onClick}>{MK[v]}</button>;}
// Rows of children with one mark per skill; everyone starts Secure.
function Rows({students,skills,marks,setMarks,note,onName}){
 const cyc=(id,k)=>setMarks(m=>{const x={...(m[id]||{})};x[k]=((x[k]||0)+1)%3;return {...m,[id]:x};});
 return <div className="lib-rows"><div className="lib-rh" style={{gridTemplateColumns:`minmax(0,1fr) repeat(${skills.length},44px)`}}><span>Child</span>{skills.map(k=><span key={k}>{SKILL_NAMES[k]}</span>)}</div>
  {students.map(s=>{const x=marks[s.id]||{},w=Math.max(0,...skills.map(k=>x[k]||0));return <div key={s.id} className={'lib-row w'+w} style={{gridTemplateColumns:`minmax(0,1fr) repeat(${skills.length},44px)`}}>{onName?<button type="button" className="lib-rn" onClick={()=>onName(s.id)}><b>{s.roll}. {s.name} ›</b>{note?.(s)&&<small>{note(s)}</small>}</button>:<span className="lib-rn"><b>{s.roll}. {s.name}</b>{note?.(s)&&<small>{note(s)}</small>}</span>}{skills.map(k=><Mark key={k} v={x[k]||0} label={s.name+', '+SKILL_NAMES[k]} onClick={()=>cyc(s.id,k)}/>)}</div>;})}</div>;
}
const counts=(students,marks,skills)=>[0,1,2].map(v=>students.filter(s=>Math.max(0,...skills.map(k=>marks[s.id]?.[k]||0))===v).length);
const Summary=({n})=><div className="lib-sum"><div className="s0"><b>{n[0]}</b><small>Secure</small></div><div className="s1"><b>{n[1]}</b><small>Developing</small></div><div className="s2"><b>{n[2]}</b><small>Need help</small></div></div>;
export const lessonDone=(c,l,lesson)=>c.checks.letters[l.lo]?.[lesson];

// The letter check after a class: inline (Teach this lesson) or in a sheet (Activities).
export function LetterCheck({c,l,lesson,marks,setMarks}){
 const skills=LESSON_SKILLS[lesson];
 return needClass(c)||<><p className="hint">{lesson==='learn'?`Each child does the action and says /${l.lo}/.`:`Each child reads "${l.blends.at(-1)}" and writes small ${l.lo}.`} Everyone starts Secure: tap only the children who are not (✓ → ~ → ✗).</p><Summary n={counts(c.students,marks,skills)}/><Rows students={c.students} skills={skills} marks={marks} setMarks={setMarks}/></>;
}
export function LetterCheckSheet({c,l,lesson,onClose,onSaved}){
 const [marks,setMarks]=useState(()=>lessonDone(c,l,lesson)?.marks||{});
 return <Sheet title={`Letter check · ${l.letter} ${l.lo} ${lesson==='learn'?'Learn':'Find and Read'}`} onClose={onClose}><LetterCheck c={c} l={l} lesson={lesson} marks={marks} setMarks={setMarks}/>{c.error&&<div className="alert error" role="alert">{c.error}</div>}
  {c.students?.length>0&&<button type="button" className="button primary full" disabled={c.busy} onClick={async()=>{if(await c.save({kind:'letter',letter:l.lo,lesson,marks})){onSaved?.();onClose();}}}>{c.busy?'Saving…':'Save letter check'}</button>}</Sheet>;
}
// The child-by-child group check (or a correction of it).
export function GroupCheck({c,group,onClose}){
 const g=c.checks.groups[group.n],letters=group.letters.map(l=>l.lo);
 const [marks,setMarks]=useState(()=>g?.marks||{}),[unsure,setUnsure]=useState(()=>g?.unsure||{}),[filter,setFilter]=useState('all'),[pick,setPick]=useState(null);
 if(needClass(c))return <Sheet title={`Group ${group.n} check`} onClose={onClose}>{needClass(c)}</Sheet>;
 const flagged=s=>flaggedLetters(c.checks,letters,s.id),nf=c.students.filter(s=>flagged(s).length).length,n=counts(c.students,marks,SK);
 const list=c.students.filter(s=>filter==='all'||(filter==='f'?flagged(s).length:Math.max(0,...SK.map(k=>marks[s.id]?.[k]||0))===Number(filter))).sort((a,b)=>flagged(b).length-flagged(a).length);
 const kid=pick&&c.students.find(s=>s.id===pick);
 return <div className="lib-full" role="dialog" aria-label={`Group ${group.n} check`}><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Group {group.n} check · {c.cls}</b><small>{c.students.length} children · letters {letters.join(' ')}</small></div></div>
  <div className="lib-fbody"><p className="lib-note">Everyone starts as <b>Secure</b>. Tap a mark to change it: ✓ Secure → ~ Developing → ✗ Needs help. Tap a name to note the letters a child is unsure of.</p>
   {nf>0&&<p className="lib-note red">🚩 {nf} {nf===1?'child was':'children were'} not secure in a Group {group.n} letter check. They are at the top: check them carefully.</p>}
   <Summary n={n}/><div className="lib-tabs">{[['all','All '+c.students.length],...(nf?[['f','🚩 Letter checks '+nf]]:[]),['2','Need help '+n[2]],['1','Developing '+n[1]]].map(([k,t])=><button type="button" key={k} className={filter===k?'on':''} onClick={()=>setFilter(k)}>{t}</button>)}</div>
   <Rows students={list} skills={SK} marks={marks} setMarks={setMarks} onName={setPick} note={s=>{const f=flagged(s),u=unsure[s.id]||[],x={s:0,b:0,w:0,...(marks[s.id]||{})};return [f.length?'Letter check: '+f.join(', '):'',worst(x)?describe(x):'',u.length?'unsure: '+u.join(', '):''].filter(Boolean).join(' · ');}}/>
   {c.error&&<div className="alert error" role="alert">{c.error}</div>}</div>
  <div className="lib-ffoot"><button type="button" className="button primary full" disabled={c.busy} onClick={async()=>{if(await c.save({kind:'group',group:group.n,marks,unsure}))onClose(true);}}>{c.busy?'Saving…':g?'Save corrected results':'Save results for '+c.students.length+' children'}</button></div>
  {kid&&<Sheet title={`${kid.name} · Group ${group.n}`} onClose={()=>setPick(null)}><p className="hint">Tap the letters {kid.name} is unsure of.</p><div className="lib-ltiles">{group.letters.map(l=>{const on=(unsure[kid.id]||[]).includes(l.lo);return <button type="button" key={l.lo} className={'lib-lt'+(on?' uns':'')} onClick={()=>setUnsure(u=>{const a=u[kid.id]||[];return {...u,[kid.id]:on?a.filter(x=>x!==l.lo):[...a,l.lo]};})}><b>{l.letter} {l.lo}</b><small>{on?'unsure':'tap if unsure'}</small></button>;})}</div><button type="button" className="button primary full" onClick={()=>setPick(null)}>Done</button></Sheet>}
 </div>;
}
// Re-check: only children not yet Secure in the group check, and only the skills they missed.
export function Recheck({c,group,only,onClose}){
 const g=c.checks.groups[group.n];
 const ids=only?[only]:Object.keys(g?.marks||{});
 const kids=(c.students||[]).filter(s=>ids.includes(s.id));
 const [marks,setMarks]=useState(()=>Object.fromEntries(kids.map(s=>[s.id,{...g.marks[s.id]}]))),[unsure,setUnsure]=useState(()=>Object.fromEntries(kids.map(s=>[s.id,[...(g.unsure?.[s.id]||[])]])));
 const cyc=(id,k)=>setMarks(m=>({...m,[id]:{...m[id],[k]:((m[id][k]||0)+1)%3}}));
 return <div className="lib-full" role="dialog" aria-label={`Re-check · Group ${group.n}`}><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Re-check · Group {group.n}</b><small>{kids.length} {kids.length===1?'child':'children'} · about {Math.max(2,kids.length)} min · {c.cls}</small></div></div>
  <div className="lib-fbody"><p className="lib-note">Only children not yet Secure, and only what they missed. Change a mark when the child gets it now. Everyone else keeps their result.</p>
   {kids.length===0?<p className="hint">Every child is Secure in Group {group.n}.</p>:kids.map(s=>{const before=g.marks[s.id],x=marks[s.id],w=worst(x),u0=g.unsure?.[s.id]||[];return <div key={s.id} className={'lib-rc w'+w}><div className="lib-rch"><div><b>{s.roll}. {s.name}</b><small>before: {describe(before)}</small></div><span className={'lib-now n'+w}>Now: {MARK_NAMES[w]}</span></div>
    {SK.filter(k=>before[k]).map(k=><div key={k} className="lib-rsk"><div><b>{SKILL_NAMES[k]}</b><small>Before: {MK[before[k]]} {MARK_NAMES[before[k]]}</small></div><button type="button" className={'lib-mk wide m'+(x[k]||0)} aria-label={`${s.name}, ${SKILL_NAMES[k]} now: ${MARK_NAMES[x[k]||0]}`} onClick={()=>cyc(s.id,k)}>{MK[x[k]||0]} {MARK_NAMES[x[k]||0]}</button></div>)}
    {u0.length>0&&<div className="lib-rsk col"><small>Unsure letters before. Tap the ones {s.name} knows now:</small><div className="lib-ltiles">{u0.map(l=>{const still=unsure[s.id].includes(l);return <button type="button" key={l} className={'lib-lt'+(still?' uns':' on')} onClick={()=>setUnsure(u=>({...u,[s.id]:still?u[s.id].filter(z=>z!==l):[...u[s.id],l]}))}><b>{l}</b><small>{still?'still unsure':'knows now'}</small></button>;})}</div></div>}
    {w>0&&<button type="button" className="lib-all" onClick={()=>{setMarks(m=>({...m,[s.id]:{}}));setUnsure(u=>({...u,[s.id]:[]}));}}><Check size={14}/>All secure now</button>}</div>;})}
   {c.error&&<div className="alert error" role="alert">{c.error}</div>}</div>
  {kids.length>0&&<div className="lib-ffoot"><button type="button" className="button primary full" disabled={c.busy} onClick={async()=>{if(await c.save({kind:'recheck',group:group.n,marks,unsure}))onClose(true);}}>{c.busy?'Saving…':'Save re-check'}</button></div>}
 </div>;
}
// Class progress: scores out of 100 by group check or by letter; a child's Student 360°.
export function ClassProgress({c,groups,group,onRecheck}){
 const [view,setView]=useState('groups'),[stu,setStu]=useState(null);
 if(needClass(c))return needClass(c);
 const rec=c.checks,gs=groups.map(g=>g.n),latest=Math.max(0,...Object.keys(rec.groups).map(Number));
 const rev=latest?c.students.filter(s=>worst(groupMarks(rec,latest,s.id))>0):[];
 const cols=view==='letters'?group.letters.map(l=>({h:l.letter+l.lo,f:id=>letterScore(rec,l.lo,id)})):gs.map(n=>({h:'G'+n,f:id=>groupScore(rec,n,id)}));
 const tmpl=`minmax(0,1fr) repeat(${cols.length},${cols.length>5?32:38}px)`,cell=v=><i className={'lib-sc c'+band(v)}>{v===null?'':v}</i>;
 const k=stu&&c.students.find(s=>s.id===stu);
 return <>{latest>0&&<div className="lib-card"><h3>To revisit · Group {latest}</h3>{rev.length?<><div className="lib-chips">{rev.map(s=><button type="button" key={s.id} className={'r'+worst(groupMarks(rec,latest,s.id))} onClick={()=>setStu(s.id)}>{s.name}</button>)}</div><button type="button" className="button primary full" onClick={()=>onRecheck(latest)}>🔁 Re-check now</button></>:<p className="hint">Every child is Secure.</p>}</div>}
  <div className="lib-tabs"><button type="button" className={view==='groups'?'on':''} onClick={()=>setView('groups')}>Groups · group checks</button><button type="button" className={view==='letters'?'on':''} onClick={()=>setView('letters')}>Letters · Group {group.n}</button></div>
  <div className="lib-card"><div className="lib-prow h" style={{gridTemplateColumns:tmpl}}><span>Child</span>{cols.map(x=><span key={x.h}>{x.h}</span>)}</div><div className="lib-prow h" style={{gridTemplateColumns:tmpl}}><span>Class average</span>{cols.map(x=><span key={x.h}>{average(c.students.map(s=>x.f(s.id)))??'–'}</span>)}</div>
   {c.students.map(s=><button type="button" key={s.id} className="lib-prow" style={{gridTemplateColumns:tmpl}} onClick={()=>setStu(s.id)}><b>{s.roll}. {s.name}</b>{cols.map(x=><span key={x.h}>{cell(x.f(s.id))}</span>)}</button>)}</div>
  <p className="hint">Scores out of 100: ✓ Secure 100 · ~ Developing 50 · ✗ Needs help 0, averaged over the skills checked. Blank: not checked yet. Tap a child for their Student 360°.</p>
  {k&&<Sheet title={`${k.name} · Student 360°`} onClose={()=>setStu(null)}><p className="lib-sub">{c.cls} · Roll {k.roll}</p><div className="lib-lvl">{levelOf(rec,k.id).replace(/^./,m=>m.toUpperCase())}</div>
   {(()=>{const ls=groups.flatMap(g=>g.letters).map(l=>[l,letterScore(rec,l.lo,k.id)]),la=average(ls.map(x=>x[1])),ga=average(gs.map(n=>groupScore(rec,n,k.id)));return <><div className="lib-two"><div className={'c'+band(la)}><b>{la??'–'}{la!==null&&'%'}</b><small>Letter checks · {plural(ls.filter(x=>x[1]!==null).length,'letter')}</small></div><div className={'c'+band(ga)}><b>{ga??'–'}{ga!==null&&'%'}</b><small>Group checks · {plural(gs.filter(n=>rec.groups[n]).length,'group')}</small></div></div>
    <div className="lib-lbl">Letters</div><div className="lib-lets">{ls.map(([l,v])=><div key={l.lo} className={'c'+band(v)}><b>{l.lo}</b><small>{v??'·'}</small></div>)}</div></>;})()}
   <div className="lib-lbl">Groups</div>{gs.map(n=>{const g=rec.groups[n];if(!g)return <div key={n} className="lib-gc off"><b>Group {n}</b><small>Not checked yet</small></div>;const x=groupMarks(rec,n,k.id),h=g.hist?.[k.id]||[];return <div key={n} className="lib-gc"><div className="lib-gct"><b>Group {n} · {groupScore(rec,n,k.id)}%</b><small>Checked {day(g.at)}</small></div><div>{SK.map(q=><span key={q} className={'lib-mk tag m'+x[q]}>{MK[x[q]]} {SKILL_NAMES[q]}</span>)}</div>{g.unsure?.[k.id]?.length>0&&<small>Unsure of: {g.unsure[k.id].join(', ')}</small>}{h.length>0&&<small>History: {h.map(z=>day(z[0])+': '+z[1]).join(' → ')}</small>}{worst(x)>0&&<button type="button" className="lib-all" onClick={()=>{setStu(null);onRecheck(n,k.id);}}>🔁 Re-check {k.name} on Group {n}</button>}</div>;})}
   <p className="hint">Who sees this: you, your consultant and Super Admin. Not parents in the pilot.</p></Sheet>}
 </>;
}

// Teach this lesson: steps with a timer, a class screen without teacher notes, and the letter check at the end.
const mmss=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
export function teachSteps(book,l,lesson){
 const all=book.letters,i=all.findIndex(x=>x.lo===l.lo),prev=all.slice(Math.max(0,i-8),i);
 const rev={t:'Revision',m:3,what:prev.length?`Flash the sounds already learnt (${prev.map(x=>x.lo).join(', ')}). Children say each sound and do its action.`:'First letter of the book: greet the class and show the puppet instead.',scr:'rev',prev};
 if(lesson==='learn')return [rev,
  {t:'Story with puppets',m:7,what:`Tell the ${l.letter} story${l.puppet?' with the '+l.puppet+' puppet':''}. Children copy the action; the puppet "forgets" /${l.lo}/ and children remind it.`,story:l.story,scr:'story'},
  {t:'Song & action',m:5,what:`Sing the ${l.letter} rhyme together with the action: ${l.action}.`,rhyme:l.rhyme,scr:'rhyme'},
  {t:'Physical activity',m:7,what:l.activity||`Do the action and say /${l.lo}/ round the class.`,scr:'act'},
  {t:'Worksheet · identify',m:8,what:`Reading Book p.${l.page}: point to ${l.letter} and ${l.lo}, say each picture word.`,scr:'page:learn'},
  {t:'Writing',m:8,what:`Writing Book: write big ${l.letter} in the air, trace it with a finger, then on the four lines.`,scr:'page:big'},
  {t:'Check',m:2,what:l.checkLearn||`Each child does the action and says /${l.lo}/.`,scr:'check',check:true}];
 const w=l.blends.at(-1);
 return [rev,
  {t:'Oral blending',m:5,what:`Say the sounds, children say the word: /${w.split('').join('/-/')}/ → "${w}".`,scr:'blend'},
  {t:'Song & action recap',m:3,what:`Sing the ${l.letter} rhyme once more with the action.`,rhyme:l.rhyme,scr:'rhyme'},
  {t:'Game',m:6,what:l.game||`Find-it race: tap every ${l.letter} and ${l.lo}.`,scr:'act'},
  {t:'Worksheet · find and read',m:10,what:`Reading Book p.${l.page+1}: circle every ${l.letter} and ${l.lo}, then read the blends with the action.`,scr:'page:find'},
  {t:'Writing',m:8,what:`Writing Book: small ${l.lo}, starting at the right line.`,scr:'page:small'},
  {t:'Check',m:3,what:l.checkFind||`Each child reads "${w}".`,scr:'check',check:true}];
}
function ClassScreen({book,l,s,i,n,go,exit}){
 let body=null;
 if(s.scr==='rev')body=s.prev.length?<div className="lib-cst">{s.prev.map(x=><b key={x.lo}>{x.letter} {x.lo}</b>)}</div>:<div className="lib-csb">{l.letter} {l.lo}</div>;
 if(s.scr==='story')body=<><div className="lib-storypic">Story picture</div><div className="lib-cstext">{(s.story||[]).map((x,j)=><div key={j}>{x}</div>)}</div></>;
 if(s.scr==='rhyme')body=<div className="lib-cstext">{(s.rhyme?.length?s.rhyme:[l.action]).map((x,j)=><div key={j}>{x}</div>)}</div>;
 if(s.scr==='act')body=<><div className="lib-csb sm">{l.action}</div><div className="lib-csb">/{l.lo}/</div></>;
 if(s.scr==='blend')body=<div className="lib-cst">{l.blends.map(b=><b key={b}>{b}</b>)}</div>;
 if(s.scr==='check')body=<><div className="lib-csb">{l.letter} {l.lo}</div><div className="lib-csb sm">Say the sound and show the action</div></>;
 if(s.scr.startsWith('page:'))body=<div className="lib-page"><PageBody book={book} l={l} section={s.scr.slice(5)}/></div>;
 return <div className="lib lib-proj" role="dialog" aria-label="Class screen"><div className="lib-pbanner">Class screen · step {i+1}: {s.t} · teacher notes hidden</div>{body}<div className="lib-pbar"><button type="button" disabled={!i} onClick={()=>go(i-1)}>‹ Step</button><button type="button" disabled={i>=n-1} onClick={()=>go(i+1)}>Step ›</button><button type="button" className="x" onClick={exit}>✕ Back to teacher view</button></div></div>;
}
export function TeachMode({book,l,lesson,c,onClose,onEvidence}){
 const steps=teachSteps(book,l,lesson),total=steps.reduce((t,s)=>t+s.m,0);
 const [i,setI]=useState(0),[sec,setSec]=useState(steps[0].m*60),[run,setRun]=useState(false),[screen,setScreen]=useState(false),[done,setDone]=useState(false),[marks,setMarks]=useState(()=>lessonDone(c,l,lesson)?.marks||{});
 const timer=useRef(null);
 useEffect(()=>{if(!run)return;timer.current=setInterval(()=>setSec(t=>{if(t<=1){setRun(false);return 0;}return t-1;}),1000);return()=>clearInterval(timer.current);},[run]);
 const go=n=>{if(n<0||n>=steps.length)return;setI(n);setRun(false);setSec(steps[n].m*60);};
 const s=steps[i];
 const title=lesson==='learn'?`${l.letter} Learn + Big ${l.letter}`:`${l.letter} Find and Read + Small ${l.lo}`;
 if(done)return <div className="lib-full" role="dialog" aria-label="Lesson finished"><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Lesson finished</b><small>{title}</small></div></div><div className="lib-fbody"><div className="lib-card"><div className="lib-donebig">✓</div><b>{c.cls&&c.students?.length?'Letter check saved':'Lesson finished'}</b>{c.cls&&c.students?.length>0&&(()=>{const bad=c.students.filter(st=>LESSON_SKILLS[lesson].some(k=>marks[st.id]?.[k]));return <p className={'lib-note'+(bad.length?' red':'')}>{c.students.length-bad.length} secure{bad.length?' · not yet: '+bad.map(x=>x.name).join(', ')+'. They come first in the group check.':'.'}</p>;})()}
  <button type="button" className="button primary full" onClick={onEvidence}>📷 Add evidence now</button><button type="button" className="button full" onClick={onClose}>Back to the Library</button></div></div></div>;
 if(screen)return <ClassScreen book={book} l={l} s={s} i={i} n={steps.length} go={go} exit={()=>setScreen(false)}/>;
 return <div className="lib-full" role="dialog" aria-label={'Teach '+title}><div className="lib-fhead"><button type="button" className="lib-x" aria-label="Close" onClick={onClose}><X size={16}/></button><div><b>Teach · {title}</b><small>Step {i+1} of {steps.length} · about {total} min{c.cls?' · '+c.cls:''}</small></div></div>
  <div className="lib-fbody"><div className="lib-dots">{steps.map((x,j)=><button type="button" key={j} aria-label={`Step ${j+1}: ${x.t}`} className={j<i?'done':j===i?'on':''} onClick={()=>go(j)}>{j<i?'✓':j+1}</button>)}</div>
   <div className="lib-card"><div className="lib-tt"><span className="lib-num">{i+1}</span><b>{s.t}</b><span className="lib-min">{s.m} min</span></div><p>{s.what}</p>
    {s.story?.length>0&&<div className="lib-tstory">{s.story.map((x,j)=><div key={j}>{x}</div>)}</div>}{s.rhyme?.length>0&&<div className="lib-tstory rhy">{s.rhyme.map((x,j)=><div key={j}>{x}</div>)}</div>}
    <div className="lib-timer"><span>{mmss(sec)}</span><button type="button" onClick={()=>setRun(r=>!r)}>{run?<><Pause size={14}/>Pause</>:<><Play size={14}/>Start timer</>}</button><button type="button" aria-label="Reset timer" onClick={()=>{setRun(false);setSec(s.m*60);}}><RotateCcw size={14}/></button></div>
    <div className="lib-tbar"><i style={{width:(100-Math.round(sec/(s.m*60)*100))+'%'}}/></div>
    <button type="button" className="button primary full" onClick={()=>setScreen(true)}><Monitor size={15}/>Show on class screen</button>
    {s.check&&<><div className="lib-lbl">📝 Letter check · {lesson==='learn'?'Sound':'Read & Write'}</div><LetterCheck c={c} l={l} lesson={lesson} marks={marks} setMarks={setMarks}/><p className="hint">Saved when you finish the lesson. Answers and notes stay on your screen only.</p></>}</div>
   {c.error&&<div className="alert error" role="alert">{c.error}</div>}</div>
  <div className="lib-ffoot two"><button type="button" className="button" disabled={!i} onClick={()=>go(i-1)}><ChevronLeft size={15}/>Previous</button>{i<steps.length-1?<button type="button" className="button primary" onClick={()=>go(i+1)}>Next step<ChevronRight size={15}/></button>:<button type="button" className="button primary" disabled={c.busy} onClick={async()=>{if(c.cls&&c.students?.length&&!await c.save({kind:'letter',letter:l.lo,lesson,marks}))return;setDone(true);}}>{c.busy?'Saving…':'✓ Finish lesson'}</button>}</div>
 </div>;
}
