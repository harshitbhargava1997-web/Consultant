// School Growth 360° → Promote → Print (phase 3, 9 December 2026). Printable admissions material with the campaign's
// own form link as a QR code, so the school sees which poster or flyer brought each family. Drawn in the browser with
// jsPDF (as every School Success PDF); the QR code is made by the `qrcode` package (owner approved, 9 December 2026).
//
// Content comes only from the school's facts card, the chosen campaign and season, and the few lines the user types
// (headline, sub-line, points, call to action). Nothing is invented: an empty fact is left out, never filled in.
// No family's or student's details are ever used. English only for now: the PDF font has no Devanagari.
import {jsPDF} from 'jspdf';
import QRCode from 'qrcode';
import {regularFont,boldFont} from './report-fonts.js';
import {THEMES,TEMPLATES,printFileName} from './growth-print.js';
export * from './growth-print.js';

async function qrImage(url){return QRCode.toDataURL(url,{errorCorrectionLevel:'M',margin:0,width:720,color:{dark:'#000000',light:'#ffffff'}});}

// One layout for the A4 poster and the A5 flyer: drawn at (x,y) in a w × h box; s scales every size from A4.
function sheet(doc,{x,y,w,h},c,t,qr){
 const s=w/210,pt=n=>n*s,font=(size,bold=false,color='#20322e')=>{doc.setFont('Print',bold?'bold':'normal');doc.setFontSize(size*s);doc.setTextColor(color);};
 const M=pt(16),IW=w-2*M;
 // Top band: school name, headline, sub-line. The band is as tall as its text.
 const nameL=(()=>{font(12,true);return doc.splitTextToSize(c.name.toUpperCase(),IW-pt(10)).slice(0,2);})();
 const headL=(()=>{font(38,true);return doc.splitTextToSize(c.headline,IW).slice(0,3);})();
 const subL=(()=>{font(14);return c.subline?doc.splitTextToSize(c.subline,IW).slice(0,2):[];})();
 const lh=size=>pt(size*.3528*1.12);
 let band=pt(27)+(nameL.length-1)*lh(12)+(c.tagline?pt(6.5):0)+pt(17)+(headL.length-1)*lh(38)+(subL.length?pt(10)+(subL.length-1)*lh(14):0)+pt(16);
 band=Math.max(band,pt(84));
 doc.setFillColor(t.main);doc.rect(x,y,w,band,'F');
 doc.setFillColor(t.dark);doc.circle(x+w-pt(18),y+pt(8),pt(46),'F');
 doc.setFillColor(t.accent);doc.rect(x+M,y+pt(16),pt(14),pt(2.2),'F');
 font(12,true,'#ffffff');doc.text(nameL,x+M,y+pt(27),{charSpace:.4*s});
 let ty=y+pt(27)+(nameL.length-1)*lh(12);
 if(c.tagline){font(10,false,t.soft);ty+=pt(6.5);doc.text(doc.splitTextToSize(c.tagline,IW)[0],x+M,ty);}
 font(38,true,'#ffffff');ty+=pt(17);doc.text(headL,x+M,ty,{lineHeightFactor:1.12});ty+=(headL.length-1)*lh(38);
 if(subL.length){font(14,false,'#ffffff');ty+=pt(10);doc.text(subL,x+M,ty,{lineHeightFactor:1.12});}
 // Middle: points on the left, QR card on the right, centred between the two bands.
 const qrW=pt(80),cardH=qrW+pt(7),qrX=x+w-M-qrW,colW=qrX-x-M-pt(8),bottomH=pt(62);
font(15,true);
 const pts=c.points.map(p=>doc.splitTextToSize(p,colW-pt(11)).slice(0,2));
 const ptsH=pts.reduce((n,l)=>n+pt(7.6)*l.length+pt(8),0);
 const region=h-band-bottomH,blockH=Math.max(cardH,ptsH);
 const top=y+band+Math.max(pt(10),(region-blockH)/2);
 let py=top+Math.max(pt(8),(cardH-ptsH)/2+pt(5));
 for(const l of pts){
  doc.setFillColor(t.accent);doc.circle(x+M+pt(3.6),py-pt(1.9),pt(3.6),'F');
  doc.setDrawColor('#ffffff');doc.setLineWidth(pt(.7));doc.line(x+M+pt(2),py-pt(1.9),x+M+pt(3.2),py-pt(.6));doc.line(x+M+pt(3.2),py-pt(.6),x+M+pt(5.4),py-pt(3.3));
  font(15,true);doc.text(l,x+M+pt(11),py,{lineHeightFactor:1.15});py+=pt(7.6)*l.length+pt(8);
 }
 if(!pts.length){font(13,false,'#5b6b66');doc.text(doc.splitTextToSize('Visit the school, meet the teachers and see how children learn.',colW).slice(0,3),x+M,top+cardH/2-pt(4));}
 doc.setFillColor('#ffffff');doc.setDrawColor(t.main);doc.setLineWidth(pt(.8));doc.roundedRect(qrX,top,qrW,cardH,pt(4),pt(4),'FD');
 doc.addImage(qr,'PNG',qrX+pt(8),top+pt(6),qrW-pt(16),qrW-pt(16));
 font(12,true,t.main);doc.text(doc.splitTextToSize(c.cta||'Scan to enquire',qrW-pt(6))[0],qrX+qrW/2,top+qrW-pt(1),{align:'center'});
 // Bottom band: how to reach the school.
 const bottom=y+h-pt(62);
 doc.setFillColor(t.soft);doc.rect(x,bottom,w,pt(62),'F');
 doc.setFillColor(t.main);doc.rect(x,bottom,w,pt(1.6),'F');
 font(9,true,'#7c8984');doc.text('ADMISSIONS',x+M,bottom+pt(12),{charSpace:.6*s});
 font(24,true,t.dark);doc.text(c.contact.phone,x+M,bottom+pt(23));
 let cy=bottom+pt(31);font(11,false);
 if(c.contact.whatsapp&&c.contact.whatsapp!==c.contact.phone){doc.text('WhatsApp '+c.contact.whatsapp,x+M,cy);cy+=pt(6);}
 if(c.contact.address){const a=doc.splitTextToSize(c.contact.address,IW).slice(0,2);doc.text(a,x+M,cy);cy+=pt(5.6)*a.length;}
 font(10,false,'#5b6b66');
 const last=[c.contact.hours&&'Office: '+c.contact.hours,c.contact.website].filter(Boolean).join('   ·   ');
 if(last)doc.text(doc.splitTextToSize(last,IW)[0],x+M,Math.min(cy+pt(1),y+h-pt(7)));
}

function card(doc,{x,y,w,h},c,t,qr){
 doc.setDrawColor('#9aa5a1');doc.setLineWidth(.2);doc.setLineDashPattern([1.5,1.5],0);doc.rect(x,y,w,h);doc.setLineDashPattern([],0);
 const pad=5,q=38;
 doc.setFillColor(t.main);doc.rect(x,y,w,13,'F');doc.setFillColor(t.accent);doc.rect(x+pad,y+3.5,8,1.2,'F');
 doc.setFont('Print','bold');doc.setFontSize(9);doc.setTextColor('#ffffff');doc.text(doc.splitTextToSize(c.name,w-2*pad)[0],x+pad,y+9.5);
 doc.addImage(qr,'PNG',x+w-pad-q,y+17,q,q);
 const tw=w-3*pad-q;
 doc.setFontSize(12);doc.setTextColor(t.dark);const hl=doc.splitTextToSize(c.headline,tw).slice(0,3);doc.text(hl,x+pad,y+21,{lineHeightFactor:1.1});
 let ty=y+21+hl.length*5.4;
 doc.setFont('Print','normal');doc.setFontSize(8.5);doc.setTextColor('#20322e');
 if(c.subline){const sl=doc.splitTextToSize(c.subline,tw).slice(0,2);doc.text(sl,x+pad,ty);ty+=sl.length*3.8+2;}
 doc.setFont('Print','bold');doc.setFontSize(8.5);doc.setTextColor(t.main);doc.text(doc.splitTextToSize(c.cta||'Scan to enquire',tw).slice(0,2),x+pad,Math.max(ty,y+h-16));
 doc.setFontSize(11);doc.setTextColor(t.dark);doc.text(c.contact.phone,x+pad,y+h-7);
}

// template: poster | flyer | cards. twoUp (flyer only): two A5 flyers on one A4 landscape sheet.
export async function createPrintPdf({template,content,theme='green',twoUp=false}){
 const t=THEMES[theme]||THEMES.green,qr=await qrImage(content.url);
 const setup=doc=>{doc.addFileToVFS('Print-Regular.ttf',regularFont);doc.addFont('Print-Regular.ttf','Print','normal');doc.addFileToVFS('Print-Bold.ttf',boldFont);doc.addFont('Print-Bold.ttf','Print','bold');doc.setProperties({title:printFileName(template,content),creator:'School Success'});return doc;};
 let doc;
 if(template==='poster'){doc=setup(new jsPDF({unit:'mm',format:'a4',compress:true}));sheet(doc,{x:0,y:0,w:210,h:297},content,t,qr);}
 else if(template==='flyer'&&twoUp){doc=setup(new jsPDF({unit:'mm',format:'a4',orientation:'landscape',compress:true}));
  for(const x of [0,148.5])sheet(doc,{x,y:0,w:148.5,h:210},content,t,qr);
  doc.setDrawColor('#9aa5a1');doc.setLineWidth(.2);doc.setLineDashPattern([2,2],0);doc.line(148.5,0,148.5,210);doc.setLineDashPattern([],0);}
 else if(template==='flyer'){doc=setup(new jsPDF({unit:'mm',format:'a5',compress:true}));sheet(doc,{x:0,y:0,w:148,h:210},content,t,qr);}
 else if(template==='cards'){doc=setup(new jsPDF({unit:'mm',format:'a4',compress:true}));
  const w=95,h=66,ox=(210-2*w)/2,oy=(297-4*h)/2;for(let r=0;r<4;r++)for(let k=0;k<2;k++)card(doc,{x:ox+k*w,y:oy+r*h,w,h},content,t,qr);}
 else throw Error('Choose a template.');
 return {doc,blob:doc.output('blob'),name:printFileName(template,content)};
}
