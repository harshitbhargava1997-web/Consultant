'use client';
// Teachers' "How to use" video (owner request, 25 November 2026): shown after PIN sign-in until watched, and any
// time from the profile menu. Uses YouTube's player (privacy-enhanced domain) to record how much was watched.
// If the video cannot load (weak internet), the teacher can still continue, so nobody is locked out.
import {useEffect,useRef,useState} from 'react';
import {PlayCircle,ArrowRight,CircleCheck,RefreshCw,X,Play,Pause,RotateCcw,RotateCw,GraduationCap} from 'lucide-react';
import {successFetch} from '@/lib/school-success/client';

let apiPromise=null;
function loadYouTubeApi(){
 if(typeof window==='undefined')return Promise.reject(Error('no window'));
 if(window.YT?.Player)return Promise.resolve(window.YT);
 apiPromise ||= new Promise((resolve,reject)=>{
  const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{prev?.();resolve(window.YT);};
  const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.async=true;s.onerror=()=>{apiPromise=null;reject(Error('YouTube could not load'));};document.head.appendChild(s);
 });
 return apiPromise;
}
export async function videoApi(body,headers=()=>({})){
 const res=await successFetch('/api/school-success/onboarding-video',{method:'POST',headers:{'Content-Type':'application/json',...headers()},body:JSON.stringify(body)});
 const out=await res.json().catch(()=>({}));if(!res.ok)throw Error(out.error||'Please try again.');return out;
}

// Locked player (owner decision, 25 November 2026): YouTube's own controls, title, logo and Share are hidden or
// blocked so teachers cannot open or copy the YouTube link. Our controls: Play/Pause and back 10 seconds (no skipping
// ahead). The teacher's name is shown faintly on the video. Phones only allow the first play from a tap on the video
// itself, so until it starts the middle of the video is left open; the edges (title, logo, Share) are always blocked.
const fmtTime=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
// kind: 'walkthrough' (default) or 'lessonPlan' (the lesson plan training video, 1 December 2026; never a gate).
// resume {position, furthest, completed} (owner request, 1 December 2026): the video starts where the teacher stopped
// (from the beginning once completed); the bar and ±10 s move backward freely and forward up to the furthest point
// already watched, so "Completed" still means the teacher watched it. Once completed, the whole video is open.
export default function OnboardingVideo({videoId,language='en',headers,firstTime=true,onDone,watermark='',kind='walkthrough',resume=null}){
 const training=kind==='lessonPlan';
 const startAt=resume&&!resume.completed&&resume.position>3?Math.floor(resume.position):0;
 const furthest=useRef(Math.max(resume?.furthest||0,startAt)),open=Boolean(resume?.completed);
 // Viewers from before 1 December 2026 have a percentage but no saved stop point: once the length is known, they go
 // straight back to that percentage (and may move forward up to it).
 const legacyPct=resume&&!resume.completed&&!startAt&&!(resume.furthest>0)&&resume.percent>0?Math.min(99,resume.percent):0;
 const legacyAt=useRef(0),[resumeAt,setResumeAt]=useState(startAt);
 const t=(en,hi)=>language==='hi'?hi:en;
 const box=useRef(null),player=useRef(null),last=useRef(0),tick=useRef(null),clock=useRef(null);
 const [state,setState]=useState('loading'),[done,setDone]=useState(false),[percent,setPercent]=useState(0);
 const [playing,setPlaying]=useState(false),[started,setStarted]=useState(false),[time,setTime]=useState({c:0,d:0});
 const send=(event,extra={})=>videoApi({action:'progress',kind,event,...extra},headers).then(r=>{if(r.watched)setDone(true);}).catch(()=>{});
 function report(event){
  const p=player.current;if(!p?.getDuration)return;
  const d=p.getDuration()||0,c=p.getCurrentTime()||0,pct=d?Math.round(c/d*100):0;
  const played=Math.max(0,Math.min(60,c-last.current));last.current=c;setPercent(pct);
  void send(event,{percent:pct,played,position:Math.round(c),duration:Math.round(d)});
 }
 useEffect(()=>{
  let alive=true;
  void send('open');
  const slow=setTimeout(()=>{if(alive)setState(s=>s==='loading'?'failed':s);},20000);
  loadYouTubeApi().then(YT=>{if(!alive)return;
   player.current=new YT.Player(box.current,{videoId,host:'https://www.youtube-nocookie.com',
    playerVars:{controls:0,disablekb:1,fs:0,rel:0,iv_load_policy:3,playsinline:1,modestbranding:1,hl:language,...(startAt?{start:startAt}:{})},
    events:{onReady:()=>{if(alive){clearTimeout(slow);setState('ready');last.current=startAt;const d0=player.current.getDuration?.()||0;if(legacyPct&&d0){const at=Math.floor(d0*legacyPct/100);if(at>3){legacyAt.current=at;furthest.current=Math.max(furthest.current,at);setResumeAt(at);}}setTime({c:startAt,d:d0});}},
     onError:()=>{if(alive){setState('failed');void send('error');}},
     onStateChange:e=>{
      if(e.data===1){let jumped=0;if(legacyAt.current){jumped=legacyAt.current;legacyAt.current=0;player.current.seekTo(jumped,true);setTime(x=>({...x,c:jumped}));}setStarted(true);setPlaying(true);last.current=jumped||player.current.getCurrentTime()||0;clearInterval(tick.current);tick.current=setInterval(()=>report('progress'),15000);
       clearInterval(clock.current);clock.current=setInterval(()=>{const p=player.current;if(p?.getCurrentTime){const c=p.getCurrentTime(),d=p.getDuration()||0;if(c>furthest.current&&c-furthest.current<3)furthest.current=c;setTime({c,d});if(d)setPercent(pc=>Math.max(pc,Math.round(c/d*100)));}},500);}
      if(e.data===2){setPlaying(false);clearInterval(tick.current);clearInterval(clock.current);report('progress');}
      if(e.data===0){furthest.current=player.current.getDuration?.()||furthest.current;setPlaying(false);clearInterval(tick.current);clearInterval(clock.current);report('ended');setDone(true);setPercent(100);}
     }}});
  }).catch(()=>{if(alive)setState('failed');});
  return ()=>{alive=false;clearTimeout(slow);clearInterval(tick.current);clearInterval(clock.current);try{if(player.current?.getCurrentTime)report('progress');player.current?.destroy?.();}catch{}};
 },[videoId]);
 function toggle(){const p=player.current;if(!p?.playVideo)return;if(playing)p.pauseVideo();else p.playVideo();}
 // Moves within the video: backward freely; forward only up to the furthest point watched (all of it once completed).
 function seek(to){const p=player.current;if(!p?.seekTo)return;const d=p.getDuration()||0,limit=open||done?d:Math.max(furthest.current,p.getCurrentTime()||0);const c=Math.max(0,Math.min(to,limit));last.current=c;p.seekTo(c,true);setTime(x=>({...x,c}));}
 const back10=()=>seek((player.current?.getCurrentTime?.()||0)-10),fwd10=()=>seek((player.current?.getCurrentTime?.()||0)+10);
 const reach=open||done?time.d:Math.max(furthest.current,time.c);
 const canContinue=!firstTime||done||state==='failed';
 return <section className="ov-screen">
  <div className="ov-head"><span className="ov-icon"><PlayCircle size={22}/></span><div><h2>{training?t('Lesson plan training','पाठ योजना प्रशिक्षण'):t('How to use School Success','School Success कैसे इस्तेमाल करें')}</h2><p>{training?t('How to write a good lesson plan. Watch it to the end; your viewing is recorded.','अच्छी पाठ योजना कैसे लिखें। पूरा देखें; आपका देखना दर्ज होता है।'):firstTime?t('Please watch this short video before you start. It shows how to plan lessons, add your after-class reflection and evidence, and read feedback.','शुरू करने से पहले यह छोटा वीडियो देखें। इसमें लेसन प्लान, क्लास के बाद का चिंतन, एविडेंस और फीडबैक के बारे में बताया गया है।'):t('Watch again any time.','जब चाहें दोबारा देखें।')}</p></div>{!firstTime&&<button type="button" className="icon ov-x" aria-label={t('Close','बंद करें')} onClick={onDone}><X size={20}/></button>}</div>
  <div className="ov-frame" onContextMenu={e=>e.preventDefault()}>
   <div ref={box} className="ov-player"/>
   {state==='ready'&&<>
    {watermark&&<div className="ov-mark" aria-hidden="true">{watermark}</div>}
    <div className="ov-shield top" aria-hidden="true"/>
    {started?<button type="button" className="ov-shield full" aria-label={playing?t('Pause','रोकें'):t('Play','चलाएँ')} onClick={toggle}>{!playing&&<span className="ov-big"><Play size={34}/></span>}</button>
     :<div className="ov-start" aria-hidden="true"><span>{resumeAt?t('Tap the video to continue from '+fmtTime(resumeAt),fmtTime(resumeAt)+' से आगे देखने के लिए वीडियो पर टैप करें'):t('Tap the video to start','शुरू करने के लिए वीडियो पर टैप करें')}</span></div>}
    <div className="ov-bar">
     <button type="button" className="ov-btn" disabled={!started} aria-label={playing?t('Pause','रोकें'):t('Play','चलाएँ')} onClick={toggle}>{playing?<Pause size={20}/>:<Play size={20}/>}</button>
     <button type="button" className="ov-btn" disabled={!started} aria-label={t('Back 10 seconds','10 सेकंड पीछे')} onClick={back10}><RotateCcw size={18}/><small>10</small></button>
     <button type="button" className="ov-btn" disabled={!started||time.c>=reach-0.5} aria-label={t('Forward 10 seconds','10 सेकंड आगे')} onClick={fwd10}><RotateCw size={18}/><small>10</small></button>
     <input type="range" className="ov-seek" min={0} max={Math.max(1,Math.round(time.d))} step={1} value={Math.round(time.c)} disabled={!started} aria-label={t('Move in the video','वीडियो में आगे-पीछे जाएँ')} onChange={e=>seek(Number(e.target.value))}
      style={{background:`linear-gradient(to right,#7fd1a8 0 ${time.d?time.c/time.d*100:0}%,rgba(255,255,255,.55) 0 ${time.d?Math.min(100,reach/time.d*100):0}%,rgba(255,255,255,.22) 0)`}}/>
     <span className="ov-time">{fmtTime(time.c)} / {fmtTime(time.d)}</span>
    </div>
   </>}
   {state!=='ready'&&<div className="ov-wait">{state==='failed'?<><p>{t('The video could not load. Check your internet and try again, or continue for now.','वीडियो नहीं खुल सका। इंटरनेट जाँचकर फिर कोशिश करें, या अभी आगे बढ़ें।')}</p><button type="button" className="button" onClick={()=>location.reload()}><RefreshCw size={15}/>{t('Try again','फिर कोशिश करें')}</button></>:<p>{t('Loading the video…','वीडियो खुल रहा है…')}</p>}</div>}
  </div>
  {(firstTime||training)&&<div className="ov-progress" aria-label={t('Watched','देखा गया')}><span style={{width:(done?100:percent)+'%'}}/></div>}
  <button type="button" className="button primary ov-go" disabled={!canContinue} onClick={onDone}>{done&&firstTime?<CircleCheck size={18}/>:<ArrowRight size={18}/>}{firstTime?(done?t('Continue to my portal','मेरे पोर्टल पर जाएँ'):state==='failed'?t('Continue without the video','वीडियो के बिना आगे बढ़ें'):t('Watch to the end to continue','आगे बढ़ने के लिए पूरा वीडियो देखें')):t('Back to my portal','मेरे पोर्टल पर लौटें')}</button>
 </section>;
}

// Super Admin: the two teacher videos (1 December 2026), each with its own link and viewing report.
export function VideoAdmin({schools}){
 const [kind,setKind]=useState('walkthrough');
 return <><div className="um-tabs ov-kinds" role="tablist" aria-label="Teacher videos">{[['walkthrough','Walkthrough video'],['lessonPlan','Lesson plan training']].map(([k,l])=><button key={k} type="button" role="tab" aria-selected={kind===k} className={'um-tab'+(kind===k?' on':'')} onClick={()=>setKind(k)}>{l}</button>)}</div><VideoAdminOne key={kind} kind={kind} schools={schools}/></>;
}
function VideoAdminOne({schools,kind}){
 const [url,setUrl]=useState(''),[current,setCurrent]=useState(null),[school,setSchool]=useState(schools.length===1?schools[0]:''),[report,setReport]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{videoApi({action:'get',kind}).then(r=>{setCurrent(r);setUrl(r.url||'');}).catch(e=>setError(e.message));},[]);
 useEffect(()=>{if(school)void load(school);},[school]);
 async function load(s=school){if(!s)return;setBusy('load');setError('');try{setReport(await videoApi({action:'report',kind,school:s}));}catch(e){setError(e.message);}finally{setBusy('');}}
 async function save(e){e.preventDefault();setBusy('save');setError('');setNotice('');try{const r=await videoApi({action:'setVideo',kind,url});setCurrent(c=>({...c,videoId:r.videoId,url}));setNotice(kind==='lessonPlan'?(r.videoId?'Saved. Teachers see a small "Lesson plan training" strip at the top of Home and Plan.':'Video removed from Training.'):(r.videoId?'Saved. Teachers will see this video after they sign in with their PIN.':'Video removed. Teachers go straight to their portal.'));if(school)await load();}catch(err){setError(err.message);}finally{setBusy('');}}
 const fmt=v=>v?new Date(v).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}):'—';
 const mins=s=>s?Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s':'—';
 const rows=report?.teachers||[],counts={w:rows.filter(r=>r.status==='Watched').length,s:rows.filter(r=>r.status==='Started').length};
 return <section className="card ov-admin">
  <div className="card-head"><div><h2><PlayCircle size={18}/> {kind==='lessonPlan'?'Lesson plan training':'Walkthrough video'}</h2><p>{kind==='lessonPlan'?'Teachers find it under Training in the top bar (an orange count shows until they watch it). It does not stop teachers using the portal.':'Teachers see this video after signing in with their PIN, until they have watched it.'} Use an <b>Unlisted</b> YouTube link (Private videos do not play for teachers).</p></div></div>
  <form className="ov-url" onSubmit={save}><label className="field"><span>YouTube link</span><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://youtu.be/…"/></label><button className="button primary" disabled={!!busy}>{busy==='save'?'Saving…':'Save video'}</button></form>
  {current?.videoId?<p className="hint">Current video ID: <code>{current.videoId}</code></p>:<p className="hint">{kind==='lessonPlan'?'No video set. It does not appear under Training.':'No video set. Teachers go straight to their portal.'}</p>}
  {error&&<p className="alert error" role="alert">{error}</p>}{notice&&<p className="alert success" role="status">{notice}</p>}
  <label className="field"><span>School</span><select value={school} onChange={e=>setSchool(e.target.value)}><option value="">Select school</option>{schools.map(s=><option key={s}>{s}</option>)}</select></label>
  {busy==='load'&&<p role="status">Loading…</p>}
  {report&&<><p className="ov-sum"><b>{counts.w}</b> of {rows.length} teachers watched · <b>{counts.s}</b> started · <b>{rows.length-counts.w-counts.s}</b> not opened <button type="button" className="text-button" onClick={()=>void load()}><RefreshCw size={14}/>Refresh</button></p>
   <div className="table-wrap"><table className="ov-table"><thead><tr><th>Teacher</th><th>Status</th><th>Watched</th><th>Watch time</th><th>First opened</th><th>Finished</th></tr></thead>
    <tbody>{rows.map(r=><tr key={r.teacher}><td>{r.teacher}</td><td><span className={'pill '+(r.status==='Watched'?'green':r.status==='Started'?'amber':'')}>{r.status}</span></td><td>{r.maxPercent?r.maxPercent+'%':'—'}</td><td>{mins(r.watchSeconds)}</td><td>{fmt(r.firstOpenedAt)}</td><td>{fmt(r.completedAt)}</td></tr>)}</tbody></table></div></>}
 </section>;
}

// Training videos in the teacher app (owner decision, 1 December 2026): a "Training" button in the top bar, with an
// orange count while a video is still to watch, opens a list of the training videos (unwatched first). Each opens
// the same locked player and is recorded the same way.
export function TrainingButton({count=0,language='en',onOpen}){
 const t=(en,hi)=>language==='hi'?hi:en;
 return <button type="button" className={'tv-btn'+(count?' due':'')} onClick={onOpen} aria-label={count?t(`Training: ${count} to watch`,`प्रशिक्षण: ${count} देखना बाकी`):t('Training videos','प्रशिक्षण वीडियो')}><GraduationCap size={16}/><span>{t('Training','प्रशिक्षण')}</span>{count>0?<b className="tv-badge">{t(count+' pending',count+' बाकी')}</b>:<CircleCheck size={15} className="tv-ok"/>}</button>;
}
export function TrainingSheet({items,language='en',onPlay,onClose}){
 const t=(en,hi)=>language==='hi'?hi:en;
 const list=[...items].sort((a,b)=>(a.watched?1:0)-(b.watched?1:0));
 const done=items.filter(v=>v.watched).length;
 const day=v=>v?new Date(v).toLocaleDateString(language==='hi'?'hi-IN':'en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'}):'';
 return <div className="tv-sheet" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div role="dialog" aria-label={t('Training videos','प्रशिक्षण वीडियो')}>
  <div className="tv-sh"><div><b>{t('Training videos','प्रशिक्षण वीडियो')}</b><small>{done<items.length?t(`${items.length-done} pending · ${done} completed. Please complete the pending training.`,`${items.length-done} बाकी · ${done} पूरे। कृपया बाकी प्रशिक्षण पूरा करें।`):t('All completed · watch again any time','सभी पूरे · कभी भी दोबारा देखें')}</small></div><button type="button" className="tv-x" aria-label={t('Close','बंद करें')} onClick={onClose}><X size={16}/></button></div>
  {list.map(v=>{const pct=v.watched?100:Math.max(0,Math.min(100,v.percent||0));return <button type="button" key={v.kind} className="tv-card" onClick={()=>onPlay(v.kind)}>
   <span className="tv-thumb"><span className="tv-pl"><Play size={16}/></span><i className={'tv-pg'+(v.watched?' full':'')} style={{width:pct+'%'}}/></span>
   <span className="tv-body"><span className="tv-top"><b>{v.title}</b><i className={'tv-status '+(v.watched?'ok':'due')}>{v.watched?t('Completed','पूरा'):t('Pending','बाकी')}</i></span><small>{v.sub}</small><em className={v.watched?'ok':pct?'go':'new'}>{v.watched?t('✓ Completed','✓ पूरा')+(v.completedAt?' '+day(v.completedAt):'')+' · '+t('Watch again','फिर देखें'):pct?t(`${pct}% watched · Continue`,`${pct}% देखा · जारी रखें`):t('Not started · Watch now','शुरू नहीं · अभी देखें')}</em></span></button>;})}
 </div></div>;
}
