import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createReportPdf} from '../lib/school-success/report-pdf.js';
import {buildProfiles,defaultReportSettings} from '../lib/school-success/reports.js';
const roster=[{school:'School',name:'Teacher One'},{school:'School',name:'Teacher Two'}];
const rows=[10,20].map(minutes=>({kind:'usage',school:'School',teacher:'Teacher One',date:'2026-10-12',module:'Lesson Plan',minutes,topic:'Unique session title'}));
function render(settings,comparison=false,input=rows){const profiles=buildProfiles(input,roster,'2026-10-12','2026-10-13',settings);const pdf=createReportPdf(profiles,'2026-10-12','2026-10-13',settings,comparison?{profiles,from:'2026-10-10',to:'2026-10-11',visibleMinutes:1,regularDays:5,changeThreshold:1,excludeSundays:true}:undefined);const dir=mkdtempSync(join(tmpdir(),'report-test-'));try{const path=join(dir,'report.pdf');writeFileSync(path,Buffer.from(pdf.output('arraybuffer')));return execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});}finally{rmSync(dir,{recursive:true,force:true});}}
test('disabled KPI tables vanish from PDF, including comparison and cover',()=>{const s=structuredClone(defaultReportSettings);s.quantitative=false;s.qualitative=false;const text=render(s,true);assert.doesNotMatch(text,/disabled|\boff\b|Usage against benchmark|Period target|Evidence submission overview|Daily targets|Evidence targets|meeting all enabled usage targets/i);assert.match(text,/Lesson preparation - consolidated report/);assert.match(text,/Teacher One\s+30 min\s+15 min/);assert.match(text,/Teacher Two\s+0 min\s+0 min/);assert.doesNotMatch(text,/Lesson preparation • session details/);});
test('zero KPI targets omit their rows while enabled KPI tables remain',()=>{const s=structuredClone(defaultReportSettings);s.daily=[0,30,0,0];s.evidence=[0,0,3,0,0,0];const text=render(s);assert.match(text,/Usage against benchmark/);assert.match(text,/Period target/);assert.doesNotMatch(text,/\boff\b|Not applicable|Lesson preparation:|Classroom activities:/i);assert.match(text,/Book usage/);assert.match(text,/Student written work/);});
test('hidden resource sections also disappear from cover and comparison targets',()=>{const s=structuredClone(defaultReportSettings);s.sections.lessonPlan=false;s.sections.additional=false;s.sections.ebooks=false;s.sections.evidence=false;const text=render(s,true);assert.doesNotMatch(text,/Lesson preparation|Additional Materials|E-books:|Evidence targets|Period target/);assert.match(text,/Book usage - consolidated report/);});

test('teacher evidence and consultant observations are independently selectable',()=>{const input=[...rows,{kind:'observation',school:'School',teacher:'Teacher One',date:'2026-10-12',strengths:'Consultant visit finding'},{kind:'submission',school:'School',teacher:'Teacher One',date:'2026-10-12',files:[{key:'Video_Evidence_1:1',url:'https://example.com/evidence'}]}];for(const evidence of [false,true])for(const observations of [false,true]){const s=structuredClone(defaultReportSettings);s.sections.evidence=evidence;s.sections.observations=observations;const profiles=buildProfiles(input,roster,'2026-10-12','2026-10-13',s);assert.equal(profiles[0].observations.length,observations?1:0);const text=render(s,false,input);assert.equal(text.includes('Consultant visit finding'),observations);assert.equal(text.includes('Open file 1'),evidence);assert.equal(text.includes('Teacher evidence'),evidence);}});
test('PDF starts with consolidated tables and includes grouped preparation for each teacher',()=>{const s=structuredClone(defaultReportSettings);const text=render(s);assert.doesNotMatch(text,/Review standards|Configured value|Daily targets|Teacher 360° reports/);assert.match(text.split('\f')[0],/Lesson preparation - consolidated report/);assert.equal((text.match(/Activity\s+Sessions\s+Preparation time/g)||[]).length,2);assert.match(text,/Lesson preparation\s+2\s+30 min/);assert.doesNotMatch(text,/Unique session title/);const profiles=buildProfiles(rows,roster,'2026-10-12','2026-10-13',s);assert.equal(profiles[0].preparations.length,1);assert.equal(profiles[0].preparations[0].minutes,30);});

test('comparison has its own page with dated columns and no movement or narrative',()=>{const text=render(structuredClone(defaultReportSettings),true);const pages=text.split('\f');const comparison=pages.find(page=>page.includes('School usage comparison'));assert.ok(comparison);assert.match(comparison,/PERIOD COMPARISON/);assert.match(comparison,/Previous time\s+Current time/);assert.match(comparison,/2026-10-10\s+2026-10-12/);assert.doesNotMatch(comparison,/consolidated report|Movement of teachers|Suggested follow-up|Trend labels|Teacher accountability/);assert.match(comparison,/Teacher usage comparison/);});

test('usage PDF keeps activity lists chronological; preparation PDFs and audio move to lesson documentation',()=>{
 const base={kind:'submission',school:'School',teacher:'Teacher One',grade:'LKG',subject:'English',topic:'Blending'};
 const text=render(structuredClone(defaultReportSettings),false,[{...base,date:'2026-10-13',files:[{column:'Voice_Note_Link',url:'https://example.com/later.wav'},{column:'Video_Evidence_1',url:'https://example.com/later.png'}]},{...base,date:'2026-10-12',files:[{column:'Lesson_Plan_Picture',url:'https://example.com/preparation.pdf'},{column:'Voice_Note_Link',url:'https://example.com/earlier.wav'},{column:'Video_Evidence_1',url:'https://example.com/earlier.png'}]}]);
 assert.doesNotMatch(text,/Lesson preparation PDFs|Audio recordings/);assert.doesNotMatch(text,/Grade:|Subject:|Preparation date|Lesson preparation sessions/);
 assert.match(text,/Open file 1\s+2026-10-12[\s\S]*?Open file 2\s+2026-10-13/);assert.match(text,/Activity\s+Sessions\s+Preparation time/);
});

test('individual teacher PDF shows preparation and library data before activities, writing and portfolio; nothing from the previous portal',()=>{
 const s=structuredClone(defaultReportSettings);s.quantitative=false;s.qualitative=false;
 const base={school:'School',teacher:'Teacher One',date:'2026-10-12',grade:'LKG',subject:'English',topic:'Blending'};
 const files=['Video_Evidence_1','Writing_Sample_Link','Phonics_Evidence_Link','Portfolio_Evidence_Link','Voice_Note_Link','Lesson_Plan_Picture','Event_Pictures_Link'].map((column,i)=>({column,url:'https://example.com/file'+i}));
 const text=render(s,false,[{...base,kind:'usage',module:'Lesson Plan',minutes:10},{...base,kind:'usage',module:'Content / Book',minutes:25},{...base,kind:'submission',files}]);
 const teacher=text.slice(text.indexOf('TEACHER PROFILE'));
 const headings=['Lesson preparation - consolidated report','Book / chapter breakdown','Classroom activities','Student written work','Student portfolio / assessment'];
 assert.doesNotMatch(teacher,/Lesson preparation PDFs|Audio recordings|Phonics evidence|Event pictures|previous portal/,'nothing from the previous portal');
 let previous=-1;for(const heading of headings){const index=teacher.indexOf(heading);assert(index>previous,'Missing or out-of-order section: '+heading);previous=index;}
 assert.doesNotMatch(teacher,/Grade:|Subject:/);
});

test('Book usage is optional: unticked, its target and Book / chapter breakdown leave the report',()=>{const s=structuredClone(defaultReportSettings);s.sections.book=false;const input=[...rows,{kind:'usage',school:'School',teacher:'Teacher One',date:'2026-10-12',module:'Content / Book',minutes:25,topic:'Chapter 3'}];const text=render(s,false,input);assert.doesNotMatch(text,/Book usage|Book \/ chapter breakdown/);assert.match(text,/Usage against benchmark/);const on=render(structuredClone(defaultReportSettings),false,input);assert.match(on,/Book usage/);});
test('documentation unticked keeps evidence counts but removes the lesson documentation section and file links',()=>{const s=structuredClone(defaultReportSettings);s.sections.documentation=false;const input=[...rows,{kind:'submission',school:'School',teacher:'Teacher One',date:'2026-10-12',files:[{column:'Video_Evidence_1',url:'https://media.example.test/a1.jpg',name:'a1.jpg'}]}];const profiles=buildProfiles(input,roster,'2026-10-12','2026-10-13',s);const pdf=createReportPdf(profiles,'2026-10-12','2026-10-13',s,undefined,{lessonDocs:()=>[{grade:'Grade 2',section:'A',subject:'English',lessons:1,url:'https://schoolsuccess.example.test/lesson-report'}]});const dir=mkdtempSync(join(tmpdir(),'report-test-'));try{const path=join(dir,'report.pdf');writeFileSync(path,Buffer.from(pdf.output('arraybuffer')));const text=execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});const raw=execFileSync('strings',[path],{encoding:'utf8'});assert.match(text,/Classroom activities/);assert.doesNotMatch(text,/Open activity/);assert.doesNotMatch(raw,/a1\.jpg|lesson-report/,'no file or lesson report links');assert.doesNotMatch(text,/Lesson documentation/);}finally{rmSync(dir,{recursive:true,force:true});}});

test('combined PDF is headed and named for the school and the review period (owner request, 6 December 2026)',async()=>{
 const {reportPdfName,reviewPeriodText}=await import('../lib/school-success/report-pdf-names.js');
 assert.equal(reviewPeriodText('2026-11-01','2026-11-30'),'1 Nov – 30 Nov 2026');
 assert.equal(reviewPeriodText('2026-12-15','2027-01-10'),'15 Dec 2026 – 10 Jan 2027');
 assert.equal(reportPdfName({schools:["St. Mary's Sunrise"],from:'2026-11-01',to:'2026-11-30'}),"School 360 report - St. Mary's Sunrise - 1 Nov to 30 Nov 2026.pdf");
 assert.equal(reportPdfName({schools:['A','B'],from:'2026-11-01',to:'2026-11-30'}),'School 360 report - 2 schools - 1 Nov to 30 Nov 2026.pdf');
 assert.equal(reportPdfName({schools:['Sunrise/West'],teacher:'Anita Gill',from:'2026-11-01',to:'2026-11-30'}),'Teacher 360 report - Anita Gill - Sunrise West - 1 Nov to 30 Nov 2026.pdf');
 const text=render(structuredClone(defaultReportSettings));const pages=text.split('\f').filter(p=>p.trim());
 assert.match(pages[0],/SCHOOL 360° REPORT/);assert.match(pages[0],/Review period: 12 Oct – 13 Oct 2026\s+\|\s+2 teachers/);
 for(const page of pages)assert.match(page,/SCHOOL SUCCESS\s+\|\s+School\s+\|\s+12 Oct – 13 Oct 2026\s+\|\s+Private academic review/);
});
