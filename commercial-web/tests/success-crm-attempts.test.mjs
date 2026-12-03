// Calls tried, "Tried, not reached" and escalation (owner decision, 3 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {weeklyReach,dayCounts,toConnect,notReachedSchools,schoolHealth,healthLabel} from '../lib/school-success/my-day.js';
import {schoolCounts} from '../lib/school-success/school-crm.js';
import {readSettings,targetSettingsSchema,targetFunction,DEFAULT_TRIES} from '../lib/school-success/connect-targets.js';

const A='Asha School',B='Bela School',today='2026-12-03'; // Thursday; week 30 Nov – 6 Dec
let n=0;const call=(school,date,outcome)=>({kind:'call',id:String(++n),school,entity:'Principal',name:'X',date,followup:'',notes:'n',outcome,nextAction:'',actionDone:false,status:outcome==='Connected'?'Successfully Resolved':'Open Action Item',archived:false,recordType:'Connect call'});
const target=targetFunction({minimum:2,tries:3,special:[]},[],today);

test('tried counts unanswered calls this week; connected counts towards the target only', () => {
 const rows=[call(A,'2026-12-01','No answer'),call(A,'2026-12-02','Callback requested'),call(A,'2026-12-02','Connected'),call(A,'2026-11-28','No answer'),call(A,'2026-12-01','Not attempted')];
 const w=weeklyReach(rows,[A],today,target)[0];
 assert.equal(w.tried,2);assert.equal(w.completed,1);assert.equal(w.attempts,3);assert.equal(w.remaining,1);assert.equal(w.notReached,false);
 const c=dayCounts(rows,[A],today,target);assert.equal(c.tried,2);assert.equal(c.connected,1);
});

test('three unanswered tries: "Tried, not reached", grey, out of To connect', () => {
 const rows=[call(A,'2026-11-30','No answer'),call(A,'2026-12-01','No answer'),call(A,'2026-12-02','Rescheduled')];
 const w=weeklyReach(rows,[A,B],today,target);assert.equal(w[0].notReached,true);assert.equal(w[1].notReached,false);
 assert.deepEqual(toConnect(rows,[A,B],today,target).map(x=>x.school),[B]);
 assert.deepEqual(notReachedSchools(rows,[A,B],today,target).map(x=>x.school),[A]);
 const h=schoolHealth({rows,schools:[A],today,targetOf:target})[0];assert.equal(h.health,'grey');assert.equal(h.reason,'Tried 3×, not reached');assert.equal(healthLabel('grey'),'Not reached');
 assert.equal(dayCounts(rows,[A,B],today,target).toConnect,2,'only B still counts as to connect');
 assert.equal(weeklyReach(rows,[A],today,targetFunction({minimum:2,tries:4,special:[]},[],today))[0].notReached,false,'Super Admin can raise the number');
});

test('two weeks in a row not reached: escalate', () => {
 const last=[call(A,'2026-11-24','No answer'),call(A,'2026-11-25','No answer'),call(A,'2026-11-26','No answer')];
 const now=[call(A,'2026-12-01','No answer'),call(A,'2026-12-02','No answer'),call(A,'2026-12-03','No answer')];
 const before=[call(A,'2026-11-17','No answer'),call(A,'2026-11-18','No answer'),call(A,'2026-11-19','Callback requested')];
 assert.equal(weeklyReach(last,[A],today,target)[0].escalate,false,'one week only');
 assert.equal(weeklyReach([...last,...now],[A],today,target)[0].escalate,true,'last week and this week');
 assert.equal(weeklyReach([...before,...last],[A],today,target)[0].escalate,true,'the two weeks before this one');
 assert.equal(weeklyReach([...last,...now,call(A,'2026-11-26','Connected')],[A],today,target)[0].escalate,false,'a connected call last week breaks it');
 const c=schoolCounts({entries:[...last,...now],school:A,today,targetOf:target});assert.equal(c.escalate,true);assert.equal(c.attempts,3);
});

test('Super Admin setting: tries, default 3, kept with old settings', () => {
 assert.equal(DEFAULT_TRIES,3);assert.equal(readSettings(JSON.stringify({minimum:2,special:[]})).tries,3);
 assert.equal(readSettings(JSON.stringify({minimum:2,tries:5,special:[]})).tries,5);
 assert.equal(targetSettingsSchema.parse({minimum:2,special:[]}).tries,3);assert.throws(()=>targetSettingsSchema.parse({minimum:2,tries:0,special:[]}));
 assert.equal(targetFunction({minimum:2,special:[]},[],today).tries,3);
 const ui=readFileSync(new URL('../app/school-success/ui/connect-targets.jsx',import.meta.url),'utf8');assert.match(ui,/post\(\{action:'settings',minimum,tries,special\}\)/);
});

test('screens show calls tried', () => {
 const md=readFileSync(new URL('../app/school-success/ui/my-day.jsx',import.meta.url),'utf8');
 assert.match(md,/<Stat label="Calls tried this week" value=\{attempts\}/);assert.match(md,/Tried, not reached <span>/);assert.match(md,/<span>Tried <strong>/);assert.match(md,/\{h\.tried\} tried/);
 const page=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');assert.match(page,/<small>Calls tried this week<\/small><b>\{c\.attempts\}<\/b>/);
});
