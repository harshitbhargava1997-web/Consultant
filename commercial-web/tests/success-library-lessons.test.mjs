// Library lessons: every class a ready lesson plan, Add to plan, Plan whole group, Continue and plan links
// (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBookText,checkBookRows,bookGroups} from '../lib/school-success/library.js';
import {lessonPlan,lessonCard,lessonsOf,lessonTitle,lessonTopic,groupCheckPlan,classParts,nextLesson,groupSchedule,planEdited,parseLink,linkId,linkLabel,PLAN_KEYS,LIBRARY_SUBJECT} from '../lib/school-success/library-lessons.js';
import {planText} from '../lib/school-success/planning-guide.js';
import {subjectsFor} from '../lib/school-success/teacher-flow.js';

const CSV='group,letter,action,words,blends,story,rhyme,activity,game,check_learn,check_find,puppet\n'+
 '1,a,Arm action,ant|axe|arm,at|am,"Look, an ant!",,,,,,\n'+
 '1,s,Snake hiss,sun|sock,as|sat,,,,,,,\n'+
 '2,e,"Elbows in, elbows out",egg|elf,ed|bed,The hen,Egg song,Do the action,Find-it race,Say /e/,Read "bed",hen\n'+
 '2,f,Fan hands,fan|fig,if|fat,,,,,,,\n';
const book={id:'lkg-reading',grade:'LKG',kind:'reading',letters:checkBookRows(parseBookText(CSV,'reading').rows,'reading').letters};
const groups=bookGroups(book),[g1,g2]=groups,E=g2.letters[0];

test('each class is a ready plan: six fields, within the form limit, from the letter data', () => {
 for(const l of groups.flatMap(g=>g.letters))for(const k of ['learn','find']){
  const p=lessonPlan(book,l,k);assert.deepEqual(Object.keys(p),PLAN_KEYS);
  for(const v of Object.values(p)){assert.ok(v.length>20&&v.length<=650,k+' '+l.lo+' field length '+v.length);}
 }
 const long={...E,action:'x'.repeat(900)};assert.equal(lessonPlan(book,long,'learn').objective.length,650,'clipped to 650');
 assert.match(lessonPlan(book,E,'learn').materials,/Reading Book p\.\d+, hen puppet/);
 assert.match(lessonPlan(book,E,'find').teacher,/\/b\/-\/e\/-\/d\/ → "bed"/);
 assert.equal(lessonTitle(E,'learn'),'Learn E e + Big E');assert.equal(lessonTitle(E,'find'),'Find and Read E e + Small e');
 assert.equal(lessonTopic(E,'learn'),'LP E · Learn E e + Big E');
 const [learn,find]=lessonsOf(book,E);assert.equal(learn.key,'e:learn');assert.equal(find.check,'Read, Write');
 assert.equal(learn.minutes,learn.steps.reduce((t,s)=>t+s.m,0));assert.ok(learn.resources.includes('Puppet'));
 assert.deepEqual(Object.keys(groupCheckPlan(g2)),PLAN_KEYS);assert.match(groupCheckPlan(g2).objective,/Group 2: E e, F f/);
 assert.ok(subjectsFor('LKG').includes(LIBRARY_SUBJECT),'the subject is offered for pre-primary classes');
});

test('class picker → grade and section of the saved plan', () => {
 assert.deepEqual(classParts(book,'LKG A'),{grade:'LKG',section:'A'});
 assert.deepEqual(classParts(book,'LKG H'),{grade:'LKG',section:'H'});
 assert.deepEqual(classParts(book,'LKG'),{grade:'LKG',section:'Not Applicable'});
 assert.deepEqual(classParts(book,'UKG B'),{grade:'LKG',section:'Not Applicable'},'another grade never leaks its section');
});

test('Continue: today\'s Library lesson first, otherwise the class after the last letter check', () => {
 const sid='11111111-1111-4111-8111-111111111111';
 assert.deepEqual(nextLesson(book,null),{letter:'a',lesson:'learn',today:false});
 assert.deepEqual(nextLesson(book,{letters:{a:{learn:{}}}}),{letter:'a',lesson:'find',today:false});
 assert.deepEqual(nextLesson(book,{letters:{a:{learn:{}},s:{find:{}}}}),{letter:'e',lesson:'learn',today:false},'the latest check in book order');
 const links=[{submissionId:sid,book:'lkg-reading',letter:'f',lesson:'find'}];
 assert.deepEqual(nextLesson(book,{letters:{a:{learn:{}}}},{links,todayIds:[sid]}),{letter:'f',lesson:'find',today:true});
 assert.deepEqual(nextLesson(book,null,{links,todayIds:[]}),{letter:'a',lesson:'learn',today:false},'a link for another day is ignored');
 assert.deepEqual(nextLesson(book,null,{links:[{...links[0],book:'other'}],todayIds:[sid]}),{letter:'a',lesson:'learn',today:false},'another book is ignored');
 assert.equal(nextLesson(book,{letters:{f:{find:{}}}}),null,'the book is finished');
});

test('Plan whole group: Monday–Saturday, no-plan days skipped, clashes flagged, group check last', () => {
 // 2026-12-04 is a Friday; 2026-12-06 a Sunday.
 const statuses=[{date:'2026-12-05',status:'festival'},{date:'2026-12-08',status:'working'}];
 const taken=d=>new Set(d==='2026-12-08'?[3]:[]);
 const rows=groupSchedule(book,g2,'e',{start:'2026-12-04',period:3,statuses,taken});
 assert.deepEqual(rows.map(r=>[r.date,r.skipped?'skip':r.kind==='check'?'check':r.letter+':'+r.lesson,!!r.clash]),[
  ['2026-12-04','e:learn',false],['2026-12-05','skip',false],['2026-12-07','e:find',false],['2026-12-08','f:learn',true],['2026-12-09','f:find',false],['2026-12-10','check',false]]);
 assert.equal(rows.at(-1).title,'Group 2 check');
 const mid=groupSchedule(book,g2,'f',{start:'2026-12-06',period:8,taken:()=>new Set([8])});
 assert.deepEqual(mid.map(r=>r.date),['2026-12-07','2026-12-08','2026-12-09'],'a Sunday start moves to Monday; from F f: 2 classes + check');
 assert.ok(mid.every(r=>!r.clash),'the extra period never clashes');
 assert.equal(groupSchedule(book,g1,'a',{start:'2026-12-07',period:1,limit:2}).length,2);
});

test('From Library · edited is worked out from the saved plan text', () => {
 const plan=lessonPlan(book,E,'learn');
 const saved=planText({periodType:'regular',answers:plan,periodNumber:3});
 assert.equal(planEdited(saved,plan),false);
 assert.equal(planEdited(saved.replace(/\n/g,'  \n')+'\n',plan),false,'spacing is not an edit');
 assert.equal(planEdited(planText({periodType:'regular',answers:{...plan,practice:plan.practice+' Extra worksheet.'}}),plan),true);
 assert.equal(planEdited('',plan),true);
});

test('link rows: read back safely, labels', () => {
 const sid='22222222-2222-4222-8222-222222222222',payload={teacher:'Asha',book:'lkg-reading',version:2,letter:'e',group:0,lesson:'learn',title:'Learn E e + Big E',edited:true};
 const k=parseLink({id:linkId(sid),payload:JSON.stringify(payload),updated:'2026-12-03T10:00:00Z'});
 assert.deepEqual(k,{submissionId:sid,teacher:'Asha',book:'lkg-reading',version:2,letter:'e',group:0,lesson:'learn',title:'Learn E e + Big E',edited:true,at:'2026-12-03T10:00:00Z'});
 assert.equal(linkLabel(k),'From Library · edited');assert.equal(linkLabel({...k,edited:false}),'From Library');assert.equal(linkLabel(null),'');
 assert.equal(parseLink({id:linkId(sid),payload:'{bad'}),null);
 assert.equal(parseLink({id:linkId(sid),payload:JSON.stringify({...payload,lesson:'write'})}),null);
 assert.equal(parseLink({id:'library-plan-link-nope',payload:JSON.stringify(payload)}),null);
});

test('route and screens: teacher-only writes, pilot gate, saved plan required, no client trust for edited', () => {
 const route=readFileSync(new URL('../app/api/school-success/library-plan-links/route.js',import.meta.url),'utf8');
 assert.match(route,/checkOrigin\(req\)/);assert.match(route,/a\.role!=='school-teacher'/);assert.match(route,/pilotOpen\(readPilot/);
 assert.match(route,/if\(a\.role!=='admin'\|\|a\.leader\)throw/);assert.match(route,/assertSchool\(a,school\)/);
 assert.match(route,/409:Save the plan first/);assert.match(route,/edited=rows\.some\(r=>planEdited\(r\.lesson_reflection,plan\)\)/);
 assert.doesNotMatch(route,/body\.edited/);
 const live=readFileSync(new URL('../lib/school-success/live.js',import.meta.url),'utf8');
 assert.match(live,/resolution=ignore-duplicates/);
 const portal=readFileSync(new URL('../app/school-success/ui/teacher-portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/const planApi = useMemo\(\(\) => schoolLink && selectedSchool && teacherValue \?/);
 assert.match(portal,/<LibraryReader key=\{selectedSchool \+ '\|' \+ teacherValue\} onEvidence=\{\(\) => go\('evidence'\)\} planApi=\{planApi\}\/>/);
 const ui=readFileSync(new URL('../app/school-success/ui/library-lessons-ui.jsx',import.meta.url),'utf8');
 assert.match(ui,/planSubmissions\(\{type:'weekly'/,'saved as a single-day weekly plan so the period number is kept');
});
