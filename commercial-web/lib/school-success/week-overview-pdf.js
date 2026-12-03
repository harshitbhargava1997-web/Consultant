// Lesson plan submissions PDF (owner decision, 3 December 2026): the Lesson reviews → Week overview, as a PDF for the
// date range chosen in the filter bar at the top of the page. School PDF (all teachers) or teacher PDF (one teacher),
// following the screen's Teacher and Subject filters. Each lesson shows its period, topic, when the plan was submitted
// and whether it is reviewed; each day shows the teacher's day status. Nothing here reads or writes data: it lays out
// what the Week overview already loaded. Devanagari text is drawn through the injected canvas rasteriser, as in the
// lesson documentation PDFs (jsPDF cannot shape Indic scripts).
import {jsPDF} from 'jspdf';
import {periodName} from './period-number.js';
import {shortLabel} from './day-status.js';
import {regularFont,boldFont} from './report-fonts.js';

export const hasDevanagari=s=>/[ऀ-ॿ꣠-ꣿ]/.test(String(s||''));
export const MAX_PDF_DAYS=100; // the filter bar's own limit (periods.js MAX_DAYS)
const addDays=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const weekdayOf=day=>new Date(day+'T00:00:00Z').getUTCDay();
const dayLabel=day=>new Date(day+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const longDay=day=>new Date(day+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const classOf=g=>[g.grade,g.section&&g.section!=='Not Applicable'?g.section:''].filter(Boolean).join(' ');
export const timingText=x=>x.timing==='ahead'?'✓ ahead':x.timing==='same'?'= same day':x.timing==='late'?'+'+x.daysLate+(x.daysLate===1?' day late':' days late'):'';
export const reviewText=x=>x.periodType==='substitute'?'Substitute · not for review':x.reviewed?(x.weekly?'● Weekly review':'● Reviewed'):'○ Awaiting review';
// The Monday of the week holding `day` (weeks run Monday–Sunday, as on the screen).
export const weekStart=day=>addDays(day,-((weekdayOf(day)+6)%7));
// The weeks touching from…to, each with its days inside the range (Sunday only when something is planned on it).
export function rangeWeeks(from,to){
 const out=[];for(let w=weekStart(from);w<=to;w=addDays(w,7))out.push({week:w,days:[0,1,2,3,4,5,6].map(i=>addDays(w,i)).filter(d=>d>=from&&d<=to)});
 return out;
}
// Counts for one set of lessons, as the screen does: substitute classes are listed but not counted.
export function submissionCounts(lessons){
 const ls=lessons.filter(x=>x.periodType!=='substitute');
 return {lessons:ls.length,ahead:ls.filter(x=>x.timing==='ahead').length,same:ls.filter(x=>x.timing==='same').length,late:ls.filter(x=>x.timing==='late').length,reviewed:ls.filter(x=>x.reviewed).length,substitutes:lessons.length-ls.length};
}
// The Week overview rows of every week, cut to the date range and the screen's filters.
//   weeks: [{week, view:{teachers:[{teacher,groups:[…lessons…]}]}}] · statuses: [{teacher,date,status,…}]
export function pdfModel({school,from,to,weeks,statuses=[],teacher='',subject='',roster=[]}){
 const byStatus=new Map(statuses.map(s=>[s.teacher+'|'+s.date,s]));
 const names=[...new Set([...roster,...weeks.flatMap(w=>(w.view?.teachers||[]).map(t=>t.teacher))])].filter(n=>!teacher||n===teacher).sort((a,b)=>a.localeCompare(b));
 const teachers=names.map(name=>{
  const ws=rangeWeeks(from,to).map(({week,days})=>{
   const t=(weeks.find(w=>w.week===week)?.view?.teachers||[]).find(x=>x.teacher===name);
   const groups=(t?.groups||[]).filter(g=>!subject||g.subject===subject).map(g=>({...g,lessons:(g.lessons||[]).filter(x=>days.includes(x.day))})).filter(g=>g.lessons.length);
   const shown=days.filter(d=>weekdayOf(d)!==0||groups.some(g=>g.lessons.some(x=>x.day===d)));
   return {week,days:shown,groups,statuses:Object.fromEntries(shown.map(d=>[d,byStatus.get(name+'|'+d)||null]))};
  }).filter(w=>w.days.length);
  const lessons=ws.flatMap(w=>w.groups.flatMap(g=>g.lessons));
  const groupWeeks=ws.flatMap(w=>w.groups.filter(g=>g.lessons.some(x=>x.periodType!=='substitute')));
  return {name,weeks:ws,counts:submissionCounts(lessons),weekly:{done:groupWeeks.filter(g=>g.weeklyReviewed).length,of:groupWeeks.length}};
 });
 const all=teachers.flatMap(t=>t.weeks.flatMap(w=>w.groups.flatMap(g=>g.lessons)));
 return {school,from,to,teacher,subject,teachers,counts:submissionCounts(all),weekly:{done:teachers.reduce((n,t)=>n+t.weekly.done,0),of:teachers.reduce((n,t)=>n+t.weekly.of,0)}};
}

const C={ink:[22,50,60],muted:[93,114,123],line:[214,226,222],head:[18,115,105],soft:[242,247,246],ahead:[18,115,105],same:[154,104,0],late:[176,52,32],reviewed:[18,115,105],awaiting:[154,104,0],sub:[120,130,135]};
// The lesson PDFs' rasteriser works in millimetres; this PDF is laid out in points.
const MM=72/25.4,hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
export function pointRaster(r){
 if(!r)return null;
 return {width:(s,size,b)=>r.width(s,size,b)*MM,wrap:(s,w,size,b)=>r.wrap(s,w/MM,size,b),
  line:(s,size,b,color)=>{const x=r.line(s,size,b,hex(color));return {data:x.data,width:x.width*MM,height:x.height*MM};}};
}
// reviews:false (owner request, 3 December 2026) leaves out every review mark: the per-lesson review line, the
// reviewed counts, the Weekly review column and the review figures, for a PDF about submissions only.
export function createWeekOverviewPdf(model,{raster:mmRaster=null,generatedAt=new Date(),reviews=true}={}){
 const raster=pointRaster(mmRaster);
 const doc=new jsPDF({orientation:'landscape',unit:'pt',format:'a4'});
 doc.addFileToVFS('Report-Regular.ttf',regularFont);doc.addFont('Report-Regular.ttf','Report','normal');
 doc.addFileToVFS('Report-Bold.ttf',boldFont);doc.addFont('Report-Bold.ttf','Report','bold');
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=28,bottom=H-30;
 const font=(size,bold=false,color=C.ink)=>{doc.setFont('Report',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const width=(s,size,bold)=>{if(raster&&hasDevanagari(s))return raster.width(String(s),size,bold);font(size,bold);return doc.getTextWidth(String(s));};
 const wrap=(s,w,size,bold)=>{s=String(s||'');if(raster&&hasDevanagari(s))return raster.wrap(s,w,size,bold);font(size,bold);return doc.splitTextToSize(s,w);};
 const text=(s,x,y,size,bold=false,color=C.ink)=>{s=String(s||'');if(!s)return;
  if(raster&&hasDevanagari(s)){const img=raster.line(s,size,bold,color);doc.addImage(img.data,'PNG',x,y-img.height*0.71,img.width,img.height);return;}
  font(size,bold,color);doc.text(s,x,y);};
 const title=model.teacher?'Lesson plan submissions · '+model.teacher:'Lesson plan submissions · '+model.school;
 const sub=[model.teacher?model.school:'',longDay(model.from)+' – '+longDay(model.to),model.subject?'Subject: '+model.subject:''].filter(Boolean).join(' · ');
 let y=0,page=0;
 function newPage(){if(page)doc.addPage();page++;y=M;text(title,M,y+12,15,true);text(sub,M,y+28,9.5,false,C.muted);y+=44;doc.setDrawColor(...C.line);doc.line(M,y,W-M,y);y+=12;}
 const need=h=>{if(y+h>bottom){newPage();return true;}return false;};
 function stats(items){const gap=8,w=(W-2*M-gap*(items.length-1))/items.length;
  items.forEach(([n,l],i)=>{const x=M+i*(w+gap);doc.setFillColor(...C.soft);doc.setDrawColor(...C.line);doc.roundedRect(x,y,w,40,4,4,'FD');text(String(n),x+9,y+18,13,true);text(l,x+9,y+32,7.5,false,C.muted);});y+=50;}
 const statItems=c=>[[c.lessons,'Lessons planned'+(c.substitutes?' (+'+c.substitutes+' substitute)':'')],[c.ahead,'Planned ahead'],[c.same,'Planned the same day'],[c.late,'Written after the lesson'],...(reviews?[[c.reviewed+' of '+c.lessons,'Lessons reviewed']]:[])];
 newPage();
 stats([...statItems(model.counts),...(reviews?[[model.weekly.done+' of '+model.weekly.of,'Weekly reviews done']]:[])]);
 // School PDF: one line per teacher first.
 if(!model.teacher&&model.teachers.length>1){
  const cols=[['Teacher',230],['Lessons',70],['Ahead',70],['Same day',70],['Late',70],...(reviews?[['Reviewed',90],['Weekly reviews',120]]:[])];
  const row=(cells,bold,fill)=>{need(18);let x=M;if(fill){doc.setFillColor(...C.soft);doc.rect(M,y,W-2*M,18,'F');}cells.forEach((c,i)=>{text(c,x+6,y+12.5,8.5,bold);x+=cols[i][1];});y+=18;doc.setDrawColor(...C.line);doc.line(M,y,W-M,y);};
  text('By teacher',M,y+10,11,true);y+=18;row(cols.map(c=>c[0]),true,true);
  model.teachers.filter(t=>t.counts.lessons||t.counts.substitutes).forEach(t=>row([t.name,t.counts.lessons,t.counts.ahead,t.counts.same,t.counts.late,...(reviews?[t.counts.reviewed+' of '+t.counts.lessons,t.weekly.of?t.weekly.done+' of '+t.weekly.of:'—']:[])].map(String),false,false));
  const none=model.teachers.filter(t=>!t.counts.lessons&&!t.counts.substitutes).map(t=>t.name);
  if(none.length){y+=6;wrap('No lesson plans in this period: '+none.join(', '),W-2*M,8.5,false).forEach(l=>{need(13);text(l,M,y+10,8.5,false,C.late);y+=13;});}
  y+=8;
 }
 const legend='✓ ahead = plan submitted before the lesson day · = same day · +n days late = written after the lesson'+(reviews?' · ● Reviewed / ○ Awaiting review':'');
 for(const t of model.teachers){
  // In the school PDF a teacher with no plans is listed on the first page only.
  if(!model.teacher&&model.teachers.length>1){if(!t.counts.lessons&&!t.counts.substitutes)continue;newPage();}
  need(60);text(t.name,M,y+12,13,true);
  text(t.counts.lessons+' lessons · '+t.counts.ahead+' ahead · '+t.counts.same+' same day · '+t.counts.late+' late'+(reviews?' · '+t.counts.reviewed+' reviewed · weekly reviews '+(t.weekly.of?t.weekly.done+' of '+t.weekly.of:'—'):''),M,y+27,8.5,false,C.muted);y+=38;
  if(!t.weeks.some(w=>w.groups.length)){text('No lesson plans in this period.',M,y+10,9,false,C.muted);y+=22;}
  for(const w of t.weeks){
   const firstCol=118,lastCols=[70,reviews?78:0],dayW=(W-2*M-firstCol-lastCols[0]-lastCols[1])/Math.max(w.days.length,1);
   const xs=[M,M+firstCol,...w.days.map((_,i)=>M+firstCol+(i+1)*dayW)];
   const header=()=>{doc.setFillColor(...C.soft);doc.rect(M,y,W-2*M,18,'F');text('Class · subject',M+5,y+12.5,8,true);w.days.forEach((d,i)=>text(dayLabel(d),xs[1]+i*dayW+5,y+12.5,8,true));
    text('This week',xs[w.days.length+1]+5,y+12.5,8,true);if(reviews)text('Weekly review',xs[w.days.length+1]+lastCols[0]+5,y+12.5,8,true);y+=18;};
   const weekHead=()=>{text('Week of '+dayLabel(w.week)+(w.days[0]!==w.week||w.days.length<6?' · shown: '+dayLabel(w.days[0])+' – '+dayLabel(w.days.at(-1)):''),M,y+11,9.5,true,C.head);y+=16;header();};
   need(70);weekHead();
   // The teacher's day status for each day ("·" = present).
   need(16);text('This day',M+5,y+11,7.5,false,C.muted);w.days.forEach((d,i)=>{const s=w.statuses[d];text(s?shortLabel(s):'·',xs[1]+i*dayW+5,y+11,7.5,!!s,s?C.same:C.muted);});y+=15;doc.setDrawColor(...C.line);doc.line(M,y,W-M,y);
   if(!w.groups.length){need(18);text('No lesson plans this week.',M+5,y+12,8.5,false,C.muted);y+=18;doc.line(M,y,W-M,y);continue;}
   for(const g of w.groups){
    // Cell lines for each day: "P2 · ✓ ahead", the topic (up to 3 lines), the review state.
    const cells=w.days.map(d=>g.lessons.filter(x=>x.day===d).flatMap((x,k)=>{const sub=x.periodType==='substitute',head=[x.period?periodName(x.period,{short:true}):'',x.periodType==='remedial'?'Remedial':'',sub?'Substitute':timingText(x)].filter(Boolean).join(' · ');
     const hc=sub?C.sub:x.timing==='late'?C.late:x.timing==='same'?C.same:C.ahead;
     return [...(k?[{t:'',gap:true}]:[]),...wrap(head,dayW-10,7.5,true).map(t=>({t,b:true,c:hc})),...wrap(x.topic||'—',dayW-10,7.5,false).slice(0,3).map(t=>({t,c:C.ink})),...(reviews?[{t:reviewText(x),c:sub?C.sub:x.reviewed?C.reviewed:C.awaiting}]:[])];}));
    const cls=wrap(g.subject+' · '+classOf(g),firstCol-10,8,true),n=submissionCounts(g.lessons);
    const h=Math.max(cls.length*10,...cells.map(c=>c.reduce((s,l)=>s+(l.gap?4:9.5),0)),20)+10;
    if(need(h)){weekHead();}
    cls.forEach((l,i)=>text(l,M+5,y+12+i*10,8,true));
    cells.forEach((c,i)=>{let yy=y+12;if(!c.length)text('·',xs[1]+i*dayW+5,yy,8,false,C.muted);c.forEach(l=>{if(l.gap){yy+=4;return;}text(l.t,xs[1]+i*dayW+5,yy,l.b?7.5:7.5,!!l.b,l.c);yy+=9.5;});});
    const sx=xs[w.days.length+1];text(n.lessons?n.ahead+' of '+n.lessons+' ahead':'',sx+5,y+12,7.5);let sy=y+22;if(reviews){text(n.lessons?n.reviewed+' of '+n.lessons+' reviewed':'',sx+5,sy,7.5);sy+=10;}if(n.substitutes)text(n.substitutes+' substitute',sx+5,sy,7.5,false,C.sub);
    if(reviews)text(n.lessons?(g.weeklyReviewed?'Done':'Awaiting'):'—',sx+lastCols[0]+5,y+12,8,true,g.weeklyReviewed?C.reviewed:C.awaiting);
    y+=h;doc.setDrawColor(...C.line);doc.line(M,y,W-M,y);
   }
   y+=10;
  }
 }
 // Footer on every page: legend, date made, page numbers.
 const pages=doc.getNumberOfPages(),made=generatedAt.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
 for(let i=1;i<=pages;i++){doc.setPage(i);text(legend,M,H-14,6.8,false,C.muted);const r='Made '+made+' · Page '+i+' of '+pages;text(r,W-M-width(r,6.8,false),H-14,6.8,false,C.muted);}
 return doc;
}
