'use client';

// Evidence opens inside the page (owner request, 16 December 2026): a click on a classroom photo, video, voice note
// or PDF shows it in a viewer over the page instead of a new browser tab. Arrows move through the files of the same
// section; Esc or ✕ closes it. "Open in new tab" stays for files the browser cannot show here (Word, other types).
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight,ChevronLeft,ChevronRight,X} from 'lucide-react';
import {mediaKind} from '@/lib/school-success/lesson-records';

const safe=url=>typeof url==='string'&&/^https?:\/\//i.test(url)?url:'';
export const kindOf=f=>f?.kind&&f.kind!=='File'?f.kind:mediaKind(f?.url||'');

function Media({file}){
 const url=safe(file.url),kind=kindOf(file),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[url]);
 if(!url)return <p className="ev-view-none">This file has no link.</p>;
 if(failed)return <p className="ev-view-none">This file could not be shown here. Use “Open in new tab”.</p>;
 if(kind==='Photo')return <img src={url} alt={file.label||'Evidence'} onError={()=>setFailed(true)}/>;
 if(kind==='Video')return <video key={url} src={url} controls playsInline preload="metadata" onError={()=>setFailed(true)}/>;
 if(kind==='Audio')return <div className="ev-view-audio"><audio key={url} src={url} controls preload="metadata" onError={()=>setFailed(true)}/></div>;
 if(kind==='PDF')return <iframe key={url} src={url} title={file.label||'Document'}/>;
 return <p className="ev-view-none">This kind of file opens in a new tab.<br/><a href={url} target="_blank" rel="noopener noreferrer">Open {file.label||'file'}<ArrowUpRight size={14}/></a></p>;
}

export function EvidenceViewer({view,onClose,onMove}){
 const closeRef=useRef(null),back=useRef(null);
 const files=view?.files||[],i=view?.index||0,file=files[i],n=files.length;
 useEffect(()=>{if(!view)return;back.current=document.activeElement;closeRef.current?.focus();
  // Capture phase so Esc closes only the viewer, not the review panel behind it.
  const key=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();onClose();}
   else if(e.key==='ArrowRight'&&n>1){e.stopPropagation();onMove((i+1)%n);}
   else if(e.key==='ArrowLeft'&&n>1){e.stopPropagation();onMove((i-1+n)%n);}};
  document.addEventListener('keydown',key,true);return ()=>document.removeEventListener('keydown',key,true);},[Boolean(view),i,n]);
 useEffect(()=>()=>{if(back.current?.isConnected)back.current.focus?.();},[]);
 if(!file)return null;
 const url=safe(file.url);
 // Rendered on <body> so no panel or card around it can clip it.
 return createPortal(<div className="ev-view" role="dialog" aria-modal="true" aria-labelledby="ev-view-title" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div className="ev-view-card">
   <div className="ev-view-head">
    <h3 id="ev-view-title">{file.label||'Evidence'}<small>{[view.title,kindOf(file),n>1?(i+1)+' of '+n:''].filter(Boolean).join(' · ')}</small></h3>
    {url&&<a className="ev-view-out" href={url} target="_blank" rel="noopener noreferrer">Open in new tab<ArrowUpRight size={14}/></a>}
    <button type="button" ref={closeRef} className="icon" aria-label="Close" onClick={onClose}><X size={18}/></button>
   </div>
   <div className="ev-view-body">
    {n>1&&<button type="button" className="ev-view-nav prev" aria-label="Previous file" onClick={()=>onMove((i-1+n)%n)}><ChevronLeft size={22}/></button>}
    <Media file={file}/>
    {n>1&&<button type="button" className="ev-view-nav next" aria-label="Next file" onClick={()=>onMove((i+1)%n)}><ChevronRight size={22}/></button>}
   </div>
  </div>
 </div>,document.body);
}

export function useEvidenceViewer(){
 const [view,setView]=useState(null);
 const open=(files,index=0,title='')=>setView({files:files.filter(f=>safe(f.url)),index:Math.max(0,files.filter(f=>safe(f.url)).findIndex(f=>f===files[index])),title});
 const node=view&&<EvidenceViewer view={view} onClose={()=>setView(null)} onMove={index=>setView(v=>v&&{...v,index})}/>;
 return {open,node,isOpen:Boolean(view)};
}
