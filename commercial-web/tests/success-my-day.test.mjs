// "My day" on the Overview (owner decision, 30 November 2026): action list, schools to connect, school health,
// Teachers active, and Super Admin's Consultant filter and cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actionItems,schoolHealth,dayCounts,toConnect,callsText,callsThisWeek,consultantIndex,filterSchools,phoneLinks,schoolContact,lastConnected,UNASSIGNED} from '../lib/school-success/my-day.js';

const TODAY='2026-12-02'; // Wednesday; the week is Mon 30 Nov – Sun 6 Dec
const call=(id,school,extra={})=>({kind:'call',id,version:'v'+id,school,entity:'Principal',name:'Meera Rao',date:'2026-11-30',followup:'',notes:'N',outcome:'Connected',status:'Successfully Resolved',recordType:'Connect call',archived:false,nextAction:'',actionDone:false,...extra});
const ticket=(id,school,extra={})=>({kind:'ticket',id,school,title:'T'+id,description:'D',status:'Open',priority:'Normal',date:'2026-11-27',followup:'2026-12-02',archived:false,...extra});
const rows=[
 // Sunrise: a connected call last week with an agreed follow-up now overdue; a high ticket overdue.
 call('c1','Sunrise',{date:'2026-11-24',nextAction:'Send weekly summary PDF',actionOwner:'Priya',followup:'2026-11-29',name:'Rajesh Gupta',entity:'Owner'}),
 ticket('t1','Sunrise',{priority:'High',followup:'2026-11-29'}),
 // Green Valley: no answer, call back today; one connected call this week; a ticket later this week.
 call('c2','Green Valley',{date:'2026-12-01',outcome:'No answer',status:'Open Action Item',followup:'2026-12-02',name:'Kavita Sharma'}),
 call('c3','Green Valley',{date:'2026-12-01'}),
 ticket('t2','Green Valley',{status:'In Progress',followup:'2026-12-04'}),
 // Shanti Niketan: two connected calls this week (on target); a resolved ticket.
 call('c4','Shanti Niketan',{date:'2026-11-30'}),call('c5','Shanti Niketan',{date:'2026-12-02'}),
 ticket('t3','Shanti Niketan',{status:'Resolved',resolution:'Done'}),
 // Archived and historical rows never appear.
 call('c6','Shanti Niketan',{date:'2026-12-01',outcome:'No answer',status:'Open Action Item',followup:'2026-11-20',archived:true}),
 // Another school outside the scope.
 ticket('t4','Other',{followup:'2026-11-01'}),
 {kind:'contact',id:'k1',school:'Green Valley',entity:'Principal',name:'Kavita Sharma',phone:'98765 43210'},
 {kind:'contact',id:'k2',school:'Sunrise',entity:'Owner',name:'Rajesh Gupta',phone:'+44 20 7946 0958'}
];
const SCHOOLS=['Sunrise','Green Valley','Shanti Niketan','Little Steps'];

test('action list: overdue, today and later this week; archived, resolved and other schools left out', () => {
 const a=actionItems(rows,SCHOOLS,TODAY);
 assert.deepEqual(a.overdue.map(i=>[i.type,i.row.id]),[['followup','c1'],['ticket','t1']]);
 assert.equal(a.overdue[0].title,'Send weekly summary PDF');
 assert.match(a.overdue[0].detail,/Agreed with Rajesh Gupta \(Owner\) on 2026-11-24 · Priya/);
 assert.deepEqual(a.today.map(i=>[i.type,i.row.id]),[['call','c2']]);
 assert.match(a.today[0].detail,/Last try 2026-12-01: no answer/);
 assert.deepEqual(a.week.map(i=>i.row.id),['t2']);
 // A follow-up marked done no longer appears; the connected call itself is not an action.
 const done=actionItems(rows.map(r=>r.id==='c1'?{...r,actionDone:true}:r),SCHOOLS,TODAY);
 assert.deepEqual(done.overdue.map(i=>i.row.id),['t1']);
 // Items after this Sunday wait for next week.
 assert.equal(actionItems([ticket('x','Sunrise',{followup:'2026-12-07'})],SCHOOLS,TODAY).week.length,0);
});

test('to connect, calls made and the four numbers', () => {
 assert.deepEqual(toConnect(rows,SCHOOLS,TODAY).map(w=>[w.school,w.completed,w.remaining]),[['Little Steps',0,2],['Sunrise',0,2],['Green Valley',1,1]]);
 assert.deepEqual(callsThisWeek(rows,SCHOOLS,TODAY).map(c=>c.id),['c5','c2','c3','c4'],'newest first; archived and last week\'s calls left out');
 const n=dayCounts(rows,SCHOOLS,TODAY);
 assert.deepEqual({overdue:n.overdue,today:n.today,openTickets:n.openTickets,highTickets:n.highTickets,connected:n.connected,target:n.target,toConnect:n.toConnect,callsMade:n.callsMade},{overdue:2,today:1,openTickets:2,highTickets:1,connected:3,target:8,toConnect:5,callsMade:4});
 assert.deepEqual(n.outcomes,{Connected:3,'No answer':1});
 assert.deepEqual([n.schoolsConnected,n.schools],[2,4],'Green Valley and Shanti Niketan have a connected call this week');
 // No weekly minimum (target 0): the counts are still there, shown without "/ 0".
 const zero=dayCounts(rows,SCHOOLS,TODAY,()=>0);
 assert.deepEqual([zero.connected,zero.target,zero.toConnect,zero.callsMade,zero.schoolsConnected],[3,0,0,4,2]);
 assert.equal(toConnect(rows,SCHOOLS,TODAY,()=>0).length,0);
 assert.deepEqual([callsText(3,8),callsText(3,0),callsText(1,2,' of '),callsText(1,0,' of ')],['3 / 8','3','1 of 2','1']);
});

test('school health: red, amber, green; Teachers active = planned at least one lesson this week', () => {
 const roster=[{school:'Sunrise',name:'Asha'},{school:'Sunrise',name:'Ravi'},{school:'Green Valley',name:'Neha'},{school:'Shanti Niketan',name:'Om'}];
 const planners=[{school:'Sunrise',teacher:'Asha'},{school:'Sunrise',teacher:'Someone not on the roster'},{school:'Shanti Niketan',teacher:'Om'}];
 const h=schoolHealth({rows,schools:SCHOOLS,today:TODAY,roster,planners,consultantsOf:s=>s==='Sunrise'?['Priya']:[]});
 const by=Object.fromEntries(h.map(x=>[x.school,x]));
 assert.equal(by.Sunrise.health,'red','overdue items');
 assert.equal(by['Little Steps'].health,'red','never connected');
 assert.equal(by['Green Valley'].health,'amber','connected recently but below target');
 assert.equal(by['Shanti Niketan'].health,'green');
 assert.deepEqual(h.map(x=>x.school),['Little Steps','Sunrise','Green Valley','Shanti Niketan'],'red first');
 assert.deepEqual([by.Sunrise.active,by.Sunrise.teachers],[1,2]);
 assert.deepEqual([by['Green Valley'].active,by['Green Valley'].teachers],[0,1]);
 assert.equal(by.Sunrise.lastConnected,'2026-11-24');assert.deepEqual(by.Sunrise.consultants,['Priya']);
 assert.equal(by['Green Valley'].open,2,'the unanswered call and the ticket');
 assert.equal(schoolHealth({rows,schools:['Sunrise'],today:TODAY,roster}).at(0).active,null,'not loaded yet');
 assert.equal(lastConnected(rows,'Little Steps'),'');
});

test('Super Admin: consultant filter, unassigned schools and cards', () => {
 const people=[{userId:'u1',name:'Priya',schools:['Sunrise','Green Valley']},{userId:'u2',name:'Rahul',schools:['Green Valley','Gone School']}];
 const idx=consultantIndex(people,SCHOOLS);
 assert.deepEqual(idx.consultantsOf('Green Valley'),['Priya','Rahul']);
 assert.deepEqual(idx.unassigned,['Shanti Niketan','Little Steps']);
 assert.deepEqual(filterSchools('',people,SCHOOLS),SCHOOLS);
 assert.deepEqual(filterSchools('u2',people,SCHOOLS),['Green Valley'],'only schools in the workspace');
 assert.deepEqual(filterSchools(UNASSIGNED,people,SCHOOLS),['Shanti Niketan','Little Steps']);
 assert.deepEqual(filterSchools('nobody',people,SCHOOLS),[]);
});

test('one-tap call and WhatsApp links', () => {
 assert.deepEqual(phoneLinks('98765 43210'),{tel:'tel:9876543210',whatsapp:'https://wa.me/919876543210'});
 assert.deepEqual(phoneLinks('+44 20 7946 0958'),{tel:'tel:+442079460958',whatsapp:'https://wa.me/442079460958'});
 assert.equal(phoneLinks('123'),null);assert.equal(phoneLinks(''),null);
 assert.equal(schoolContact(rows,'Green Valley','Owner').name,'Kavita Sharma','falls back to the Principal');
 assert.equal(schoolContact(rows,'Sunrise','Owner').entity,'Owner');
 assert.equal(schoolContact(rows,'Little Steps'),null);
});

test('server: My day is for consultants and Super Admin; Teachers active reads only names and dates in scope', () => {
 const route=readFileSync(new URL('../app/api/school-success/my-day/route.js',import.meta.url),'utf8');
 assert.match(route,/if\(a\.role!=='admin'\)throw Error\('403:/);
 assert.match(route,/assertConsultant\(a\)/,'school leaders do not get My day');
 assert.match(route,/a\.isSuperAdmin\?consultants\(\):null/,'only Super Admin sees the consultant list');
 assert.doesNotMatch(route,/email:/,'no consultant emails are sent');
 const live=readFileSync(new URL('../lib/school-success/live.js',import.meta.url),'utf8');
 const fn=live.slice(live.indexOf('export async function weekPlanners'),live.indexOf('// Day status (owner decision'));
 assert.match(fn,/readScope\(a,true\)/);assert.match(fn,/select:'Center,FullName,planned_lesson_on'/);
 assert.match(fn,/allowed&&!allowed\.has\(r\.Center\)/,'rows outside the caller\'s schools are dropped again');
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/page === 'Overview' && <><MyDay /);
});
