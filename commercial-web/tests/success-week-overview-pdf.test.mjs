// Lesson reviews → Week overview → "School PDF / Teacher PDF" (owner decision, 3 December 2026): the PDF covers the
// date range of the filter bar at the top of the page, school-level or teacher-level, with each period's topic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pdfModel,createWeekOverviewPdf,rangeWeeks,submissionCounts,timingText,reviewText,weekStart,MAX_PDF_DAYS} from '../lib/school-success/week-overview-pdf.js';

let id=1;const L=(day,period,topic,timing='ahead',daysLate=0,reviewed=false,o={})=>({recordId:String(id++),day,period,topic,submittedAt:'',timing,daysLate,reviewed,weekly:false,periodType:'regular',...o});
const w1={teachers:[
 {teacher:'Asha Verma',groups:[{key:'a',grade:'LKG',section:'A',subject:'Phonics',weeklyReviewed:true,lessons:[L('2026-11-23',2,'LP S · Learn S s'),L('2026-11-24',2,'LP S · Find S s','late',1,true),L('2026-11-27',2,'LP A · Learn A a','same')]}]},
 {teacher:'Ritu Sharma',groups:[{key:'b',grade:'UKG',section:'B',subject:'Hindi',weeklyReviewed:false,lessons:[L('2026-11-25',3,'स्वर: अ आ'),L('2026-11-25',6,'Story',' same',0,false,{periodType:'substitute'})]}]}]};
const w2={teachers:[{teacher:'Asha Verma',groups:[{key:'a',grade:'LKG',section:'A',subject:'Phonics',weeklyReviewed:false,lessons:[L('2026-11-30',2,'LP T · Learn T t'),L('2026-12-04',2,'LP T · Find T t')]},{key:'c',grade:'LKG',section:'A',subject:'Numeracy',weeklyReviewed:false,lessons:[L('2026-12-01',4,'Counting 1 to 5','ahead',0,true)]}]}]};
const weeks=[{week:'2026-11-23',view:w1},{week:'2026-11-30',view:w2}];
const base={school:'Demo Public School',from:'2026-11-24',to:'2026-12-02',weeks,roster:['Asha Verma','Ritu Sharma','Pooja Singh']};

test('weeks run Monday to Sunday and are cut to the filter range', () => {
 assert.equal(weekStart('2026-12-03'),'2026-11-30');assert.equal(weekStart('2026-11-30'),'2026-11-30');assert.equal(weekStart('2026-12-06'),'2026-11-30');
 const r=rangeWeeks('2026-11-24','2026-12-02');assert.deepEqual(r.map(w=>w.week),['2026-11-23','2026-11-30']);
 assert.equal(r[0].days[0],'2026-11-24');assert.equal(r[0].days.at(-1),'2026-11-29');assert.deepEqual(r[1].days,['2026-11-30','2026-12-01','2026-12-02']);
 assert.equal(MAX_PDF_DAYS,100);
});

test('school PDF: only lessons inside the range, teachers without plans listed, counts without substitutes', () => {
 const m=pdfModel(base),asha=m.teachers.find(t=>t.name==='Asha Verma');
 const days=asha.weeks.flatMap(w=>w.groups.flatMap(g=>g.lessons.map(l=>l.day)));
 assert.ok(!days.includes('2026-11-23')&&!days.includes('2026-12-04'),'lessons outside the filter range are left out');
 assert.deepEqual(days.sort(),['2026-11-24','2026-11-27','2026-11-30','2026-12-01']);
 assert.ok(m.teachers.some(t=>t.name==='Pooja Singh'&&t.counts.lessons===0),'a roster teacher without plans is kept for the "no lesson plans" line');
 const ritu=m.teachers.find(t=>t.name==='Ritu Sharma');assert.equal(ritu.counts.lessons,1);assert.equal(ritu.counts.substitutes,1);
 assert.equal(m.counts.lessons,5);
});

test('teacher PDF and subject filter follow the Week overview filters', () => {
 const t=pdfModel({...base,teacher:'Asha Verma'});assert.deepEqual(t.teachers.map(x=>x.name),['Asha Verma']);
 const s=pdfModel({...base,teacher:'Asha Verma',subject:'Numeracy'});
 assert.deepEqual(s.teachers[0].weeks.flatMap(w=>w.groups.flatMap(g=>g.lessons.map(l=>l.topic))),['Counting 1 to 5']);
});

test('labels for timing and review match the screen', () => {
 assert.equal(timingText({timing:'ahead'}),'✓ ahead');assert.equal(timingText({timing:'late',daysLate:2}),'+2 days late');assert.equal(timingText({timing:'late',daysLate:1}),'+1 day late');
 assert.equal(reviewText({periodType:'substitute'}),'Substitute · not for review');assert.equal(reviewText({reviewed:true}),'● Reviewed');assert.equal(reviewText({}),'○ Awaiting review');
 const c=submissionCounts([L('2026-11-24',1,'a','ahead',0,true),L('2026-11-24',2,'b','late',1),L('2026-11-24',3,'c','same',0,false,{periodType:'substitute'})]);
 assert.equal(c.lessons,2);assert.equal(c.ahead,1);assert.equal(c.late,1);assert.equal(c.reviewed,1);assert.equal(c.substitutes,1);
});

test('the PDF is made, with topics, and without raster in node', () => {
 const doc=createWeekOverviewPdf(pdfModel(base),{generatedAt:new Date('2026-12-03T10:00:00Z')});
 assert.ok(doc.getNumberOfPages()>=2);const bytes=doc.output('arraybuffer');assert.ok(bytes.byteLength>5000);
 const t=createWeekOverviewPdf(pdfModel({...base,teacher:'Asha Verma'}));assert.ok(t.getNumberOfPages()>=1);
});

test('the Week overview PDF follows the week shown; the filter-bar range is a second choice', () => {
 const ui=readFileSync(new URL('../app/school-success/ui/review-screens.jsx',import.meta.url),'utf8');
 assert.match(ui,/export function SubmissionsPdf\(\{school,teacher,subject,names,from:shownFrom,to:shownTo,where=/);
 assert.match(ui,/<SubmissionsPdf school=\{sel\.school\} teacher=\{who\} subject=\{subject\} names=\{names\} from=\{range\.from\} to=\{range\.to\} where="the week shown" also=\{from&&to&&\(from!==range\.from\|\|to!==range\.to\)\?\{from,to\}:null\}\/>/);
 assert.match(ui,/onClick=\{\(\)=>make\(also\.from,also\.to\)\}/);
 assert.match(ui,/MAX_PDF_DAYS\)throw Error/);assert.match(ui,/action:'overview',school,week:w\.week/);
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/<ReviewScreens key=\{school \+ from \+ to\} sidePanel data=\{shown\} school=\{school\} from=\{from\} to=\{to\}/);
});

test('review status can be left out of the PDF (on by default)', () => {
 const src=readFileSync(new URL('../lib/school-success/week-overview-pdf.js',import.meta.url),'utf8');
 assert.match(src,/generatedAt=new Date\(\),reviews=true\}/);
 const on=createWeekOverviewPdf(pdfModel(base)).output(),off=createWeekOverviewPdf(pdfModel(base),{reviews:false}).output();
 assert.ok(on.length>off.length,'the PDF without reviews has less in it');
 const ui=readFileSync(new URL('../app/school-success/ui/review-screens.jsx',import.meta.url),'utf8');
 assert.match(ui,/\[reviews,setReviews\]=useState\(true\)/);assert.match(ui,/\{raster:canvasRaster\(\),reviews\}/);assert.match(ui,/Show review status in the PDF/);
});
