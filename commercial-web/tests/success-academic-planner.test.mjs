// Academic planner rules (lib/school-success/academic-planner.js): entries, suggestions, publish and what teachers see.
import test from 'node:test';
import assert from 'node:assert/strict';
import {plannerItem,plannerRequest,suggestions,festivalYearsMissing,defaultSession,currentSession,appliesTo,inStage,forWho,changes,newPlanner,saveDraft,publish,shownPlanner,unpublished,plannerMessage,plannerFileName,soonFor,upcoming,sessionName} from '../lib/school-success/academic-planner.js';

const S={start:'2026-04-01',end:'2027-03-31'};
const item=(over={})=>({id:'e1',kind:'exam',type:'Periodic test',name:'Periodic Test 1',from:'2026-07-20',to:'2026-07-25',tentative:true,scope:'all',grades:[],note:'',suggested:false,...over});
const err=v=>{const r=plannerItem.safeParse(v);return r.success?'':r.error.issues[0].message;};

test('entries are checked: dates in order, type of the kind, grades when chosen, only exams tentative, at most 92 days',()=>{
 assert.equal(err(item()),'');
 assert.match(err(item({to:'2026-07-19'})),/ends before it starts/);
 assert.match(err(item({type:'Diwali'})),/Choose what kind of exam/);
 assert.match(err(item({scope:'grades'})),/Choose the grades/);
 assert.match(err(item({kind:'holiday',type:'Festival'})),/Only exams can be tentative/);
 assert.match(err(item({from:'2026-04-01',to:'2026-08-01',tentative:false})),/longer than 92 days/);
 assert.match(err(item({name:'  '})),/Give each entry a name/);
 assert.equal(plannerItem.safeParse({...item(),extra:1}).success,false,'unknown fields are refused');
 assert.equal(plannerItem.safeParse(item({scope:'grades',grades:['Grade 9']})).success,false);
});

test('save and publish carry the store revision as a string',()=>{
 assert.equal(plannerRequest.safeParse({action:'save',school:'A',start:S.start,revision:'5b1d-uuid',session:S,items:[item()]}).success,true);
 assert.equal(plannerRequest.safeParse({action:'publish',school:'A',start:S.start,revision:3}).success,false);
 assert.equal(plannerRequest.safeParse({action:'calendar'}).success,true);
 assert.equal(plannerRequest.safeParse({action:'calendar',school:'Other'}).success,false,'a teacher cannot ask for another school');
});

test('a new 2026–27 session is filled with Indian holidays, festivals, vacations and observance days, all marked to check',()=>{
 const list=suggestions(S),names=list.map(i=>i.name);
 for(const n of ['Independence Day','Gandhi Jayanti','Republic Day','Diwali (Deepavali)','Holi','Teachers’ Day','Children’s Day','Summer vacation','Winter vacation'])assert.ok(names.includes(n),n);
 assert.ok(list.every(i=>i.suggested&&i.scope==='all'&&i.from>=S.start&&i.to<=S.end));
 assert.ok(list.every(i=>plannerItem.safeParse(i).success),'every suggestion is a valid entry');
 assert.equal(new Set(list.map(i=>i.id)).size,list.length);
 assert.ok(!names.includes('Holi')||list.find(i=>i.name==='Holi').from==='2027-03-23','Holi 2026 (4 March) is before the session');
 const winter=list.find(i=>i.name==='Winter vacation');assert.deepEqual([winter.from,winter.to],['2026-12-26','2027-01-05']);
 assert.deepEqual(festivalYearsMissing(S),[]);assert.deepEqual(festivalYearsMissing({start:'2027-04-01',end:'2028-03-31'}),[2028]);
 assert.equal(newPlanner({school:'A',session:S,by:'P',at:'x',suggest:false}).draft.items.length,0);
});

test('sessions: April to March by default, the one today falls in, and its name',()=>{
 assert.deepEqual(defaultSession('2026-12-07'),S);assert.deepEqual(defaultSession('2027-02-10'),S);assert.deepEqual(defaultSession('2027-04-01'),{start:'2027-04-01',end:'2028-03-31'});
 const list=[{start:'2027-04-01',end:'2028-03-31'},S];
 assert.equal(currentSession(list,'2026-12-07').start,S.start);assert.equal(currentSession(list,'2028-05-01').start,'2027-04-01');assert.equal(currentSession([],'2026-12-07'),null);
 assert.equal(sessionName(S),'2026–27');
});

test('who an entry is for: whole school, a stage, or chosen grades',()=>{
 const found=item({scope:'found'}),g34=item({scope:'grades',grades:['Grade 3','Grade 4']});
 assert.equal(appliesTo(found,['Grade 1']),true);assert.equal(appliesTo(found,['Grade 6']),false);
 assert.equal(appliesTo(g34,['Grade 4','Grade 7']),true);assert.equal(appliesTo(g34,['Grade 5']),false);
 assert.equal(appliesTo(g34,[]),true,'a teacher with no plans yet sees everything');
 assert.equal(inStage(g34,'prep'),true);assert.equal(inStage(g34,'mid'),false);assert.equal(inStage(item(),'mid'),true);
 assert.equal(forWho(found),'Foundational stage');assert.equal(forWho(found,'hi'),'आधारभूत चरण');assert.equal(forWho(g34),'Grade 3, Grade 4');
});

test('publish: version 1, then only real changes, in plain words; history keeps earlier versions',()=>{
 let r=newPlanner({school:'A',session:S,by:'Principal',at:'2026-12-01T00:00:00Z',suggest:false});
 assert.deepEqual(unpublished(r),['Not published yet']);
 r=saveDraft(r,{session:S,items:[item()],by:'Principal',at:'t'});
 r=publish(r,{by:'Principal',at:'2026-12-02T00:00:00Z'});
 assert.equal(r.published.version,1);assert.deepEqual(r.published.changes,['Published for the first time']);
 assert.throws(()=>publish(r,{by:'P',at:'t'}),/Nothing has changed/);
 r=saveDraft(r,{session:S,items:[item({from:'2026-07-27',to:'2026-07-31'}),item({id:'e2',kind:'activity',type:'Competition',name:'Spell bee',from:'2026-08-05',to:'2026-08-05',tentative:false})],by:'P',at:'t'});
 assert.deepEqual(unpublished(r),['Moved: Periodic Test 1 to 27 Jul – 31 Jul (was 20 Jul – 25 Jul)','Added: Spell bee (5 Aug)']);
 r=publish(r,{by:'P',at:'2026-12-03T00:00:00Z'});
 assert.equal(r.published.version,2);assert.equal(r.history[0].version,1);
 assert.deepEqual(changes(r.published.items,[]),['Removed: Periodic Test 1 (27 Jul – 31 Jul)','Removed: Spell bee (5 Aug)']);
 assert.throws(()=>saveDraft(r,{session:S,items:[item(),item()],by:'P',at:'t'}),/share one id/);
});

test('teachers are shown only the published calendar; editors also get the draft and pending changes',()=>{
 let r=saveDraft(newPlanner({school:'A',session:S,by:'P',at:'t',suggest:false}),{session:S,items:[item()],by:'P',at:'t'});
 r=publish(r,{by:'P',at:'2026-12-02T00:00:00Z'});
 r=saveDraft(r,{session:S,items:[item(),item({id:'e9',name:'Secret draft',kind:'event',type:'Annual day',tentative:false})],by:'P',at:'t'});
 const teacher=shownPlanner(r,{editor:false});
 assert.deepEqual(Object.keys(teacher).sort(),['published','school','session']);
 assert.equal(JSON.stringify(teacher).includes('Secret draft'),false);
 const sugg=publish(newPlanner({school:'A',session:S,by:'P',at:'t'}),{by:'P',at:'2026-12-02T00:00:00Z'});
 assert.equal(JSON.stringify(shownPlanner(sugg,{editor:false})).includes('suggested'),false,'“Check date” is for editors only');
 assert.ok(shownPlanner(sugg,{editor:true}).published.items.every(i=>i.suggested));
 const editor=shownPlanner(r,{editor:true});assert.equal(editor.draft.items.length,2);assert.deepEqual(editor.pending,['Added: Secret draft (20 Jul – 25 Jul)']);
});

test('WhatsApp message and file name; the Home line shows the next two days for the teacher’s classes',()=>{
 const items=[item({from:'2026-12-08',to:'2026-12-08'}),item({id:'e2',kind:'holiday',type:'Festival',name:'Guru Nanak Jayanti',from:'2026-12-20',to:'2026-12-20',tentative:false,scope:'mid'})];
 const text=plannerMessage({school:'Sunrise Public School',session:S,items,today:'2026-12-07',changes:['Added: Periodic Test 1 (8 Dec)']});
 assert.match(text,/^\*School calendar · Sunrise Public School\*/);assert.match(text,/\*What changed\*\n• Added: Periodic Test 1/);assert.match(text,/• 8 Dec · Periodic Test 1 \(tentative\)/);assert.match(text,/20 Dec · Guru Nanak Jayanti · Middle stage/);
 assert.doesNotMatch(plannerMessage({school:'S',session:S,items,today:'2026-12-07',stage:'found'}),/Guru Nanak/);
 assert.equal(plannerFileName('St. Mary’s / Convent',S,'found'),'Academic planner 2026-27 - St. Mary s Convent - Foundational stage.pdf');
 assert.deepEqual(soonFor(items,['Grade 2'],'2026-12-07').map(i=>i.id),['e1']);
 assert.deepEqual(soonFor(items,['Grade 2'],'2026-12-05').map(i=>i.id),[],'three days ahead is not shown yet');
 assert.deepEqual(soonFor(undefined,[],'2026-12-07'),[]);
 assert.equal(upcoming(items,'2026-12-07').length,2);
});

// ---- Part 2 ----
import {holidayDates,summaryAfterPublish,plannerCalendars,overviewRow,plannerNotesFor,dateRanges} from '../lib/school-success/academic-planner.js';
import {eligibleDays} from '../lib/school-success/reports.js';
const hol=(id,from,to,scope='all',grades=[])=>({id,kind:'holiday',type:'Festival',name:id,from,to,tentative:false,scope,grades,note:'',suggested:false});

test('only whole-school holidays become days off, day by day',()=>{
 const items=[hol('Diwali break','2026-11-07','2026-11-10'),hol('Stage trip','2026-11-12','2026-11-12','found'),item({from:'2026-11-20',to:'2026-11-20'})];
 assert.deepEqual(holidayDates(items),['2026-11-07','2026-11-08','2026-11-09','2026-11-10']);
 assert.deepEqual(dateRanges(['2026-11-10','2026-11-07','2026-11-08','2026-11-09','2026-11-24','2026-12-31','2027-01-01']),['7 Nov – 10 Nov 2026','24 Nov 2026','31 Dec 2026 – 1 Jan 2027']);
});

test('reports: published planner holidays reduce working days like a saved school calendar',()=>{
 let r=saveDraft(newPlanner({school:'A',session:S,by:'P',at:'t',suggest:false}),{session:S,items:[hol('Diwali break','2026-11-09','2026-11-11')],by:'P',at:'t'});
 r=publish(r,{by:'Principal',at:'2026-11-01T00:00:00Z'});
 const summary=summaryAfterPublish(null,r),cal=plannerCalendars([{key:'k',value:summary}]);
 assert.deepEqual(cal,{A:['2026-11-09','2026-11-10','2026-11-11']});
 assert.equal(eligibleDays('2026-11-09','2026-11-15',[],true),6);
 assert.equal(eligibleDays('2026-11-09','2026-11-15',cal.A,true),3,'Mon–Wed off, Thu–Sat count, Sunday excluded');
 const next=summaryAfterPublish(summary,{...r,session:{start:'2027-04-01',end:'2028-03-31'},published:{...r.published,items:[hol('X','2027-08-15','2027-08-15')]}});
 assert.deepEqual(plannerCalendars([{key:'k',value:next}]).A,['2026-11-09','2026-11-10','2026-11-11','2027-08-15'],'every session counts');
});

test('overview row: the session today falls in, its version and counts; no planner = no session',()=>{
 const r=publish(saveDraft(newPlanner({school:'A',session:S,by:'P',at:'t',suggest:false}),{session:S,items:[item(),hol('H','2026-11-09','2026-11-10')],by:'P',at:'t'}),{by:'Principal',at:'2026-11-01T00:00:00Z'});
 assert.deepEqual(overviewRow('A',summaryAfterPublish(null,r),'2026-12-07'),{school:'A',session:S,version:1,publishedAt:'2026-11-01T00:00:00Z',by:'Principal',entries:2,exams:1,holidays:2});
 assert.deepEqual(overviewRow('B',null,'2026-12-07'),{school:'B',session:null});
});

test('lesson-plan note: holidays and exams on the day for the teacher’s classes only',()=>{
 const items=[hol('Diwali','2026-11-08','2026-11-08'),hol('Middle trip','2026-11-09','2026-11-09','mid'),item({from:'2026-11-09',to:'2026-11-12',scope:'found'}),{...item({id:'a1',kind:'activity',type:'Assembly',tentative:false,from:'2026-11-09',to:'2026-11-09'})}];
 assert.deepEqual(plannerNotesFor(items,['Grade 2'],'2026-11-09').map(i=>i.name),['Periodic Test 1']);
 assert.deepEqual(plannerNotesFor(items,['Grade 7'],'2026-11-09').map(i=>i.name),['Middle trip']);
 assert.deepEqual(plannerNotesFor(items,['Grade 2'],'2026-11-07','2026-11-12').map(i=>i.name),['Diwali','Periodic Test 1']);
 assert.deepEqual(plannerNotesFor(undefined,['Grade 2'],'2026-11-09'),[]);
});
