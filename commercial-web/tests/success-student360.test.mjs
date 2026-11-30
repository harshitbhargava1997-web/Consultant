// Student 360° in the admin portal (owner decision, 30 November 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyCheck} from '../lib/school-success/library-checks.js';
import {classStats,checkEvents,overview,onTime,schoolDaysBetween,latestGroup} from '../lib/school-success/student360.js';

const book={id:'lkg-reading-book',title:'Reading Book',grade:'LKG',groups:[{n:1,letters:['a','b']},{n:2,letters:['e','f']}]};
const students=[{id:'k1',roll:'1',name:'Aarav'},{id:'k2',roll:'2',name:'Diya'},{id:'k3',roll:'3',name:'Kabir'},{id:'k4',roll:'4',name:'Meera'}];
const ids=students.map(s=>s.id),by={name:'Asha',role:'Teacher'};
function build(){
 let r=null;const put=(input,now,letters=[])=>{r=applyCheck(r,input,{studentIds:ids,groupLetters:letters,by,now}).record;};
 put({kind:'letter',letter:'a',lesson:'learn',marks:{}},'2026-11-02T05:00:00Z');put({kind:'letter',letter:'a',lesson:'find',marks:{k2:{w:1}}},'2026-11-03T05:00:00Z');
 put({kind:'letter',letter:'b',lesson:'learn',marks:{k1:{s:2}}},'2026-11-04T05:00:00Z');put({kind:'letter',letter:'b',lesson:'find',marks:{k1:{b:2,w:2}}},'2026-11-05T05:00:00Z');
 put({kind:'group',group:1,marks:{k1:{s:2,b:1}}},'2026-11-12T05:00:00Z',['a','b']);
 put({kind:'recheck',group:1,marks:{k1:{s:1}}},'2026-11-19T05:00:00Z',['a','b']);
 put({kind:'letter',letter:'e',lesson:'learn',marks:{k3:{s:1}}},'2026-11-24T05:00:00Z');put({kind:'letter',letter:'e',lesson:'find',marks:{}},'2026-11-25T05:00:00Z');
 put({kind:'letter',letter:'f',lesson:'learn',marks:{}},'2026-11-26T05:00:00Z');put({kind:'letter',letter:'f',lesson:'find',marks:{}},'2026-11-27T05:00:00Z');
 put({kind:'group',group:2,marks:{k3:{w:1},k4:{b:2}}},'2026-11-28T05:00:00Z',['e','f']);
 return {school:'Sunrise Public School',cls:'LKG A',book,students,checks:r};
}

test('class summary: latest group, counts, scores and who to re-check', () => {
 const c=build(),s=classStats(c);
 assert.equal(latestGroup(c),2);assert.deepEqual(s.counts,[2,1,1]);
 assert.deepEqual(s.recheck.map(k=>k.name),['Kabir','Meera']);
 assert.equal(s.groupAvg[1],Math.round((83+100+100+100)/4),'k1 re-checked: Sound developing (50), Read and Write secure → 83');
 assert.equal(s.taught,4);assert.equal(s.letterAvg.b,Math.round((((0+0+0)/3)+100+100+100)/4));
});

test('checks in a period, re-check days and on time (3 school days after the last Find class)', () => {
 const c=build();
 assert.equal(schoolDaysBetween('2026-11-27T05:00:00Z','2026-11-30T05:00:00Z'),2,'Sunday is not a school day');
 assert.deepEqual(onTime(c,1),{onTime:false,late:3},'last Find 5 Nov, group check 12 Nov = 6 school days');
 assert.deepEqual(onTime(c,2),{onTime:true,late:0});
 const ev=checkEvents(c);
 assert.deepEqual(ev.map(e=>e.kind).sort(),['group','group','letter','letter','letter','letter','letter','letter','letter','letter','recheck']);
 assert.equal(ev.find(e=>e.kind==='recheck').at,'2026-11-19');
 const o=overview([c],'2026-11-17','2026-11-30');
 assert.equal(o.letterChecks,4);assert.equal(o.groupChecks,1);assert.equal(o.rechecks,1);assert.equal(o.late,0);
 assert.equal(o.securePct,50);assert.deepEqual(o.weakest.slice(0,1),['b']);assert.equal(o.recheck.length,2);
 assert.equal(overview([c],'2026-11-01','2026-11-30').late,1);
});

test('route and page: staff only, school-scoped, read only; opens on This month', () => {
 const route=readFileSync(new URL('../app/api/school-success/student360/route.js',import.meta.url),'utf8');
 assert.match(route,/assertConsultant\(a\)/);assert.match(route,/may=s=>!allowed\|\|allowed\.has\(s\)/);
 assert.doesNotMatch(route,/export async function POST/);
 assert.match(route,/if\(!pilot\.schools\[school\]\?\.on&&!checks\.has\(key\)\)continue;/,'classes of pilot schools, or with checks already recorded');
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/if \(p === 'Student 360°' && page !== p\) \{ const w = presetRange\('thisWeek', today\(\)\); if \(from === w\.from && to === w\.to\) choosePeriod\(presetRange\('thisMonth', today\(\)\)\); \}/);
 assert.match(portal,/\['Student 360°', GraduationCap\]/);
});
