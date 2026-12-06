'use client';
// Review draft helper (owner decision, 6 December 2026). Shown only to the School Success team (Super Admin and
// consultants), never to principals, coordinators, owners or teachers. "Copy for AI" copies the instructions and the
// lesson data with names hidden; the reviewer pastes them into the team's own AI chat, pastes the reply back here and
// "Fill the form" fills the review form. Nothing is sent anywhere by the portal; the reviewer checks and saves.
import {useState} from 'react';
import {Copy,ClipboardPaste,Sparkles} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';
import {makeMasker,weeklyCopy,periodCopy,parseReply,matchLines,HIGHLIGHT_LIMIT} from '@/lib/school-success/ai-draft';

// The School Success team only: a school leader's sign-in is also an admin role, so check both.
export const isTeam=a=>a?.role==='admin'&&!a.leader;

const studentCache=new Map();
export async function studentNames(school){
 if(studentCache.has(school))return studentCache.get(school);
 const r=await successFetch('/api/school-success/students?school='+encodeURIComponent(school));
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw Error('The school\'s student list could not be loaded, so children\'s names could not be hidden. Please try again.');
 const names=(d.students||[]).map(s=>s.name).filter(Boolean);studentCache.set(school,names);return names;
}

// kind 'weekly' | 'period'. lessons: the covered periods (weekly) or [the period]. onFill receives the form values.
export default function AiDraftPanel({kind,school,teacher,colleagues=[],lessons,from,to,onFill,disabled}){
 const [open,setOpen]=useState(false),[copy,setCopy]=useState(null),[reply,setReply]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[report,setReport]=useState(null),[manual,setManual]=useState('');
 async function build(){
  const students=await studentNames(school);
  const masker=makeMasker({teacher,school,colleagues,students});
  const made=kind==='weekly'?weeklyCopy({lessons,from,to,mask:masker.mask}):periodCopy({lesson:lessons[0],mask:masker.mask});
  return {...made,masker,students:students.length};
 }
 async function copyText(){
  setBusy(true);setError('');setManual('');
  try{const made=await build();setCopy(made);
   try{await navigator.clipboard.writeText(made.text);}catch{setManual(made.text);}
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function fill(){
  setError('');setReport(null);
  try{
   const made=copy||await build();if(!copy)setCopy(made);
   const r=parseReply(reply,{kind,names:made.masker.names,refs:made.refs});
   if(!r.planning&&!r.execution&&!r.noEvidence&&!r.focus){setReport({missing:r.missing,empty:true});return;}
   const {marks,notFound}=matchLines(r.lines,{refs:made.refs,mask:made.masker.mask});
   onFill({planning:r.planning,execution:r.execution,noEvidence:r.noEvidence,focus:r.focus,marks});
   setReport({missing:r.missing,unknownCodes:r.unknownCodes,tooLong:r.tooLong,notFound,marks:marks.length,extra:Math.max(0,r.lines.length-HIGHLIGHT_LIMIT)});
  }catch(e){setError(e.message);}
 }
 if(!open)return <div className="ai-draft closed"><button type="button" className="button" disabled={disabled} onClick={()=>setOpen(true)}><Sparkles size={15}/>Draft from a chat reply</button><small>School Success team only. Teachers and school leaders do not see this.</small></div>;
 return <div className="ai-draft">
  <div className="ai-draft-head"><b><Sparkles size={15}/>Draft from a chat reply</b><button type="button" className="text-button" onClick={()=>setOpen(false)}>Close</button></div>
  <ol className="ai-steps">
   <li><span>Copy the instructions and {kind==='weekly'?'this week\'s plans and reflections':'this period\'s plan and reflection'}. Names are hidden (teacher T1, school S1, children and colleagues). Photos, videos and recordings are never included.</span>
    <button type="button" className="button" disabled={busy||disabled} onClick={copyText}><Copy size={15}/>{busy?'Preparing…':'Copy for AI'}</button>
    {copy&&!manual&&<small className="ai-ok" role="status">Copied. Start a new chat and paste it.{copy.students?'':' This school has no student list, so check the text for children\'s names before pasting.'}</small>}
    {manual&&<label className="field"><span>Copying was blocked by the browser. Select all of this text and copy it.</span><textarea readOnly rows={5} value={manual} onFocus={e=>e.target.select()}/></label>}
   </li>
   <li><span>Paste the chat's reply here.</span>
    <textarea rows={6} value={reply} disabled={disabled} placeholder={'PLANNING: B\nPlanning feedback: …'} onChange={e=>{setReply(e.target.value);setReport(null);}}/>
    <button type="button" className="button primary" disabled={!reply.trim()||disabled} onClick={fill}><ClipboardPaste size={15}/>Fill the form</button>
   </li>
  </ol>
  {error&&<p className="alert error" role="alert">{error}</p>}
  {report?.empty&&<p className="alert error" role="alert">The reply does not follow the format, so nothing was filled. Copy again and paste the full reply.</p>}
  {report&&!report.empty&&<div className="ai-report" role="status">
   <p>The form is filled. Read and edit everything before saving.{report.marks?' '+report.marks+(report.marks===1?' line is':' lines are')+' highlighted with a dashed outline: tap a line to remove it.':''}</p>
   {report.missing?.length>0&&<p className="ai-warn">Missing from the reply: {report.missing.join(', ')}. Fill these in yourself.</p>}
   {report.tooLong?.length>0&&<p className="ai-warn">Shortened to 1,500 characters: {report.tooLong.join(', ')}.</p>}
   {report.unknownCodes?.length>0&&<p className="ai-warn">The reply mentions {report.unknownCodes.join(', ')}, which the portal did not create. Check those sentences.</p>}
   {report.notFound?.length>0&&<div className="ai-warn">Not found in the plans, so not highlighted:<ul>{report.notFound.map((t,i)=><li key={i}>{t}</li>)}</ul></div>}
   {report.extra>0&&<p className="ai-warn">Only the first {HIGHLIGHT_LIMIT} lines to highlight were used.</p>}
  </div>}
 </div>;
}
