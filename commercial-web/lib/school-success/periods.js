// One filter bar on every School Success page (owner decision, 30 November 2026): a Period with quick choices and a
// custom range of up to 100 days (the data limit). The default is This week (Monday to Sunday, India time).
export const MAX_DAYS=100;
export const DEFAULT_PERIOD='thisWeek';
export const PRESETS=[['thisWeek','This week'],['lastWeek','Last week'],['thisMonth','This month'],['lastMonth','Last month'],['last3Months','Last 3 months']];
const day=d=>d.toISOString().slice(0,10);
const at=s=>new Date(s+'T00:00:00Z');
const add=(s,n)=>{const d=at(s);d.setUTCDate(d.getUTCDate()+n);return day(d);};
const monday=s=>{const d=at(s);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return day(d);};
const monthStart=(s,back=0)=>{const d=at(s);return day(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-back,1)));};
const monthEnd=(s,back=0)=>{const d=at(s);return day(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-back+1,0)));};
export const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
export const validDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s))&&Number.isFinite(Date.parse(s))&&day(at(s))===s;
export const daysIn=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;

// {from,to} for a preset on `today`.
export function presetRange(key,today){
 if(key==='thisWeek'){const f=monday(today);return {from:f,to:add(f,6)};}
 if(key==='lastWeek'){const f=add(monday(today),-7);return {from:f,to:add(f,6)};}
 if(key==='thisMonth')return {from:monthStart(today),to:monthEnd(today)};
 if(key==='lastMonth')return {from:monthStart(today,1),to:monthEnd(today,1)};
 if(key==='last3Months')return {from:monthStart(today,2),to:today};
 return null;
}
// The preset a range matches on `today`, or 'custom'.
export function presetOf(from,to,today){
 return PRESETS.map(([k])=>k).find(k=>{const r=presetRange(k,today);return r.from===from&&r.to===to;})||'custom';
}
// A message when a custom range cannot be used, else ''.
export function rangeProblem(from,to){
 if(!validDay(from)||!validDay(to))return 'Choose both dates.';
 if(from>to)return 'The start date must be on or before the end date.';
 if(daysIn(from,to)>MAX_DAYS)return 'Choose at most '+MAX_DAYS+' days.';
 return '';
}
const fmt=(s,year)=>at(s).toLocaleDateString('en-IN',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'});
// "30 Nov – 6 Dec" (years shown when the range crosses one or is not this year).
export function rangeText(from,to,today=istToday()){
 const year=from.slice(0,4)!==to.slice(0,4)||from.slice(0,4)!==today.slice(0,4);
 return from===to?fmt(from,year):fmt(from,year)+' – '+fmt(to,year);
}
// "This week · 30 Nov – 6 Dec" or "Custom · 1 Sept – 30 Nov".
export function periodLabel(from,to,today=istToday()){
 const k=presetOf(from,to,today);
 return (k==='custom'?'Custom':PRESETS.find(p=>p[0]===k)[1])+' · '+rangeText(from,to,today);
}
export const inPeriod=(date,from,to)=>Boolean(date)&&date.slice(0,10)>=from&&date.slice(0,10)<=to;
// Until someone picks a period in the bar, Teacher 360° and School 360° open on This month and every other page on
// This week (owner decision, 30 November 2026). A period picked in the bar then stays on every page.
export const pageDefaultPeriod=page=>page==='School 360°'||page==='Teacher 360°'?'thisMonth':DEFAULT_PERIOD;
