// Academic planner as a printable PDF (owner decision, 7 December 2026): the school's session month by month, for
// the staff room or to send with the WhatsApp message. Whole school or one NEP stage. Used in the browser.
import {jsPDF} from 'jspdf';
import {regularFont,boldFont} from './report-fonts.js';
import {KINDS,STAGES,sorted,inStage,forWho,sessionName,shortDate} from './academic-planner.js';

const W=210,H=297,M=14,FOOT=H-12;
const C={ink:'#20322e',muted:'#66756f',green:'#2b6d55',line:'#dfe7e1',band:'#e8f1ea',
 kinds:{holiday:['#fbe9e4','#b4442a'],exam:['#fff3d6','#9a6400'],activity:['#dff0e6','#2b6d55'],event:['#e6effa','#2f6fb0'],working:['#eceff1','#455a64']}};
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const weekday=d=>WD[new Date(d+'T00:00:00Z').getUTCDay()];
export function createPlannerPdf({school,session,items,stage='all',version,publishedAt}){
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
 doc.addFileToVFS('Report-Regular.ttf',regularFont);doc.addFont('Report-Regular.ttf','Report','normal');
 doc.addFileToVFS('Report-Bold.ttf',boldFont);doc.addFont('Report-Bold.ttf','Report','bold');
 const font=(size,bold=false,color=C.ink)=>{doc.setFont('Report',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color);};
 // A long school name is shortened with an ellipsis rather than cut at a comma.
 const fit=(text,width)=>{if(doc.getTextWidth(text)<=width)return text;let t=text;while(t.length>4&&doc.getTextWidth(t+'…')>width)t=t.slice(0,-1);return t.replace(/[\s,.;:–-]+$/,'')+'…';};
 const scope=stage==='all'?'Whole school':STAGES[stage].name+' stage ('+STAGES[stage].span+')';
 let y=0;
 const header=()=>{doc.setFillColor(C.green);doc.rect(0,0,W,5,'F');font(17,true);doc.text('Academic planner '+sessionName(session),M,17);
  font(11,true);doc.text(fit(school,W-2*M-60),M,24);font(8.5,false,C.muted);doc.text(scope,W-M,17,{align:'right'});doc.text(shortDate(session.start)+' '+session.start.slice(0,4)+' – '+shortDate(session.end)+' '+session.end.slice(0,4),W-M,22,{align:'right'});
  doc.setDrawColor(C.green);doc.setLineWidth(.6);doc.line(M,28,W-M,28);doc.setLineWidth(.2);y=35;};
 const need=h=>{if(y+h>FOOT-4){doc.addPage();header();}};
 header();
 // Key
 let x=M;font(7.5,false,C.muted);for(const k of ['activity','exam','holiday','event','working']){doc.setFillColor(C.kinds[k][1]);doc.roundedRect(x,y-2.4,2.8,2.8,.6,.6,'F');doc.text(KINDS[k][0],x+4,y);x+=doc.getTextWidth(KINDS[k][0])+10;}
 doc.text('Tentative exam dates may change.',W-M,y,{align:'right'});y+=6;
 const list=sorted(items.filter(i=>inStage(i,stage))),cols=[[22,'Date'],[0,'What'],[34,'For'],[36,'Type']];
 const wWhat=W-2*M-cols[0][0]-cols[2][0]-cols[3][0];
 const byMonth=new Map();for(const i of list){const m=i.from.slice(0,7);if(!byMonth.has(m))byMonth.set(m,[]);byMonth.get(m).push(i);}
 // Every month of the session, so an empty month is visible as empty.
 for(let d=session.start.slice(0,7);d<=session.end.slice(0,7);){
  const rows=byMonth.get(d)||[];need(14);
  doc.setFillColor(C.band);doc.rect(M,y-4.5,W-2*M,6.5,'F');font(10,true,C.green);doc.text(MONTHS[Number(d.slice(5))-1]+' '+d.slice(0,4),M+2,y);font(8,false,C.muted);doc.text(rows.length?rows.length+(rows.length===1?' entry':' entries'):'Nothing planned',W-M-2,y,{align:'right'});y+=6.5;
  for(const i of rows){
   font(9,true);const what=doc.splitTextToSize(i.name+(i.tentative?' (tentative)':''),wWhat-4);font(8);const note=i.note?doc.splitTextToSize(i.note,wWhat-4):[];
   const h=Math.max(what.length*3.9+note.length*3.5,i.from===i.to?7:7.4)+2.8;need(h+1);
   const [bg,ink]=C.kinds[i.kind];doc.setFillColor(ink);doc.rect(M,y-3.2,1.1,h-1,'F');
   font(8.5,true);doc.text(i.from===i.to?shortDate(i.from):shortDate(i.from)+' –',M+2.5,y);font(7.5,false,C.muted);doc.text(i.from===i.to?weekday(i.from):shortDate(i.to),M+2.5,y+3.4);
   let cx=M+cols[0][0];font(9,true);doc.text(what,cx,y);if(note.length){font(8,false,C.muted);doc.text(note,cx,y+what.length*3.9);}
   cx+=wWhat;font(8);doc.text(doc.splitTextToSize(forWho(i),cols[2][0]-3).slice(0,2),cx,y);
   cx+=cols[2][0];doc.setFillColor(bg);const label=i.kind==='working'?'Working day':i.type;font(7,true,ink);const lines=doc.splitTextToSize(label,cols[3][0]-3).slice(0,2),tw=Math.min(Math.max(...lines.map(l=>doc.getTextWidth(l)))+3,cols[3][0]);doc.roundedRect(cx,y-3,tw,1.2+lines.length*3,1,1,'F');doc.text(lines,cx+1.5,y);
   y+=h;doc.setDrawColor(C.line);doc.line(M,y-2.2,W-M,y-2.2);
  }
  y+=3;const [yy,mm]=d.split('-').map(Number);d=mm===12?(yy+1)+'-01':yy+'-'+String(mm+1).padStart(2,'0');
 }
 const total=doc.getNumberOfPages(),stamp=version?'Version '+version+(publishedAt?' · published '+shortDate(publishedAt.slice(0,10))+' '+publishedAt.slice(0,4):''):'Draft';
 for(let p=1;p<=total;p++){doc.setPage(p);doc.setDrawColor(C.line);doc.line(M,FOOT,W-M,FOOT);font(7.5,false,C.muted);doc.text(fit('Academic planner '+sessionName(session)+' · '+stamp+' · '+school,160),M,FOOT+4.5);doc.text(p+' / '+total,W-M,FOOT+4.5,{align:'right'});}
 doc.setProperties({title:'Academic planner '+sessionName(session)+' · '+school,subject:scope,creator:'School Success'});
 return doc;
}
