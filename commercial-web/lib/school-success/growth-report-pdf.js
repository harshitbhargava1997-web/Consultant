// School Growth 360° monthly report as a PDF (stage 2, 8 December 2026), drawn in the browser like the weekly principal
// report: number tiles, then tables. Counts only, from growth-report.js; no names. Returns {blob,name,doc}.
import {jsPDF} from 'jspdf';
import {regularFont,boldFont} from './report-fonts.js';
import {REPORT_COLORS as C} from './principal-report-view-model.js';
import {EXIT_REASONS} from './growth.js';

const W=210,H=297,M=16,IW=W-2*M,FOOT=H-14;
const inr=n=>n==null?'–':'Rs '+Number(n).toLocaleString('en-IN');
export function growthReportFileName(r){return `Growth 360 report - ${r.school} - ${r.label}.pdf`.replace(/[\\/:*?"<>|]+/g,' ');}
export function createGrowthReportPdf(r){
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
 doc.addFileToVFS('Report-Regular.ttf',regularFont);doc.addFont('Report-Regular.ttf','Report','normal');
 doc.addFileToVFS('Report-Bold.ttf',boldFont);doc.addFont('Report-Bold.ttf','Report','bold');
 const font=(size,bold=false,color=C.ink)=>{doc.setFont('Report',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color);};
 let y=0;
 function header(){
  doc.setFillColor(C.green);doc.rect(0,0,W,5,'F');
  font(18,true);doc.text('School Growth 360°',M,19);
  font(13,true);doc.text(doc.splitTextToSize(r.school,IW-58)[0],M,26.5);
  font(9,false,C.muted);doc.text(r.label,W-M,19,{align:'right'});doc.text(r.season?'Season '+r.season.label:'School Success',W-M,24.5,{align:'right'});
  doc.setDrawColor(C.green);doc.setLineWidth(.8);doc.line(M,30.5,W-M,30.5);doc.setLineWidth(.2);
  y=38;
 }
 const need=h=>{if(y+h>FOOT-6){doc.addPage();header();}};
 const heading=t=>{need(14);font(11,true);doc.text(t,M,y);y+=6;};
 function tiles(list){
  const gap=3,tw=(IW-gap*(list.length-1))/list.length,th=19;need(th+4);
  list.forEach((k,i)=>{const x=M+i*(tw+gap);doc.setFillColor(C.mint);doc.roundedRect(x,y,tw,th,2,2,'F');font(14,true);doc.text(String(k[0]),x+3,y+7.5);font(7.5,false,C.muted);doc.text(doc.splitTextToSize(k[1],tw-6).slice(0,2),x+3,y+12.5);});
  y+=th+7;
 }
 // A simple table: the first column takes the spare width.
 function table(head,rows,widths){
  const first=IW-widths.reduce((a,b)=>a+b,0),cols=[first,...widths];
  const draw=(cells,bold)=>{
   const wrapped=cells.map((c,i)=>doc.splitTextToSize(String(c??'–'),cols[i]-3));const h=Math.max(...wrapped.map(w=>w.length))*3.9+2.6;need(h);
   let x=M;font(8.8,bold,bold?C.muted:C.ink);wrapped.forEach((w,i)=>{doc.text(w,i?x+cols[i]-2:x,y+3.6,i?{align:'right'}:undefined);x+=cols[i];});
   y+=h;doc.setDrawColor(C.line);doc.line(M,y-1,W-M,y-1);
  };
  draw(head,true);rows.forEach(row=>draw(row,false));y+=5;
 }
 const note=t=>{const ls=doc.splitTextToSize(t,IW);need(ls.length*4+2);font(8.8,false,C.muted);doc.text(ls,M,y);y+=ls.length*4+3;};

 header();
 tiles([[r.enquiries.month,`enquiries (${r.enquiries.season} this season)`],[r.enquiries.visits,'school visits'],[r.enquiries.admitted,`admitted (${r.enquiries.admittedSeason} this season)`],
  [r.response.contacted?r.response.withinTarget+'/'+r.response.contacted:'–',`called within ${r.response.targetHours} hours`]]);
 if(r.response.medianHours!=null||r.response.notYet)note([r.response.medianHours!=null?`First call usually ${r.response.medianHours} hours after the enquiry.`:'',r.response.notYet?`${r.response.notYet} of this month's enquiries not called yet.`:''].filter(Boolean).join(' '));
 heading('Where enquiries came from');
 const src=Object.entries(r.enquiries.sources).sort((a,b)=>b[1]-a[1]);
 if(src.length)table(['Source','Enquiries'],src,[28]);else note('No enquiries this month.');
 if(r.campaigns.length){heading('Campaigns this month');table(['Campaign','Enquiries','Joined (season)','Spend','Per enquiry'],r.campaigns.map(c=>[c.name+' · '+c.playbook,c.enquiries,c.admittedSeason,c.spend?inr(c.spend):'–',inr(c.costPerEnquiry)]),[24,28,24,26]);}
 if(r.spend.month)note(`Spend recorded this month ${inr(r.spend.month)} · per enquiry (all enquiries) ${inr(r.spend.costPerEnquiry)} · per admission ${inr(r.spend.costPerAdmission)}.`);
 if(r.seats.length){heading(`Seats: ${r.seatTotals.admitted} of ${r.seatTotals.target} filled`);table(['Class','Target','Admitted','Open'],r.seats.map(s=>[s.grade,s.target,s.admitted,s.open]),[22,26,22]);}
 const lost=Object.entries(r.enquiries.lostReasons).sort((a,b)=>b[1]-a[1]);
 if(lost.length){heading('Why families were lost');table(['Reason','Families'],lost,[28]);}
 if(r.renewals?.total){
  heading('Renewals');
  tiles([[`${r.renewals.byStatus.confirmed}/${r.renewals.total}`,`confirmed${r.renewals.confirmedPct!=null?' ('+r.renewals.confirmedPct+'%)':''}${r.renewals.targetPct!=null?', target '+r.renewals.targetPct+'%':''}`],[r.renewals.byStatus.undecided,'undecided'],[r.renewals.byStatus.leaving,'leaving'],[r.renewals.meetings,'meetings held']]);
  const ex=Object.entries(r.renewals.exits);if(ex.length)note('Leaving because: '+ex.map(([k,n])=>(EXIT_REASONS[k]||k)+' '+n).join(' · '));
 }
 if(r.referral.referrers){heading('Referrals');tiles([[r.referral.referrers,'referring families'],[r.referral.enquiriesMonth,'enquiries this month'],[r.referral.admittedSeason,'joined this season']]);}
 heading('Google reviews');
 note(r.review?`${r.review.count} reviews${r.review.rating!=null?', rating '+r.review.rating:''} (recorded ${r.review.recordedOn})${r.review.added!=null?`, ${r.review.added>=0?'+':''}${r.review.added} since ${r.review.since}`:''}.`:'No review count recorded yet.');
 note('Counts only. Numbers come from what the school recorded in School Growth 360°; anything not recorded shows "–".');

 const total=doc.getNumberOfPages();
 for(let i=1;i<=total;i++){
  doc.setPage(i);doc.setDrawColor(C.line);doc.line(M,FOOT,W-M,FOOT);font(7.5,false,C.muted);
  doc.text(`School Growth 360° · ${r.school} · ${r.label} · Confidential: for the school's leadership`,M,FOOT+5);
  doc.text(`${i} / ${total}`,W-M,FOOT+5,{align:'right'});
 }
 doc.setProperties({title:`School Growth 360° · ${r.school} · ${r.label}`,creator:'School Success'});
 return {doc,blob:doc.output('blob'),name:growthReportFileName(r)};
}
