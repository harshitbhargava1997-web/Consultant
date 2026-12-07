// Classroom visit PDF (owner decision, 7 December 2026): one visit, or every visit in a list (a teacher's or a
// school's, for the chosen dates), each starting on a new page. Downloaded by the team, school leaders and the
// teacher. Used in the browser.
import {jsPDF} from 'jspdf';
import {regularFont,boldFont} from './report-fonts.js';
import {rubricConfig} from './rubrics.js';
import {RUBRIC,classLabel} from './classroom-visits.js';

const W=210,H=297,M=16,FOOT=H-12;
const C={ink:'#20322e',muted:'#66756f',green:'#2b6d55',line:'#dfe7e1',band:'#eef4ef',grade:{A:['#dff0e6','#2b6d55'],B:['#fff3d6','#8a5a00'],C:['#fbe9e4','#b4442a']}};
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const pdfDate=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?Number(m[3])+' '+MONTHS[Number(m[2])-1]+' '+m[1]:'';};
const SECTIONS=[['flow','Flow of class'],['highPoints','High points'],['recommendations','Recommendations'],['overall','Overall feedback']];
export function createVisitPdf({visits,title='Classroom observation',subtitle=''}){
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
 doc.addFileToVFS('Report-Regular.ttf',regularFont);doc.addFont('Report-Regular.ttf','Report','normal');
 doc.addFileToVFS('Report-Bold.ttf',boldFont);doc.addFont('Report-Bold.ttf','Report','bold');
 const font=(size,bold=false,color=C.ink)=>{doc.setFont('Report',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color);};
 const fit=(text,width)=>{text=String(text||'');if(doc.getTextWidth(text)<=width)return text;let t=text;while(t.length>4&&doc.getTextWidth(t+'…')>width)t=t.slice(0,-1);return t.replace(/[\s,.;:–-]+$/,'')+'…';};
 let y=0,current=null;
 const head=(v,cont)=>{doc.setFillColor(C.green);doc.rect(0,0,W,5,'F');font(16,true);doc.text(cont?'Classroom observation (continued)':'Classroom observation',M,17);
  font(10.5,true);doc.text(fit(v.school,W-2*M-50),M,24);font(9,false,C.muted);doc.text(pdfDate(v.content.date),W-M,17,{align:'right'});
  doc.setDrawColor(C.green);doc.setLineWidth(.6);doc.line(M,28,W-M,28);doc.setLineWidth(.2);y=35;};
 const need=h=>{if(y+h>FOOT-4){doc.addPage();head(current,true);}};
 const para=(text,size=9.5,color=C.ink,width=W-2*M)=>{font(size,false,color);for(const line of doc.splitTextToSize(String(text),width)){need(4.6);doc.text(line,M,y);y+=4.6;}};
 visits.forEach((v,i)=>{
  current=v;if(i>0)doc.addPage();head(v,false);
  const c=v.content;
  // Who, what and when.
  const info=[['Teacher',v.teacher],['Class and subject',classLabel(c)||'—'],['Topic',c.topic||'—'],['Observed by',v.observer.name+' · '+v.observer.role],
   ['Status',v.status==='shared'?'Shared with the teacher '+pdfDate(v.sharedAt)+(v.version>1?' · version '+v.version+', edited '+pdfDate(v.editedAt):''):'Draft · not shared with the teacher'],
   ['Teacher noted',v.status!=='shared'?'—':v.notedAt?pdfDate(v.notedAt)+(v.version>1?' (version '+v.version+')':''):v.notedBefore?'Not yet (noted an earlier version)':'Not yet']];
  doc.setFillColor(C.band);doc.roundedRect(M,y-4,W-2*M,info.length*6+3,2,2,'F');
  for(const [k,val] of info){font(8.5,false,C.muted);doc.text(k,M+3,y);font(9.5,k==='Teacher');doc.text(fit(val,W-2*M-46),M+42,y);y+=6;}
  y+=6;
  for(const [key,label] of SECTIONS){
   if(!c[key])continue;need(14);font(11,true,C.green);doc.text(label,M,y);y+=5.5;para(c[key]);y+=3.5;
  }
  // Rubric: the observed items with their rating and what it means.
  const rated=RUBRIC.filter(k=>c.rubrics?.[k]);
  if(rated.length){
   need(16);font(11,true,C.green);doc.text('Classroom rubric',M,y);font(8,false,C.muted);doc.text('A: strong practice · B: developing · C: needs support',W-M,y,{align:'right'});y+=6;
   for(const k of rated){
    const g=c.rubrics[k];font(8.5);const desc=doc.splitTextToSize(rubricConfig[k][g],W-2*M-66);const h=Math.max(6.5,desc.length*3.7+2.6);need(h+1);
    font(9,true);doc.text(doc.splitTextToSize(k,50).slice(0,2),M,y);
    const [bg,ink]=C.grade[g];doc.setFillColor(bg);doc.roundedRect(M+52,y-3.6,8,5,1.2,1.2,'F');font(9,true,ink);doc.text(g,M+56,y,{align:'center'});
    font(8.5,false,C.muted);doc.text(desc,M+64,y);y+=h;doc.setDrawColor(C.line);doc.line(M,y-2.6,W-M,y-2.6);
   }
   if(rated.length<RUBRIC.length){font(8,false,C.muted);need(5);doc.text('Not observed in this visit: '+(RUBRIC.length-rated.length)+' of '+RUBRIC.length+' rubric items.',M,y);y+=5;}
   y+=3;
  }
  if(c.steps?.length){
   need(14);font(11,true,C.green);doc.text('Agreed next steps',M,y);y+=6;
   c.steps.forEach((s,j)=>{font(9.5);const lines=doc.splitTextToSize(s.text,W-2*M-40);need(lines.length*4.6+2);font(9.5,true);doc.text((j+1)+'.',M,y);font(9.5);doc.text(lines,M+6,y);if(s.due){font(8.5,false,C.muted);doc.text('By '+pdfDate(s.due),W-M,y,{align:'right'});}y+=lines.length*4.6+2;});
  }
 });
 const total=doc.getNumberOfPages();
 for(let p=1;p<=total;p++){doc.setPage(p);doc.setDrawColor(C.line);doc.line(M,FOOT,W-M,FOOT);font(7.5,false,C.muted);doc.text(fit(title+(subtitle?' · '+subtitle:''),150),M,FOOT+4.5);doc.text(p+' / '+total,W-M,FOOT+4.5,{align:'right'});}
 doc.setProperties({title:title+(subtitle?' · '+subtitle:''),creator:'School Success'});
 return doc;
}
// "Classroom observation - Asha Verma - 7 Dec 2026.pdf", or "Classroom observations - <school> - 1 Dec to 31 Dec 2026.pdf".
const safe=s=>String(s||'').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
export function visitPdfName(visits,{school,from,to}={}){
 if(visits.length===1)return 'Classroom observation - '+safe(visits[0].teacher)+' - '+pdfDate(visits[0].content.date)+'.pdf';
 const teachers=[...new Set(visits.map(v=>v.teacher))];
 return 'Classroom observations - '+safe(teachers.length===1?teachers[0]:school||'schools')+(from&&to?' - '+pdfDate(from).replace(/ \d{4}$/,'')+' to '+pdfDate(to):'')+'.pdf';
}
