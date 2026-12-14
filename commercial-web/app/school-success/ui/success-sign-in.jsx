'use client';
// School Success's own sign-in (owner decision, 24 November 2026): principals, coordinators, school management and
// consultants sign in here, at /school-success, and stay in School Success. Accounts and access come from School
// Success (School leaders panel and module access); the shared sign-in service only checks the password. Teachers
// keep using their school link and PIN, or (14 December 2026) their mobile number + PIN here: TeacherMobileSignIn.
// Vision's own sign-in page is unchanged.
import {useEffect,useState} from 'react';
import {GraduationCap,Eye,EyeOff,LogIn,KeyRound,CircleAlert,LogOut,Smartphone,ArrowLeft,ChevronRight,School} from 'lucide-react';
import {PinInput} from './teacher-login';
import {saveTeacherSession} from '@/lib/school-success/teacher-session';
import {browserClient} from '@/lib/supabase';
import {isEmail,normalizePhone,mobileLoginEmail} from '@/lib/auth';
import {PASSWORD_MIN,validPassword} from '@/lib/password-policy';

// Friendly text for the sign-in service's messages.
export function signInMessage(error){
 const m=String(error?.message||error||'');
 if(/invalid login|invalid credentials|invalid grant/i.test(m))return 'The sign-in details are not correct. Check your mobile number (or email) and password.';
 if(/not confirmed/i.test(m))return 'This account is not active yet. Ask your School Success administrator.';
 if(/rate|too many/i.test(m))return 'Too many attempts. Wait a minute and try again.';
 return m||'Could not sign in. Please try again.';
}
export async function signInWithLogin(client,login,password){
 const value=String(login||'').trim();
 if(isEmail(value)){const {error}=await client.auth.signInWithPassword({email:value.toLowerCase(),password});if(error)throw Error(signInMessage(error));return;}
 const phone=normalizePhone(value);
 if(!phone)throw Error('Enter your 10-digit mobile number (or your email).');
 // Mobile numbers sign in through their internal sign-in address (no SMS); older phone-only accounts use phone sign-in.
 const viaMobile=await client.auth.signInWithPassword({email:mobileLoginEmail(phone),password});
 if(!viaMobile.error)return;
 const viaPhone=await client.auth.signInWithPassword({phone,password});
 if(viaPhone.error)throw Error(signInMessage(/disabled/i.test(viaPhone.error.message||'')?viaMobile.error:viaPhone.error));
}
// Teachers: mobile number + PIN (rules: lib/school-success/teacher-mobile.js). The server returns the school link's own
// sign-in for each school where this mobile and PIN match; the phone then opens that school link, signed in.
function TeacherMobileSignIn({onBack}){
 const [mobile,setMobile]=useState(''),[pin,setPin]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[choices,setChoices]=useState(null);
 const [create,setCreate]=useState(null),[newPin,setNewPin]=useState(''),[confirm,setConfirm]=useState('');
 function go(c,session){saveTeacherSession(c.teacher,session,c.access);location.assign('/school-success?'+new URLSearchParams({school:c.school,access:c.access,view:'teacher'}));}
 // First sign-in with the starting PIN: the teacher creates their own PIN (the school link's own step), then goes in.
 function open(c){if(c.mustChange){setCreate(c);setNewPin('');setConfirm('');setError('');setBusy(false);}else go(c,c.session);}
 async function savePin(e){
  e.preventDefault();if(busy)return;setError('');
  if(!/^\d{6}$/.test(newPin)){setError('Your new PIN needs 6 digits. · नए PIN में 6 अंक होने चाहिए।');return;}
  if(newPin==='123456'||/^(\d)\1{5}$/.test(newPin)||'01234567890'.includes(newPin)||'09876543210'.includes(newPin)){setError('This PIN is too easy to guess. Avoid 123456, 000000 and number sequences. · आसान PIN न चुनें।');return;}
  if(newPin!==confirm){setError('The two PINs do not match. · दोनों PIN एक जैसे नहीं हैं।');setConfirm('');return;}
  setBusy(true);
  try{
   const res=await fetch('/api/school-success/teacher-pin',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-School-Link':create.access},body:JSON.stringify({action:'create',teacher:create.teacher,changeTicket:create.changeTicket,newPin})});
   const out=await res.json().catch(()=>({}));
   if(!res.ok){if(res.status===401){setCreate(null);setChoices(null);setPin('');}throw Error(out.error||'Your PIN could not be saved. Please try again.');}
   go(create,out.session);
  }catch(err){setError(err.message);setBusy(false);}
 }
 async function signIn(e){
  e.preventDefault();if(busy)return;setError('');
  if(!/^[6-9]\d{9}$/.test(mobile.replace(/\D/g,'').slice(-10))){setError('Enter your 10-digit mobile number. · अपना 10 अंकों का मोबाइल नंबर डालें।');return;}
  if(pin.length!==6){setError('Enter all 6 digits of your PIN. · अपने PIN के सभी 6 अंक भरें।');return;}
  setBusy(true);
  try{
   const res=await fetch('/api/school-success/teacher-mobile',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',mobile,pin})});
   const out=await res.json().catch(()=>({}));
   if(!res.ok)throw Error(out.error||'Could not sign in. Please try again.');
   if(out.schools?.length===1)open(out.schools[0]);else{setChoices(out.schools||[]);setBusy(false);}
  }catch(err){setError(err.message);setPin('');setBusy(false);}
 }
 if(create)return <form className="ss-card" onSubmit={savePin} noValidate><Brand/><h1>Create your own PIN</h1>
  <p className="ss-lead">{create.teacher} · {create.school}. Only you will know it; you will use it with your mobile number every time. · अपना PIN बनाएँ।</p>
  {error&&<p className="ss-error" role="alert"><CircleAlert size={16}/>{error}</p>}
  <PinInput id="new-pin" value={newPin} onChange={v=>{setNewPin(v);setError('');}} label="New 6-digit PIN · नया PIN" autoFocus autoComplete="new-password"/>
  <PinInput id="confirm-pin" value={confirm} onChange={v=>{setConfirm(v);setError('');}} label="Enter it again · फिर से डालें" autoComplete="new-password"/>
  <p className="ss-note">Avoid 123456, 000000 and simple sequences.</p>
  <button className="ss-btn" disabled={busy||newPin.length!==6||confirm.length!==6}><KeyRound size={18}/>{busy?'Saving…':'Save PIN and continue'}</button></form>;
 if(choices)return <div className="ss-card"><Brand/><h1>Choose your school</h1><p className="ss-lead">You teach at more than one school. · अपना विद्यालय चुनें।</p>
  <ul className="ss-schools">{choices.map(c=><li key={c.school}><button type="button" onClick={()=>open(c)}><School size={18}/><span><b>{c.school}</b><small>{c.teacher}</small></span><ChevronRight size={18}/></button></li>)}</ul></div>;
 return <form className="ss-card" onSubmit={signIn} noValidate><Brand/><h1>Teacher sign-in</h1>
  <p className="ss-lead">Your mobile number and your own 6-digit PIN. · अपना मोबाइल नंबर और अपना 6 अंकों का PIN।</p>
  {error&&<p className="ss-error" role="alert"><CircleAlert size={16}/>{error}</p>}
  <label className="ss-field"><span>Mobile number · मोबाइल नंबर</span><input type="tel" inputMode="numeric" autoComplete="tel" placeholder="98765 43210" maxLength={16} value={mobile} onChange={e=>{setMobile(e.target.value);setError('');}}/></label>
  <PinInput id="mobile-pin" value={pin} onChange={v=>{setPin(v);setError('');}} label="PIN" invalid={!!error}/>
  <button className="ss-btn" disabled={busy}><LogIn size={18}/>{busy?'Signing in…':'Sign in · साइन इन'}</button>
  <p className="ss-note">First time? Enter the starting PIN from your school, then create your own PIN. Your school adds your mobile number in People › Teachers.</p>
  <p className="ss-note">Forgot your PIN? Ask your school to reset it. Tip: add this page to your phone’s home screen.</p>
  <button type="button" className="ss-link" onClick={onBack}><ArrowLeft size={15}/>Back · वापस</button></form>;
}
function Brand(){return <div className="ss-brand"><span><GraduationCap size={26}/></span><div><b>School Success</b><small>Supporting people. Strengthening practice.</small></div></div>;}

export default function SuccessSignIn({mode='signin',message='',onDone}){
 const client=browserClient();
 const [step,setStep]=useState(mode),[login,setLogin]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false);
 const [next,setNext]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState('');
 // Two cards first (owner decision, 14 December 2026): school leaders and School Success staff, or teachers.
 // ?teacher=1 or ?staff=1 opens one directly.
 const [who,setWho]=useState(()=>{try{const q=new URLSearchParams(location.search);return q.get('teacher')==='1'?'teacher':q.get('staff')==='1'?'staff':'';}catch{return '';}});
 useEffect(()=>{if(step==='change'&&client)client.auth.getSession().then(({data})=>setName(data.session?.user?.user_metadata?.full_name||'')).catch(()=>{});},[step]);
 async function signIn(e){
  e.preventDefault();if(busy)return;setError('');
  if(!client){setError('Sign-in is not available right now.');return;}
  setBusy(true);
  try{
   await signInWithLogin(client,login,password);
   const {data}=await client.auth.getSession();
   if(data.session?.user?.app_metadata?.must_change_password){setName(data.session.user.user_metadata?.full_name||'');setStep('change');setPassword('');}
   else onDone();
  }catch(err){setError(err.message);}finally{setBusy(false);}
 }
 async function setOwnPassword(e){
  e.preventDefault();if(busy)return;setError('');
  if(!validPassword(next)){setError('Use at least '+PASSWORD_MIN+' characters (6 digits are fine).');return;}
  if(next!==confirm){setError('The two passwords do not match.');return;}
  setBusy(true);
  try{
   // Use a fresh sign-in for the save.
   let {data:{session}}=await client.auth.getSession();
   if(!session){setStep('signin');throw Error('Your sign-in has expired. Please sign in again with your starting password.');}
   const fresh=await client.auth.refreshSession();if(fresh.data?.session)session=fresh.data.session;
   const save=body=>fetch('/api/password-changed',{method:'POST',headers:{'Content-Type':'application/json',...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify(body)});
   let res=await save({password:next}),out=await res.json().catch(()=>({}));
   if(res.status===401){
    // Backup path: set the password with the person's own session, then confirm it on the server.
    const up=await client.auth.updateUser({password:next});
    if(up.error)throw Error(/same|different from the old/i.test(up.error.message||'')?'Choose a password different from your starting password.':signInMessage(up.error));
    res=await save({password:next,confirm:'new-password',login:session.user?.email||session.user?.phone||''});out=await res.json().catch(()=>({}));
   }
   if(!res.ok)throw Error(out.error||'Your password could not be saved.');
   await client.auth.refreshSession().catch(()=>{});
   onDone();
  }catch(err){setError(err.message);}finally{setBusy(false);}
 }
 async function signOut(){try{await client?.auth.signOut();}catch{}location.reload();}
 if(step==='noaccess')return <main className="ss-auth"><div className="ss-card"><Brand/><h1>No School Success access</h1>
  <p className="ss-lead">{message||'This account is not set up for School Success.'} Ask your School Success administrator to add you, then sign in again.</p>
  <button type="button" className="ss-btn" onClick={()=>void signOut()}><LogOut size={18}/>Sign out</button></div></main>;
 if(step==='change')return <main className="ss-auth"><form className="ss-card" onSubmit={setOwnPassword}><Brand/><h1>Set your own password</h1>
  <p className="ss-lead">{name?'Welcome, '+name+'. ':''}Replace the starting password before you continue. Use at least {PASSWORD_MIN} characters; 6 digits are fine.</p>
  {error&&<p className="ss-error" role="alert"><CircleAlert size={16}/>{error}</p>}
  <label className="ss-field"><span>New password</span><input type="password" inputMode="text" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={128} required value={next} onChange={e=>setNext(e.target.value)}/></label>
  <label className="ss-field"><span>Confirm new password</span><input type="password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={128} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
  <button className="ss-btn" disabled={busy}><KeyRound size={18}/>{busy?'Saving…':'Save and continue'}</button>
  <button type="button" className="ss-link" onClick={()=>void signOut()}>Sign out</button></form></main>;
 if(step==='signin'&&who==='teacher')return <main className="ss-auth"><TeacherMobileSignIn onBack={()=>setWho('')}/></main>;
 if(step==='signin'&&!who)return <main className="ss-auth"><div className="ss-card"><Brand/><h1>Sign in</h1><p className="ss-lead">Choose how you use School Success. · आप कौन हैं, चुनें।</p>
  <div className="ss-choose">
   <button type="button" className="ss-choice" onClick={()=>{setError('');setWho('staff');}}><span className="ss-choice-icon"><School size={26}/></span><span><b>School leaders and School Success team</b><small>Principal, coordinator, school management, admissions counsellor or consultant. Mobile number (or email) and password.</small></span><ChevronRight size={20}/></button>
   <button type="button" className="ss-choice" onClick={()=>{setError('');setWho('teacher');}}><span className="ss-choice-icon"><Smartphone size={26}/></span><span><b>Teacher · शिक्षक</b><small>Your mobile number and your PIN. · अपना मोबाइल नंबर और PIN।</small></span><ChevronRight size={20}/></button>
  </div>
  <p className="ss-note">Teachers with a school link can keep using it: open the link, choose your name and enter your PIN.</p></div></main>;
 return <main className="ss-auth"><form className="ss-card" onSubmit={signIn}><Brand/><h1>School leaders and team</h1>
  <p className="ss-lead">For principals, coordinators, school management, admissions counsellors and School Success consultants.</p>
  {error&&<p className="ss-error" role="alert"><CircleAlert size={16}/>{error}</p>}
  <label className="ss-field"><span>Mobile number or email</span><input autoComplete="username" inputMode="email" placeholder="10-digit mobile number or email" required value={login} onChange={e=>setLogin(e.target.value)}/></label>
  <label className="ss-field"><span>Password</span><span className="ss-pass"><input type={show?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
  <button className="ss-btn" disabled={busy}><LogIn size={18}/>{busy?'Signing in…':'Sign in'}</button>
  <p className="ss-note">Forgot your password? Ask your School Success administrator to reset it.</p>
  <button type="button" className="ss-link" onClick={()=>{setError('');setWho('');}}><ArrowLeft size={15}/>Back · I am a teacher</button></form></main>;
}
