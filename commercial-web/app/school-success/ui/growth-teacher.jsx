'use client';
// The teacher's Growth button (School Growth 360°, owner decision 0, 8 December 2026). Shown only while a door-to-door
// style campaign the teacher is on is running at their school, and only while the school's add-on is on. The teacher
// counts homes visited, records a family only after the family agrees to the consent line, and sees only the
// families they recorded. Server: /api/school-success/growth (teacher-home, teacher-record, teacher-tally).
import {useState} from 'react';
import {ArrowLeft,Plus,Minus,Check,Megaphone,ChevronRight} from 'lucide-react';
import {METRICS} from '@/lib/school-success/growth-playbooks';
import './growth.css';

const HI={homes_visited:'घर गए',families_met:'परिवारों से मिले',community_invites:'ग्रुप आमंत्रण भेजे',community_members:'ग्रुप सदस्य'};
const INTEREST=[['keen','Keen','बहुत इच्छुक'],['maybe','Maybe','शायद'],['just_looking','Just looking','सिर्फ़ देख रहे हैं']];

// The Home line: one button per running campaign (usually one).
export function GrowthButton({campaigns,language,onOpen}){
 const t=(en,hi)=>language==='hi'?hi:en;
 if(!campaigns?.length)return null;
 return <button type="button" className="ta-soon gr-tbtn" onClick={onOpen}><Megaphone size={16}/><span><b>{t('Growth','ग्रोथ')}</b>: {campaigns[0].name}{campaigns.length>1?' +'+(campaigns.length-1):''}</span>{t('Record a family','परिवार जोड़ें')}<ChevronRight size={14}/></button>;
}

export default function TeacherGrowth({home,api,language,onBack,reload}){
 const t=(en,hi)=>language==='hi'?hi:en;
 const [id,setId]=useState(home.campaigns[0]?.id||''),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const c=home.campaigns.find(x=>x.id===id)||home.campaigns[0];
 if(!c)return <div className="ta-card ta-empty"><p>{t('No campaign is running for you today.','आज आपके लिए कोई अभियान नहीं चल रहा है।')}</p><button type="button" className="button" onClick={onBack}>{t('Back','वापस')}</button></div>;
 async function run(body,done){setBusy(true);setError('');setNotice('');try{const r=await api(body);await done?.(r);return r;}catch(e){setError(e.message);}finally{setBusy(false);}}
 const count=(metric,delta)=>run({action:'teacher-tally',campaignId:c.id,metric,delta},reload);
 const blank={parentName:'',phone:'',childFirstName:'',childGrade:'',interest:'keen',invited:false,consent:false};
 const set=k=>e=>setForm(f=>({...f,[k]:e.target.type==='checkbox'?e.target.checked:e.target.value}));
 const counts=c.metrics.filter(m=>m!=='community_invites'&&m!=='community_members');
 return <div className="gr-teacher">
  <div className="ta-title"><button type="button" className="ta-back" aria-label={t('Back','वापस')} onClick={form?()=>setForm(null):onBack}><ArrowLeft size={18}/></button><h2>{form?t('Record a family','परिवार जोड़ें'):t('Growth','ग्रोथ')}</h2></div>
  {home.campaigns.length>1&&!form&&<label className="field"><span>{t('Campaign','अभियान')}</span><select value={c.id} onChange={e=>setId(e.target.value)}>{home.campaigns.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
  {error&&<div className="alert error" role="alert">{error}</div>}
  {notice&&<div className="alert success" role="status">{notice}</div>}
  {!form?<>
   <section className="ta-card"><b>{c.name}</b><small className="gr-meta">{c.area?c.area+' · ':''}{t('until','तक')} {new Date(c.endsOn+'T00:00:00Z').toLocaleDateString(language==='hi'?'hi-IN':'en-IN',{day:'numeric',month:'short',timeZone:'UTC'})}</small>
    <div className="gr-counters">{counts.map(m=><div key={m} className="gr-counter"><span>{language==='hi'?HI[m]||METRICS[m]:METRICS[m]}</span>
     <button type="button" className="icon" aria-label={t('One less','एक कम')} disabled={busy||!(c.totals[m]>0)} onClick={()=>void count(m,-1)}><Minus size={16}/></button><b>{c.totals[m]||0}</b>
     <button type="button" className="icon" aria-label={t('One more','एक और')} disabled={busy} onClick={()=>void count(m,1)}><Plus size={16}/></button></div>)}</div></section>
   <button type="button" className="button primary gr-big" onClick={()=>setForm(blank)}><Plus size={18}/>{t('Record a family who agreed','सहमत परिवार जोड़ें')}</button>
   <section className="ta-card"><h3>{t('Families you recorded','आपके जोड़े गए परिवार')} ({c.families.length})</h3>
    {!c.families.length?<p className="ta-empty">{t('None yet.','अभी कोई नहीं।')}</p>:<ul className="gr-mine">{c.families.map(f=><li key={f.id}><b>{f.parentName}</b><small>{f.childFirstName} · {f.childGrade}{f.invited?' · '+t('invited','आमंत्रित'):''}</small></li>)}</ul>}
    <p className="hint">{t('The admissions counsellor calls keen and maybe families within a day.','एडमिशन काउंसलर इच्छुक और शायद वाले परिवारों को एक दिन में कॉल करेंगे।')}</p></section>
  </>:<form className="gr-form" onSubmit={e=>{e.preventDefault();void run({action:'teacher-record',campaignId:c.id,...form},async r=>{setForm(null);setNotice(r.duplicate?t('This family is already with the school. The counsellor will follow up.','यह परिवार पहले से स्कूल के पास है। काउंसलर संपर्क करेंगे।'):t('Saved. Thank you!','सहेजा गया। धन्यवाद!'));await reload();});}}>
   <div className="gr-consent"><b>{t('Read this first','पहले यह पढ़ें')}</b><p>{language==='hi'?home.consent.hi:home.consent.en}</p></div>
   <label className="gr-check gr-agree"><input type="checkbox" checked={form.consent} onChange={set('consent')}/>{t('The family said yes','परिवार ने हाँ कहा')}</label>
   {form.consent&&<>
    <label className="field"><span>{t('Parent’s name','अभिभावक का नाम')}</span><input required maxLength={120} value={form.parentName} onChange={set('parentName')}/></label>
    <label className="field"><span>{t('Mobile number','मोबाइल नंबर')}</span><input required inputMode="tel" value={form.phone} onChange={set('phone')}/></label>
    <label className="field"><span>{t('Child’s first name','बच्चे का पहला नाम')}</span><input required maxLength={60} value={form.childFirstName} onChange={set('childFirstName')}/></label>
    <label className="field"><span>{t('Class wanted','कौन सी कक्षा')}</span><input required maxLength={40} placeholder="Nursery, LKG…" value={form.childGrade} onChange={set('childGrade')}/></label>
    <fieldset className="gr-interest"><legend>{t('How interested?','कितने इच्छुक?')}</legend>{INTEREST.map(([k,en,hi])=><label key={k} className={form.interest===k?'on':''}><input type="radio" name="interest" checked={form.interest===k} onChange={()=>setForm(f=>({...f,interest:k}))}/>{t(en,hi)}</label>)}</fieldset>
    <label className="gr-check"><input type="checkbox" checked={form.invited} onChange={set('invited')}/>{t('I sent the school’s WhatsApp group invite','मैंने स्कूल के WhatsApp ग्रुप का आमंत्रण भेजा')}</label>
   </>}
   <div className="gr-actions"><button type="button" className="button" onClick={()=>setForm(null)}>{t('Cancel','रद्द करें')}</button><button type="submit" className="button primary" disabled={busy||!form.consent}>{busy?t('Saving…','सहेजा जा रहा है…'):<><Check size={16}/>{t('Save','सहेजें')}</>}</button></div>
  </form>}
 </div>;
}
