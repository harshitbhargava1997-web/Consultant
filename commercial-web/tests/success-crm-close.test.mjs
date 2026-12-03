// Close a call or follow-up that is no longer needed (owner request, 3 December 2026): it leaves the Overview lists,
// never counts as a connected call, and stays in the school's CRM history where it can be reopened.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actionItems,schoolHealth,periodActivity} from '../lib/school-success/my-day.js';
import {callOpen,closedCall,weeklyConnects,crmDue,dashboardCRM,todaysPriorities} from '../lib/school-success/crm.js';
import {schemas} from '../lib/school-success/domain.js';

const S='Demo School',today='2026-12-03';
const call=(id,o={})=>({kind:'call',id,version:'v'+id,school:S,entity:'Principal',name:'Asha',module:'School CRM',date:'2026-10-26',followup:'2026-10-26',notes:'',outcome:'No answer',nextAction:'',actionOwner:'',actionDone:false,status:'Open Action Item',archived:false,recordType:'Connect call',...o});
const rows=[call('1'),call('2',{closed:true}),call('3',{nextAction:'Send brochure',actionOwner:'Me',closed:true}),call('4',{nextAction:'Send brochure',actionOwner:'Me'})];

test('closed calls and follow-ups leave the Overview lists', () => {
 const {overdue}=actionItems(rows,[S],today);
 assert.deepEqual(overdue.map(i=>i.row.id).sort(),['1','4']);
 assert.equal(callOpen(rows[0]),true);assert.equal(callOpen(rows[1]),false);
 assert.equal(crmDue(rows[1],today),false);
 assert.equal(todaysPriorities(rows,[S],today).tasks.filter(r=>r.closed).length,0);
 assert.equal(dashboardCRM(rows,[S],today).pendingCalls,2);
});

test('closing is not a connected call and keeps the call in "calls made"', () => {
 const w=weeklyConnects([call('5',{date:'2026-12-01',followup:'2026-12-02',closed:true})],[S],today)[0];
 assert.equal(w.completed,0);assert.equal(w.scheduled,0);
 const a=periodActivity(rows,[S],'2026-10-26','2026-10-26').schools[0];
 assert.equal(a.callsMade,4,'history counts stay');assert.equal(a.dueItems.length,2,'closed items are not due');
 const h=schoolHealth({rows,schools:[S],today})[0];assert.equal(h.open,2);assert.equal(h.overdue,2);
});

test('the closed flag is saved and read back; a closed call needs no next date', () => {
 const d=schemas.call.parse(closedCall(call('6'),true));assert.equal(d.closed,true);assert.equal(d.notes,'Closed: no longer needed.');
 const old=schemas.call.parse(closedCall(call('7',{outcome:'',followup:'',notes:' Spoke once '}),true));assert.equal(old.notes,'Spoke once');assert.equal(old.outcome,undefined);
 assert.equal(schemas.call.parse(closedCall(call('8',{closed:true}),false)).closed,false);
 const live=readFileSync(new URL('../lib/school-success/live.js',import.meta.url),'utf8'),map=readFileSync(new URL('../lib/school-success/live-mapping.js',import.meta.url),'utf8');
 assert.match(live,/'Call Closed': d\.closed === true/);assert.match(map,/closed: p\['Call Closed'\] === true/);
 const route=readFileSync(new URL('../app/api/school-success/portal/route.js',import.meta.url),'utf8');
 assert.match(route,/!data\.followup && !data\.closed\)/);
});

test('Close on the Overview, Close all overdue, and Close / Reopen on the school CRM page', () => {
 const md=readFileSync(new URL('../app/school-success/ui/my-day.jsx',import.meta.url),'utf8');
 assert.match(md,/✕ Close<\/button>/);assert.match(md,/'✕ Close all '\+closable\+' overdue'/);assert.match(md,/<Group title="Overdue" bulk/);
 assert.match(md,/i\.type!=='ticket'/,'tickets are never closed this way');
 const page=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');
 assert.match(page,/data:closedCall\(r,false\)\}\);await refresh\(\);\},'Reopened/);assert.match(page,/data:closedCall\(r,true\)\}\);await refresh\(\);\},'Closed/);
});
