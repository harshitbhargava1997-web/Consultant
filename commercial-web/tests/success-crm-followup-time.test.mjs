// CRM follow-up (owner request, 3 December 2026): "Pick date" keeps the calendar open (it used to jump back to
// "Tomorrow"), and a follow-up can have an optional time, shown and ordered on the Overview.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actionItems} from '../lib/school-success/my-day.js';
import {schemas} from '../lib/school-success/domain.js';

const S='Demo School',today='2026-12-03';
const call=(id,o={})=>({kind:'call',id,school:S,entity:'Principal',name:'Asha',module:'School CRM',date:'2026-12-02',followup:today,notes:'n',outcome:'Callback requested',nextAction:'',actionOwner:'',actionDone:false,status:'Open Action Item',archived:false,recordType:'Connect call',...o});

test('time is checked, optional and saved with the follow-up date', () => {
 assert.equal(schemas.call.parse(call('1',{followupTime:'16:30'})).followupTime,'16:30');
 assert.equal(schemas.call.parse(call('2')).followupTime,'');
 assert.throws(()=>schemas.call.parse(call('3',{followupTime:'25:00'})));
 const live=readFileSync(new URL('../lib/school-success/live.js',import.meta.url),'utf8'),map=readFileSync(new URL('../lib/school-success/live-mapping.js',import.meta.url),'utf8');
 assert.match(live,/'Next Follow-up Time': d\.followup \? d\.followupTime \|\| '' : ''/);assert.match(map,/followupTime: string\(p\['Next Follow-up Time'\]\)\.slice\(0, 5\)/);
});

test('the Overview orders the day by time, untimed last, and shows the time', () => {
 const items=actionItems([call('a'),call('b',{followupTime:'16:30'}),call('c',{followupTime:'09:15'})],[S],today).today;
 assert.deepEqual(items.map(i=>i.row.id),['c','b','a']);assert.equal(items[0].time,'09:15');
 const md=readFileSync(new URL('../app/school-success/ui/my-day.jsx',import.meta.url),'utf8');assert.match(md,/dueText\(item\.due,today,item\.time\)/);
});

test('Pick date stays on the calendar and the forms send the time', () => {
 const page=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');
 assert.match(page,/const quick=picking\?'':/);assert.match(page,/type="time" aria-label="Follow-up time"/);
 assert.equal((page.match(/followupTime:f\.followup\?f\.followupTime:''/g)||[]).length,2,'log call and update call');
});
