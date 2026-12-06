'use client';
// The weekly principal report as the school sees it (principal-report.js): number tiles, the timing and rating bars,
// what went well, needs attention, the teacher table, teachers to support and the focus. The PDF draws the same
// (principal-report-pdf.js). ReportActions: Share on WhatsApp (the PDF and the message together, through the
// phone's share menu), Download PDF and Copy text. The portal never sends a message itself.
import {useEffect,useRef,useState} from 'react';
import {Share2,FileDown,Copy} from 'lucide-react';
import {weekLabel} from '@/lib/school-success/lesson-reviews';
import {percent,whatsappText,reportFileName} from '@/lib/school-success/principal-report';
import {kpis,timingParts,ratingParts,reviewCount} from '@/lib/school-success/principal-report-view-model';
import './principal-report.css';

const when=iso=>new Date(iso).toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
function Bar({parts,label}){
 const total=parts.reduce((s,p)=>s+p.n,0);
 return <div className="pr-bar" role="img" aria-label={label+': '+parts.map(p=>p.label+' '+p.n).join(', ')}>{total>0&&parts.map(p=>p.n?<i key={p.label} style={{width:p.n/total*100+'%',background:p.color}}/>:null)}</div>;
}
const Legend=({parts,counts})=><div className="pr-legend">{parts.map(p=><span key={p.label}><i style={{background:p.color}}/>{p.label}{counts?' '+p.n:''}</span>)}</div>;
function Mini({value}){return <span className={'pr-mini'+(value<40?' lo':'')}><s><i style={{width:value+'%'}}/></s>{value}%</span>;}
const Chip=({level})=><span className={'pr-chip '+(level?'c'+level:'none')}>{level||'–'}</span>;

export function ReportView({report,preview=false}){
 const t=report.numbers.totals,ratings=ratingParts(t),w=report.words;
 return <div className="pr-view">
  <p className="pr-by">{preview?'Preview: what the principal will see after you publish.':<>Prepared by {report.by?.name||'School Success'}, School Success{report.publishedAt?' · '+when(report.publishedAt):''}</>}</p>
  <div className="pr-kpis">{kpis(t).map(k=><div className="pr-kpi" key={k.label}><b>{k.value}</b><span>{k.label}</span></div>)}</div>
  <h3>Plans submitted on time</h3>
  <Bar parts={timingParts(t)} label="Plans submitted on time"/><Legend parts={timingParts(t)} counts/>
  <h3>Ratings in this week's {reviewCount(t)} weekly {reviewCount(t)===1?'review':'reviews'}</h3>
  {ratings.map(r=><div key={r.name} className="pr-rating"><b>{r.name}</b> <small>{r.summary}</small><Bar parts={r.parts} label={r.name+' ratings'}/></div>)}
  <Legend parts={ratings[1].parts}/>
  {w.good.length>0&&<div className="pr-sec"><h3>What went well</h3><ul>{w.good.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
  {w.attention.length>0&&<div className="pr-sec warn"><h3>Needs attention</h3><ul>{w.attention.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
  <div className="pr-sec"><h3>Teachers this week</h3>
   <div className="pr-scroll"><table className="pr-table"><thead><tr><th>Teacher</th><th>Lessons</th><th>Planned ahead</th><th>Reflection</th><th>Evidence</th><th>Planning</th><th>Execution</th></tr></thead>
    <tbody>{report.numbers.teachers.map(r=><tr key={r.teacher}><td>{r.teacher}</td>{r.lessons?<><td>{r.lessons}</td><td><Mini value={percent(r.ahead,r.lessons)}/></td><td><Mini value={percent(r.reflections,r.lessons)}/></td><td><Mini value={percent(r.evidence,r.lessons)}/></td><td><Chip level={r.planning}/></td><td><Chip level={r.execution}/></td></>:<td colSpan={6} className="pr-none">No lesson plans this week</td>}</tr>)}</tbody></table></div>
   <small className="pr-note">Ratings from this week's weekly reviews. "–" means no rating this week.</small></div>
  {w.support.length>0&&<div className="pr-sec warn"><h3>Teachers to support this week</h3><div className="pr-who">{w.support.map((s,i)=><div key={i}>{s.teacher&&<b>{s.teacher}</b>}<span>{s.note}</span></div>)}</div></div>}
  <div className="pr-focus"><b>Focus for next week</b><span>{w.focus}</span></div>
 </div>;
}

function save(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function ReportActions({report}){
 const [file,setFile]=useState(null),[msg,setMsg]=useState(''),[error,setError]=useState(''),made=useRef(null);
 const text=whatsappText(report),name=reportFileName(report);
 // The PDF is made as soon as the report is shown, so sharing starts straight from the tap (phones allow sharing
 // only right after a tap).
 useEffect(()=>{let live=true;setFile(null);made.current=null;
  import('@/lib/school-success/principal-report-pdf').then(({createPrincipalReportPdf})=>{if(!live)return;const blob=createPrincipalReportPdf(report).output('blob');made.current=blob;setFile(blob);})
   .catch(()=>{if(live)setError('The PDF could not be made. Refresh and try again.');});
  return ()=>{live=false;};},[report]);
 async function copy(){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}
 async function share(){
  setMsg('');setError('');const blob=made.current;if(!blob)return;
  const pdf=new File([blob],name,{type:'application/pdf'});
  if(navigator.canShare?.({files:[pdf]})){
   try{await navigator.share({files:[pdf],text});setMsg('Shared. Check that the message reached the principal.');}
   catch(e){if(e?.name!=='AbortError')setError('Sharing did not work on this device. Use Download PDF and Copy text.');}
   return;
  }
  save(blob,name);
  setMsg(await copy()?'This device cannot share a file with a message. The PDF is downloaded and the message is copied: open WhatsApp, paste the message and attach the PDF.':'The PDF is downloaded. Use Copy text for the message, then attach the PDF in WhatsApp.');
 }
 return <div className="pr-actions">
  <div className="pr-buttons">
   <button type="button" className="button primary" disabled={!file} onClick={share}><Share2 size={15}/>Share on WhatsApp</button>
   <button type="button" className="button" disabled={!file} onClick={()=>{setMsg('');save(made.current,name);}}><FileDown size={15}/>Download PDF</button>
   <button type="button" className="button" onClick={async()=>{setError('');setMsg(await copy()?'Message copied.':'Copying was blocked. Select the message below and copy it.');}}><Copy size={15}/>Copy text</button>
  </div>
  {msg&&<p className="pr-msg" role="status">{msg}</p>}
  {error&&<p className="alert error" role="alert">{error}</p>}
  <details className="pr-wa"><summary>See the WhatsApp message</summary><pre>{text}</pre></details>
 </div>;
}

// The week a report covers, as a heading.
export const reportWeek=report=>weekLabel(report.weekStart,report.weekEnd);
