// Weekly principal report as a PDF (owner decision, 6 December 2026): the same report as the principal's app, drawn
// the same way: number tiles, the timing and rating bars, the points, the teacher table with small bars, and the
// teachers to support and focus boxes. Two A4 pages or more. Used in the browser (Download PDF, Share on WhatsApp).
import {jsPDF} from 'jspdf';
import {regularFont,boldFont} from './report-fonts.js';
import {weekLabel} from './lesson-reviews.js';
import {percent} from './principal-report.js';
import {REPORT_COLORS as C,kpis,timingParts,ratingParts,reviewCount} from './principal-report-view-model.js';

const W=210,H=297,M=16,IW=W-2*M,FOOT=H-14;
export function createPrincipalReportPdf(report){
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
 doc.addFileToVFS('Report-Regular.ttf',regularFont);doc.addFont('Report-Regular.ttf','Report','normal');
 doc.addFileToVFS('Report-Bold.ttf',boldFont);doc.addFont('Report-Bold.ttf','Report','bold');
 const font=(size,bold=false,color=C.ink)=>{doc.setFont('Report',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color);};
 const lines=(text,width,size,bold)=>{font(size,bold);return doc.splitTextToSize(String(text||''),width);};
 const lh=size=>size*.41; // jsPDF's own line height for wrapped text (1.15 × the font size)
 let y=0;
 function header(){
  doc.setFillColor(C.green);doc.rect(0,0,W,5,'F');
  font(18,true);doc.text('Weekly report',M,19);
  font(13,true);doc.text(lines(report.school,IW-58,13,true)[0],M,26.5);
  font(9,false,C.muted);doc.text(weekLabel(report.weekStart,report.weekEnd),W-M,19,{align:'right'});doc.text('School Success',W-M,24.5,{align:'right'});
  doc.setDrawColor(C.green);doc.setLineWidth(.8);doc.line(M,30.5,W-M,30.5);doc.setLineWidth(.2);
  y=37;
 }
 const page=()=>{doc.addPage();header();};
 const need=h=>{if(y+h>FOOT-6)page();};
 const heading=(text,color=C.ink)=>{need(12);font(11,true,color);doc.text(text,M,y);y+=5.5;};
 // A bar of parts [{n,color}] across the full width.
 function bar(parts,height=4){
  const total=parts.reduce((s,p)=>s+p.n,0);let x=M;
  doc.setFillColor(C.line);doc.roundedRect(M,y,IW,height,1.5,1.5,'F');
  if(total)for(const p of parts){if(!p.n)continue;const w=IW*p.n/total;doc.setFillColor(p.color);doc.rect(x,y,w,height,'F');x+=w;}
  y+=height+2.5;
 }
 function legend(items){
  y+=1.5;let x=M;font(8,false,C.muted);
  for(const it of items){const w=doc.getTextWidth(it.label)+8;if(x+w>W-M){x=M;y+=4.5;}doc.setFillColor(it.color);doc.rect(x,y-2.4,2.6,2.6,'F');doc.text(it.label,x+3.6,y);x+=w;}
  y+=6.5;
 }
 function points(list,color){
  for(const t of list){const ls=lines(t,IW-6,9.5);need(ls.length*lh(9.5)+1);font(9.5);doc.setFillColor(color);doc.circle(M+1.3,y-1.2,.8,'F');doc.text(ls,M+5,y);y+=ls.length*lh(9.5)+2.2;}
  y+=2;
 }
 function box(fill,draw){
  const h=draw(false);need(h+3);doc.setFillColor(fill);doc.roundedRect(M,y,IW,h,2,2,'F');draw(true);y+=h+3;
 }

 header();
 font(8.5,false,C.muted);doc.text(`Prepared by ${report.by?.name||'School Success'}, School Success`,M,y);y+=6;
 // Number tiles
 const tiles=kpis(report.numbers.totals),gap=3,tw=(IW-gap*(tiles.length-1))/tiles.length,th=19;
 tiles.forEach((k,i)=>{const x=M+i*(tw+gap);doc.setFillColor(C.mint);doc.roundedRect(x,y,tw,th,2,2,'F');font(14,true);doc.text(k.value,x+3,y+7.5);font(7.5,false,C.muted);doc.text(doc.splitTextToSize(k.label,tw-6).slice(0,2),x+3,y+12.5);});
 y+=th+8;
 heading('Plans submitted on time');
 const timing=timingParts(report.numbers.totals);bar(timing);legend(timing.map(p=>({color:p.color,label:p.label+' '+p.n})));
 heading(`Ratings in this week's ${reviewCount(report.numbers.totals)} weekly reviews`);
 for(const r of ratingParts(report.numbers.totals)){y+=1.5;font(9,true);doc.text(r.name,M,y);const nw=doc.getTextWidth(r.name+'  ');font(8.5,false,C.muted);doc.text(r.summary,M+nw,y);y+=2.4;bar(r.parts);}
 legend(ratingParts(report.numbers.totals)[1].parts.map(p=>({color:p.color,label:p.label})));
 if(report.words.good.length){heading('What went well');points(report.words.good,C.green);}
 if(report.words.attention.length){heading('Needs attention',C.amber);points(report.words.attention,C.amber);}

 // Page 2: the teacher table, teachers to support and the focus.
 page();
 heading('Teachers this week');
 const cols=[['Teacher',46],['Lessons',15],['Planned ahead',27],['Reflection',27],['Evidence',27],['Planning',18],['Execution',18]];
 const head=()=>{font(8,true,C.muted);let x=M;for(const [l,w] of cols){doc.text(l,x+1,y);x+=w;}y+=2;doc.setDrawColor(C.line);doc.line(M,y,W-M,y);y+=5;};
 head();
 const mini=(x,v)=>{doc.setFillColor(C.line);doc.roundedRect(x+1,y-2.3,12,1.8,.9,.9,'F');doc.setFillColor(v<40?C.amber:C.green);if(v)doc.roundedRect(x+1,y-2.3,12*v/100,1.8,.9,.9,'F');font(8.5);doc.text(v+'%',x+15,y);};
 const chip=(x,level)=>{if(!level){font(9,false,C.muted);doc.text('–',x+4,y);return;}const fill={A:C.mint,B:C.chipB,C:C.amberbg}[level],ink={A:C.green,B:C.ink,C:C.amber}[level];doc.setFillColor(fill);doc.roundedRect(x+1,y-3.6,7,5,1.2,1.2,'F');font(8.5,true,ink);doc.text(level,x+4.5,y,{align:'center'});};
 for(const t of report.numbers.teachers){
  const name=lines(t.teacher,cols[0][1]-2,9);need(name.length*lh(9)+4);if(y<45)head();
  let x=M;font(9);doc.text(name,x+1,y);x+=cols[0][1];
  if(!t.lessons){font(8.5,false,C.muted);doc.text('No lesson plans this week',x+1,y);}
  else{font(9);doc.text(String(t.lessons),x+1,y);x+=cols[1][1];
   for(const [k,i] of [['ahead',2],['reflections',3],['evidence',4]]){mini(x,percent(t[k],t.lessons));x+=cols[i][1];}
   chip(x,t.planning);x+=cols[5][1];chip(x,t.execution);}
  y+=Math.max(name.length*lh(9),4)+1.5;doc.setDrawColor(C.line);doc.line(M,y-3.2,W-M,y-3.2);
 }
 font(8,false,C.muted);need(6);doc.text('Ratings from this week’s weekly reviews. "–" means no rating this week.',M,y);y+=8;
 if(report.words.support.length){
  heading('Teachers to support this week',C.amber);
  for(const s of report.words.support){
   const ls=lines(s.note,IW-8,9.5),top=s.teacher?lh(9.5)+.5:0;
   box(C.amberbg,draw=>{const h=top+ls.length*lh(9.5)+4.5;if(draw){if(s.teacher){font(9.5,true);doc.text(s.teacher,M+4,y+5.2);}font(9.5);doc.text(ls,M+4,y+5.2+top);}return h;});
  }
  y+=2;
 }
 const focus=lines(report.words.focus,IW-8,10);
 box(C.mint,draw=>{const h=lh(10)+.5+focus.length*lh(10)+5;if(draw){font(10,true);doc.text('Focus for next week',M+4,y+6);font(10);doc.text(focus,M+4,y+6+lh(10)+.5);}return h;});

 const total=doc.getNumberOfPages();
 for(let i=1;i<=total;i++){
  doc.setPage(i);doc.setDrawColor(C.line);doc.line(M,FOOT,W-M,FOOT);font(7.5,false,C.muted);
  doc.text(`Prepared by ${report.by?.name||'School Success'}, School Success · Confidential: for the school's leadership`,M,FOOT+5);
  doc.text(`${i} / ${total}`,W-M,FOOT+5,{align:'right'});
 }
 doc.setProperties({title:`Weekly report · ${report.school}`,subject:weekLabel(report.weekStart,report.weekEnd),creator:'School Success'});
 return doc;
}
