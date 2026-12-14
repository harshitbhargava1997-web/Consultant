// Leader Home (14 December 2026): only things to act on, counted from loaded data; empty lines are left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {principalActions,ownerActions,planWeek,awaitingSubjects,weekTrend} from '../lib/school-success/leader-actions.js';

const L=o=>({key:o.recordId,school:'S',grade:'Grade 2',section:'A',topic:'T',activities:[],writing:[],remedial:[],portfolio:[],feedback:null,reviews:[],...o});
const today='2026-12-16';// Wednesday
const roster=['Asha','Ravi','Meena'].map(name=>({school:'S',name}));
const rev=(date,notedAt=null)=>({key:'r'+date,text:'Planning · A',date:date+'T06:00:00.000Z',by:'P',weekly:null,notedAt});

test('no plan: this week from Tuesday; on Monday and Sunday it looks at last week',()=>{
 assert.deepEqual(planWeek('2026-12-16'),{from:'2026-12-14',to:'2026-12-16',label:'this week'});
 assert.deepEqual(planWeek('2026-12-14'),{from:'2026-12-07',to:'2026-12-12',label:'last week'});
 assert.equal(planWeek('2026-12-20').label,'last week');
});

test('principal: awaiting subjects oldest first, no plan, old un-noted feedback, follow-ups, own drafts, admission calls',()=>{
 const lessons=[
  L({recordId:'1',teacher:'Asha',subject:'English',plannedDate:'2026-12-15'}),
  L({recordId:'2',teacher:'Asha',subject:'Hindi',plannedDate:'2026-12-08',feedback:{text:'x'},reviews:[rev('2026-12-09')]}),
  L({recordId:'3',teacher:'Ravi',subject:'Maths',plannedDate:'2026-12-02'}),
  L({recordId:'4',teacher:'Ravi',subject:'EVS',plannedDate:'2026-12-10',feedback:{text:'x'},reviews:[rev('2026-12-15')]})];
 const a=principalActions({lessons,roster,today,
  visits:[{teacher:'Meena',status:'draft',mine:true,content:{date:'2026-12-12'}},{teacher:'Asha',status:'draft',mine:false,content:{date:'2026-12-11'}},{teacher:'Ravi',status:'shared',mine:true,content:{date:'2026-12-10'}}],
  parents:{followUps:[{teacher:'Asha',due:true},{teacher:'Ravi',due:false}]},growth:{addon:true,calls:[{},{}]}});
 assert.deepEqual(a.map(x=>[x.id,x.count]),[['review',2],['noplan',2],['noted',1],['parents',1],['drafts',1],['admissions',2]]);
 assert.deepEqual(a[0].go,{kind:'week',teacher:'Ravi',group:a[0].go.group,week:'2026-11-30'},'the oldest week opens first');
 assert.match(a[0].detail,/^Ravi · Maths · Grade 2 A · Asha · English · Grade 2 A$/);
 assert.match(a[1].title,/no plan this week/);assert.equal(a[1].detail,'Meena · Ravi (last plan 10 Dec)');
 assert.equal(a[2].detail,'Older than 3 days · Asha','the 15 Dec review is too new to chase');
 assert.equal(a[4].detail,'Meena · 12 Dec','only my own drafts');
});

test('principal: nothing to do gives an empty list; switched-off parts are left out',()=>{
 const lessons=['Asha','Ravi','Meena'].map((t,i)=>L({recordId:'x'+i,teacher:t,subject:'English',plannedDate:'2026-12-15',feedback:{text:'x'},reviews:[rev('2026-12-15','2026-12-15T09:00:00.000Z')]}));
 assert.deepEqual(principalActions({lessons,roster,today,visits:null,parents:null,growth:{addon:false,calls:[{}]}}),[]);
});

test('management: reviews waiting more than 5 days, falling evidence over three full weeks, low scores, admissions',()=>{
 const f=n=>Array.from({length:n},()=>({}));
 const lessons=[
  ...[0,1,2,3].map(i=>L({recordId:'a'+i,teacher:'Asha',subject:'English',plannedDate:['2026-11-23','2026-11-24','2026-11-25','2026-11-26'][i],activities:i<3?f(1):[]})),// 75%
  ...[0,1,2,3].map(i=>L({recordId:'b'+i,teacher:'Asha',subject:'English',plannedDate:['2026-12-01','2026-12-02','2026-12-03','2026-12-04'][i],activities:i<2?f(1):[]})),// 50%
  ...[0,1,2,3].map(i=>L({recordId:'c'+i,teacher:'Asha',subject:'English',plannedDate:['2026-12-07','2026-12-08','2026-12-09','2026-12-10'][i],activities:i<1?f(1):[]})),// 25%
  L({recordId:'d',teacher:'Ravi',subject:'Maths',plannedDate:'2026-12-14'})];
 const w=weekTrend(lessons,today);
 assert.deepEqual(w.map(x=>[x.from,x.lessons,x.evidencePct]),[['2026-11-23',4,75],['2026-11-30',4,50],['2026-12-07',4,25]]);
 const a=ownerActions({lessons,roster,today,scores:[{teacher:'Asha',overall:37,colour:'red'},{teacher:'Ravi',overall:80,colour:'green'}],growth:{addon:true,calls:[{}]}});
 assert.deepEqual(a.map(x=>[x.id,x.count]),[['stale',3],['trend-evidencePct','↓'],['low',1],['admissions',1]]);
 assert.equal(a[0].detail,'Principal’s and coordinators’ queue · oldest from 26 Nov','Ravi’s 14 Dec subject is too new');
 assert.equal(a[1].detail,'75% → 50% → 25% of lessons with evidence');
 assert.equal(a[2].detail,'Asha 37');
 assert.equal(awaitingSubjects(lessons,roster,today).length,4);
});

test('management: a rising or flat trend and a scorecard that is off add nothing',()=>{
 const lessons=[L({recordId:'1',teacher:'Asha',subject:'English',plannedDate:'2026-12-15',feedback:{text:'x'}})];
 assert.deepEqual(ownerActions({lessons,roster,today,scores:null,growth:null}),[]);
});

test('leader app: Home shows the action list for principals and management, with counts only underneath',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 assert.match(src,/owner\?ownerActions\(/);assert.match(src,/principalActions\(/);
 assert.match(src,/owner\?'Needs your attention':'Needs you today'/);
 assert.doesNotMatch(src,/<h3>Your teachers<\/h3>/,'the teacher list lives under Teachers now');
});

test('rangeFor: last 30 days ends today',async()=>{
 const {rangeFor}=await import('../lib/school-success/leader-home.js');
 assert.deepEqual(rangeFor('last30','2026-12-14'),{from:'2026-11-15',to:'2026-12-14'});
});

test('screens take the shared dates and hide their own date controls only when given',()=>{
 const sc=readFileSync(new URL('../app/school-success/ui/scorecard.jsx',import.meta.url),'utf8');
 const pc=readFileSync(new URL('../app/school-success/ui/parents.jsx',import.meta.url),'utf8');
 const lp=readFileSync(new URL('../app/school-success/ui/leader-lesson-pdf.jsx',import.meta.url),'utf8');
 assert.match(sc,/\{!\(from&&to\)&&<RangeChips r=\{own\}\/>\}/);
 assert.match(pc,/\{!shared&&<div className="ta-filters" role="group" aria-label="Dates">/);
 assert.match(lp,/\{!shared&&<div className="la-selects">/);
 assert.match(lp,/if\(shared\|\|!from\|\|!to\|\|tooLong\|\|loaded\)return;/,'the leader app loads the shared dates, not the PDF card');
});

test('rangeFor: last 7 days ends today, so Monday is not empty',async()=>{
 const {rangeFor}=await import('../lib/school-success/leader-home.js');
 assert.deepEqual(rangeFor('last7','2026-12-14'),{from:'2026-12-08',to:'2026-12-14'});
});
