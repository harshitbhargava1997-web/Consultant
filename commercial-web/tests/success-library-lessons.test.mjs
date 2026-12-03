// Library lessons: every class a ready lesson plan, Add to plan, Plan whole group, Continue and plan links
// (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBookText,checkBookRows,bookGroups} from '../lib/school-success/library.js';
import {lessonPlan,lessonCard,lessonsOf,lessonTitle,lessonTopic,dayPlan,splitSteps,validSplit,groupCheckPlan,classParts,nextLesson,groupSchedule,planEdited,parseLink,linkId,linkLabel,PLAN_KEYS,LIBRARY_SUBJECT} from '../lib/school-success/library-lessons.js';
import {planText} from '../lib/school-success/planning-guide.js';
import {subjectsFor} from '../lib/school-success/teacher-flow.js';

const CSV='group,letter,action,words,blends,story,rhyme,activity,game,check_learn,check_find,puppet\n'+
 '1,a,Arm action,ant|axe|arm,at|am,"Look, an ant!",,,,,,\n'+
 '1,s,Snake hiss,sun|sock,as|sat,,,,,,,\n'+
 '2,e,"Elbows in, elbows out",egg|elf,ed|bed,The hen,Egg song,Do the action,Find-it race,Say /e/,Read "bed",hen\n'+
 '2,f,Fan hands,fan|fig,if|fat,,,,,,,\n';
const book={id:'lkg-reading',grade:'LKG',kind:'reading',letters:checkBookRows(parseBookText(CSV,'reading').rows,'reading').letters};
const groups=bookGroups(book),[g1,g2]=groups,E=g2.letters[0];

test('each letter has a Reading and a Writing reference lesson: six fields, six steps, from the letter data', () => {
 for(const l of groups.flatMap(g=>g.letters))for(const k of ['read','write','learn','find']){
  const p=lessonPlan(book,l,k);assert.deepEqual(Object.keys(p),PLAN_KEYS);
  for(const v of Object.values(p)){assert.ok(v.length>20&&v.length<=650,k+' '+l.lo+' field length '+v.length);}
 }
 const long={...E,action:'x'.repeat(900)};assert.equal(lessonPlan(book,long,'read').objective.length,650,'clipped to 650');
 assert.match(lessonPlan(book,E,'read').materials,/Reading Book p\.\d+–\d+, hen puppet/);
 assert.match(lessonPlan(book,E,'read').teacher,/\/b\/-\/e\/-\/d\/ → "bed"/);
 assert.match(lessonPlan(book,E,'read').review,/Next: Writing E e\./);
 assert.match(lessonPlan(book,E,'write').materials,/copies with four lines/);
 assert.equal(lessonTitle(E,'read'),'Reading E e');assert.equal(lessonTitle(E,'write'),'Writing E e');
 assert.equal(lessonTitle(E,'write',2,3),'Writing E e · day 2 of 3');
 assert.equal(lessonTopic(E,'read'),'LP E · Reading E e');
 const [read,write]=lessonsOf(book,E);
 assert.equal(read.key,'e:read');assert.equal(read.check,'Sound, Read');assert.equal(write.check,'Write');
 assert.deepEqual(read.steps.map(x=>[x.t,x.m]),[['Revision',4],['Story & song',8],['Picture words',6],['Form the letter',3],['Blend and read',10],['Check',4]]);
 assert.equal(read.minutes,35);assert.equal(write.minutes,19);
 assert.deepEqual(write.steps.map(x=>[x.t,x.m]),[['Warm-up',2],['Air writing',2],['Tactile tracing',3],['Model',2],['Big E in copies',4],['Small e in copies',4],['Check',2]],'tactile tracing after air writing, before the pencil');
 assert.match(write.steps[2].what,/sandpaper letters or in a sand, salt or rice tray/);
 assert.ok(!read.steps.some(x=>/Writing Book|copies|four lines/.test(x.what)),'no writing step in the Reading lesson');
 assert.match(read.steps[3].what,/No pencil/);assert.ok(read.steps.at(-1).check&&write.steps.at(-1).check);
 assert.ok(read.resources.includes('Puppet'));
 // Earlier classes keep their titles for plans saved with them.
 assert.equal(lessonTitle(E,'learn'),'Learn E e + Big E');assert.equal(lessonTitle(E,'find'),'Find and Read E e + Small e');
 assert.deepEqual(Object.keys(groupCheckPlan(g2)),PLAN_KEYS);assert.match(groupCheckPlan(g2).objective,/Group 2: E e, F f/);
 assert.ok(subjectsFor('LKG').includes(LIBRARY_SUBJECT),'the subject is offered for pre-primary classes');
});

test('a lesson over several days: steps shared by time, check on the last day, a plan for each day', () => {
 const steps=lessonCard(book,E,'read').steps;
 assert.deepEqual(splitSteps(steps,1),[1,1,1,1,1,1]);
 const two=splitSteps(steps,2);assert.deepEqual(two,[1,1,1,2,2,2]);assert.ok(validSplit(two,steps,2));
 const three=splitSteps(steps,3);assert.equal(three.at(-1),3);assert.equal(new Set(three).size,3);assert.ok(validSplit(three,steps,3));
 assert.ok(!validSplit([1,1,1,1,1,2],steps,3),'every day needs a step');
 assert.ok(!validSplit([1,1,1,2,2,1],steps,2),'the check stays on the last day');
 const w=lessonCard(book,E,'write').steps;assert.deepEqual(splitSteps(w,2).at(-1),2);assert.ok(validSplit(splitSteps(w,3),w,3));
 assert.deepEqual(dayPlan(book,E,'read',{day:1,days:1}),lessonPlan(book,E,'read'),'one day is the reference plan');
 const d1=dayPlan(book,E,'read',{day:1,days:2,stepIdx:[0,1,2]}),d2=dayPlan(book,E,'read',{day:2,days:2,stepIdx:[3,4,5]});
 assert.match(d1.teacher,/^Day 1 of 2: Revision \(4 min\), Story & song \(8 min\), Picture words \(6 min\)\. /);
 assert.match(d1.review,/^Next day: Form the letter, Blend and read, then the letter check\./);
 assert.equal(d2.review,lessonPlan(book,E,'read').review,'the last day keeps the check');
 for(const p of [d1,d2])for(const v of Object.values(p))assert.ok(v.length<=650);
});

test('class picker → grade and section of the saved plan', () => {
 assert.deepEqual(classParts(book,'LKG A'),{grade:'LKG',section:'A'});
 assert.deepEqual(classParts(book,'LKG H'),{grade:'LKG',section:'H'});
 assert.deepEqual(classParts(book,'LKG'),{grade:'LKG',section:'Not Applicable'});
 assert.deepEqual(classParts(book,'UKG B'),{grade:'LKG',section:'Not Applicable'},'another grade never leaks its section');
});

test('Continue: today\'s Library plan first, otherwise the lesson after the last check, or its next day', () => {
 const sid='11111111-1111-4111-8111-111111111111',sid2='33333333-3333-4333-8333-333333333333';
 const first={letter:'a',lesson:'read',day:1,days:1,steps:null,today:false};
 assert.deepEqual(nextLesson(book,null),first);
 assert.deepEqual(nextLesson(book,{letters:{a:{read:{}}}}),{...first,lesson:'write'});
 assert.deepEqual(nextLesson(book,{letters:{a:{learn:{}}}}),{...first,lesson:'write'},'an earlier Learn check counts as Reading');
 assert.deepEqual(nextLesson(book,{letters:{a:{read:{}},s:{find:{}}}}),{...first,letter:'e'},'the latest check in book order; Find and Read counts as Writing');
 const links=[{submissionId:sid,book:'lkg-reading',letter:'f',lesson:'write',day:2,days:3,steps:[2,3]}];
 assert.deepEqual(nextLesson(book,{letters:{a:{read:{}}}},{links,todayIds:[sid]}),{letter:'f',lesson:'write',day:2,days:3,steps:[2,3],today:true});
 assert.deepEqual(nextLesson(book,{letters:{f:{learn:{}}}},{links:[{submissionId:sid,book:'lkg-reading',letter:'f',lesson:'find'}],todayIds:[sid]}),{letter:'f',lesson:'find',day:1,days:1,steps:null,today:true},'an earlier plan for today');
 assert.deepEqual(nextLesson(book,null,{links,todayIds:[]}),first,'a link for another day is ignored');
 assert.deepEqual(nextLesson(book,null,{links:[{...links[0],book:'other'}],todayIds:[sid]}),first,'another book is ignored');
 // Writing E e over 2 days: day 1 was planned for yesterday, so Continue opens day 2.
 const two=[{submissionId:sid,book:'lkg-reading',letter:'e',lesson:'write',day:1,days:2,steps:[0,1,2]},{submissionId:sid2,book:'lkg-reading',letter:'e',lesson:'write',day:2,days:2,steps:[3,4,5]}];
 const dates=new Map([[sid,'2026-12-03'],[sid2,'2026-12-05']]),checks={letters:{e:{read:{}}}};
 assert.deepEqual(nextLesson(book,checks,{links:two,dates,today:'2026-12-04'}),{letter:'e',lesson:'write',day:2,days:2,steps:[3,4,5],today:false});
 assert.deepEqual(nextLesson(book,checks,{links:two,dates,today:'2026-12-03'}),{letter:'e',lesson:'write',day:1,days:1,steps:null,today:false},'nothing taught yet');
 assert.equal(nextLesson(book,{letters:{f:{write:{}}}}),null,'the book is finished');
});

test('Plan whole group: Reading and Writing in their own periods and pace, no-plan days skipped, group check last', () => {
 // 2026-12-04 is a Friday; 2026-12-06 a Sunday.
 const statuses=[{date:'2026-12-05',status:'festival'},{date:'2026-12-08',status:'working'}];
 const taken=d=>new Set(d==='2026-12-08'?[3]:[]);
 const rows=groupSchedule(book,g2,'e',{start:'2026-12-04',readDays:1,writeDays:2,readPeriod:3,writePeriod:6,statuses,taken});
 assert.deepEqual(rows.map(r=>[r.date,r.skipped?'skip':r.kind==='check'?'check':r.title,r.period??'',!!r.clash]),[
  ['2026-12-04','Reading E e',3,false],['2026-12-04','Writing E e · day 1 of 2',6,false],
  ['2026-12-05','skip','',false],
  ['2026-12-07','Reading F f',3,false],['2026-12-07','Writing E e · day 2 of 2',6,false],
  ['2026-12-08','Writing F f · day 1 of 2',6,false],
  ['2026-12-09','Writing F f · day 2 of 2',6,false],
  ['2026-12-10','check',3,false]]);
 const w=rows.find(r=>r.title==='Writing E e · day 2 of 2');assert.deepEqual([w.day,w.days,w.steps],[2,2,[4,5,6]],'day 2: Big E, Small e, Check');
 const r2=groupSchedule(book,g2,'f',{start:'2026-12-06',readDays:2,writeDays:1,readPeriod:3,writePeriod:6,taken});
 assert.deepEqual(r2.map(r=>[r.date,r.title,!!r.clash]),[['2026-12-07','Reading F f · day 1 of 2',false],['2026-12-07','Writing F f',false],['2026-12-08','Reading F f · day 2 of 2',true],['2026-12-09','Group 2 check',false]],'a Sunday start moves to Monday; clashes flagged');
 const x=groupSchedule(book,g2,'e',{start:'2026-12-07',readPeriod:8,writePeriod:8,taken:()=>new Set([8])});
 assert.ok(x.every(r=>!r.clash),'the extra period never clashes');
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
 assert.deepEqual(k,{submissionId:sid,teacher:'Asha',book:'lkg-reading',version:2,letter:'e',group:0,lesson:'learn',day:1,days:1,steps:[],title:'Learn E e + Big E',edited:true,at:'2026-12-03T10:00:00Z'});
 const w=parseLink({id:linkId(sid),payload:JSON.stringify({...payload,lesson:'write',day:2,days:2,steps:[3,4,5],title:'Writing E e · day 2 of 2'})});
 assert.deepEqual([w.lesson,w.day,w.days,w.steps],['write',2,2,[3,4,5]]);
 assert.deepEqual(parseLink({id:linkId(sid),payload:JSON.stringify({...payload,day:9,days:7})}).days,1,'bad day numbers fall back to one day');
 assert.equal(linkLabel(k),'From Library · edited');assert.equal(linkLabel({...k,edited:false}),'From Library');assert.equal(linkLabel(null),'');
 assert.equal(parseLink({id:linkId(sid),payload:'{bad'}),null);
 assert.equal(parseLink({id:linkId(sid),payload:JSON.stringify({...payload,lesson:'other'})}),null);
 assert.equal(parseLink({id:'library-plan-link-nope',payload:JSON.stringify(payload)}),null);
});

test('route and screens: teacher-only writes, pilot gate, saved plan required, no client trust for edited', () => {
 const route=readFileSync(new URL('../app/api/school-success/library-plan-links/route.js',import.meta.url),'utf8');
 assert.match(route,/checkOrigin\(req\)/);assert.match(route,/a\.role!=='school-teacher'/);assert.match(route,/pilotOpen\(readPilot/);
 assert.match(route,/if\(a\.role!=='admin'\|\|a\.leader\)throw/);assert.match(route,/assertSchool\(a,school\)/);
 assert.match(route,/409:Save the plan first/);assert.match(route,/edited=rows\.some\(r=>planEdited\(r\.lesson_reflection,plan\)\)/);
 assert.doesNotMatch(route,/body\.edited/);
 assert.match(route,/plan=dayPlan\(book,page,body\.lesson,\{day,days,stepIdx:steps\}\)/,'the day plan is rebuilt on the server');
 assert.match(route,/throw Error\('The check is on the last day'\)/);
 const live=readFileSync(new URL('../lib/school-success/live.js',import.meta.url),'utf8');
 assert.match(live,/resolution=ignore-duplicates/);
 const portal=readFileSync(new URL('../app/school-success/ui/teacher-portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/const planApi = useMemo\(\(\) => schoolLink && selectedSchool && teacherValue \?/);
 assert.match(portal,/<LibraryReader key=\{selectedSchool \+ '\|' \+ teacherValue\} onEvidence=\{\(\) => go\('evidence'\)\} planApi=\{planApi\}\/>/);
 const ui=readFileSync(new URL('../app/school-success/ui/library-lessons-ui.jsx',import.meta.url),'utf8');
 assert.match(ui,/planSubmissions\(\{type:'weekly'/,'saved as a single-day weekly plan so the period number is kept');
});
