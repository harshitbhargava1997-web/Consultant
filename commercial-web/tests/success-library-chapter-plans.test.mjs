// Plans and checks for Chapter books (3 December 2026): one lesson per item from its pages, the item's objective and
// check, Plan whole chapter, lesson checks, unit checks and re-checks. Reading Books are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkBookRows,bookGroups,parseBookText,TEMPLATES} from '../lib/school-success/library.js';
import {readLayout,DEFAULT_LAYOUTS} from '../lib/school-success/library-layout.js';
import {teachSteps,lessonPlan,lessonsOf,lessonTitle,lessonTopic,dayPlan,splitSteps,groupCheckPlan,groupCheckTopic,groupSchedule,nextLesson,parseLink,libraryLine,LINK_KIND,lessonsFor,unitOf,PLAN_KEYS} from '../lib/school-success/library-lessons.js';
import {applyCheck,readChecks,groupScore,letterScore,levelOf,worst,CK,SK} from '../lib/school-success/library-checks.js';

const layout=readLayout({unit:'Theme',item:'Topic',pages:[
 {id:'p_look',title:'Look and talk',blocks:[{id:'heading',kind:'text',label:'Heading',required:true},{id:'picture',kind:'picture',label:'Picture'},{id:'tip',kind:'note',label:'Tip'}]},
 {id:'p_read',title:'Read it',blocks:[{id:'sight',kind:'words',label:'Sight words'},{id:'sentences',kind:'lines',label:'Sentences'}]}]},'chapter');
const rows=[
 {group:'1',title:'My family',objective:'Children name the people in their family.',check:'Each child names two family members',x_heading:'My family',x_tip:'Ask children to bring a family photo.',x_sight:'my|is',x_sentences:'This is my mother. // This is my father.',line:2},
 {group:'1',title:'My home',x_heading:'My home',line:3},
 {group:'2',title:'My school',x_heading:'My school',x_sight:'the',line:4}];
const {letters,problems}=checkBookRows(rows,'chapter',layout);
const book={id:'ukg-my-world',title:'My World',grade:'UKG',kind:'chapter',version:1,layout,letters};
const G=bookGroups(book),fam=G[0].letters[0],home=G[0].letters[1],school=G[1].letters[0];

test('the book: objective and check are optional item columns, checked for length', () => {
 assert.deepEqual(problems,[]);assert.equal(fam.objective,'Children name the people in their family.');assert.equal(home.objective,undefined);
 assert.match(checkBookRows([{group:'1',title:'X',x_heading:'X',check:'c'.repeat(601),line:2}],'chapter',layout).problems[0].note,/600 characters/);
 assert.deepEqual(checkBookRows(parseBookText(TEMPLATES.chapter,'chapter',DEFAULT_LAYOUTS.chapter).rows,'chapter',DEFAULT_LAYOUTS.chapter).problems,[],'the template still checks');
 assert.deepEqual(lessonsFor(book),['lesson']);assert.deepEqual(lessonsFor({kind:'reading'}),['read','write']);
 assert.deepEqual(unitOf(book),{...layout});assert.deepEqual(unitOf({kind:'reading'}),{unit:'Group',item:'Letter'});
});

test('the lesson: revision, one step per filled page, the item\'s check; six plan fields from the blocks', () => {
 const s=teachSteps(book,fam,'lesson');
 assert.deepEqual(s.map(x=>x.t),['Revision','Look and talk','Read it','Check']);
 assert.match(s[0].what,/First topic of Theme 1: ask children what they already know about My family/);
 assert.match(s[1].what,/Heading: "My family"; Tip: Ask children to bring a family photo\./);assert.equal(s[1].scr,'page:p_look');
 assert.match(s[2].what,/say the sight words \(my, is\); read the sentences together \("This is my mother\." …\)/);
 assert.equal(s[3].what,'Each child names two family members. Mark only children not yet secure.');assert.ok(s[3].check);
 const h=teachSteps(book,home,'lesson');assert.deepEqual(h.map(x=>x.t),['Revision','Look and talk','Check'],'an empty page is left out');
 assert.match(h[0].what,/Recall My family/);assert.match(h[2].what,/one question about My home/);
 const p=lessonPlan(book,fam,'lesson');assert.deepEqual(Object.keys(p),PLAN_KEYS);
 assert.equal(p.objective,'Children name the people in their family.');
 assert.match(p.materials,/My World: Look and talk, Read it, word cards \(my, is\)/);assert.match(p.teacher,/Ask children to bring a family photo\./);
 assert.match(p.student,/say and point to the sight words, read the sentences with the teacher/);
 assert.match(p.review,/Next: My home\./);
 assert.match(lessonPlan(book,home,'lesson').objective,/Children explore My home \(Theme 1\)/);
 assert.match(lessonPlan(book,home,'lesson').review,/After the last topic of Theme 1: Theme 1 check\./);
 const [card]=lessonsOf(book,fam);assert.equal(card.title,'My family');assert.equal(card.topic,'LP · My family');assert.equal(card.check,'Lesson check');
 assert.deepEqual(card.resources,['Book pages','Word cards']);
 assert.equal(lessonTitle(fam,'lesson',2,3),'My family · day 2 of 3');assert.equal(lessonTopic(fam,'lesson',1,2),'LP · My family · day 1 of 2');
 const two=dayPlan(book,fam,'lesson',{day:1,days:2,stepIdx:[0,1]});assert.match(two.review,/Next day: Read it, then the lesson check\. Recall the last day first\./);
 assert.deepEqual(splitSteps(s,2).at(-1),2,'the check is on the last day');
});

test('unit check, Plan whole chapter and Continue', () => {
 const gp=groupCheckPlan(G[0],book);assert.match(gp.objective,/secure in Theme 1: My family, My home/);assert.match(gp.teacher,/For each topic, use its lesson check/);
 assert.equal(groupCheckTopic(G[0],book),'LP Theme 1 · Theme 1 check');
 assert.equal(groupCheckTopic({n:2}),'LP Group 2 · Group 2 check','Reading Books keep their topic');
 const rows=groupSchedule(book,G[0],fam.lo,{start:'2026-12-07',readDays:1,writeDays:2,readPeriod:3,writePeriod:4});
 assert.deepEqual(rows.map(r=>[r.date,r.lesson||r.kind,r.title,r.period]),[['2026-12-07','lesson','My family',3],['2026-12-08','lesson','My home',3],['2026-12-09','check','Theme 1 check',3]],'one period, no writing track');
 const two=groupSchedule(book,G[0],home.lo,{start:'2026-12-07',readDays:2,readPeriod:3});
 assert.deepEqual(two.map(r=>r.title),['My home · day 1 of 2','My home · day 2 of 2','Theme 1 check']);
 let checks={letters:{},groups:{}};
 assert.deepEqual(nextLesson(book,checks),{letter:'my-family',lesson:'lesson',day:1,days:1,steps:null,today:false});
 checks={letters:{'my-family':{lesson:{at:'x',marks:{}}}},groups:{}};
 assert.equal(nextLesson(book,checks).letter,'my-home');
});

test('checks: lesson checks by title id, one mark per child in unit checks, re-checks', () => {
 const ctx={studentIds:['s1','s2','s3'],by:{name:'T'},now:'2026-12-03T10:00:00Z',chapter:true};
 let r=applyCheck(null,{kind:'letter',letter:'my-family',lesson:'lesson',marks:{s1:{c:2},s2:{c:1,s:2},x:{c:2}}},ctx).record;
 assert.deepEqual(r.letters['my-family'].lesson.marks,{s1:{c:2},s2:{c:1}},'only the check mark, only this class');
 assert.throws(()=>applyCheck(null,{kind:'letter',letter:'my-family',lesson:'read',marks:{}},ctx),/Choose the lesson/);
 assert.throws(()=>applyCheck(null,{kind:'letter',letter:'My Family!',lesson:'lesson',marks:{}},ctx),/Choose a lesson/);
 assert.throws(()=>applyCheck(null,{kind:'letter',letter:'a',lesson:'lesson',marks:{}},{...ctx,chapter:false}),/Reading or Writing/,'a Reading Book has no Chapter lesson');
 assert.equal(letterScore(readChecks(r),'my-family','s1'),0);assert.equal(letterScore(readChecks(r),'my-family','s3'),100);
 r=applyCheck(r,{kind:'group',group:1,marks:{s1:{c:2,s:2},s2:{b:1}},unsure:{s1:['my-home','zzz']}},{...ctx,groupLetters:['my-family','my-home']}).record;
 assert.deepEqual(r.groups[1].marks,{s1:{c:2}});assert.deepEqual(r.groups[1].unsure,{s1:['my-home']});
 assert.equal(groupScore(readChecks(r),1,'s1',CK),0);assert.equal(groupScore(readChecks(r),1,'s2',CK),100);
 assert.equal(levelOf(readChecks(r),'s1','Theme'),'Working on Theme 1 · needs help with the lesson');
 r=applyCheck(r,{kind:'recheck',group:1,marks:{s1:{c:1}},unsure:{}},{...ctx,groupLetters:['my-family','my-home']}).record;
 assert.deepEqual(r.groups[1].marks,{s1:{c:1}});assert.match(r.groups[1].hist.s1.at(-1)[1],/Re-check · Developing/);
 assert.equal(worst({c:2}),2);assert.deepEqual(SK,['s','b','w'],'Reading skills unchanged');
});

test('links: the unit name is kept for the From Library line', () => {
 const id='0b6a3b1c-1d2e-4f50-8a9b-0c1d2e3f4a5b';
 const k=parseLink({id:LINK_KIND+'-'+id,payload:JSON.stringify({teacher:'T',book:'ukg-my-world',version:1,letter:'',group:1,lesson:'group-check',title:'Theme 1 check',unit:'Theme'}),updated:'x'});
 assert.equal(k.unit,'Theme');assert.equal(libraryLine({...k,bookTitle:'My World'}),'My World (v1) · Theme 1 · Theme 1 check. Saved as in the book.');
 const l=parseLink({id:LINK_KIND+'-'+id,payload:JSON.stringify({teacher:'T',book:'b',version:1,letter:'my-family',group:0,lesson:'lesson',title:'My family'}),updated:'x'});
 assert.equal(l.lesson,'lesson');assert.equal(l.letter,'my-family');
 assert.equal(libraryLine({...l,group:2,unit:undefined,bookTitle:'B'}).startsWith('B (v1) · Group 2'),true,'older links still say Group');
});

test('routes and screens: Chapter books allowed, kinds kept apart, names from the book', () => {
 const ck=readFileSync(new URL('../app/api/school-success/library-checks/route.js',import.meta.url),'utf8');
 assert.match(ck,/meta\.kind!=='reading'&&meta\.kind!=='chapter'/);assert.match(ck,/by,now,chapter\}\);/);
 const pl=readFileSync(new URL('../app/api/school-success/library-plan-links/route.js',import.meta.url),'utf8');
 assert.match(pl,/\(body\.lesson===CHAPTER_LESSON\)!==\(book\.kind==='chapter'\)/,'a Chapter lesson only for a Chapter book');
 assert.match(pl,/groupCheckPlan\(g,book\)/);assert.match(pl,/unit:unitOf\(book\)\.unit/);
 const s3=readFileSync(new URL('../app/api/school-success/student360/route.js',import.meta.url),'utf8');
 assert.match(s3,/b\.kind==='reading'&&b\.current>0/,'staff Student 360° stays Reading-only in this change');
 const ui=readFileSync(new URL('../app/school-success/ui/library-checks-ui.jsx',import.meta.url),'utf8');
 assert.match(ui,/book\.kind==='reading'\|\|book\.kind==='chapter'/);assert.match(ui,/gskills:chapter\?CK:SK/);
 const rd=readFileSync(new URL('../app/school-success/ui/library-reader.jsx',import.meta.url),'utf8');
 assert.match(rd,/\(book\.kind==='reading'\|\|book\.kind==='chapter'\)&&!book\.draft/);
 const ls=readFileSync(new URL('../app/school-success/ui/library-lessons-ui.jsx',import.meta.url),'utf8');
 assert.match(ls,/groupCheckTopic\(group,book\)/);assert.match(ls,/groupCheckPlan\(group,book\)/);
 for(const f of [ui,rd,ls])assert.doesNotMatch(f,/console\./);
});
