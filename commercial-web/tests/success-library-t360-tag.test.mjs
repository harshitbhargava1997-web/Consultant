// Teacher 360° / School 360°: "📚 From Library" tags, the line inside an opened lesson and the "From Library" figure
// (owner decision, 3 December 2026). A tag shows only when a Library link exists for that exact plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildLessonRecords} from '../lib/school-success/lesson-records.js';
import {linkIndex,libraryLinkOf,libraryLine,librarySummary,linkLabel} from '../lib/school-success/library-lessons.js';

const S='Sunrise Public School',T='Asha Verma',SID1='11111111-1111-4111-8111-111111111111',SID2='22222222-2222-4222-8222-222222222222',SID3='33333333-3333-4333-8333-333333333333';
const row=(id,sid,topic,subject)=>({kind:'submission',id:id+':preparation',recordId:id,submissionId:sid,periodId:sid,school:S,teacher:T,date:'2026-12-02',grade:'LKG',section:'A',subject,topic,plannedDate:'2026-12-02',reflection:'Why — learning objective\nX',materials:'',stage:'preparation_saved',feedStage:'Lesson preparation',files:[],review:''});
const entries=[row('701',SID1,'LP E · Learn E e + Big E','Phonics / Literacy'),row('702',SID2,'LP E · Find and Read E e + Small e','Phonics / Literacy'),row('703',SID3,'LP F · Learn F f + Big F','Phonics / Literacy')];
const links=[
 {submissionId:SID1,teacher:T,book:'lkg-reading',bookTitle:'LKG Reading Book',version:1,letter:'e',group:0,lesson:'learn',title:'Learn E e + Big E',edited:true},
 {submissionId:SID2,teacher:T,book:'lkg-reading',bookTitle:'LKG Reading Book',version:1,letter:'e',group:0,lesson:'find',title:'Find and Read E e + Small e',edited:false},
 {submissionId:SID3,teacher:'Another Teacher',book:'lkg-reading',bookTitle:'LKG Reading Book',version:1,letter:'f',group:0,lesson:'learn',title:'Learn F f + Big F',edited:false}];

test('a tag only for the exact plan: same school, teacher and submission id', () => {
 const lessons=buildLessonRecords(entries,'2026-12-01','2026-12-31');assert.equal(lessons.length,3);
 const index=linkIndex(links,S),by=sid=>libraryLinkOf(lessons.find(l=>l.submissionId===sid),index);
 assert.equal(linkLabel(by(SID1)),'From Library · edited');assert.equal(linkLabel(by(SID2)),'From Library');
 assert.equal(by(SID3),null,'a link saved by another teacher never tags this teacher\'s lesson');
 assert.equal(libraryLinkOf(lessons[0],linkIndex(links,'Other School')),null,'another school never matches');
 assert.equal(libraryLinkOf(lessons[0],new Map()),null,'a plan written in the Plan tab (no link) has no tag, even with an "LP" topic');
 assert.deepEqual(librarySummary(lessons,index),{count:2,edited:1});
 assert.deepEqual(librarySummary(lessons,new Map()),{count:0,edited:0});
});

test('the line inside the opened lesson', () => {
 assert.equal(libraryLine(links[0]),'LKG Reading Book (v1) · Learn E e + Big E. The teacher changed the plan before saving.');
 assert.equal(libraryLine(links[1]),'LKG Reading Book (v1) · Find and Read E e + Small e. Saved as in the book.');
 assert.equal(libraryLine({...links[1],lesson:'group-check',group:2,title:'Group 2 check',bookTitle:''}),'Library book (v1) · Group 2 · Group 2 check. Saved as in the book.');
 assert.equal(libraryLine(null),'');
});

test('route and screen: staff-only school read, leaders get no tags, teachers never see other teachers', () => {
 const route=readFileSync(new URL('../app/api/school-success/library-plan-links/route.js',import.meta.url),'utf8');
 assert.match(route,/if\(a\.role!=='admin'\|\|a\.leader\)throw/);assert.match(route,/if\(!school\)throw Error\('Choose a school\.'\);assertSchool\(a,school\)/);
 assert.match(route,/filter\(k=>k&&\(!name\|\|k\.teacher===name\)\)/);assert.match(route,/a\.role==='school-teacher'\?\(\{teacher:_t,\.\.\.k\}\)=>k/);
 const ui=readFileSync(new URL('../app/school-success/ui/lesson-records.jsx',import.meta.url),'utf8');
 assert.match(ui,/const staff=actor\?\.role==='admin'&&!actor\?\.leader/);
 assert.match(ui,/\{libraryIndex\.size>0&&<div className="lr-stat-library">/,'no new figure for schools that have not used the Library');
 assert.match(ui,/library=\{libraryLinkOf\(lesson,libraryIndex\)\}/);
});
