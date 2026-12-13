import test from 'node:test';
import assert from 'node:assert/strict';
import {schoolScorecard,overallOf,colourOf,reasonOf,scoreRange,DEFAULT_WEIGHTS,MIN_ITEMS} from '../lib/school-success/scorecard.js';

const today='2026-12-13';
let id=100;
// A lesson planned on `day`, submitted `gap` days after it (negative = ahead), with or without evidence.
const lesson=(teacher,day,{gap=-1,evidence=false,type='regular'}={})=>{const sub=new Date(Date.parse(day+'T10:00:00Z')+gap*86400000).toISOString();
 return {recordId:String(id++),teacher,plannedDate:day,submittedAt:sub,periodType:type,activities:evidence?[{}]:[],writing:[],remedial:[],portfolio:[],reflections:[],reviews:[]};};
const base={from:'2026-11-14',to:today,today};

test('planning, evidence and the overall use only areas with enough data', () => {
 const lessons=[lesson('Asha','2026-12-01'),lesson('Asha','2026-12-02'),lesson('Asha','2026-12-03',{gap:2}),lesson('Asha','2026-12-04',{evidence:true})];
 const s=schoolScorecard({...base,lessons,teachers:['Asha']});
 const a=s.teachers[0];
 assert.equal(a.areas.planning.score,75);
 assert.equal(a.areas.planning.detail,'3 of 4 planned on time');
 assert.equal(a.areas.evidence.score,25);
 assert.equal(a.areas.quality.score,null);           // no ratings
 assert.equal(a.areas.parent.pending,true);
 assert.equal(a.areas.responsiveness.score,null);
 // Only planning (20) and evidence (25) count: (75*20+25*25)/45 = 47.2
 assert.equal(a.overall,47);
 assert.equal(a.colour,'red');
 assert.equal(a.reason,'Low: evidence');
});

test('substitute periods are not counted; lessons today or later need no evidence yet', () => {
 const lessons=[lesson('B','2026-12-10',{type:'substitute'}),lesson('B','2026-12-11',{evidence:true}),lesson('B','2026-12-12',{evidence:true}),lesson('B','2026-12-12',{evidence:true}),lesson('B',today),lesson('B','2026-12-14')];
 const b=schoolScorecard({...base,lessons}).teachers[0];
 assert.equal(b.lessons,4);                // 5 regular in range (14th is outside), the substitute left out
 assert.equal(b.areas.evidence.detail,'3 of 3 lessons with evidence');
 assert.equal(b.areas.evidence.score,100);
});

test('teaching quality: latest version of each review, weekly once, plus shared visit rubrics', () => {
 const ls=[lesson('C','2026-12-01'),lesson('C','2026-12-02')];
 const rows=[
  {record_id:ls[0].recordId,review_id:'r1',updated_at:'2026-12-02T05:00:00Z',review:{planning:{level:'C'}}},
  {record_id:ls[0].recordId,review_id:'r1b',root:'r1',updated_at:'2026-12-03T05:00:00Z',review:{planning:{level:'A'},execution:{level:'B'}}},
  {record_id:ls[0].recordId,review_id:'w1',updated_at:'2026-12-05T05:00:00Z',weekly:{review:{execution:{level:'B'}}}},
  {record_id:ls[1].recordId,review_id:'w1',updated_at:'2026-12-05T05:00:00Z',weekly:{review:{execution:{level:'B'}}}}];
 const visits=[{status:'shared',teacher:'C',sharedAt:'2026-12-04T05:00:00Z',notedAt:'2026-12-05T05:00:00Z',content:{rubrics:{Pedagogy:'A'}}},
  {status:'draft',teacher:'C',content:{rubrics:{Pedagogy:'C'}}}];
 const c=schoolScorecard({...base,lessons:ls,reviewRows:rows,visits}).teachers[0];
 // A 100, B 70 (edited review), B 70 (weekly, once), A 100 (visit); the draft and the old C are ignored.
 assert.equal(c.areas.quality.items,4);
 assert.equal(c.areas.quality.score,85);
});

test('responsiveness: noted within 7 days; recent un-noted feedback is not due yet', () => {
 const fb=[{teacher:'D',date:'2026-12-01T05:00:00Z',notedAt:'2026-12-03T05:00:00Z'},
  {teacher:'D',date:'2026-12-01T05:00:00Z',notedAt:'2026-12-12T05:00:00Z'},   // noted late
  {teacher:'D',date:'2026-12-02T05:00:00Z',notedAt:null},                     // overdue
  {teacher:'D',date:'2026-12-03T05:00:00Z',notedAt:'2026-12-04T05:00:00Z'},
  {teacher:'D',date:'2026-12-12T05:00:00Z',notedAt:null}];                    // 1 day old: not due
 const d=schoolScorecard({...base,feedback:fb,teachers:['D']}).teachers[0];
 assert.equal(d.areas.responsiveness.detail,'2 of 4 noted within 7 days');
 assert.equal(d.areas.responsiveness.score,50);
});

test('teachers with no data sort last; the school adds everyone up', () => {
 const lessons=[...['2026-12-01','2026-12-02','2026-12-03'].map(d=>lesson('E',d,{evidence:true})),...['2026-12-01','2026-12-02','2026-12-03'].map(d=>lesson('F',d,{gap:1}))];
 const s=schoolScorecard({...base,lessons,teachers:['G','E','F']});
 assert.deepEqual(s.teachers.map(t=>t.teacher),['F','E','G']);
 assert.equal(s.teachers[2].overall,null);
 assert.equal(s.teachers[2].reason,'Not enough data yet');
 assert.equal(s.school.areas.planning.detail,'3 of 6 planned on time');
 assert.equal(s.school.areas.evidence.score,50);
 assert.equal(s.school.teachers,3);
 assert.equal(s.school.needSupport,1);
});

test('helpers: weights, colours, reasons, ranges', () => {
 assert.deepEqual(DEFAULT_WEIGHTS,{planning:20,evidence:25,quality:25,parent:20,responsiveness:10});
 assert.equal(MIN_ITEMS,3);
 assert.equal(overallOf({a:{key:'planning',score:null}}),null);
 assert.equal(colourOf(75),'green');assert.equal(colourOf(74),'amber');assert.equal(colourOf(49),'red');assert.equal(colourOf(null),'none');
 assert.equal(reasonOf({planning:{score:80}},80),'On track');
 assert.equal(reasonOf({planning:{score:80},evidence:{score:60}},70),'Watch: evidence');
 assert.deepEqual(scoreRange('last30',today),{from:'2026-11-14',to:today});
 assert.deepEqual(scoreRange('month',today),{from:'2026-12-01',to:today});
 assert.deepEqual(scoreRange('lastMonth','2026-03-05'),{from:'2026-02-01',to:'2026-02-28'});
});
