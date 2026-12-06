// Weekly principal report: numbers, copy for AI with hidden names, reading the reply, WhatsApp text, stored record.
import test from 'node:test';
import assert from 'node:assert/strict';
import {reportNumbers,reportMasker,reportCopy,parseReportReply,whatsappText,reportWords,nextRecord,shownRecord,wordsLength,reportRequest} from '../lib/school-success/principal-report.js';

const S='Sunrise Public School';
let id=100;
const lesson=(teacher,day,subject,extra={})=>({recordId:String(++id),teacher,plannedDate:day,submittedAt:day+'T03:00:00Z',grade:'Grade 1',section:'B',subject,topic:'Topic '+id,periodType:'regular',activities:[],writing:[],remedial:[],portfolio:[],reflections:[],writtenReflections:[],...extra});
const ahead=d=>new Date(Date.parse(d+'T03:00:00Z')-86400000).toISOString();
const lessons=[
 lesson('Anita Gill','2026-11-30','English',{submittedAt:ahead('2026-11-30'),activities:[{url:'a'}],writtenReflections:[{answers:{achievement:'x'}}]}),
 lesson('Anita Gill','2026-12-01','English',{submittedAt:ahead('2026-12-01')}),
 lesson('Anita Gill','2026-12-02','EVS',{submittedAt:'2026-12-03T05:00:00Z'}),
 lesson('Rakesh Verma','2026-12-01','Maths',{periodType:'substitute'}),
 lesson('Rakesh Verma','2026-12-02','Maths'),
 lesson('Anita Gill','2026-12-08','English') // next week: not counted
];
const review=(rec,planning,execution)=>({review_id:'r'+rec,record_id:rec,updated_at:'2026-12-05T10:00:00Z',weekly:{weekStart:'2026-11-30',weekEnd:'2026-12-06',periods:2,review:{planning:{level:planning,note:'Plans are clear for Anita Gill.'},...(execution?{execution:{level:execution,note:'Asha Kumari read well.'}}:{}),focus:'Exit tickets.'}}});
const reviews=[review(lessons[0].recordId,'A','B'),review(lessons[1].recordId,'A','B'),review(lessons[4].recordId,'C',null)];

test('numbers: the week only, substitutes left out, timing, reflections, evidence, subjects and ratings',()=>{
 const n=reportNumbers(lessons,reviews,'2026-12-02',['Anita Gill','Rakesh Verma','Meena Joshi']);
 assert.deepEqual([n.from,n.to],['2026-11-30','2026-12-06']);
 const t=n.totals;
 assert.deepEqual([t.lessons,t.ahead,t.same,t.late,t.substitutes,t.reflections,t.evidence],[4,2,1,1,1,1,1]);
 assert.deepEqual([t.subjects,t.subjectsReviewed],[3,2],'English and Rakesh’s Maths reviewed; EVS not');
 assert.deepEqual(t.planning,{A:1,B:0,C:1});assert.deepEqual(t.execution,{A:0,B:1,C:0,none:1});
 assert.deepEqual(n.teachers.map(r=>[r.teacher,r.lessons,r.planning,r.execution]),[['Anita Gill',3,'A','B'],['Meena Joshi',0,'',''],['Rakesh Verma',1,'C','']]);
 assert.equal(n.reviews.length,2);
});

test('copy for AI: teachers become T1, T2…, the school S1 and children "a student"; no names left',()=>{
 const n=reportNumbers(lessons,reviews,'2026-12-02',['Anita Gill','Rakesh Verma']);
 const m=reportMasker({school:S,teachers:n.teachers.map(r=>r.teacher),students:['Asha Kumari']});
 const text=reportCopy({numbers:n,school:S,mask:m.mask,codes:m.codes});
 for(const name of ['Anita','Gill','Rakesh','Verma','Sunrise','Asha'])assert.doesNotMatch(text,new RegExp(name),name+' is hidden');
 assert.match(text,/T1: 3 lessons, 67% planned ahead/);assert.match(text,/\[T2 · Grade 1 B · Maths\]\nPlanning C/);
 assert.match(text,/Plans are clear for T1/);assert.match(text,/a student read well/);
 assert.match(text,/TEACHERS TO SUPPORT:/);assert.equal(m.names.T2,'Rakesh Verma');
});

test('a shared surname is hidden only with the full name',()=>{
 const m=reportMasker({school:S,teachers:['Anita Sharma','Deepak Sharma']});
 assert.equal(m.mask('Anita Sharma and Deepak Sharma; Anita; Sharma'),'T1 and T2; T1; Sharma');
});

test('reading the reply: names put back, lists limited, "None" ignored, unknown codes and long points reported',()=>{
 const names={T1:'Anita Gill',T2:'Rakesh Verma',S1:S};
 const r=parseReportReply(`**WENT WELL:**
- Grade 1 B English plans by T1 end with a clear check.
- Two
- Three
- Four
NEEDS ATTENTION:
- T7 left reflections blank in Grade 2 Maths.
TEACHERS TO SUPPORT:
- T2: plan Grade 1 B Maths before the day.
FOCUS FOR NEXT WEEK: Every teacher at S1 writes a two-line reflection.
${'x'.repeat(10)}`,{names});
 assert.deepEqual(r.good.slice(0,1),['Grade 1 B English plans by Anita Gill end with a clear check.']);
 assert.equal(r.good.length,3);assert.equal(r.extra,1);
 assert.deepEqual(r.support,[{teacher:'Rakesh Verma',note:'plan Grade 1 B Maths before the day.'}]);
 assert.match(r.focus,/^Every teacher at Sunrise Public School writes/);
 assert.deepEqual(r.unknownCodes,['T7']);assert.deepEqual(r.missing,[]);
 const none=parseReportReply('WENT WELL:\n- '+'y'.repeat(400)+'\nTEACHERS TO SUPPORT:\n- None\nFOCUS FOR NEXT WEEK: Keep going.',{names});
 assert.equal(none.support.length,0);assert.ok(none.good[0].length<=300);assert.deepEqual(none.tooLong,['What went well']);assert.deepEqual(none.missing,['Needs attention']);
});

test('words: limits per point and in total, and at least one point',()=>{
 const ok={good:['A'],attention:[],support:[{teacher:'Anita Gill',note:'x'}],focus:'Reflections.'};
 assert.ok(reportWords.safeParse(ok).success);
 assert.equal(reportWords.safeParse({...ok,good:[]}).success,false);
 assert.equal(reportWords.safeParse({...ok,good:['z'.repeat(301)]}).success,false);
 assert.equal(reportWords.safeParse({...ok,good:['z'.repeat(300),'z'.repeat(300),'z'.repeat(300)],attention:['z'.repeat(300),'z'.repeat(300),'z'.repeat(300)],support:[0,1,2,3,4].map(()=>({teacher:'T',note:'z'.repeat(299)}))}).success,false,'over 3,000 in total');
 assert.equal(reportWords.safeParse({...ok,extra:1}).success,false);
 assert.equal(wordsLength(ok),'A'.length+'Anita Gill'.length+1+'Reflections.'.length);
 assert.equal(reportRequest.safeParse({action:'read',school:S}).success,true);
 assert.equal(reportRequest.safeParse({action:'publish',school:S,week:'2026-12-01',words:ok,numbers:{}}).success,false,'numbers never come from the browser');
});

test('stored record keeps earlier versions; the school never sees them or the internal note',()=>{
 const n=reportNumbers(lessons,reviews,'2026-12-02',[]);
 const words={good:['A'],attention:[],support:[],focus:'F'};
 const first=nextRecord(null,{school:S,numbers:n,words,by:'Harshit Bhargava',at:'2026-12-06T10:00:00Z',assist:{fromReply:true,edited:false}});
 assert.equal(first.version,1);assert.equal(first.numbers.reviews,undefined,'review notes are not stored in the report');
 const second=nextRecord(first,{school:S,numbers:n,words:{...words,focus:'G'},by:'Harshit Bhargava',at:'2026-12-06T11:00:00Z'});
 assert.equal(second.version,2);assert.equal(second.history[0].words.focus,'F');
 const school=shownRecord(first);assert.equal(school.assist,undefined);assert.equal(school.history,undefined);
 assert.deepEqual(shownRecord(first,{superAdmin:true}).assist,{fromReply:true,edited:false});
 assert.equal(shownRecord(second,{superAdmin:true}).versions,2);
});

test('WhatsApp text: bold title, the three numbers, the points, names to support without reasons, the PDF line',()=>{
 const n=reportNumbers(lessons,reviews,'2026-12-02',[]);
 const r=nextRecord(null,{school:S,numbers:n,words:{good:['Good thing.'],attention:['Gap.'],support:[{teacher:'Rakesh Verma',note:'private reason'}],focus:'Reflections.'},by:'Harshit Bhargava',at:'2026-12-06T10:00:00Z'});
 const text=whatsappText(r);
 assert.match(text,/^\*Weekly report · Sunrise Public School\*\n30 Nov – 6 Dec 2026/);
 assert.match(text,/📋 4 lessons planned · 50% ahead/);assert.match(text,/✅ 2 of 3 subjects reviewed/);
 assert.match(text,/\*Support this week:\* Rakesh Verma/);assert.doesNotMatch(text,/private reason/);
 assert.match(text,/attached PDF\.\n— Harshit Bhargava, School Success$/);
 assert.doesNotMatch(text,/\bAI\b|Claude|ChatGPT|Gemini/);
});
