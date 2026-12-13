'use client';
// Growth 360° · "Parent routine form" campaign: set up and print the two-page parent sheet (owner, 13 December 2026).
// The sheet is built in the browser (lib/school-success/growth-routine.js) and printed by the browser, so Hindi prints
// correctly. Nothing about a child is stored: only the campaign and its counts live in the portal. Week 3–4 choices are
// remembered on this device only (localStorage), per campaign.
import {useEffect,useMemo,useState} from 'react';
import {Printer,ExternalLink,QrCode} from 'lucide-react';
import {THEMES} from '@/lib/school-success/growth-print';
import {ROUTINE_VERSIONS,VERSIONS,ROUTINE_LIMITS,bankFor,routineFormHtml} from '@/lib/school-success/growth-routine';

const blankWeeks=()=>Object.fromEntries(ROUTINE_VERSIONS.map(v=>[v,{3:['',''],4:['','']}]));
const key=id=>'ss-routine-'+id;
function remembered(id){try{const x=JSON.parse(localStorage.getItem(key(id))||'null');return x&&typeof x==='object'?x:null;}catch{return null;}}

export function RoutinePanel({home,school,campaign,channels=[],act,setNotice}){
 const saved=useMemo(()=>typeof window!=='undefined'?remembered(campaign.id):null,[campaign.id]);
 const [name,setName]=useState('');
 const [versions,setVersions]=useState(saved?.versions||[...ROUTINE_VERSIONS]);
 const [theme,setTheme]=useState(saved?.theme&&THEMES[saved.theme]?saved.theme:'green');
 const [weeks,setWeeks]=useState(saved?.weeks||blankWeeks());
 const [custom,setCustom]=useState(saved?.custom||{});
 const [channelId,setChannelId]=useState(saved?.channelId??null);
 const [busy,setBusy]=useState(false),[problem,setProblem]=useState('');
 useEffect(()=>{void act('routine-facts',{action:'promote'},r=>setName(r.facts?.name||''),true);},[school]);
 useEffect(()=>{try{localStorage.setItem(key(campaign.id),JSON.stringify({versions,theme,weeks,custom,channelId}));}catch{}},[campaign.id,versions,theme,weeks,custom,channelId]);
 // This campaign's own links (fresh from the campaign screen) and the school's general links.
 const links=[...channels,...(home.channels||[]).filter(c=>!c.campaignId)].filter((c,i,all)=>c.active&&c.formPath&&all.findIndex(x=>x.id===c.id)===i);
 const channel=channelId===''?null:links.find(c=>c.id===channelId)||links.find(c=>c.campaignId===campaign.id)||null;

 const setSlot=(v,w,i,val)=>setWeeks(x=>({...x,[v]:{...x[v],[w]:x[v][w].map((s,j)=>j===i?val:s)}}));
 const slotValue=(v,w,i)=>{const s=weeks[v]?.[w]?.[i]||'';return s==='custom'?{custom:custom[`${v}-${w}-${i}`]||''}:s;};

 async function build(){
  setProblem('');
  const origin=location.origin;
  let qrSvg='';
  if(channel){const QR=(await import('qrcode')).default;qrSvg=await QR.toString(origin+channel.formPath,{type:'svg',margin:0,errorCorrectionLevel:'M',color:{dark:'#000000',light:'#ffffff'}});}
  const w=Object.fromEntries(ROUTINE_VERSIONS.map(v=>[v,{3:[0,1].map(i=>slotValue(v,3,i)),4:[0,1].map(i=>slotValue(v,4,i))}]));
  return routineFormHtml({school:name||school,versions,weeks:w,colour:THEMES[theme].main,qrSvg,fontUrl:origin+'/fonts/Lesson-Devanagari.ttf'});
 }
 async function print(){
  setBusy(true);
  try{
   const html=await build();
   const frame=document.createElement('iframe');
   frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
   document.body.appendChild(frame);
   await new Promise(res=>{frame.onload=res;frame.srcdoc=html;});
   await frame.contentDocument.fonts?.ready;
   frame.contentWindow.focus();frame.contentWindow.print();
   setTimeout(()=>frame.remove(),60000);
   setNotice('Print a test copy first and ask a Hindi-speaking teacher to read it. Choose “Save as PDF” to keep a file.');
  }catch(e){setProblem(e.message);}finally{setBusy(false);}
 }
 async function open(){
  setBusy(true);
  try{const url=URL.createObjectURL(new Blob([await build()],{type:'text/html'}));const w=window.open(url,'_blank');if(!w)setProblem('Your browser blocked the new tab. Use “Print or save as PDF” instead.');setTimeout(()=>URL.revokeObjectURL(url),120000);}
  catch(e){setProblem(e.message);}finally{setBusy(false);}
 }

 return <section className="gr-rt">
  <h4><Printer size={16}/>The parent form</h4>
  <p className="hint">Two A4 pages per child: “My child’s day” and this month’s family activities, in English and Hindi. Weeks 1 and 2 are fixed; choose weeks 3 and 4 below, or leave them blank for class teachers to write in.</p>
  <div className="form-grid">
   <div className="field"><span>Age groups</span><div className="gr-team">{ROUTINE_VERSIONS.map(v=><label key={v} className="gr-check"><input type="checkbox" checked={versions.includes(v)} onChange={e=>setVersions(x=>e.target.checked?ROUTINE_VERSIONS.filter(y=>y===v||x.includes(y)):x.filter(y=>y!==v))}/>{VERSIONS[v].label}</label>)}</div></div>
   <label className="field"><span>Colour</span><select value={theme} onChange={e=>setTheme(e.target.value)}>{Object.entries(THEMES).map(([k,t])=><option key={k} value={k}>{t.label}</option>)}</select></label>
   <label className="field"><span>QR code on page 2</span><select value={channel?.id||''} onChange={e=>setChannelId(e.target.value)}><option value="">No QR code</option>{links.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><small>{links.length?'Opens your enquiry form, for friends looking for a school.':'Add a form link to this campaign below to print a QR code.'}</small></label>
  </div>
  {versions.map(v=><fieldset key={v} className="gr-rt-weeks"><legend>{VERSIONS[v].label}: weeks 3 and 4</legend>
   {[3,4].map(w=><div key={w} className="gr-rt-week"><b>Week {w}</b>{[0,1].map(i=>{const s=weeks[v][w][i],k=`${v}-${w}-${i}`;return <div key={i} className="gr-rt-slot">
    <select aria-label={`Week ${w} activity ${i+1}`} value={s} onChange={e=>setSlot(v,w,i,e.target.value)}><option value="">Blank: class teacher writes it</option>{bankFor(v).map(x=><option key={x.id} value={x.id}>{x.en}</option>)}<option value="custom">Type our own…</option></select>
    {s==='custom'&&<input aria-label={`Week ${w} activity ${i+1} text`} maxLength={ROUTINE_LIMITS.custom} placeholder="One line, e.g. Visit the library together" value={custom[k]||''} onChange={e=>setCustom(c=>({...c,[k]:e.target.value}))}/>}
   </div>;})}</div>)}
  </fieldset>)}
  {problem&&<p className="alert" role="alert">{problem}</p>}
  {!name&&<p className="hint"><QrCode size={13}/> The school’s name comes from the facts card (Promote tab). Until it is filled, the school code is printed.</p>}
  <div className="gr-actions"><button type="button" className="button" disabled={busy||!versions.length} onClick={()=>void open()}><ExternalLink size={15}/>Open in a new tab</button>
   <button type="button" className="button primary" disabled={busy||!versions.length} onClick={()=>void print()}><Printer size={15}/>{busy?'Preparing…':'Print or save as PDF'}</button></div>
 </section>;
}
