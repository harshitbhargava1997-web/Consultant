// One page per teacher for school leaders (14 December 2026): counted from data already loaded, nothing new stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {teacherSummary,teacherClasses,visitSummary,teacherList,lastDays} from '../lib/school-success/teacher-hub.js';

const W={key:'w1',text:'Weekly review · 23 Nov – 29 Nov 2026 · Grade 2 A · English (2 periods)\n\nPlanning · A\n\nFocus for next week\nExit tickets',date:'2026-11-25T06:00:00.000Z',by:'Meera Rao, Principal',
 weekly:{weekStart:'2026-11-23',weekEnd:'2026-11-29',grade:'Grade 2',section:'A',subject:'English',periods:2,review:null}};
const L=o=>({key:o.recordId,school:'S',grade:'Grade 2',section:'A',topic:'Topic '+o.recordId,activities:[],writing:[],remedial:[],portfolio:[],feedback:null,reviews:[],...o});
const lessons=[
 L({recordId:'11',teacher:'Asha',subject:'English',plannedDate:'2026-11-23',activities:[{},{}],feedback:{weekly:W.weekly},reviews:[{...W,notedAt:'2026-11-26T04:00:00.000Z'}]}),
 L({recordId:'12',teacher:'Asha',subject:'English',plannedDate:'2026-11-24',writing:[{}],feedback:{weekly:W.weekly},reviews:[W]}),
 L({recordId:'13',teacher:'Asha',subject:'Hindi',section:'B',grade:'Grade 3',plannedDate:'2026-11-24'}),
 L({recordId:'14',teacher:'Asha',subject:'EVS',section:'Not Applicable',grade:'Nursery',plannedDate:'2026-11-10'}),
 L({recordId:'21',teacher:'Ravi',subject:'Mathematics',grade:'Grade 4',section:'B',plannedDate:'2026-11-24',
  reviews:[{key:'p1',text:'Planning · B\nGood place-value cards.',date:'2026-11-24T10:00:00.000Z',by:'Harshit',weekly:null,notedAt:''}],feedback:{text:'x'}}),
 L({recordId:'31',teacher:'Meena',subject:'English',plannedDate:'2026-11-18'})];
const roster=['Asha','Ravi','Meena','Sunil'].map(name=>({school:'S',name}));
const today='2026-11-25';

test('a teacher’s classes and subjects come from their loaded lessons; "Not Applicable" sections are dropped',()=>{
 assert.deepEqual(teacherClasses(lessons,'Asha'),{classes:['Grade 2 A','Grade 3 B','Nursery'],subjects:['English','EVS','Hindi']});
 assert.deepEqual(teacherClasses(lessons,'Sunil'),{classes:[],subjects:[]});
});

test('teacher page: this week from Monday, feedback from the last 30 days with Noted counts',()=>{
 assert.deepEqual(lastDays(today),{from:'2026-10-27',to:'2026-11-25'});
 const s=teacherSummary(lessons,roster,'Asha',today);
 assert.equal(s.week.periods,3,'the 10 November lesson is not this week');assert.equal(s.week.reviewed,2);assert.equal(s.week.awaiting,1,'Hindi awaits review');
 assert.equal(s.week.files,3);assert.equal(s.week.lastDate,'2026-11-24');
 assert.equal(s.feedback.count,1,'one weekly review, listed once');assert.equal(s.feedback.waiting,0,'noted');
 const r=teacherSummary(lessons,roster,'Ravi',today);assert.equal(r.feedback.count,1);assert.equal(r.feedback.waiting,1);
 const none=teacherSummary(lessons,roster,'Sunil',today);assert.equal(none.week.periods,0);assert.equal(none.feedback.count,0);assert.deepEqual(none.week.subjects,[]);
});

test('visits: shared, drafts, waiting for Noted and the latest date, for that teacher only',()=>{
 const v=[{teacher:'Asha',status:'shared',notedAt:null,content:{date:'2026-11-20'}},{teacher:'Asha',status:'draft',content:{date:'2026-11-12'}},
  {teacher:'Asha',status:'shared',notedAt:'2026-11-05',content:{date:'2026-11-04'}},{teacher:'Ravi',status:'shared',content:{date:'2026-11-22'}}];
 assert.deepEqual(visitSummary(v,'Asha'),{count:3,shared:2,drafts:1,waiting:1,last:'2026-11-20'});
 assert.deepEqual(visitSummary(v,'Meena'),{count:0,shared:0,drafts:0,waiting:0,last:''});
 assert.deepEqual(visitSummary(null,'Asha').count,0);
});

test('teacher list: weakest score first with the scorecard on (no score last); otherwise no plan this week first',()=>{
 const scores=[{teacher:'Asha',overall:72,colour:'amber',reason:'Watch: evidence'},{teacher:'Ravi',overall:41,colour:'red',reason:'Low: reviews'},{teacher:'Meena',overall:null}];
 assert.deepEqual(teacherList(lessons,roster,today,scores).map(t=>[t.name,t.score]),[['Ravi',41],['Asha',72],['Meena',null],['Sunil',null]]);
 assert.deepEqual(teacherList(lessons,roster,today,null).map(t=>[t.name,t.periods]),[['Meena',0],['Sunil',0],['Asha',3],['Ravi',1]]);
 assert.equal(teacherList(lessons,roster,today,null).find(t=>t.name==='Asha').awaiting,1);
});

test('leader app: Teachers opens the teacher list with one page per teacher, scorecard or not',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 assert.match(src,/teachers:\[\['teachers','Teachers','Teachers'\],\['visits','Classroom visits','Visits'\]/);
 assert.match(src,/if\(tab==='teachers'\)return shell\(/,'no longer only with the scorecard on');
 const hub=readFileSync(new URL('../app/school-success/ui/teacher-hub.jsx',import.meta.url),'utf8');
 assert.match(hub,/scOn\?\{action:'school',school,from:r30\.from,to:r30\.to\}:null/,'the scorecard is only asked for when switched on');
 assert.match(hub,/action:'list',school,from:r30\.from,to:r30\.to/,'visits: the last 30 days');
});
