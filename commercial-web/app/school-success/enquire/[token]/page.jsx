'use client';
// The public enquiry form behind a School Growth 360° form link or QR code. Parents never sign in; the link's token only
// lets them send an enquiry to that school. Shows what is kept and for how long before anything is sent.
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import '../../ui/growth.css';

export default function EnquiryPage(){
 const {token}=useParams();
 const [info,setInfo]=useState(null),[lang,setLang]=useState('en'),[f,setF]=useState({parentName:'',phone:'',childFirstName:'',childGrade:'',consent:false,website:''});
 const [started]=useState(()=>Date.now()),[state,setState]=useState(''),[error,setError]=useState('');
 const t=(en,hi)=>lang==='hi'?hi:en;
 // A server error (for example the database briefly unreachable) returns {error}, not the form: show a plain message
 // instead of reading the missing consent text, which used to leave parents on a blank page.
 useEffect(()=>{const failed={closed:true,message:'This form could not be opened. Please try again later or call the school.'};
  fetch('/api/school-success/growth/form?token='+encodeURIComponent(token)).then(r=>r.json())
   .then(d=>setInfo(d?.closed?d:d?.school&&d?.consent?.en&&d?.consent?.hi?d:failed)).catch(()=>setInfo(failed));},[token]);
 const set=k=>e=>setF(x=>({...x,[k]:e.target.type==='checkbox'?e.target.checked:e.target.value}));
 async function send(e){
  e.preventDefault();setState('sending');setError('');
  try{const r=await fetch('/api/school-success/growth/form',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...f,startedAt:started})});
   const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||t('Please try again.','कृपया फिर से कोशिश करें।'));setState('sent');}
  catch(x){setError(x.message);setState('');}
 }
 return <main className="gr-public" lang={lang}>
  <div className="gr-public-card">
   <button type="button" className="text-button gr-lang" onClick={()=>setLang(lang==='en'?'hi':'en')}>{lang==='en'?'हिन्दी':'English'}</button>
   {!info?<p role="status">{t('Opening…','खुल रहा है…')}</p>
   :info.closed?<><h1>{t('Admissions enquiry','एडमिशन पूछताछ')}</h1><p>{info.message}</p></>
   :state==='sent'?<><h1>{t('Thank you!','धन्यवाद!')}</h1><p>{t(info.school+' will call you soon.',info.school+' जल्द ही आपको कॉल करेगा।')}</p></>
   :<form onSubmit={send}>
    <small>{t('Admissions enquiry','एडमिशन पूछताछ')}</small><h1>{info.school}</h1>
    <label className="field"><span>{t('Your name','आपका नाम')}</span><input required maxLength={120} autoComplete="name" value={f.parentName} onChange={set('parentName')}/></label>
    <label className="field"><span>{t('Mobile number','मोबाइल नंबर')}</span><input required inputMode="tel" autoComplete="tel" placeholder={t('10-digit mobile','10 अंकों का मोबाइल')} value={f.phone} onChange={set('phone')}/></label>
    <label className="field"><span>{t('Child’s first name','बच्चे का पहला नाम')}</span><input required maxLength={60} value={f.childFirstName} onChange={set('childFirstName')}/></label>
    <label className="field"><span>{t('Class for admission','किस कक्षा में एडमिशन')}</span><input required maxLength={40} placeholder="Nursery, LKG, Grade 1…" value={f.childGrade} onChange={set('childGrade')}/></label>
    <label className="gr-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')}/></label>
    <p className="gr-consent-text">{lang==='hi'?info.consent.hi:info.consent.en}</p>
    <label className="gr-check"><input type="checkbox" required checked={f.consent} onChange={set('consent')}/>{t('I agree','मैं सहमत हूँ')}</label>
    {error&&<p className="gr-error" role="alert">{error}</p>}
    <button type="submit" className="button primary" disabled={state==='sending'||!f.consent}>{state==='sending'?t('Sending…','भेजा जा रहा है…'):t('Send enquiry','पूछताछ भेजें')}</button>
   </form>}
  </div>
 </main>;
}
