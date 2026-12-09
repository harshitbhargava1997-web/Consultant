'use client';
// School Growth 360° → Promote (owner's answers, 9 December 2026). The school team, its leaders and the admissions
// counsellor: fill the facts card once, choose what to make (brochure, poster, WhatsApp, ads, video script...), copy
// the instructions into their own AI chat, paste the reply back and keep it as a draft to check and edit. The portal
// never calls an AI. Prompts carry only the facts card, the campaign and the season's classes: never a family's or
// student's details. Leaders and the School Success team change the card; the counsellor uses it.
import {useEffect,useMemo,useState} from 'react';
import {Copy,ClipboardPaste,Archive,Pencil,Save,FileText,Share2,Clapperboard,ImageIcon,TriangleAlert,Check,ChevronDown,WandSparkles,Store,Printer,FileDown,QrCode} from 'lucide-react';
import {TEMPLATES,THEMES,LIMITS,suggestedLines,printContent} from '@/lib/school-success/growth-print';
import {KINDS,KIND_GROUPS,TONES,LANGS,FACT_LABELS,FACT_MAX,readFacts,promptFor,missingFacts,openPlaceholders,draftTitle,kind as kindOf} from '@/lib/school-success/growth-promote';

const GROUP_LOOK={'Print':[FileText,1],'Online':[Share2,2],'Video':[Clapperboard,3],'AI pictures and video':[ImageIcon,4]};
const LISTS={highlights:[8,140],facilities:[10,90],proofPoints:[6,200]};
const SECTIONS=[
 ['About the school',['name','tagline','board','classes','medium','established']],
 ['Where and how to reach you',['address','area','city','landmark','admissionsPhone','whatsapp','email','website','officeHours']],
 ['Online',['instagram','facebook','youtube']],
 ['What to say',['highlights','facilities','proofPoints','transport','feeNote','principalName','principalMessage']],
 ['Style',['audience','brandColours','tone','language']]];
const HINTS={highlights:'One per line. Only what is true and visitors can see.',facilities:'One per line.',
 proofPoints:'One per line, with where it comes from, e.g. “Green School award 2025 (State Education Department)”. Leave empty if none: nothing is made up.',
 feeNote:'e.g. “Fees are shared at the admissions desk.” Amounts are never written by the chat.',classes:'e.g. Nursery to Grade 8',
 audience:'e.g. young families within 3 km: Green Park, Sector 4',principalMessage:'A few lines the principal is happy to have quoted.',brandColours:'e.g. dark green and gold'};
const LONG=new Set(['address','principalMessage','audience']);
const toForm=f=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,Array.isArray(v)?v.join('\n'):v]));
const fromForm=(form,school)=>readFacts(Object.fromEntries(Object.entries(form).map(([k,v])=>LISTS[k]
 ?[k,String(v||'').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,LISTS[k][0]).map(x=>x.slice(0,LISTS[k][1]))]:[k,v])),school);
const filled=f=>Object.entries(f).filter(([k,v])=>k!=='tone'&&k!=='language'&&(Array.isArray(v)?v.length:String(v||'').trim())).length;
const TOTAL=Object.keys(FACT_LABELS).length-2;
const when=d=>d?new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}):'';
async function copyText(text){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}

export function Promote({home,school,busy,act,setNotice}){
 const [data,setData]=useState(null),[form,setForm]=useState(null),[editing,setEditing]=useState(false);
 const [pick,setPick]=useState(null),[campaignId,setCampaignId]=useState(''),[lang,setLang]=useState(''),[note,setNote]=useState('');
 const [manual,setManual]=useState(''),[copied,setCopied]=useState(false),[reply,setReply]=useState(''),[openDraft,setOpenDraft]=useState(null);
 async function load(){const r=await act('promote',{action:'promote'},null,true);if(r){setData(r);setForm(toForm(r.facts));setEditing(r.canEdit&&filled(r.facts)<=1);}}
 useEffect(()=>{setData(null);setPick(null);void load();},[school]);
 const facts=useMemo(()=>form?fromForm(form,school):null,[form,school]);
 const campaigns=(home.campaigns||[]).filter(c=>!c.archived);
 const campaign=campaigns.find(c=>c.id===campaignId)||null;
 if(!data||!facts)return <p role="status">Opening Promote…</p>;

 const k=pick&&kindOf(pick),missing=k?missingFacts(pick,facts):[];
 const prompt=k?promptFor(pick,{facts,campaign,season:home.season,grades:(home.targets||[]).map(t=>t.grade),lang:lang||facts.language,note}):'';
 const left=openPlaceholders(reply);
 const set=key=>e=>setForm(f=>({...f,[key]:e.target.value}));

 async function saveCard(){
  await act('facts',{action:'facts-save',version:data.version,facts},async r=>{setData(d=>({...d,facts:r.facts,version:r.version,updatedAt:r.updatedAt}));setForm(toForm(r.facts));setEditing(false);setNotice('Facts card saved. Every prompt now uses it.');});
 }
 async function doCopy(){setManual('');setCopied(false);if(await copyText(prompt))setCopied(true);else setManual(prompt);}
 async function keep(){
  await act('draft',{action:'draft-save',kind:pick,language:lang||facts.language,title:draftTitle(pick,campaign),body:reply,campaignId:campaign?.id||null},async r=>{
   setData(d=>({...d,drafts:[r.draft,...d.drafts]}));setReply('');setCopied(false);setOpenDraft(r.draft.id);setNotice('Draft kept below. Read it, fill in the [brackets] and check every fact before printing or posting.');});
 }

 const card=<section className="gr-pr-card">
  <div className="gr-row"><h3><Store size={17}/>School facts card</h3>
   {!editing&&data.canEdit&&<button type="button" className="button" onClick={()=>setEditing(true)}><Pencil size={15}/>Edit</button>}</div>
  <div className="gr-pr-meter"><em aria-hidden="true"><u style={{width:Math.round(100*filled(facts)/TOTAL)+'%'}}/></em><span>{filled(facts)} of {TOTAL} filled{data.updatedAt?' · saved '+when(data.updatedAt):''}</span></div>
  <p className="hint">Every prompt is built from this card, so the chat writes only what is true about the school. Anything missing becomes a [placeholder] to fill in, never a made-up fact.</p>
  {!data.storage&&<p className="alert">Saving the card and drafts is not switched on yet. You can still fill the card and copy prompts; the card is kept only while this screen is open.</p>}
  {!data.canEdit&&<p className="hint">The school’s leaders and the School Success team edit this card.</p>}
  {editing?<form className="gr-form gr-pr-form" onSubmit={e=>{e.preventDefault();if(data.storage)void saveCard();else{setEditing(false);setNotice('Card filled for this session.');}}}>
   {SECTIONS.map(([title,keys])=><fieldset key={title}><legend>{title}</legend><div className="gr-pr-grid">{keys.map(key=>{
    const label=FACT_LABELS[key];
    if(key==='tone')return <label key={key} className="field"><span>{label}</span><select value={form.tone} onChange={set('tone')}>{Object.entries(TONES).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
    if(key==='language')return <label key={key} className="field"><span>Usual language</span><select value={form.language} onChange={set('language')}>{Object.entries(LANGS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
    const big=LISTS[key]||LONG.has(key);
    return <label key={key} className={'field'+(big?' wide':'')}><span>{label}</span>{big?<textarea rows={LISTS[key]?4:2} maxLength={LISTS[key]?undefined:FACT_MAX[key]||undefined} value={form[key]} onChange={set(key)}/>:<input maxLength={FACT_MAX[key]||undefined} value={form[key]} onChange={set(key)}/>}{HINTS[key]&&<small>{HINTS[key]}</small>}</label>;})}</div></fieldset>)}
   <div className="gr-actions"><button type="submit" className="button primary" disabled={!!busy}><Save size={15}/>{busy==='facts'?'Saving…':data.storage?'Save the card':'Use this card'}</button>
    {filled(data.facts)>1&&<button type="button" className="button" onClick={()=>{setForm(toForm(data.facts));setEditing(false);}}>Cancel</button>}</div>
  </form>:<dl className="gr-pr-facts">{Object.entries(FACT_LABELS).filter(([key])=>key!=='tone'&&key!=='language').map(([key,label])=>{const v=facts[key];const has=Array.isArray(v)?v.length:String(v||'').trim();return has?<div key={key}><dt>{label}</dt><dd>{Array.isArray(v)?v.join(' · '):v}</dd></div>:null;})}</dl>}
 </section>;

 const maker=<section className="gr-pr-make">
  <h3><WandSparkles size={17}/>Make something</h3>
  <p className="hint">Choose what you need. The portal writes the instructions; you paste them into your AI chat, then paste the reply back here.</p>
  {KIND_GROUPS.map(g=>{const [Icon,tone]=GROUP_LOOK[g]||[FileText,1];return <div key={g} className="gr-pr-group"><h4>{g}</h4><div className="gr-pr-kinds">
   {KINDS.filter(x=>x.group===g).map(x=><button type="button" key={x.id} aria-pressed={pick===x.id} className={'gr-pr-kind'+(pick===x.id?' on':'')} onClick={()=>{setPick(x.id);setCopied(false);setManual('');}}>
    <span className={'gr-pb-ic t'+tone} aria-hidden="true"><Icon size={16}/></span><b>{x.label}</b></button>)}</div></div>;})}
 </section>;

 const steps=k&&<section className="gr-pr-steps" aria-label={k.label}>
  <h3>{k.label}</h3>
  <div className="gr-pr-grid">
   <label className="field"><span>For a campaign (optional)</span><select value={campaignId} onChange={e=>setCampaignId(e.target.value)}><option value="">No campaign: the school in general</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label className="field"><span>Language</span><select value={lang||facts.language} onChange={e=>setLang(e.target.value)}>{Object.entries(LANGS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   <label className="field wide"><span>Anything else for this one (optional)</span><input maxLength={600} value={note} placeholder="e.g. Sports day on 14 February; mention the new science lab" onChange={e=>setNote(e.target.value)}/><small>Do not type any child’s or family’s name here.</small></label>
  </div>
  {missing.length>0&&<p className="gr-pr-warn"><TriangleAlert size={15}/>Not on the facts card yet: {missing.join(', ')}. The chat will leave [placeholders] for these.</p>}
  <ol className="ai-steps">
   <li><span>Copy the instructions and paste them into a new chat.</span>
    <div className="gr-actions"><button type="button" className="button primary" onClick={()=>void doCopy()}><Copy size={15}/>Copy for your AI chat</button>
     {copied&&<small className="ai-ok" role="status"><Check size={14}/>Copied. Start a new chat and paste it.</small>}</div>
    {manual&&<label className="field"><span>Copying was blocked by the browser. Select all of this text and copy it.</span><textarea readOnly rows={6} value={manual} onFocus={e=>e.target.select()}/></label>}
    <details className="gr-pr-preview"><summary><ChevronDown size={14}/>See the instructions</summary><pre>{prompt}</pre></details>
   </li>
   <li><span>Paste the chat’s reply here{data.storage?' and keep it as a draft':''}.</span>
    <textarea rows={8} value={reply} placeholder="Paste the reply here" onChange={e=>setReply(e.target.value)}/>
    {left.length>0&&<p className="gr-pr-warn"><TriangleAlert size={15}/>Still to fill in: {left.slice(0,12).join(' ')}{left.length>12?' …':''}</p>}
    {data.storage?<button type="button" className="button primary" disabled={!reply.trim()||!!busy} onClick={()=>void keep()}><ClipboardPaste size={15}/>{busy==='draft'?'Keeping…':'Keep as a draft'}</button>
     :<button type="button" className="button" disabled={!reply.trim()} onClick={async()=>{if(await copyText(reply))setNotice('Reply copied. Drafts can be kept here once saving is switched on.');}}><Copy size={15}/>Copy the reply</button>}
   </li>
  </ol>
  <p className="hint">Before anything is printed, posted or sent: check every fact, fill the [brackets], use photos of children only with written parent consent, and keep fees to what the admissions desk says.</p>
 </section>;

 const drafts=data.storage&&<section className="gr-pr-drafts">
  <h3>Drafts{data.drafts.length?' · '+data.drafts.length:''}</h3>
  {!data.drafts.length?<p className="hint">No drafts yet. Replies you keep appear here for the team.</p>:<ul className="gr-list">{data.drafts.map(d=>d.id===openDraft
   ?<DraftEditor key={d.id} d={d} busy={busy} act={act} onSaved={nd=>{setData(x=>({...x,drafts:x.drafts.map(y=>y.id===nd.id?nd:y)}));setNotice('Draft saved.');}}
     onArchived={()=>{setData(x=>({...x,drafts:x.drafts.filter(y=>y.id!==d.id)}));setOpenDraft(null);setNotice('Draft archived.');}} onClose={()=>setOpenDraft(null)}/>
   :<li key={d.id} className="gr-item"><button type="button" onClick={()=>setOpenDraft(d.id)}><span className={'gr-pb-ic t'+(GROUP_LOOK[kindOf(d.kind)?.group]?.[1]||1)} aria-hidden="true"><FileText size={15}/></span>
     <span className="gr-item-main"><b>{d.title}</b><small>{LANGS[d.language]} · {when(d.updated_at||d.created_at)}{openPlaceholders(d.body).length?' · '+openPlaceholders(d.body).length+' to fill in':''}</small></span></button></li>)}</ul>}
 </section>;

 return <div className="gr-pr">{card}{maker}{steps}<PrintPanel home={home} facts={facts} campaigns={campaigns} setNotice={setNotice}/>{drafts}</div>;
}

function DraftEditor({d,busy,act,onSaved,onArchived,onClose}){
 const [title,setTitle]=useState(d.title),[body,setBody]=useState(d.body),[copied,setCopied]=useState(false);
 const left=openPlaceholders(body),changed=title!==d.title||body!==d.body;
 return <li className="gr-pr-draft">
  <label className="field"><span>Title</span><input maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <label className="field"><span>{kindOf(d.kind)?.label||'Draft'} · {LANGS[d.language]}</span><textarea rows={14} value={body} onChange={e=>{setBody(e.target.value);setCopied(false);}}/></label>
  {left.length>0&&<p className="gr-pr-warn"><TriangleAlert size={15}/>Still to fill in: {left.slice(0,12).join(' ')}{left.length>12?' …':''}</p>}
  <div className="gr-actions">
   <button type="button" className="button primary" disabled={!changed||!title.trim()||!body.trim()||!!busy} onClick={()=>void act('draft',{action:'draft-save',id:d.id,version:d.version,kind:d.kind,language:d.language,title,body,campaignId:d.campaign_id||null},r=>onSaved(r.draft))}><Save size={15}/>{busy==='draft'?'Saving…':'Save changes'}</button>
   <button type="button" className="button" onClick={async()=>setCopied(await copyText(body))}><Copy size={15}/>{copied?'Copied':'Copy'}</button>
   <button type="button" className="text-button" disabled={!!busy} onClick={()=>{if(confirm('Archive this draft? It leaves the list for everyone.'))void act('archive',{action:'draft-archive',id:d.id},onArchived);}}><Archive size={15}/>Archive</button>
   <button type="button" className="text-button" onClick={onClose}>Close</button>
  </div>
 </li>;
}

// Printable poster, flyer or QR cards with one of the school's form links as the QR code (phase 3). The PDF code loads
// only when the user downloads. Text comes from the facts card and the lines typed here.
function PrintPanel({home,facts,campaigns,setNotice}){
 const origin=typeof location!=='undefined'?location.origin:'';
 const live=(home.channels||[]).filter(c=>c.active&&c.formPath);
 const [campaignId,setCampaignId]=useState(''),[channelId,setChannelId]=useState(''),[template,setTemplate]=useState('poster'),[theme,setTheme]=useState('green'),[twoUp,setTwoUp]=useState(true);
 const campaign=campaigns.find(c=>c.id===campaignId)||null;
 const grades=(home.targets||[]).map(t=>t.grade);
 const fresh=()=>{const l=suggestedLines({facts,campaign,season:home.season,grades});return {...l,points:l.points.join('\n')};};
 const [lines,setLines]=useState(fresh),[busy,setBusy]=useState(false),[problems,setProblems]=useState([]);
 const links=live.filter(c=>campaign?c.campaignId===campaign.id||!c.campaignId:true);
 useEffect(()=>{setLines(fresh());setProblems([]);},[campaignId]);
 // The chosen link, or the first one that fits the campaign.
 const channel=links.find(c=>c.id===channelId)||links[0]||null;
 const set=k=>e=>{setLines(l=>({...l,[k]:e.target.value}));setProblems([]);};
 async function download(){
  const r=printContent({facts,lines:{...lines,points:lines.points.split('\n')},url:channel?origin+channel.formPath:''});
  if(r.problems){setProblems(r.problems);return;}
  setBusy(true);setProblems([]);
  try{
   const {createPrintPdf}=await import('@/lib/school-success/growth-print-pdf');
   const {blob,name}=await createPrintPdf({template,content:r.content,theme,twoUp:template==='flyer'&&twoUp});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
   setNotice('Downloaded. Print a test copy and scan the QR code with a phone before printing many.');
  }catch(e){setProblems([e.message||'The PDF could not be made. Please try again.']);}finally{setBusy(false);}
 }
 return <section className="gr-pr-print">
  <h3><Printer size={17}/>Print with a QR code</h3>
  <p className="hint">A ready poster, flyer or set of cards with the school’s details and a QR code that opens one of your enquiry form links, so you can see which print brings families.</p>
  {!live.length?<p className="gr-pr-warn"><QrCode size={15}/>There is no form link yet. Add one in Campaigns → a campaign → Form links (for example “Gate poster”), then come back.</p>:<>
  <div className="gr-pr-tpls">{Object.entries(TEMPLATES).map(([k,t])=><button type="button" key={k} aria-pressed={template===k} className={'gr-pr-kind'+(template===k?' on':'')} onClick={()=>setTemplate(k)}>
   <span className={'gr-pr-thumb '+k} aria-hidden="true"><i/><u/></span><span><b>{t.label}</b><small>{t.hint}</small></span></button>)}</div>
  <div className="gr-pr-grid">
   <label className="field"><span>Campaign (optional)</span><select value={campaignId} onChange={e=>setCampaignId(e.target.value)}><option value="">The school in general</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label className="field"><span>QR code opens this form link</span><select value={channel?.id||''} onChange={e=>setChannelId(e.target.value)}>{!links.length&&<option value="">No form link for this campaign yet</option>}{links.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><small>Use a separate link for each place you put prints, to see which works.</small></label>
   <label className="field"><span>Colours</span><select value={theme} onChange={e=>setTheme(e.target.value)}>{Object.entries(THEMES).map(([k,t])=><option key={k} value={k}>{t.label}</option>)}</select></label>
   {template==='flyer'&&<label className="field gr-pr-check"><input type="checkbox" checked={twoUp} onChange={e=>setTwoUp(e.target.checked)}/><span>Two flyers on one A4 sheet</span></label>}
   <label className="field wide"><span>Headline</span><input maxLength={LIMITS.headline} value={lines.headline} onChange={set('headline')}/></label>
   <label className="field wide"><span>Line under the headline</span><input maxLength={LIMITS.subline} value={lines.subline} onChange={set('subline')}/></label>
   {template!=='cards'&&<label className="field wide"><span>Points (up to {LIMITS.points}, one per line)</span><textarea rows={4} value={lines.points} onChange={set('points')}/><small>From the facts card. Keep only what is true and visitors can see.</small></label>}
   <label className="field wide"><span>Under the QR code</span><input maxLength={LIMITS.cta} value={lines.cta} onChange={set('cta')}/></label>
  </div>
  <p className="hint">Phone, address and office hours come from the facts card. English only for now.</p>
  {problems.length>0&&<div className="gr-pr-warn" role="alert"><TriangleAlert size={15}/><span>{problems.join(' ')}</span></div>}
  <div className="gr-actions"><button type="button" className="button primary" disabled={busy||!channel} onClick={()=>void download()}><FileDown size={15}/>{busy?'Making the PDF…':'Download PDF'}</button>
   <button type="button" className="text-button" onClick={()=>{setLines(fresh());setProblems([]);}}>Reset the lines</button></div>
  </>}
 </section>;
}
