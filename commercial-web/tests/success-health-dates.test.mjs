// School health with dates and reasons (owner decision, 1 December 2026).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {periodActivity,schoolHealth} from '../lib/school-success/my-day.js';
const A='School A',B='School B',today='2026-12-01';
const call=(id,school,date,outcome,x={})=>({kind:'call',id,school,date,outcome,status:outcome==='Connected'?'Successfully Resolved':'Open Action Item',name:'P',entity:'Principal',notes:'n',...x});
const rows=[
 call('1',A,today,'Connected',{nextAction:'Send PDF',followup:today,actionDone:true}),
 call('2',A,today,'No answer',{followup:'2026-12-03'}),
 call('3',A,'2026-11-28','Callback requested',{followup:today}),          // a call still to make, due today
 call('4',B,'2026-11-25','Connected',{nextAction:'Share plan',followup:'2026-11-27'}), // overdue next action
 call('5',B,today,'Not attempted',{followup:today}),                          // planned call, not a call made
 call('6',A,today,'Connected',{archived:true}),                               // archived: never counted
 {kind:'ticket',id:'t1',school:A,date:today,status:'Open',priority:'High',followup:'2026-12-02',title:'x'},
 {kind:'ticket',id:'t2',school:B,date:'2026-11-20',status:'Resolved',priority:'Low',followup:today,resolvedAt:'2026-12-01T05:00:00Z',title:'y'},
];
test('today: calls made by outcome, follow-ups due with done, tickets opened and resolved',()=>{
 const {schools,totals}=periodActivity(rows,[A,B],today,today),a=schools.find(x=>x.school===A),b=schools.find(x=>x.school===B);
 assert.equal(a.callsMade,2);assert.equal(a.connected,1);assert.deepEqual(a.outcomes,{Connected:1,'No answer':1});
 assert.equal(a.due,2,'next action due today (done) + call back due today');assert.equal(a.dueDone,1);assert.equal(a.dueItems[0].row.id,'3');
 assert.equal(a.ticketsNew,1);assert.equal(b.callsMade,0,'"Not attempted" is not a call made');
 assert.equal(b.due,2,'planned call + resolved ticket due today');assert.equal(b.dueDone,1);assert.equal(b.ticketsResolved,1);
 assert.equal(totals.callsMade,2);assert.equal(totals.schoolsConnected,1);
});
test('this week counts the whole range',()=>{
 const {totals}=periodActivity(rows,[A,B],'2026-11-30','2026-12-06');
 assert.equal(totals.callsMade,2);assert.equal(totals.due,6,'A: 4 (incl. the call back on 3 Dec, the ticket on 2 Dec), B: 2');
 const last=periodActivity(rows,[A,B],'2026-11-23','2026-11-29').totals;
 assert.equal(last.callsMade,2);assert.equal(last.connected,1);assert.equal(last.due,1);
});
test('health says why: overdue, no connected call, calls short, target met',()=>{
 const h=new Map(schoolHealth({rows,schools:[A,B],today,targetOf:()=>2}).map(x=>[x.school,x]));
 assert.equal(h.get(B).health,'red');assert.equal(h.get(B).reason,'1 overdue');
 assert.equal(h.get(A).health,'amber');assert.equal(h.get(A).reason,'1 call short this week');
 const quiet=schoolHealth({rows:[call('9','C','2026-11-20','Connected')],schools:['C'],today,targetOf:()=>1})[0];
 assert.equal(quiet.reason,'No connected call in 11 days');
 assert.equal(schoolHealth({rows:[],schools:['D'],today,targetOf:()=>1})[0].reason,'Never connected');
 assert.equal(schoolHealth({rows:[call('8','E',today,'Connected')],schools:['E'],today,targetOf:()=>1})[0].reason,'Target met');
});
test('School health opens on Today, with the date columns and Right now columns',()=>{
 const ui=readFileSync(new URL('../app/school-success/ui/my-day.jsx',import.meta.url),'utf8');
 assert.match(ui,/useState\('today'\)/);assert.match(ui,/\['today','Today'\],\['thisWeek','This week'\],\['lastWeek','Last week'\],\['thisMonth','This month'\],\['pick','Pick dates'\]/);
 assert.match(ui,/Right now/);assert.match(ui,/onOpenRecord\(late\.row\)/);
});
