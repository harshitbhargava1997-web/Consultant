// Library letter checks, group checks and re-checks (owner decision, 30 November 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyCheck,readChecks,letterScore,groupScore,letterMarks,flaggedLetters,levelOf,describe,score,checksKey,average,band} from '../lib/school-success/library-checks.js';

const ctx=(now,o={})=>({studentIds:['k1','k2','k3'],groupLetters:['e','f','g','h'],by:{name:'Asha',role:'Teacher'},now,...o});

test('letter checks: only exceptions stored, other classes ignored, corrections keep the earlier marks', () => {
 assert.throws(()=>applyCheck(null,{kind:'letter',letter:'e',lesson:'learn',marks:{}},ctx('t1',{studentIds:[]})),/Add this class's children/);
 assert.throws(()=>applyCheck(null,{kind:'letter',letter:'e',lesson:'nope',marks:{}},ctx('t1')),/Reading or Writing/);
 let r=applyCheck(null,{kind:'letter',letter:'E',lesson:'learn',marks:{k1:{s:2,b:2},k2:{s:0},x9:{s:2}}},ctx('t1'));
 assert.deepEqual(r.record.letters.e.learn,{at:'t1',by:{name:'Asha',role:'Teacher'},marks:{k1:{s:2}}},'Read is not part of the Learn check; Secure and other children are not stored');
 assert.equal(r.audit,'library-letter-check');
 assert.equal(letterScore(readChecks(r.record),'e','k1'),0);assert.equal(letterScore(readChecks(r.record),'e','k2'),100);assert.equal(letterScore(readChecks(r.record),'f','k1'),null);
 r=applyCheck(r.record,{kind:'letter',letter:'e',lesson:'find',marks:{k1:{b:1}}},ctx('t2'));
 assert.equal(letterScore(r.record,'e','k1'),Math.round((0+50+100)/3));assert.deepEqual(letterMarks(r.record,'e','k1'),{s:2,b:1,w:0});
 r=applyCheck(r.record,{kind:'letter',letter:'e',lesson:'learn',marks:{}},ctx('t3'));
 assert.equal(r.audit,'library-letter-check-corrected');assert.deepEqual(r.record.letters.e.learn.edits,[{at:'t1',by:{name:'Asha',role:'Teacher'},marks:{k1:{s:2}}}]);
 assert.deepEqual(flaggedLetters(readChecks(r.record),['e','f'],'k1'),['e']);
});

test('group check and re-check: history kept, only missed skills, levels and scores', () => {
 let r=applyCheck(null,{kind:'group',group:2,marks:{k1:{s:2,b:1},k2:{w:1}},unsure:{k1:['f','h','z'],k3:['e']}},ctx('2026-11-28'));
 assert.deepEqual(r.record.groups[2].marks,{k1:{s:2,b:1},k2:{w:1}});assert.deepEqual(r.record.groups[2].unsure,{k1:['f','h'],k3:['e']},'only the group\'s letters');
 assert.equal(groupScore(r.record,2,'k1'),Math.round((0+50+100)/3));assert.equal(groupScore(r.record,2,'k3'),100);assert.equal(groupScore(r.record,3,'k3'),null);
 assert.equal(levelOf(readChecks(r.record),'k1'),'Working on Group 2 · needs help with sound & action, blending & reading');
 assert.equal(levelOf(readChecks(r.record),'k3'),'Secure up to Group 2');
 assert.throws(()=>applyCheck(r.record,{kind:'recheck',group:2,marks:{k3:{}}},ctx('t')),/not yet Secure/);
 assert.throws(()=>applyCheck(null,{kind:'recheck',group:2,marks:{k1:{}}},ctx('t')),/group check before a re-check/);
 r=applyCheck(r.record,{kind:'recheck',group:2,marks:{k1:{s:1,b:0,w:2}},unsure:{k1:['h']}},ctx('2026-12-05'));
 assert.deepEqual(r.record.groups[2].marks.k1,{s:1},'Write was Secure and stays Secure; Read is now Secure');
 assert.deepEqual(r.record.groups[2].unsure.k1,['h']);
 assert.deepEqual(r.record.groups[2].hist.k1,[['2026-11-28','Needs help'],['2026-12-05','Re-check · Developing']]);
 assert.deepEqual(r.record.groups[2].marks.k2,{w:1},'children not re-checked keep their result');
 r=applyCheck(r.record,{kind:'recheck',group:2,marks:{k1:{},k2:{}}},ctx('2026-12-09'));
 assert.equal(r.record.groups[2].marks.k1,undefined);assert.equal(r.record.groups[2].hist.k1.at(-1)[1],'Re-check · Secure');
 r=applyCheck(r.record,{kind:'group',group:1,marks:{k1:{w:1}}},ctx('t'));
 assert.equal(levelOf(readChecks(r.record),'k1'),'Secure in Group 2 · revisit Group 1');
 r=applyCheck(r.record,{kind:'group',group:2,marks:{}},ctx('t9'));
 assert.equal(r.audit,'library-group-check-corrected');assert.equal(r.record.groups[2].edits.length,1);assert.ok(r.record.groups[2].hist.k1,'history is kept on a correction');
 assert.equal(describe({s:0,b:1,w:0}),'developing on blending & reading');assert.equal(score({s:1,b:0,w:2}),50);
 assert.equal(average([100,null,50]),75);assert.equal(band(79),1);assert.equal(band(null),'n');
 assert.equal(checksKey('Sunrise','LKG A','lkg-reading-book'),'libraryChecks:["Sunrise","LKG A","lkg-reading-book"]');
});

test('route and screens: pilot gate, class children only, no names in the audit log; Teach mode saves the letter check', () => {
 const route=readFileSync(new URL('../app/api/school-success/library-checks/route.js',import.meta.url),'utf8');
 assert.match(route,/if\(!pilotOpen\(readPilot\(\(await store\.get\(PILOT_KEY\)\)\?\.value\),a\.school,a\.name\)\)throw Error\('403:/);
 assert.match(route,/if\(a\.role!=='admin'\|\|a\.leader\)throw/);assert.match(route,/assertSchool\(a,school\)/);
 assert.match(route,/filter\(s=>!s\.archived&&s\.grade===meta\.grade\)/);
 assert.match(route,/bind\(crypto\.randomUUID\(\),a\.email,audit,key,now\)/);
 const ui=readFileSync(new URL('../app/school-success/ui/library-checks-ui.jsx',import.meta.url),'utf8');
 assert.match(ui,/if\(hasCheck&&c\.cls&&c\.students\?\.length&&!await c\.save\(\{kind:'letter',letter:l\.lo,lesson,marks\}\)\)return;setDone\(true\);/);
 assert.match(ui,/Class screen · step \{i\+1\}: \{s\.t\} · teacher notes hidden/);
});

test('Reading and Writing lesson checks (3 December 2026): Reading checks sound and read, Writing checks write; earlier checks still count', () => {
 let r=applyCheck(null,{kind:'letter',letter:'e',lesson:'read',marks:{k1:{s:1,b:2,w:2}}},ctx('2026-12-04T09:00:00Z'));
 assert.deepEqual(r.record.letters.e.read.marks,{k1:{s:1,b:2}},'Write is not part of the Reading check');
 assert.deepEqual(letterMarks(r.record,'e','k1'),{s:1,b:2,w:0});assert.equal(letterScore(r.record,'e','k1'),25,'only Sound and Read checked so far');
 r=applyCheck(r.record,{kind:'letter',letter:'e',lesson:'write',marks:{k1:{w:1,s:2}}},ctx('2026-12-05T09:00:00Z'));
 assert.deepEqual(r.record.letters.e.write.marks,{k1:{w:1}});assert.equal(letterScore(r.record,'e','k1'),Math.round((50+0+50)/3));
 // An earlier Find and Read check (read + write) and a later Reading check: the latest result per skill counts.
 let o=applyCheck(null,{kind:'letter',letter:'f',lesson:'find',marks:{k2:{b:2,w:2}}},ctx('2026-12-01T09:00:00Z'));
 o=applyCheck(o.record,{kind:'letter',letter:'f',lesson:'read',marks:{}},ctx('2026-12-06T09:00:00Z'));
 assert.deepEqual(letterMarks(o.record,'f','k2'),{s:0,b:0,w:2},'Read is Secure now; Write keeps the earlier result');
 assert.deepEqual(flaggedLetters(readChecks(o.record),['e','f'],'k2'),['f']);
});
