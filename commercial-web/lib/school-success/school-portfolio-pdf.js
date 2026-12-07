import {jsPDF} from 'jspdf';
import {autoTable} from 'jspdf-autotable';
import {regularFont,boldFont} from './report-fonts.js';
import {portfolioModules,portfolioCategories,fileCategory,portfolioTotals,selectedPortfolioCounts,portfolioComparison,isPortalEvidence} from './school-portfolio.js';
import {formatReportDuration as duration} from './report-units.js';
import {chronologicalRows} from '../report-sequence.js';
import {evidenceFiles,evidenceKey} from './lesson-plan-items.js';
import {reviewSummary,reviewSummaryByTeacher} from './review-summary.js';
const labels=['Lesson preparation','Book usage','Additional Materials','E-books'];
const sessions=count=>`${count} session${count===1?'':'s'}`;
export function createSchoolPortfolioPdf({schools,from,to,settings,detail=false,includeEvidence=false,includeObservations=false,rawObservations=[],options={},comparison}){
 if(!schools.length)throw Error('Select at least one school.');
 const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true});
 doc.addFileToVFS('Report-Regular.ttf',regularFont);doc.addFont('Report-Regular.ttf','Report','normal');
 doc.addFileToVFS('Report-Bold.ttf',boldFont);doc.addFont('Report-Bold.ttf','Report','bold');
 const width=297,height=210,margin=14,modules=portfolioModules(settings);let y=23;
 const text=(value,size=10,bold=false)=>{
  if(bold&&size>=12&&y>height-62){doc.addPage();y=22;}
  doc.setFont('Report',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor('#163a43');
  const lines=doc.splitTextToSize(String(value),width-margin*2);
  for(const line of lines){if(y>height-22){doc.addPage();y=22;}doc.text(line,margin,y);y+=size*.43+2;}y+=3;
 };
 const table=(head,body,urls)=>{
  if(!body.length){text('No records in this review period.',9);return;}
  if(y>height-45){doc.addPage();y=22;}
  autoTable(doc,{startY:y,head:[head],body,margin:{top:18,left:margin,right:margin,bottom:18},
   styles:{font:'Report',fontSize:8,cellPadding:2.5,overflow:'linebreak',textColor:'#243e48'},
   headStyles:{fillColor:'#163a43',textColor:'#ffffff',fontStyle:'bold'},alternateRowStyles:{fillColor:'#f1f7f6'},rowPageBreak:'avoid',
   didDrawCell:cell=>{const url=urls?.[cell.row.index];if(cell.section==='body'&&cell.column.index===0&&url&&/^https?:\/\//i.test(url))doc.link(cell.cell.x,cell.cell.y,cell.cell.width,cell.cell.height,{url});}
  });y=doc.lastAutoTable.finalY+10;
 };
 const totals=portfolioTotals(schools),schoolDetail=detail&&schools.length===1;
 text('SCHOOL SUCCESS / SCHOOL 360',10,true);text(schoolDetail?schools[0].name:'Complete school portfolio',22,true);
 text(`${from} to ${to} | ${totals.schools} schools | ${totals.teachers} teacher profiles | ${totals.withUsage} teachers with recorded usage`,10);
 text('Durations are shown in hours and minutes. Participation and submission counts describe recorded activity.',9);
 text('School usage and participation',13,true);
 table(['School','Teachers using / total',...modules.map(i=>labels[i]),...(settings.quantitative?['Teachers meeting usage targets']:[])],
  schools.map(s=>[s.name,`${s.withUsage} / ${s.teachers}`,...modules.map(i=>`${duration(s.metrics[i].actual)}\n${sessions(s.metrics[i].sessions)}`),...(settings.quantitative?[s.targetTeachers?`${s.targetsMet} / ${s.targetTeachers}`:'Not applicable']:[])]));
 const counts=selectedPortfolioCounts(options);
 if(settings.sections.evidence&&counts.length){
  text('Preparation and evidence counts',13,true);
  table(['School',...counts.map(([,label])=>label)],schools.map(s=>[s.name,...counts.map(([key])=>s[key])]));
 }
 // Academic reviews (owner decision, 26 November 2026): lessons in these dates reviewed one by one or in a weekly
 // review, whenever the review was given.
 if(settings.sections.evidence&&options.reviews!==false){
  text('Academic reviews',13,true);
  table(['School','Lessons','Reviewed','Awaiting review','Weekly reviews'],schools.map(s=>{const r=reviewSummary(s.submissions||[]);return [s.name,r.lessons,r.reviewed,r.awaiting,r.weekly.length];}));
 }
 if(settings.quantitative){
  text('School usage targets',13,true);
  table(['School',...modules.map(i=>labels[i]+' target')],schools.map(s=>[s.name,...modules.map(i=>s.metrics[i].target?duration(s.metrics[i].target):'Off')]));
 }
 if(comparison){
  if(!comparison.from||!comparison.to||comparison.from>comparison.to||comparison.to>=from)throw Error('Comparison periods must be valid and must not overlap.');
  const rows=portfolioComparison(schools,comparison.schools);
  text('Period comparison',16,true);
  text('Totals reflect each full selected period. Compare working days when period lengths differ.',9);
  table(['School',`Previous period\n${comparison.from} to ${comparison.to}`,`Current period\n${from} to ${to}`],rows.map(({current:s,previous:p})=>[s.name,`${p?.days??0} working days\n${p?.withUsage??0} / ${p?.teachers??0} teachers with usage`,`${s.days} working days\n${s.withUsage} / ${s.teachers} teachers with usage`]));
  for(const i of modules){
   text(labels[i]+' comparison',13,true);
   table(['School',`Previous period\n${comparison.from} to ${comparison.to}`,`Current period\n${from} to ${to}`,'Change in time'],rows.map(({current:s,previous:p})=>{const before=p?.metrics[i],delta=s.metrics[i].actual-(before?.actual||0);return [s.name,`${duration(before?.actual||0)}\n${sessions(before?.sessions||0)}`,`${duration(s.metrics[i].actual)}\n${sessions(s.metrics[i].sessions)}`,(delta>0?'+':'')+duration(delta)];}));
  }
  if(settings.sections.evidence)for(const [key,label] of counts){text(label+' comparison',13,true);table(['School',`Previous period\n${comparison.from} to ${comparison.to}`,`Current period\n${from} to ${to}`,'Change'],rows.map(({current:s,previous:p})=>[s.name,p?.[key]||0,s[key],s[key]-(p?.[key]||0)]));}
 }
 if(schoolDetail&&settings.sections.evidence&&options.reviews!==false){
  const school=schools[0],byTeacher=reviewSummaryByTeacher(school.submissions||[],school.profiles.map(p=>p.name));
  text('Academic reviews by teacher',13,true);
  table(['Teacher','Lessons','Reviewed','Awaiting review','Reviewed one by one','Covered by a weekly review'],byTeacher.map(t=>[t.teacher,t.lessons,t.reviewed,t.awaiting,t.single,t.weeklyCovered]));
  const weekly=byTeacher.flatMap(t=>t.weekly);
  if(weekly.length){text('Weekly reviews',13,true);table(['Week','Teacher','Class · subject','Planning','Execution','Focus for next week'],weekly.map(w=>[w.week,w.teacher,w.cls+' ('+w.periods+(w.periods===1?' period)':' periods)'),w.planning,w.execution,w.focus||'—']));}
  text('A lesson counts as reviewed when it has an Academic Review, given one period at a time or in a weekly review, whenever it was given.',9);
 }
 if(schoolDetail){
  const school=schools[0];text('Teacher breakdown',13,true);
  table(['Teacher',...modules.map(i=>labels[i]),...(settings.sections.evidence&&options.counts?.files!==false?['Unique uploaded files']:[])],school.profiles.map(p=>[p.name,...modules.map(i=>`${duration(p.metrics[i].actual)}\n${sessions(p.metrics[i].logs.length)}`),...(settings.sections.evidence&&options.counts?.files!==false?[new Set(school.submissions.filter(r=>r.teacher===p.name).flatMap(r=>(r.files||[]).filter(isPortalEvidence).map(f=>f.url).filter(Boolean))).size]:[])]));
  if(includeEvidence&&settings.sections.evidence){
   for(const category of portfolioCategories.map(([key])=>key).filter(key=>key!=='all')){
    if(options.categories?.[category]===false)continue;
    const seen=new Set(),rows=[];
    for(const row of chronologicalRows(school.submissions))for(const file of evidenceFiles(row)){
     const key=JSON.stringify([row.teacher,evidenceKey(file)]);
     if(fileCategory(file)!==category||!file.url&&!file.lessonPlan||seen.has(key))continue;
     seen.add(key);rows.push({row,file});
    }
    if(!rows.length)continue;
    text(portfolioCategories.find(([key])=>key===category)[1],13,true);
    table(['Open submitted file','Teacher','Submitted date','Planned date','Class / subject','Lesson / activity'],rows.map(({row,file})=>[file.url?'Open file':'Saved plan (text)',row.teacher,row.date,row.plannedDate||'',`${row.grade||''} ${row.section||''} / ${row.subject||''}`,row.topic||'']),rows.map(({file})=>file.url));
   }
  }
  if(includeObservations){
   text('Classroom observations',13,true);
   const observations=chronologicalRows(rawObservations.filter(r=>r.kind==='observation'&&r.school===school.name&&r.date>=from&&r.date<=to));
   table(['Date','Teacher / subject','Strengths / high points','Growth / recommendations','Agreed actions / next steps'],observations.map(r=>[r.date+(r.observer?'\n'+r.observer:''),r.teacher+' / '+r.subject,r.strengths||'',r.improvements||'',r.actions||'']));
  }
 }
 for(let page=1;page<=doc.getNumberOfPages();page++){
  doc.setPage(page);doc.setFont('Report','normal');doc.setFontSize(8);doc.setTextColor('#647780');
  doc.text(`${from} to ${to}`,margin,height-8);doc.text(`${page} / ${doc.getNumberOfPages()}`,width-margin,height-8,{align:'right'});
 }
 return doc;
}
