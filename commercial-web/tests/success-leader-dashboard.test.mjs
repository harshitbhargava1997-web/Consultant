// School leader home (redesign, 26 November 2026): date ranges; one card per teacher with their subject weeks
// (reviewed or awaiting) and a "No plan yet" flag; and one Feedback list of weekly and period reviews.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rangeFor,initials,leaderHome,feedbackItems,dayNumbers} from '../lib/school-success/leader-home.js';

test('date ranges: this week from Monday, last week Monday to Saturday, this month, chosen dates in order',()=>{
 assert.deepEqual(rangeFor('week','2026-11-24'),{from:'2026-11-23',to:'2026-11-24'});
 assert.deepEqual(rangeFor('week','2026-11-29'),{from:'2026-11-23',to:'2026-11-29'},'Sunday belongs to the week that started on Monday');
 assert.deepEqual(rangeFor('last','2026-11-24'),{from:'2026-11-16',to:'2026-11-21'});
 assert.deepEqual(rangeFor('today','2026-11-24'),{from:'2026-11-24',to:'2026-11-24'});
 assert.deepEqual(rangeFor('range','2026-11-24',{}),{from:'',to:''},'Dates before any date is chosen');
 assert.deepEqual(rangeFor('month','2026-11-24'),{from:'2026-11-01',to:'2026-11-24'});
 assert.deepEqual(rangeFor('range','2026-11-24',{from:'2026-11-20',to:'2026-11-10'}),{from:'2026-11-10',to:'2026-11-20'});
 assert.deepEqual(rangeFor('range','2026-11-24',{}),{from:'',to:''});
 assert.equal(initials('Meera Rao'),'MR');
});

const weekly={weekStart:'2026-11-23',weekEnd:'2026-11-29',grade:'Grade 2',section:'A',subject:'English',periods:2,review:null};
const W={key:'w1',text:'Weekly review · 23 Nov – 29 Nov 2026 · Grade 2 A · English (2 periods)\n\nPlanning · A\n\nFocus for next week\nExit tickets',date:'2026-11-25T06:00:00.000Z',by:'Meera Rao, Principal',weekly};
const L=o=>({key:o.recordId,school:'S',grade:'Grade 2',section:'A',topic:'Topic '+o.recordId,activities:[],writing:[],remedial:[],portfolio:[],feedback:null,reviews:[],...o});
const lessons=[
 L({recordId:'11',teacher:'Asha',subject:'English',plannedDate:'2026-11-23',activities:[{},{}],feedback:{weekly},reviews:[{...W,notedAt:'2026-11-26T04:00:00.000Z'}]}),
 L({recordId:'12',teacher:'Asha',subject:'English',plannedDate:'2026-11-24',writing:[{}],feedback:{weekly},reviews:[W]}),
 L({recordId:'13',teacher:'Asha',subject:'Hindi',section:'B',grade:'Grade 3',plannedDate:'2026-11-24'}),
 L({recordId:'21',teacher:'Ravi',subject:'Mathematics',grade:'Grade 4',section:'B',plannedDate:'2026-11-24',activities:[{}],feedback:{text:'x'},
  reviews:[{key:'p1',text:'Planning · B\nGood place-value cards.',date:'2026-11-24T10:00:00.000Z',by:'Harshit, School Success',weekly:null,notedAt:''}]}),
 L({recordId:'22',teacher:'Ravi',subject:'Science',grade:'Grade 4',section:'B',plannedDate:'2026-11-24'}),
 L({recordId:'31',teacher:'Meena',subject:'English',plannedDate:'2026-11-18'})];
const roster=['Asha','Ravi','Meena','Sunil'].map(name=>({school:'S',name}));
const week={from:'2026-11-23',to:'2026-11-25'};

test('each teacher shows their subjects for the week, reviewed or awaiting; teachers without a plan are flagged last',()=>{
 const h=leaderHome(lessons,roster,week);
 assert.deepEqual(h.teachers.map(t=>t.name),['Asha','Ravi','Meena','Sunil'],'planners first, then teachers with no plan');
 const asha=h.teachers[0];
 assert.equal(asha.periods,3);assert.equal(asha.reviewed,2);assert.equal(asha.lastDate,'2026-11-24');
 assert.deepEqual(asha.subjects.map(s=>[s.subject,s.periods,s.reviewed,s.done,s.weekly]),[['English',2,2,true,true],['Hindi',1,0,false,false]]);
 assert.equal(asha.subjects[0].week,'2026-11-23');
 assert.equal(asha.subjects[0].group,JSON.stringify(['Grade 2','A','English']),'the same key the weekly review screen uses');
 const meena=h.teachers.find(t=>t.name==='Meena');
 assert.equal(meena.periods,0);assert.equal(meena.lastPlan,'2026-11-18');
 assert.equal(h.teachers.find(t=>t.name==='Sunil').lastPlan,'');
 assert.equal(h.planned,2);assert.equal(h.staff,4);assert.equal(h.files,4);
 assert.equal(h.subjects,4);assert.equal(h.awaiting,2,'Hindi (Asha) and Science (Ravi)');
 assert.deepEqual([h.next.teacher,h.next.subject,h.next.week],['Asha','Hindi','2026-11-23'],'"Review now" opens the first subject awaiting review');
 assert.equal(h.multiWeek,false);
});

test('over several weeks a subject is listed once per week, newest week first',()=>{
 const h=leaderHome(lessons,roster,{from:'2026-11-16',to:'2026-11-25'});
 assert.equal(h.multiWeek,true);
 const meena=h.teachers.find(t=>t.name==='Meena');
 assert.deepEqual(meena.subjects.map(s=>[s.subject,s.week]),[['English','2026-11-16']]);
 assert.equal(h.planned,3);
});

test('a teacher on a lesson but missing from the roster is still shown',()=>{
 const h=leaderHome(lessons,roster.filter(r=>r.name!=='Ravi'),week);
 assert.ok(h.teachers.some(t=>t.name==='Ravi'));
});

test('feedback lists weekly and period reviews separately; a weekly review is listed once with its noted date',()=>{
 const items=feedbackItems(lessons,week);
 assert.deepEqual(items.map(i=>[i.type,i.teacher,i.title]),[['weekly','Asha','Weekly review'],['period','Ravi','Period 1 · 24 Nov 2026']]);
 const [w,p]=items;
 assert.equal(w.detail,'Grade 2 A · English · 23 Nov – 29 Nov 2026 · 2 periods');
 assert.equal(w.text,'Planning · A\n\nFocus for next week\nExit tickets','the heading is shown once, not inside the text');
 assert.equal(w.notedAt,'2026-11-26T04:00:00.000Z','noted on one covered period counts for the weekly review');
 assert.deepEqual([w.week,w.group],['2026-11-23',JSON.stringify(['Grade 2','A','English'])],'"Open week" goes to this subject\'s week');
 assert.equal(p.detail,'Grade 4 B · Mathematics · Topic 21');assert.equal(p.by,'Harshit, School Success');assert.equal(p.day,'2026-11-24');
});

test('feedback filters: review type, teacher, subject, noted, and review date',()=>{
 assert.deepEqual(feedbackItems(lessons,week,{type:'weekly'}).map(i=>i.teacher),['Asha']);
 assert.deepEqual(feedbackItems(lessons,week,{type:'period'}).map(i=>i.teacher),['Ravi']);
 assert.deepEqual(feedbackItems(lessons,week,{teacher:'Ravi'}).map(i=>i.type),['period']);
 assert.deepEqual(feedbackItems(lessons,week,{subject:'English'}).map(i=>i.type),['weekly']);
 assert.deepEqual(feedbackItems(lessons,week,{noted:'noted'}).map(i=>i.teacher),['Asha']);
 assert.deepEqual(feedbackItems(lessons,week,{noted:'waiting'}).map(i=>i.teacher),['Ravi']);
 assert.equal(feedbackItems(lessons,{from:'2026-11-26',to:'2026-11-30'}).length,0,'reviews given before these dates are not listed');
});

test('period numbers follow save order on each teacher\'s day',()=>{
 const n=dayNumbers(lessons);
 assert.equal(n.get('12'),1);assert.equal(n.get('13'),2);assert.equal(n.get('21'),1);assert.equal(n.get('22'),2);
});

test('the principal home no longer repeats the old lists; every leader has five areas: Home, Classroom, Team, Parents, School (14 December 2026)',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 for(const gone of ['New evidence to review','Lesson plans</h3>','Feedback given','No plan yet</h3>'])assert.ok(!src.includes(gone),gone+' removed');
 assert.match(src,/AREAS=\[\['home',House,'Home'\],\['classroom',Presentation,'Classroom'\],\['team',Users,'Team'\],\['parents',HeartHandshake,'Parents'\],\['school',School,'School'\]\]/);
 assert.match(src,/AREA_OF=\{home:'home',weekly:'classroom',day:'classroom',feedback:'classroom',visits:'classroom',teachers:'team',staff:'team',leaders:'team',pins:'team',students:'parents',parents:'parents',school:'school',report:'school',planner:'school',growth:'school',downloads:'school'\}/);
 for(const gone of ['UNDER_MORE','OWNER_TABS','OWNER_MORE','ta-side-more',"'More'"])assert.ok(!src.includes(gone),gone+' removed: nothing hides under More');
 assert.match(src,/classroom:\[\['weekly:overview','Week overview','Week',[^\]]*\],\['weekly:weekly','One subject','Subject',[^\]]*\],\['day','One day','Day',[^\]]*\],\['feedback','Reviews given','Reviews',[^\]]*\],\['visits','Classroom visits','Visits',[^\]]*\]\]/);
 assert.match(src,/team:\[\['teachers','Teacher progress','Progress',[^\]]*\],\['staff','Teachers','Teachers',[^\]]*\],\['leaders','Principals and coordinators','Leaders',[^\]]*\],\['pins','Teacher PINs','PINs',[^\]]*\]\]/);
 assert.match(src,/parents:\[\['students','Students and parents','Students',[^\]]*\],\.\.\.\(pcOn\?\[\['parents','Parent connect','Connect',[^\]]*\]\]:\[\]\)\]/);
 assert.match(src,/school:\[\.\.\.\(scOn\?\[\['school','School scorecard','Scores',[^\]]*\]\]:\[\]\),\['report','Weekly report','Report',[^\]]*\],\['planner','Academic planner','Planner',[^\]]*\],\['growth','Growth 360°','Growth',[^\]]*\],\['downloads','Downloads','PDFs',[^\]]*\]\]/);
 assert.match(src,/onClick=\{\(\)=>open\(k==='home'\?'home':'hub:'\+k\)\}/,'an area tab opens its card page');
 assert.match(src,/className="la-hub-card"/);assert.doesNotMatch(src,/tab==='people'/,'People is split into Team and Parents');
 assert.match(src,/<ClassroomVisits school=\{school\} roster=\{data\.roster\|\|\[\]\} lessons=\{lessons\} compact initialTeacher=\{pick\} from=\{p0\.from\} to=\{p0\.to\}\/>/);
 assert.match(src,/No plan yet/,'shown as a flag on the teacher');
 assert.match(src,/Weekly reviews<\/option>/);assert.match(src,/Period reviews<\/option>/);
});

test('scorecards and parent connect show only when switched on; school management opens on School, others on Home',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 assert.match(src,/isOwner=actor=>actor\?\.title==='School management'/);
 assert.match(src,/scorecardOn=\(data,school\)=>Boolean\(data\.features\?\.\[school\]\?\.scorecard\)/);
 assert.match(src,/useState\(\(\)=>isOwner\(data\.actor\)\?\(scorecardOn\(data,school\)\?'school':'report'\):'home'\)/);
 assert.match(src,/if\(tab==='teachers'\)return shell\(/);assert.match(src,/if\(tab==='school'&&scOn\)/);
});

test('one date bar for every leader screen with a period (step 5); the home counts never run on empty dates',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 assert.match(src,/const DATES=\[\['week','This week'\],\['last','Last week'\],\['month','This month'\],\['last30','Last 30 days'\],\['range','Dates'\]\]/);
 assert.match(src,/useState\('last30'\)/,'Last 30 days by default, as on Home and Teachers');
 for(const screen of ['ClassroomVisits','LeaderParents','ScorecardSchool','LeaderLessonPdf','SubmissionsPdf','VisitsPdf'])assert.match(src,new RegExp('<'+screen+' [^>]*from=\\{p0\\.from\\} to=\\{p0\\.to\\}'),screen+' takes the shared dates');
 assert.match(src,/if\(tab==='downloads'\)/);assert.match(src,/Downloads<\/span>/,'the profile menu opens Downloads');
 assert.doesNotMatch(src,/view==='pdf'/,'the separate lesson PDF view is folded into Downloads');
 assert.match(src,/leaderHome\(lessons,data\.roster\|\|\[\],ready&&!tooLong\?range:rangeFor\('week',today\)\)/,'Dates with no dates chosen crashed the screen (Invalid time value)');
});

test('Lessons opens on the week overview grid; "Awaiting weekly review" opens that subject, a name opens the day (14 December 2026)',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 const rs=readFileSync(new URL('../app/school-success/ui/review-screens.jsx',import.meta.url),'utf8');
 assert.match(src,/\[weeklyView,setWeeklyView\]=useState\('overview'\)/);
 assert.match(src,/const open=k=>\{if\(k\.startsWith\('weekly:'\)\)\{setWeeklyView\(k\.slice\(7\)\);setTab\('weekly'\);\}/,'Lessons opens the overview');
 assert.match(src,/const openWeek=\(teacher,group,week\)=>\{setWeeklyView\('weekly'\)/,'a subject on This week opens that subject');
 assert.match(src,/onTab=\{\(k,change\)=>\{if\(k==='day'\)go\('day',change\)/);
 assert.match(rs,/const setTab=\(k,change\)=>shownTab&&onTab\?onTab\(k,change\|\|\{\}\):setOwnTab\(k\);/);
});

test('on a phone the area buttons are one bar of equal parts with short names; the full name stays for screen readers',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/school-success/success.css',import.meta.url),'utf8');
 assert.match(src,/aria-label=\{l\}.*?><span className="la-long">\{l\}<\/span><span className="la-short" aria-hidden="true">\{sh\}<\/span>/);
 assert.match(src,/style=\{\{'--n':SUBS\[area\]\.length\}\}/);
 assert.match(css,/@media\(max-width:639px\)\{\n \.success-app \.leader-app \.la-area-nav\{display:grid;grid-template-columns:repeat\(var\(--n,4\),minmax\(0,1fr\)\)/);
});

test('Lessons: a lesson or a weekly review opens beside the week grid, which refreshes after a save (14 December 2026)',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 const rs=readFileSync(new URL('../app/school-success/ui/review-screens.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/school-success/ui/lesson-records.css',import.meta.url),'utf8');
 assert.match(src,/<ReviewScreens key=\{tab\+focus\.n\} compact sidePanel /,'school leaders get the side panel');
 assert.match(rs,/sidePanel=false\}\)\{/,'off unless a page asks for it');
 assert.match(rs,/if\(sidePanel\)return openSide\('weekly',\{teacher,group,week:sel\.week\}\);/);
 assert.match(rs,/if\(sidePanel\)return openSide\('day',change\);/);
 assert.match(rs,/onSaved:m=>\{setSideNotice\(m\);setGridTick\(n=>n\+1\);onSaved\?\.\(m\);\}/,'a save keeps the panel open and reloads the grid');
 assert.match(rs,/reloadKey=\{reloadKey\+gridTick\}/);
 assert.match(rs,/if\(e\.key==='Escape'\)setSide\(null\)/);
 assert.match(css,/\.success-app \.rs-panel\{position:fixed;inset:0;z-index:45/,'full screen on a phone');
 assert.match(css,/@media\(min-width:1024px\)\{\n \.success-app \.rs-panel\{inset:0 0 0 auto;width:clamp\(420px,40vw,600px\)/,'a right-hand panel on a laptop');
 assert.match(css,/@media\(min-width:1400px\)\{\n \.success-app main\.teacher-app-shell:has\(\.rs-panel\),\.success-app \.shell>main:has\(\.rs-panel\)\{padding-right:clamp\(420px,40vw,600px\)\}/,'wide screens keep the grid beside it');
});

test('laptop menu shrinks to an icon strip and remembers it; phones keep the bottom tabs (14 December 2026)',()=>{
 const src=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/school-success/success.css',import.meta.url),'utf8');
 assert.match(src,/try\{setRail\(localStorage\.getItem\('school-success:leader-menu'\)==='icons'\);\}catch\{\}/,'storage may be blocked');
 assert.match(src,/className=\{'ta-tabs'\+\(rail\?' la-rail':''\)\}/);
 assert.match(src,/aria-expanded=\{!rail\} aria-label=\{rail\?'Open the menu':'Shrink the menu to icons'\}/);
 assert.match(src,/title=\{rail\?l:undefined\}/,'icon names on hover');
 assert.match(css,/\.success-app \.la-rail-toggle\{display:none\}\n@media\(min-width:1024px\)\{/,'no button on a phone');
 assert.match(css,/\.success-app main\.teacher-app-shell:has\(\.ta-tabs\.la-rail\)\{padding-left:112px\}/);
});
