'use client';
// The principal's "Report" tab (owner decision, 6 December 2026): the weekly report the School Success team
// published for this school, newest first, with Share on WhatsApp, Download PDF and Copy text.
import {useEffect,useState} from 'react';
import {successFetch} from '@/lib/school-success/client';
import {weekLabel} from '@/lib/school-success/lesson-reviews';
import {ReportView,ReportActions} from './principal-report-view';

async function read(body){
 const r=await successFetch('/api/school-success/principal-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'read',...body})});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Could not load the report. Please try again.');return d;
}
const weekEnd=from=>new Date(Date.parse(from+'T00:00:00Z')+6*86400000).toISOString().slice(0,10);
export default function LeaderReport({school}){
 const [weeks,setWeeks]=useState([]),[week,setWeek]=useState(''),[report,setReport]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 useEffect(()=>{if(!school)return;let live=true;setLoading(true);setError('');
  read({school,...(week?{week}:{})}).then(d=>{if(!live)return;setWeeks(d.weeks||[]);setReport(d.report);if(!week&&d.report)setWeek(d.report.weekStart);})
   .catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});
  return ()=>{live=false;};},[school,week]);
 if(error)return <div className="alert error" role="alert">{error}</div>;
 if(loading&&!report)return <div className="ts-skeleton" aria-busy="true"><span/><span/></div>;
 if(!report)return <div className="ta-card ta-empty"><p>No weekly report yet. Your School Success team publishes one at the end of each week, and you will find it here.</p></div>;
 return <section className="ta-card pr-card">
  {weeks.length>1&&<label className="field"><span>Week</span><select value={week} onChange={e=>setWeek(e.target.value)}>{weeks.map(w=><option key={w} value={w}>{weekLabel(w,weekEnd(w))}</option>)}</select></label>}
  <h2>{report.school}</h2><small>{weekLabel(report.weekStart,report.weekEnd)}</small>
  <ReportView report={report}/>
  <ReportActions report={report}/>
 </section>;
}
