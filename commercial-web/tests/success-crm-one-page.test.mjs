// School CRM on one page and pinned schools (owner decision, 1 December 2026).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {readPins,applyPin,pinnedFirst,MAX_PINS} from '../lib/school-success/crm-pins.js';
import {schoolTimeline,schoolCounts,crmExportRows} from '../lib/school-success/school-crm.js';
const S='Sunrise Public School',today='2026-12-01';
test('pins: add in order, unpin, no duplicates, only text, capped',()=>{
 let v={schools:applyPin(null,'B',true)};v={schools:applyPin(v,'A',true)};assert.deepEqual(v.schools,['B','A']);
 assert.deepEqual(applyPin(v,'B',true),['A','B'],'pinning again moves it to the end, once');
 assert.deepEqual(applyPin(v,'B',false),['A']);
 assert.deepEqual(readPins({schools:['A','A',3,'',null,'C']}),['A','C']);
 assert.throws(()=>applyPin(v,'',true),/Choose a school/);assert.throws(()=>applyPin(v,'A','yes'),/pin or unpin/);
 const full={schools:Array.from({length:MAX_PINS},(_,i)=>'S'+i)};assert.throws(()=>applyPin(full,'New',true),/up to 50/);
 assert.deepEqual(pinnedFirst(['A','B','C'],['C','Gone']),{pinned:['C'],others:['A','B']},'a pin for a school you cannot see is ignored');
});
test('pins route: staff only (not school leaders), checks the school, per person by hashed email',()=>{
 const r=readFileSync(new URL('../app/api/school-success/crm-pins/route.js',import.meta.url),'utf8');
 assert.match(r,/a\.role!=='admin'\|\|a\.leader\|\|!a\.email/);assert.match(r,/assertSchool\(a,school\)/);assert.match(r,/checkOrigin\(req\)/);
 assert.match(r,/'crmPins:'\+createHash\('sha256'\)\.update\(String\(email\)\.trim\(\)\.toLowerCase\(\)\)/);
 assert.match(r,/store\.put\(k,\{schools,updatedAt/);
});
const rows=[
 {kind:'call',id:'1',school:S,date:'2026-11-30',outcome:'Connected',status:'Successfully Resolved',name:'Mrs. K',entity:'Principal',notes:'Weekly plan',nextAction:'Share reminder',followup:'2026-12-01',actionDone:false},
 {kind:'call',id:'2',school:S,date:'2026-11-27',outcome:'No answer',status:'Open Action Item',name:'Mr. S',entity:'Owner',notes:'Try again',followup:'2026-11-29'},
 {kind:'ticket',id:'3',school:S,date:'2026-11-28',status:'Open',priority:'High',title:'Logins',description:'Two teachers',followup:'2026-12-01'},
 {kind:'ticket',id:'4',school:S,date:'2026-11-20',status:'Resolved',priority:'Normal',title:'Old',description:'x',resolution:'done'},
 {kind:'call',id:'5',school:S,date:'2026-08-14',archived:true,outcome:'Connected',status:'Successfully Resolved',name:'Mr. S',entity:'Owner',notes:'Renewal'},
 {kind:'ticket',id:'6',school:'Other',date:'2026-11-30',status:'Open',priority:'Low',title:'Elsewhere',description:'x',followup:'2026-12-02'}
];
test('archived calls, tickets and notes show only under Archived, read from the whole history',()=>{
 const notes=[{id:'n1',text:'Live note',at:'2026-11-20T10:00:00Z'},{id:'n2',text:'Old note',at:'2026-09-01T10:00:00Z',archived:true}];
 const all=schoolTimeline({entries:rows,notes,school:S});
 assert.ok(!all.some(i=>i.row.id==='5'||i.row.id==='n2'),'archived items never show under All');
 const old=schoolTimeline({entries:rows,notes,school:S,filter:'archived'});
 assert.deepEqual(old.map(i=>[i.type,i.row.kind,i.row.id]),[['archived','note','n2'],['archived','call','5']]);
});
test('school header counts: connected calls against target, open tickets, follow-ups due',()=>{
 const c=schoolCounts({entries:rows,school:S,today,targetOf:()=>2});
 assert.equal(c.connected,1);assert.equal(c.target,2);assert.equal(c.remaining,1);
 assert.equal(c.openTickets,1);assert.equal(c.ticketsDue,1);
 assert.equal(c.overdue,1,'the unanswered call due 29 Nov');assert.equal(c.due,3,'overdue call + today\'s follow-up + today\'s ticket');
});
test('export: this school\'s calls and tickets, archived included and marked',()=>{
 const e=crmExportRows(rows,S);assert.equal(e.length,5);assert.ok(e.every(r=>r.School===S));
 assert.equal(e.find(r=>r.Title==='Logins').Priority,'High');assert.equal(e.filter(r=>r.Archived==='Yes').length,1);
});
test('the school page updates tickets and calls in place and has no separate records screen',()=>{
 const page=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');
 assert.match(page,/<TicketEdit r=\{r\}/);assert.match(page,/<CallEdit r=\{r\}/);assert.match(page,/<ScriptCard school=\{current\}/);
 assert.match(page,/kind:'ticket',id:r\.id,version:r\.version/,'ticket updates keep the version check');
 assert.match(page,/kind:'call',id:r\.id,version:r\.version/);
 assert.doesNotMatch(page,/onOpenRecord|onAllRecords/);
 const bar=readFileSync(new URL('../app/school-success/ui/filter-bar.jsx',import.meta.url),'utf8');
 assert.match(bar,/<optgroup label="📌 Pinned">/);
});
