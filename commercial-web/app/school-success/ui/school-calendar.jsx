'use client';
// School calendar pieces shared by the academic planner editor (principal, coordinator, owner, School Success team)
// and the teacher's More → School calendar (owner decision, 7 December 2026). Month grid with a dot per entry
// kind, a list of entries, and the teacher's read-only calendar of what the school last published.
import {useEffect,useMemo,useState} from 'react';
import {ChevronLeft,ChevronRight,ArrowLeft,RefreshCw} from 'lucide-react';
import {KINDS,STAGES,sorted,onDay,forWho,dates,appliesTo,sessionName,shortDate} from '@/lib/school-success/academic-planner';
import './academic-planner.css';

const MONTHS_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTHS_HI=['जनवरी','फ़रवरी','मार्च','अप्रैल','मई','जून','जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर'];
const WEEK_EN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],WEEK_HI=['सोम','मंगल','बुध','गुरु','शुक्र','शनि','रवि'];
export const monthName=(m,language='en')=>(language==='hi'?MONTHS_HI:MONTHS_EN)[Number(m.slice(5,7))-1]+' '+m.slice(0,4);
const nextMonth=m=>{const [y,n]=m.split('-').map(Number);return n===12?(y+1)+'-01':y+'-'+String(n+1).padStart(2,'0');};
const prevMonth=m=>{const [y,n]=m.split('-').map(Number);return n===1?(y-1)+'-12':y+'-'+String(n-1).padStart(2,'0');};
export function sessionMonths(s){const out=[];for(let m=s.start.slice(0,7);m<=s.end.slice(0,7)&&out.length<14;m=nextMonth(m))out.push(m);return out;}
// The month to open: today's month when it is in the session, else the session's first month.
export const openingMonth=(s,today)=>{const m=today.slice(0,7);return m>=s.start.slice(0,7)&&m<=s.end.slice(0,7)?m:s.start.slice(0,7);};
const kindName=(k,language)=>KINDS[k][language==='hi'?1:0];
const inMonth=(items,m)=>items.filter(i=>i.from.slice(0,7)<=m&&i.to.slice(0,7)>=m);

export function MonthNav({month,months,onMonth,language}){
 const i=months.indexOf(month);
 return <div className="ap-monthnav"><button type="button" className="icon" aria-label={language==='hi'?'पिछला महीना':'Previous month'} disabled={i<=0} onClick={()=>onMonth(months[i-1]||prevMonth(month))}><ChevronLeft size={18}/></button>
  <b>{monthName(month,language)}</b>
  <button type="button" className="icon" aria-label={language==='hi'?'अगला महीना':'Next month'} disabled={i<0||i>=months.length-1} onClick={()=>onMonth(months[i+1]||nextMonth(month))}><ChevronRight size={18}/></button></div>;
}

export function Legend({language}){
 return <div className="ap-legend">{Object.keys(KINDS).map(k=><span key={k}><i className={'ap-dot '+k}/>{kindName(k,language)}</span>)}</div>;
}

// One month, Monday first. Holidays tint the day; other entries show as dots. Days outside the session are faded.
export function MonthGrid({month,items,session,selected,onPick,today,language}){
 const first=new Date(month+'-01T00:00:00Z'),lead=(first.getUTCDay()+6)%7,count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
 const cells=[...Array(lead).fill(null),...Array.from({length:count},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))];
 return <div className="ap-grid" role="grid" aria-label={monthName(month,language)}>
  {(language==='hi'?WEEK_HI:WEEK_EN).map((d,i)=><span key={d} className={'ap-wd'+(i===6?' sun':'')}>{d}</span>)}
  {cells.map((d,i)=>{if(!d)return <span key={'e'+i}/>;
   const list=onDay(items,d),holiday=list.some(x=>x.kind==='holiday'),out=session&&(d<session.start||d>session.end),sun=new Date(d+'T00:00:00Z').getUTCDay()===0;
   const kinds=[...new Set(list.map(x=>x.kind))].slice(0,3);
   return <button type="button" key={d} role="gridcell" aria-selected={selected===d} aria-label={Number(d.slice(8))+' '+monthName(month,language)+(list.length?': '+list.map(x=>x.name).join(', '):'')}
    className={'ap-day'+(holiday?' holiday':'')+(sun?' sun':'')+(out?' out':'')+(selected===d?' on':'')+(today===d?' today':'')} onClick={()=>onPick(d)}>
    <span>{Number(d.slice(8))}</span>{kinds.length>0&&<em>{kinds.map(k=><i key={k} className={'ap-dot '+k}/>)}</em>}</button>;})}
 </div>;
}

export function EntryRow({item,language='en',onOpen}){
 const body=<><span className={'ap-bar '+item.kind}/><span className="ap-when"><b>{dates(item)}</b>{item.from!==item.to&&<small>{Math.round((Date.parse(item.to)-Date.parse(item.from))/86400000)+1} {language==='hi'?'दिन':'days'}</small>}</span>
  <span className="ap-what"><b>{item.name}{item.tentative&&<em className="ap-tent">{language==='hi'?'संभावित':'Tentative'}</em>}{item.suggested&&onOpen&&<em className="ap-sugg">Check date</em>}</b>
   <small>{item.kind==='working'?kindName('working',language):item.type} · {forWho(item,language)}</small>{item.note&&<small className="ap-note">{item.note}</small>}</span></>;
 return onOpen?<li><button type="button" className="ap-row" onClick={()=>onOpen(item)}>{body}<ChevronRight size={16} className="ap-chev"/></button></li>:<li><div className="ap-row">{body}</div></li>;
}

export function EntryList({items,language='en',onOpen,empty}){
 if(!items.length)return <p className="ap-empty">{empty||(language==='hi'?'कुछ नियोजित नहीं।':'Nothing planned.')}</p>;
 return <ul className="ap-list">{sorted(items).map(i=><EntryRow key={i.id} item={i} language={language} onOpen={onOpen}/>)}</ul>;
}

// Month view: navigation, grid, then the chosen day's entries (or the whole month's).
export function MonthView({items,session,month,setMonth,today,language='en',onOpen}){
 const [picked,setPicked]=useState('');
 const months=sessionMonths(session);
 useEffect(()=>{setPicked('');},[month]);
 const shown=picked?onDay(items,picked):inMonth(items,month);
 return <>
  <MonthNav month={month} months={months} onMonth={setMonth} language={language}/>
  <MonthGrid month={month} items={items} session={session} selected={picked} onPick={d=>setPicked(p=>p===d?'':d)} today={today} language={language}/>
  <Legend language={language}/>
  <div className="ap-listhead"><h3>{picked?shortDate(picked)+' '+picked.slice(0,4):(language==='hi'?'इस महीने':'This month')}</h3>{picked&&<button type="button" className="text-button" onClick={()=>setPicked('')}>{language==='hi'?'पूरा महीना':'Whole month'}</button>}</div>
  <EntryList items={shown} language={language} onOpen={onOpen} empty={picked?(language==='hi'?'इस दिन कुछ नियोजित नहीं।':'Nothing planned on this day.'):undefined}/>
 </>;
}

// Whole year: every month with its entries.
export function YearView({items,session,language='en',onOpen}){
 return <div className="ap-year">{sessionMonths(session).map(m=>{const list=items.filter(i=>i.from.slice(0,7)===m);return <section key={m}><div className="ap-listhead"><h3>{monthName(m,language)}</h3><small>{list.length||''}</small></div><EntryList items={list} language={language} onOpen={onOpen}/></section>;})}</div>;
}

// ---- Teacher: More → School calendar ------------------------------------------------------------------------------
const SEEN_KEY='ssCalendarSeen:';
// load() resolves to {planner} from the calendar action. grades: the teacher's classes from their lesson plans.
export function SchoolCalendar({load,grades=[],school,language='en',today,onBack}){
 const t=(en,hi)=>language==='hi'?hi:en;
 const [state,setState]=useState({loading:true,error:'',planner:null}),[mine,setMine]=useState(grades.length>0),[view,setView]=useState('month'),[month,setMonth]=useState('');
 const [news,setNews]=useState(null);
 const fetchIt=()=>{setState(s=>({...s,loading:true,error:''}));load().then(r=>{const p=r?.planner||null;setState({loading:false,error:'',planner:p});
  if(p?.published){setMonth(m=>m||openingMonth(p.session,today));
   try{const key=SEEN_KEY+school,seen=Number(localStorage.getItem(key)||0);if(seen&&p.published.version>seen)setNews(p.published);localStorage.setItem(key,String(p.published.version));}catch{}}})
  .catch(e=>setState({loading:false,error:e.message||t('Could not load the calendar.','कैलेंडर लोड नहीं हो सका।'),planner:null}));};
 useEffect(fetchIt,[]);
 const p=state.planner,pub=p?.published;
 const items=useMemo(()=>pub?(mine&&grades.length?pub.items.filter(i=>appliesTo(i,grades)):pub.items):[],[pub,mine,grades.join()]);
 const head=<div className="ta-title">{onBack&&<button type="button" className="ta-back" aria-label={t('Back','वापस')} onClick={onBack}><ArrowLeft size={18}/></button>}<h2>{t('School calendar','विद्यालय कैलेंडर')}</h2></div>;
 if(state.loading)return <div className="ap-teacher">{head}<div className="ts-skeleton" aria-busy="true"><span/><span/></div></div>;
 if(state.error)return <div className="ap-teacher">{head}<div className="alert error" role="alert">{state.error} <button type="button" className="text-button" onClick={fetchIt}><RefreshCw size={14}/>{t('Try again','फिर से कोशिश करें')}</button></div></div>;
 if(!pub)return <div className="ap-teacher">{head}<div className="ta-card ta-empty"><p>{t('Your school has not shared its calendar yet. When the principal publishes it, it will show here.','आपके विद्यालय ने अभी कैलेंडर साझा नहीं किया है। प्रधानाचार्य के प्रकाशित करने पर यह यहाँ दिखेगा।')}</p></div></div>;
 return <div className="ap-teacher">{head}
  <p className="ap-sub">{t('Session','सत्र')} {sessionName(p.session)} · {t('Updated','अपडेट')} {shortDate(pub.at.slice(0,10))}</p>
  {news&&<div className="ap-news" role="status"><b>{t('The calendar was updated','कैलेंडर अपडेट हुआ')}</b><ul>{(news.changes||[]).slice(0,6).map(c=><li key={c}>{c}</li>)}</ul><button type="button" className="text-button" onClick={()=>setNews(null)}>{t('OK','ठीक है')}</button></div>}
  <div className="ap-toggles">
   {grades.length>0&&<div className="ap-seg" role="group" aria-label={t('Show','दिखाएँ')}><button type="button" aria-pressed={mine} className={mine?'on':''} onClick={()=>setMine(true)}>{t('My classes','मेरी कक्षाएँ')}</button><button type="button" aria-pressed={!mine} className={!mine?'on':''} onClick={()=>setMine(false)}>{t('Whole school','पूरा विद्यालय')}</button></div>}
   <div className="ap-seg" role="group" aria-label={t('View','दृश्य')}><button type="button" aria-pressed={view==='month'} className={view==='month'?'on':''} onClick={()=>setView('month')}>{t('Month','महीना')}</button><button type="button" aria-pressed={view==='year'} className={view==='year'?'on':''} onClick={()=>setView('year')}>{t('Whole year','पूरा वर्ष')}</button></div>
  </div>
  {mine&&grades.length>0&&<p className="ap-hint">{t('Showing whole-school entries and those for ','पूरे विद्यालय की और इनकी प्रविष्टियाँ: ')}{grades.join(', ')}</p>}
  <div className="ta-card">{view==='month'?<MonthView items={items} session={p.session} month={month||openingMonth(p.session,today)} setMonth={setMonth} today={today} language={language}/>:<YearView items={items} session={p.session} language={language}/>}</div>
  <p className="ap-hint">{t('Exam dates marked tentative may change. Ask your principal if a date is unclear.','संभावित परीक्षा तिथियाँ बदल सकती हैं। कोई तिथि स्पष्ट न हो तो प्रधानाचार्य से पूछें।')}</p>
 </div>;
}

export {STAGES};
