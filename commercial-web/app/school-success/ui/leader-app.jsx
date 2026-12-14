'use client';
// School leader dashboard (principals, coordinators, school management). Redesigned 26 November 2026 (owner
// decision) so nothing is shown twice: "This week" has three counts and one card per teacher with their subjects
// (reviewed or awaiting review) and a "No plan yet" flag; bottom tabs open the day-wise review, the weekly
// subject-wise review (with period reviews alongside) and the Feedback list (weekly and period reviews, with the
// teacher's "Noted"). Reads the same school-scoped data as before.
import {useEffect,useMemo,useState} from 'react';
import {PanelLeftClose,PanelLeftOpen,CalendarDays,ChevronRight,CircleCheck,KeyRound,LogOut,X,MessageSquareText,ArrowLeft,RefreshCw,House,CalendarRange,CalendarCheck2,FileDown,ChartColumn,CalendarHeart,ClipboardCheck,Megaphone,Users,School,Phone,Presentation,HeartHandshake,UserCog,BookOpen,Clock,Eye,Star,Contact,TrendingUp} from 'lucide-react';
import {buildLessonRecords,formatDay} from '@/lib/school-success/lesson-records';
import {MAX_RANGE_DAYS,rangeFor,initials,leaderHome,feedbackItems,subjectLabel} from '@/lib/school-success/leader-home';
import {weekRange} from '@/lib/school-success/day-periods';
import ReviewScreens,{SubmissionsPdf} from './review-screens';
import TeacherPinAdmin from './teacher-pin-admin';
import LeaderLessonPdf from './leader-lesson-pdf';
import LeaderReport from './leader-report';
import AcademicPlanner from './academic-planner';
import ClassroomVisits,{VisitsPdf} from './classroom-visits';
import Growth from './growth';
import {LeaderParents} from './parents';
import People from './people';
import {ScorecardSchool} from './scorecard';
import TeacherHub,{useLoad} from './teacher-hub';
import {lastDays} from '@/lib/school-success/teacher-hub';
import {principalActions,ownerActions,weekTrend} from '@/lib/school-success/leader-actions';
import {browserClient} from '@/lib/supabase';

const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const addDays=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const tone=name=>['c1','c2','c3','c4'][[...String(name)].reduce((n,c)=>n+c.charCodeAt(0),0)%4];
const plural=(n,one,many)=>n+' '+(n===1?one:many);
// Four areas for every school leader (owner decision, 14 December 2026): Home, Lessons, Teachers and School, the same
// menu for principals, coordinators and school management, so nothing is shown in two places and nothing hides under
// More. School management opens on School, everyone else on Home. Each area's screens are a row of buttons under the
// title bar. The screens themselves are unchanged; AREA_OF says which area each one belongs to.
// Five areas (owner decision, 14 December 2026, after the clickable mock-up): Home, Classroom, Team, Parents, School.
// Each area's tab opens a page of cards (one per screen, with a count where one is already known); the screens are unchanged.
// People is split: its staff part goes to Team (teachers, principals and coordinators, PINs) and Students and parents to Parents.
const AREAS=[['home',House,'Home'],['classroom',Presentation,'Classroom'],['team',Users,'Team'],['parents',HeartHandshake,'Parents'],['school',School,'School']];
const AREA_OF={home:'home',weekly:'classroom',day:'classroom',feedback:'classroom',visits:'classroom',teachers:'team',staff:'team',leaders:'team',pins:'team',students:'parents',parents:'parents',school:'school',report:'school',planner:'school',growth:'school',downloads:'school'};
const AREA_ASK={classroom:'Is teaching happening well?',team:'How is my staff doing, and who can sign in?',parents:'Are children and parents looked after?',school:'How is the school doing overall?'};
// Which Home "needs you" line counts on which card.
const ACTION_CARD={review:'weekly:overview',stale:'weekly:overview',noted:'feedback',drafts:'visits',noplan:'teachers',low:'teachers',parents:'parents',admissions:'growth'};
const isOwner=actor=>actor?.title==='School management';
// The scorecard shows only when Super Admin has switched it on for the school (features.js). When it is off, Teachers
// opens on Classroom visits and School on the weekly report.
const scorecardOn=(data,school)=>Boolean(data.features?.[school]?.scorecard);

export default function LeaderApp({data,refresh}){
 const today=istToday(),actor=data.actor,school=[...new Set((data.roster||[]).map(r=>r.school).concat((data.entries||[]).filter(e=>e.kind==='school').map(e=>e.school||e.name)))].filter(Boolean).sort()[0]||'';
 // One set of dates for every screen that uses a period (step 5, 14 December 2026): Reviews given, Classroom visits,
 // Parent connect, the scorecard and Downloads. Chosen once, kept while moving between screens.
 const [filter,setFilter]=useState('last30'),[custom,setCustom]=useState({from:'',to:''});
 const [loading,setLoading]=useState(false),[error,setError]=useState(''),[sheet,setSheet]=useState(false),[view,setView]=useState(''),[weeklyView,setWeeklyView]=useState('overview'),[tab,setTab]=useState(()=>isOwner(data.actor)?(scorecardOn(data,school)?'school':'report'):'home');
 // Where the Day and Weekly screens open: set from a teacher or subject on "This week", or from a feedback item.
 const [focus,setFocus]=useState({teacher:'',date:'',week:'',group:'',n:0});
 const [fb,setFb]=useState({teacher:'',subject:'',type:'all',noted:'all'});
 const range=rangeFor(filter,today,custom),ready=Boolean(range.from&&range.to);
 const days=ready?Math.round((Date.parse(range.to)-Date.parse(range.from))/86400000)+1:0,tooLong=days>MAX_RANGE_DAYS;
 const loaded=data.period&&ready&&range.from>=data.period.from&&range.to<=data.period.to;
 // Load the chosen dates when they fall outside the period already loaded (at most 100 days).
 useEffect(()=>{if(!ready||tooLong||loaded)return;let live=true;setLoading(true);setError('');
  refresh({from:range.from,to:range.to}).catch(e=>{if(live)setError(e.message||'Could not load these dates.');}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};},[range.from,range.to]);
 // Every loaded lesson with its whole review history; the views below pick by planned date or review date.
 const lessons=useMemo(()=>buildLessonRecords(data.entries||[],data.period?.from||'0001-01-01',data.period?.to||'9999-12-31',{scope:'all'}),[data.entries,data.period]);
 // Until both dates are chosen (Dates chip) the counts use this week, so the screen never breaks (7 December 2026).
 const home=useMemo(()=>leaderHome(lessons,data.roster||[],ready&&!tooLong?range:rangeFor('week',today)),[lessons,data.roster,range.from,range.to]);
 const items=useMemo(()=>ready?feedbackItems(lessons,range,fb):[],[lessons,range.from,range.to,fb]);
 const teachers=[...new Set((data.roster||[]).map(r=>r.name).concat(lessons.map(l=>l.teacher)))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
 const subjects=[...new Set(lessons.map(l=>l.subject).filter(Boolean))].sort();
 const label={today:'Today',week:'This week',last:'Last week',month:'This month',last30:'Last 30 days',range:'Selected dates'}[filter];
 const span=ready?(formatDay(range.from)+(range.from===range.to?'':' – '+formatDay(filter==='week'?addDays(weekRange(today).from,6):range.to))):'Choose dates';
 const role=actor.title||'School leader';
 const go=(next,change={})=>{setFocus(f=>({...f,...change,n:f.n+1}));setTab(next);setView('');window.scrollTo?.(0,0);};
 const openWeek=(teacher,group,week)=>{setWeeklyView('weekly');go('weekly',{teacher,group,week});};
 const openDay=(teacher,date)=>go('day',{teacher,date:date||today});
 const reload=()=>{void refresh({from:data.period.from,to:data.period.to}).catch(()=>{});};
 async function signOut(){try{await browserClient()?.auth.signOut();}catch{}location.href='/school-success';}

 const top=<div className="ta-top"><div className="ta-brand"><i>S</i>School Success</div><button type="button" className="ta-avatar la-avatar" aria-label="Your profile" onClick={()=>setSheet(true)}>{initials(actor.name)}</button></div>;
 const sheetEl=sheet&&<><div className="ta-sheet-bg" onClick={()=>setSheet(false)}/><div className="ta-sheet" role="dialog" aria-modal="true" aria-label="Your profile"><div className="ta-grab"/><button type="button" className="ta-sheet-x icon" aria-label="Close" onClick={()=>setSheet(false)}><X size={18}/></button>
  <div className="ta-me"><span className="ta-avatar big la-avatar">{initials(actor.name)}</span><div><b>{actor.name}</b><small>{role} · {school}</small></div></div>
  <button type="button" className="ta-opt" onClick={()=>{setSheet(false);go('downloads');}}><span className="ta-opt-icon"><FileDown size={18}/></span><span className="ta-opt-label">Downloads</span><ChevronRight size={18}/></button>
  <button type="button" className="ta-opt" onClick={()=>{setSheet(false);go('pins');}}><span className="ta-opt-icon"><KeyRound size={18}/></span><span className="ta-opt-label">Teacher PINs</span><ChevronRight size={18}/></button>
  <button type="button" className="ta-opt danger" onClick={()=>void signOut()}><span className="ta-opt-icon"><LogOut size={18}/></span><span className="ta-opt-label">Sign out</span></button></div></>;
 // The teacher chosen on Teachers, carried to Lesson PDF and Classroom visits.
 const [dlTeacher,setDlTeacher]=useState('');
 const [pick,setPick]=useState(''),[hubLoading,setHubLoading]=useState(false),r30=lastDays(today);
 useEffect(()=>{if((tab!=='teachers'&&tab!=='home'&&!tab.startsWith('hub:'))||!data.period||(data.period.from<=r30.from&&data.period.to>=today))return;let live=true;setHubLoading(true);
  refresh({from:r30.from,to:data.period.to>today?data.period.to:today}).catch(()=>{}).finally(()=>{if(live)setHubLoading(false);});return()=>{live=false;};},[tab]);
 const [rail,setRail]=useState(false);
 useEffect(()=>{try{setRail(localStorage.getItem('school-success:leader-menu')==='icons');}catch{}},[]);
 const setRailSaved=v=>{setRail(v);try{localStorage.setItem('school-success:leader-menu',v?'icons':'full');}catch{}};
 const scOn=scorecardOn(data,school),pcOn=Boolean(data.features?.[school]?.parentConnect);
 // Home (step 4, 14 December 2026): only things to act on. Visits, parent follow-ups, admission calls and the scorecard
 // load only while Home is open; one that fails leaves its line out and says so, never a made-up number.
 const owner=isOwner(actor),onHome=(tab==='home'||tab.startsWith('hub:'))&&!view&&Boolean(school);
 const hv=useLoad('/api/school-success/classroom-visits',onHome&&!owner?{action:'list',school,from:r30.from,to:r30.to}:null,'Classroom visits could not be loaded.');
 const hp=useLoad('/api/school-success/parents',onHome&&!owner&&pcOn?{action:'school',school,from:r30.from,to:today}:null,'Parent follow-ups could not be loaded.');
 const hg=useLoad('/api/school-success/growth',onHome?{action:'home',school}:null,'Admission calls could not be loaded.');
 const hs=useLoad('/api/school-success/scorecard',onHome&&owner&&scOn?{action:'school',school,from:r30.from,to:r30.to}:null,'The scorecard could not be loaded.');
 const actions=useMemo(()=>owner?ownerActions({lessons,roster:data.roster||[],today,scores:hs.data?.teachers||null,growth:hg.data})
  :principalActions({lessons,roster:data.roster||[],today,visits:hv.data?.visits||null,parents:hp.data,growth:hg.data}),[owner,lessons,data.roster,today,hv.data,hp.data,hg.data,hs.data]);
 const trend=useMemo(()=>owner?weekTrend(lessons,today):[],[owner,lessons,today]);
 const glance=useMemo(()=>leaderHome(lessons,data.roster||[],rangeFor('last7',today)),[lessons,data.roster,today]);
 // Each area's screens; switched-off features are left out. 'weekly:…' picks the Weekly screen's view.
 // Each area's screens; switched-off features are left out. 'weekly:…' picks the Weekly screen's view. The third
 // item is the short name a phone shows, so every button fits on one line (owner decision, 14 December 2026).
 // [screen, name, short name for a phone, purpose, icon]
 const SUBS={classroom:[['weekly:overview','Week overview','Week','Every class and subject this week, planned and reviewed',CalendarRange],['weekly:weekly','One subject','Subject','Weekly review of one class and subject',BookOpen],['day','One day','Day','Every period of one teacher’s day',Clock],['feedback','Reviews given','Reviews','Feedback sent and which teachers tapped Noted',MessageSquareText],['visits','Classroom visits','Visits','Observe a class and share notes with the teacher',Eye]],
  team:[['teachers','Teacher progress','Progress','One page per teacher: lessons, feedback, visits'+(scOn?', scorecard':''),Star],['staff','Teachers','Teachers','Names and mobiles; add, edit or archive',Contact],['leaders','Principals and coordinators','Leaders','Leaders and admission counsellors, roles and passwords',UserCog],['pins','Teacher PINs','PINs','Starting PIN and resets',KeyRound]],
  parents:[['students','Students and parents','Students','Children by class with their parents’ names and numbers',Users],...(pcOn?[['parents','Parent connect','Connect','Calls, messages and follow-ups by class teachers',Phone]]:[])],
  school:[...(scOn?[['school','School scorecard','Scores','The school’s health on one page',ChartColumn]]:[]),['report','Weekly report','Report','From your School Success team',Megaphone],['planner','Academic planner','Planner','Terms, exams, holidays and events',CalendarHeart],['growth','Growth 360°','Growth','Admission enquiries, campaigns and referrals',TrendingUp],['downloads','Downloads','PDFs','Lesson PDFs, Teacher 360° and School 360°',FileDown]]};
 const area=tab.startsWith('hub:')?tab.slice(4):AREA_OF[tab]||'home',current=tab==='weekly'?'weekly:'+weeklyView:tab;
 const open=k=>{if(k.startsWith('weekly:')){setWeeklyView(k.slice(7));setTab('weekly');}else setTab(k);setView('');window.scrollTo?.(0,0);};
 // Laptop menu can shrink to an icon strip, remembered on this device (owner decision, 14 December 2026). Phones keep
 // the bottom tabs; the button only shows from 1024 px.
 const tabBar=<nav className={'ta-tabs'+(rail?' la-rail':'')} aria-label="School leader menu"><div className="ta-side-brand"><i>S</i><span className="la-brand-name">School Success</span><button type="button" className="la-rail-toggle" aria-expanded={!rail} aria-label={rail?'Open the menu':'Shrink the menu to icons'} title={rail?'Open the menu':'Shrink the menu to icons'} onClick={()=>setRailSaved(!rail)}>{rail?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button></div>{AREAS.map(([k,Icon,l])=><button type="button" key={k} title={rail?l:undefined} aria-current={area===k&&!view?'page':undefined} className={'ta-tab'+(area===k&&!view?' on':'')} onClick={()=>open(k==='home'?'home':'hub:'+k)}><span className="ta-tab-icon"><Icon size={20}/></span><span className="ta-tab-label">{l}</span>{k==='home'&&home.awaiting>0&&<span className="ta-badge">{home.awaiting}</span>}</button>)}</nav>;
 const subNav=!view&&area!=='home'&&!tab.startsWith('hub:')&&<div className="ta-filters la-area-nav" role="group" aria-label={AREAS.find(x=>x[0]===area)[2]} style={{'--n':SUBS[area].length}}>{SUBS[area].map(([k,l,sh])=><button type="button" key={k} aria-label={l} aria-pressed={current===k} className={'ta-chip'+(current===k?' on':'')} onClick={()=>open(k)}><span className="la-long">{l}</span><span className="la-short" aria-hidden="true">{sh}</span></button>)}</div>;
 const shell=body=><div className="teacher-workspace tp ta-app leader-app">{top}{subNav}{body}{tabBar}{sheetEl}</div>;
 const title=(text,sub)=><div className="ta-hello"><small>{sub}</small><h1>{text}</h1></div>;

 const DATES=[['week','This week'],['last','Last week'],['month','This month'],['last30','Last 30 days'],['range','Dates']];
 const dateBar=<div className="la-dates">
  <div className="ta-filters" role="group" aria-label="Dates">{DATES.map(([k,l])=><button type="button" key={k} aria-pressed={filter===k} className={'ta-chip'+(filter===k?' on':'')} onClick={()=>setFilter(k)}>{k==='range'&&<CalendarDays size={13}/>}{l}</button>)}</div>
  {filter==='range'&&<div className="ta-range"><label><span>From</span><input type="date" max={today} value={custom.from} onChange={e=>setCustom(c=>({...c,from:e.target.value}))}/></label><label><span>To</span><input type="date" max={today} value={custom.to} onChange={e=>setCustom(c=>({...c,to:e.target.value}))}/></label></div>}
  <small className="la-dates-span">{label} · {span}</small>
  {error&&<div className="alert error" role="alert">{error} <button type="button" className="text-button" onClick={()=>{setError('');setLoading(true);refresh({from:range.from,to:range.to}).catch(e=>setError(e.message)).finally(()=>setLoading(false));}}><RefreshCw size={14}/>Try again</button></div>}
 </div>;
 // Until both custom dates are chosen, or when more than 100 days are chosen, screens wait instead of guessing.
 const datesWait=tooLong?<div className="ta-card ta-empty"><p>Choose at most {MAX_RANGE_DAYS} days.</p></div>:!ready?<div className="ta-card ta-empty"><p>Choose a start and end date.</p></div>:null;
 const p0=ready&&!tooLong?range:null;
 if(tab==='pins')return shell(<><div className="ta-title"><button type="button" className="ta-back" aria-label="Back" onClick={()=>open('hub:team')}><ArrowLeft size={18}/></button><h2>Teacher PINs</h2></div><TeacherPinAdmin schools={school?[school]:[]} initialSchool={school} open/></>);
 if(tab==='visits')return shell(<>{title('Classroom visits','Observe · share with the teacher · they tap Noted')}{dateBar}{datesWait||<ClassroomVisits school={school} roster={data.roster||[]} lessons={lessons} compact initialTeacher={pick} from={p0.from} to={p0.to}/>}</>);
 if(tab==='growth')return shell(<>{title('School Growth 360°','Enquiries · campaigns · form links')}<Growth school={school} compact/></>);
 if(tab==='planner')return shell(<>{title('Academic planner','Plan the year · teachers see what you publish')}<AcademicPlanner school={school} compact/></>);
 const openFeedback=teacher=>{setFilter('last30');setFb(f=>({...f,teacher}));go('feedback');};
 if(tab==='staff')return shell(<>{title('Teachers','Names and mobiles · add, edit or archive')}<People school={school} only="teachers"/></>);
 if(tab==='leaders')return shell(<>{title('Principals and coordinators','Leaders and admission counsellors')}<People school={school} only="leaders" viewer={{leader:true,title:actor.title||''}}/></>);
 if(tab==='students')return shell(<>{title('Students and parents','Children by class · parents’ names and numbers')}<People school={school} only="students"/></>);
 // An area's card page: one card per screen, with the Home count where one is known.
 if(tab.startsWith('hub:')&&SUBS[area]){const counts={};for(const a of actions){const k=ACTION_CARD[a.id];if(k&&typeof a.count==='number')counts[k]=(counts[k]||0)+a.count;}
  return shell(<>{title(AREAS.find(x=>x[0]===area)[2],AREA_ASK[area])}<div className={'la-hub '+area}>{SUBS[area].map(([k,l,,what,Icon])=><button type="button" key={k} className="la-hub-card" onClick={()=>open(k)}>
   <span className="la-hub-icon"><Icon size={22}/></span><span className="la-hub-text"><b>{l}</b><small>{what}</small></span>
   {counts[k]?<span className="la-hub-count">{counts[k]}<small>waiting</small></span>:<ChevronRight size={18} className="la-hub-go"/>}</button>)}</div></>);}
 if(tab==='parents'&&pcOn)return shell(<>{title('Parent connect','Teachers’ calls and messages with families')}{dateBar}{datesWait||<LeaderParents school={school} from={p0.from} to={p0.to}/>}</>);
 // One page per teacher (step 3, 14 December 2026); the last 30 days are loaded for their feedback.
 if(tab==='teachers')return shell(<>{title('Teachers','One page per teacher · lessons, feedback, visits'+(scOn?', scorecard':''))}{hubLoading&&<p className="la-hint" role="status">Loading the last 30 days…</p>}
  <TeacherHub school={school} lessons={lessons} roster={data.roster||[]} scOn={scOn} today={today} onOpenDay={openDay} onOpenWeek={openWeek} onOpenFeedback={openFeedback}
   onPdf={t=>{setPick(t);go('downloads');}} onVisits={t=>{setPick(t);go('visits');}}/></>);
 if(tab==='school'&&scOn)return shell(<>{title(school||'School','School scorecard')}{dateBar}{datesWait||<ScorecardSchool school={school} from={p0.from} to={p0.to} onOpenTeachers={()=>go('teachers')}/>}</>);
 // Downloads (step 5): every PDF a leader can take, for the shared dates, in one place.
 if(tab==='downloads')return shell(<>{title('Downloads','Every PDF for the dates you choose')}{dateBar}
  {datesWait||(loading||!loaded?<div className="ts-skeleton" aria-busy="true"><span/><span/></div>:<div className="la-dl">
   <section className="ta-card la-dl-card"><h3>Lesson PDF</h3><LeaderLessonPdf data={data} refresh={refresh} teachers={teachers} initialTeacher={pick} from={p0.from} to={p0.to}/></section>
   <section className="ta-card la-dl-card"><h3>Lesson plan submissions</h3><p className="ta-sub">Every teacher’s classes, day by day: when each plan came in and whether it was reviewed.</p>
    <label className="field"><span>Teacher</span><select value={dlTeacher} onChange={e=>setDlTeacher(e.target.value)}><option value="">All teachers</option>{teachers.map(n=><option key={n}>{n}</option>)}</select></label>
    <SubmissionsPdf school={school} teacher={dlTeacher} subject="" names={teachers} from={p0.from} to={p0.to} where=""/></section>
   <section className="ta-card la-dl-card"><h3>Classroom visits</h3><p className="ta-sub">The visits recorded in these dates, one after another.</p><VisitsPdf school={school} from={p0.from} to={p0.to} teachers={teachers}/></section>
   <section className="ta-card la-dl-card"><h3>On their own screens</h3><p className="ta-sub">These go by their own week or year, not the dates above.</p>
    <button type="button" className="ta-opt" onClick={()=>open('report')}><span className="ta-opt-icon"><FileDown size={18}/></span><span className="ta-opt-label">Weekly report PDF</span><ChevronRight size={18}/></button>
    <button type="button" className="ta-opt" onClick={()=>open('planner')}><span className="ta-opt-icon"><FileDown size={18}/></span><span className="ta-opt-label">Academic planner PDF</span><ChevronRight size={18}/></button></section>
  </div>)}</>);
 if(tab==='report')return shell(<>{title('Weekly report','From your School Success team')}<LeaderReport school={school}/></>);
 // Weekly opens on the week overview grid, as the School Success team sees it (owner decision, 14 December 2026):
 // every teacher's classes and subjects across the week; a subject's "Awaiting weekly review" opens its review.
 const shownReview=tab==='weekly'?weeklyView:tab;
 if(tab==='day'||tab==='weekly')return shell(<>
  {title(tab==='day'?'Day-wise review':shownReview==='overview'?'Week overview':'Weekly review',tab==='day'?'Every period of one teacher’s day':shownReview==='overview'?'Every teacher’s classes this week · tap “Awaiting weekly review” to review':'One subject’s week · period reviews alongside')}
  <ReviewScreens key={tab+focus.n} compact sidePanel tab={shownReview} onTab={(k,change)=>{if(k==='day')go('day',change);else{setWeeklyView(k);window.scrollTo?.(0,0);}}} data={data} school={school} initial={focus} onSelect={s=>setFocus(f=>f.teacher===s.teacher&&f.date===s.date&&f.week===s.week&&f.group===s.group?f:{...f,teacher:s.teacher,date:s.date,week:s.week,group:s.group})} onSaved={reload}/>
 </>);

 const waiting=tooLong?<div className="ta-card ta-empty"><p>Choose at most {MAX_RANGE_DAYS} days.</p></div>
  :!ready?<div className="ta-card ta-empty"><p>Choose a start and end date.</p></div>
  :loading||!loaded?<div className="ts-skeleton" aria-busy="true"><span/><span/></div>:null;

 if(tab==='feedback')return shell(<>
  <div className="ta-hello"><small>Weekly and period reviews you and your team gave</small><h1>Reviews given</h1></div>
  {dateBar}
  <div className="la-selects la-fb-filters">
   <label className="field"><span>Teacher</span><select value={fb.teacher} onChange={e=>setFb(f=>({...f,teacher:e.target.value}))}><option value="">All teachers</option>{teachers.map(n=><option key={n}>{n}</option>)}</select></label>
   <label className="field"><span>Subject</span><select value={fb.subject} onChange={e=>setFb(f=>({...f,subject:e.target.value}))}><option value="">All subjects</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
   <label className="field"><span>Review</span><select value={fb.type} onChange={e=>setFb(f=>({...f,type:e.target.value}))}><option value="all">Weekly and period</option><option value="weekly">Weekly reviews</option><option value="period">Period reviews</option></select></label>
   <label className="field"><span>Teacher noted</span><select value={fb.noted} onChange={e=>setFb(f=>({...f,noted:e.target.value}))}><option value="all">All</option><option value="noted">Noted</option><option value="waiting">Not noted yet</option></select></label>
  </div>
  {waiting||(!items.length?<div className="ta-card ta-empty"><p>No feedback in these dates{fb.teacher||fb.subject||fb.type!=='all'||fb.noted!=='all'?' for these filters':''}.</p></div>
  :<ul className="la-feed">{items.map(i=><li key={i.id} className={i.type}>
   <div className="la-feed-head"><b>{i.teacher} · {i.title}</b><span className={'la-kind '+i.type}>{i.type==='weekly'?'Weekly':'Period'}</span></div>
   <small className="la-feed-class">{i.detail}</small><p>{i.text}</p>
   <div className="la-feed-foot"><small className="la-feed-by">{formatDay(String(i.date).slice(0,10))}{i.by?' · '+i.by:''}</small>
    {i.notedAt?<span className="la-noted"><CircleCheck size={13}/>Noted {formatDay(String(i.notedAt).slice(0,10))}</span>:<span className="la-noted wait">Not noted yet</span>}
    <button type="button" className="text-button" onClick={()=>i.type==='weekly'?openWeek(i.teacher,i.group,i.week):openDay(i.teacher,i.day)}>{i.type==='weekly'?'Open week':'Open day'}<ChevronRight size={14}/></button></div>
  </li>)}</ul>)}
 </>);

 const act=g=>{
  if(g.kind==='week')openWeek(g.teacher,g.group,g.week);
  else if(g.kind==='feedback'){setFilter('last30');setFb({teacher:'',subject:'',type:'all',noted:g.noted||'all'});go('feedback');}
  else if(g.kind==='overview'){setWeeklyView('overview');go('weekly');}
  else if(g.kind==='trend')document.getElementById('la-trend')?.scrollIntoView?.({behavior:'smooth',block:'start'});
  else go(g.kind);};
 const failed=[hv,hp,hg,hs].filter(x=>x.error).map(x=>x.error);
 const homeBusy=hubLoading||[hv,hp,hg,hs].some(x=>x.loading&&!x.data);
 return shell(<>
  <div className="ta-hello"><small>{role} · {school}</small><h1>{owner?'Needs your attention':'Needs you today'}</h1><p>{formatDay(today)}</p></div>
  {homeBusy&&<p className="la-hint" role="status">Counting the last 30 days…</p>}
  {failed.length>0&&<p className="la-hint la-warn" role="status">{failed.join(' ')} Those lines are left out.</p>}
  {actions.length?<ul className="la-actions" aria-label={owner?'Needs your attention':'Needs you today'}>{actions.map(a=><li key={a.id}>
   <button type="button" className={'la-action '+a.id} onClick={()=>act(a.go)}><span className="la-action-n">{a.count}</span>
    <span className="la-action-text"><b>{a.title}</b><small>{a.detail}</small></span><span className="la-action-go">{a.cta}<ChevronRight size={14}/></span></button></li>)}</ul>
  :!homeBusy&&<div className="ta-card ta-empty la-clear"><CalendarCheck2 size={22}/><p><b>Nothing needs you today</b><br/>Every subject is reviewed and every teacher has planned.</p></div>}
  {owner?<section className="ta-card la-trend" id="la-trend"><div className="ta-card-head"><h3>Last 3 weeks</h3><small className="la-hint">Monday to Sunday · substitute periods left out</small></div>
   <table><thead><tr><th>Week</th><th>Lessons</th><th>With evidence</th><th>Reviewed</th></tr></thead><tbody>{trend.map(w=><tr key={w.from}><td>{formatDay(w.from).replace(/ \d{4}$/,'')}</td><td>{w.lessons}</td><td>{w.evidencePct==null?'–':w.evidencePct+'%'}</td><td>{w.reviewedPct==null?'–':w.reviewedPct+'%'}</td></tr>)}</tbody></table></section>
  :<section className="la-glance" aria-label="Last 7 days"><h3>Last 7 days</h3><div className="la-stats">
   <div className="ta-stat"><b>{glance.planned}<small> / {glance.staff}</small></b><span>Teachers planned</span></div>
   <div className="ta-stat"><b>{glance.files}</b><span>Evidence files shared</span></div>
   <div className="ta-stat"><b>{glance.teachers.reduce((n,t)=>n+t.reviewed,0)}</b><span>Lessons reviewed</span></div></div></section>}
 </>);
}
