'use client';
import {useState} from 'react';
import {AlertTriangle,CheckCircle2,Lock,Sparkles} from 'lucide-react';
import {STATUSES} from '@/lib/school-success/library';
import {customBlocks,pagesFor} from '@/lib/school-success/library-layout';
import {printBookHtml} from '@/lib/school-success/library-print';
import {wordPics} from './library-pictures';
import {PageBody} from './library-reader';

// Simple mode (owner decision, 4 December 2026): one plain form per letter for a curriculum designer, in teaching
// order. Each step says where it goes: "Print + App" (the printed book in the Nursery Phonics Book design and the app)
// or "App only" (experience, story and rhyme stay with the teacher in the app). It edits the same letter as Advanced,
// so nothing is typed twice; the right side shows the printed page and the app screen made from it.
const NEED=['experience','experience_picture','say_it_right','story_script','rhyme_moves'];
export const needsSetup=layout=>{const ids=new Set(customBlocks(layout).map(b=>b.id));return NEED.some(id=>!ids.has(id));};
const Tag=({print})=><span className={'ls-tag'+(print?' p':'')}>{print?'Print + App':'App only'}</span>;
function Step({n,title,hint,print,children}){return <section className="ls-step"><h3>{n} · {title}{hint&&<small> {hint}</small>}<Tag print={print}/></h3>{children}</section>;}

export default function SimpleLetter({row,live,layout,pics,picBusy,locked,quality,issue,book,edit,addPic,removePic,onSetup,Pic,Chips}){
 const [view,setView]=useState('print');
 if(needsSetup(layout))return <div className="ls-setup"><Sparkles size={18}/><div><b>Set up Simple mode for this book</b><p className="hint">Adds the Experience, Story script and Rhyme movements sections every letter needs. Nothing is removed or changed.</p><button type="button" className="button primary" onClick={onSetup}>Set up Simple mode</button></div></div>;
 const words=String(row.words||'').split(/\s*[|;]\s*/).filter(Boolean),wp=wordPics(row);
 const slot=(lbl,key,s,w)=><Pic key={lbl} label={lbl} src={pics[key]||''} saved={Boolean(key)} busy={picBusy===row._k+s+(w||'')||picBusy==='bulk'} onPick={f=>addPic(s,w,f)} onRemove={()=>removePic(s,w)}/>;
 const area=(k,label,rows=3,ph='')=><label className="field"><span>{label}</span><textarea rows={rows} maxLength={12000} value={row[k]??''} placeholder={ph} onChange={e=>edit(k,e.target.value)}/></label>;
 const line=(k,label,ph='')=><label className="field"><span>{label}</span><input value={row[k]??''} maxLength={2000} placeholder={ph} onChange={e=>edit(k,e.target.value)}/></label>;
 return <>
  <div className="le-form ls">
   <div className="le-fhead"><h3>{row.letter?row.letter.toUpperCase()+' '+row.letter.toLowerCase():'New letter'}</h3>
    <label className="field le-small"><span>Group</span><select value={row.group} disabled={locked} onChange={e=>edit('group',e.target.value)}>{Array.from({length:20},(_,n)=><option key={n+1} value={String(n+1)}>{n+1}</option>)}</select></label>
    <label className="field le-small"><span>Letter</span><input value={row.letter} maxLength={2} disabled={locked} onChange={e=>edit('letter',e.target.value)} placeholder="A"/></label></div>
   {issue&&<div className="le-warn" role="alert"><AlertTriangle size={15}/>{issue.replace(/, separated by \|$/,'')}</div>}
   {locked&&<div className="le-locked" role="status"><Lock size={15}/>Approved and locked. Choose Draft or Ready for review below to change it.</div>}
   <fieldset className="le-lockset" disabled={locked}>
    <Step n={1} title="Experience" hint="what children already know">{area('x_experience','What the story starts from',2,'Feeling sleepy after lunch, and an ant on your hand.')}<div className="le-pics">{slot('Experience picture',row.x_experience_picture,'x','experience_picture')}</div></Step>
    <Step n={2} title="Story" hint="one story with every picture word">{area('x_story_script','Teacher script: one line each, T: teacher, C: children, P: puppet, (action)',8,'T: Children, have you ever felt sleepy after lunch?\nC: Yes!\n(Children yawn and stretch.)')}{area('story','Short story children hear (the Story pop-up and Teach mode)',3)}<div className="le-pics">{slot('Story picture',row.story_picture,'story')}</div></Step>
    <Step n={3} title="Sound and action" print>
     <div className="ls-two">{line('ipa','Sound (IPA, for teachers)','/æ/')}{line('action','Action · write "Name: how to do it"','Cry like a baby: Rub your eyes: /a/ /a/ /a/')}</div>
     <div className="le-pics">{slot('Action picture',row.action_picture,'action')}</div>{area('x_say_it_right','Say it right (teacher note)',2)}</Step>
    <Step n={4} title="Picture words" hint="1 to 8; the first 4 are printed" print><Chips name="Picture words" value={row.words} onChange={v=>edit('words',v)}/><div className="le-pics">{words.map(w=>slot(w,wp[w.toLowerCase()],'word',w))}</div></Step>
    <Step n={5} title="Rhyme">{area('rhyme','Rhyme: one line each',5)}{area('x_rhyme_moves','Movements (what teacher and children do)',2)}</Step>
    <Step n={6} title="Find, Mix and Read" print><div className="ls-two">{area('activity','Class activity (Find and Read)',2)}{area('game','Game (Find and Read)',2)}</div>
     <label className="field"><span>Mix and Read · from the second letter: VC and CV, for example ab, ba</span><Chips name="Blends" value={row.blends} onChange={v=>edit('blends',v)}/></label>
     <label className="field"><span>Try it! words · from group 2: 1 to 3 CVC words with letters taught so far</span><Chips name="Try it words" value={row.x_try_it} onChange={v=>edit('x_try_it',v)}/></label>
     <label className="field"><span>Word page · only on the last letter of a group: 5 or 6 CVC words</span><Chips name="Word page" value={row.x_word_page} onChange={v=>edit('x_word_page',v)}/></label></Step>
   </fieldset>
   <div className="ls-status"><b>Status</b>{[['','Not set'],...Object.entries(STATUSES)].map(([k,v])=><label key={k}><input type="radio" name="ls-status" checked={(row.status||'')===k} onChange={()=>edit('status',k)}/>{v.replace(' · locked','')}</label>)}</div>
   {quality.length>0&&<details className="le-quality" open={quality.some(q=>!q.ok)}><summary><b>Checks</b> · {quality.filter(q=>q.ok).length} of {quality.length} met</summary><ul>{quality.map(q=><li key={q.id} className={q.ok?'ok':'no'}>{q.ok?<CheckCircle2 size={14} aria-hidden/>:<AlertTriangle size={14} aria-hidden/>}<span><b>{q.label}</b>{q.note&&<small> · {q.note}</small>}</span></li>)}</ul></details>}
  </div>
  <aside className="le-prev ls-prev" aria-label="Preview">
   <div className="ls-tabs" role="tablist"><button type="button" role="tab" aria-selected={view==='print'} className={view==='print'?'on':''} onClick={()=>setView('print')}>Printed page</button><button type="button" role="tab" aria-selected={view==='app'} className={view==='app'?'on':''} onClick={()=>setView('app')}>App screen</button></div>
   {!live?<p className="hint">Fill in the letter, action, picture words and blends to see the pages.</p>:view==='print'?
    <div className="ls-paper"><iframe title="Printed pages" srcDoc={printBookHtml(book,{only:live.lo})}/></div>:
    <div className="lib">{pagesFor(layout,live).map(p=><div key={p.id} className="lib-page le-page"><div className="lib-ph">{p.title} · Group {live.group} · {live.letter} {live.lo}</div><PageBody key={live.lo+p.id+JSON.stringify(live)} book={{kind:'reading',pics,layout}} l={live} section={p.id}/></div>)}</div>}
   <p className="hint">Print + App parts appear in both. App only parts are for the teacher in the app.</p>
  </aside></>;
}
