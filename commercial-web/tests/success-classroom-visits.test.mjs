import test from 'node:test';
import assert from 'node:assert/strict';
import {visitRequest,visitContent,newVisit,editVisit,shareVisit,noteVisit,visibleVisits,shownVisit,observationEntry,monthsBetween,monthKey,observerOf,ownerOf,shareProblems,unnotedCount,RUBRIC} from '../lib/school-success/classroom-visits.js';
import {createVisit,changeVisit,shareSavedVisit,noteSavedVisit,listVisits} from '../lib/school-success/classroom-visits-store.js';
import {createVisitPdf,visitPdfName} from '../lib/school-success/classroom-visit-pdf.js';

const S='Sunrise Public School';
const content=(x={})=>visitContent.parse({teacher:'Asha Verma',date:'2026-12-07',grade:'Grade 2',section:'A',subject:'English',topic:'Naming words',flow:'Warm-up with a rhyme.',highPoints:'Every child spoke.',recommendations:'Use exit tickets.',overall:'A lively lesson.',rubrics:{Pedagogy:'A','Learning Outcome':'B'},steps:[{text:'Try exit tickets',due:'2026-12-14'}],...x});
const principal={role:'admin',leader:true,title:'Principal',name:'Meera Rao',userId:'p1',email:'p@x'};
const consultant={role:'admin',name:'Team member',userId:'c1',email:'c@x'};
function memoryStore(){const m=new Map();return {m,
 async get(k){const v=m.get(k);return v?{value:JSON.parse(v.value),revision:v.revision}:null;},
 async put(k,value,revision){const cur=m.get(k);if(revision===null?cur:!cur||cur.revision!==revision)return false;m.set(k,{value:JSON.stringify(value),revision:crypto.randomUUID()});return true;},
 async list(prefix){return [...m.entries()].filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,value:JSON.parse(v.value)}));}};}
const db={prepare:()=>({bind:()=>({run:async()=>{}})})};

test('content, requests and the rules for sharing',()=>{
 assert.deepEqual(monthsBetween('2026-11-20','2027-01-03'),['2026-11','2026-12','2027-01']);
 assert.equal(monthKey(S,'2026-12'),'classroomVisits:2026-12:"Sunrise Public School"');
 assert.equal(RUBRIC.length,12,'the same rubric for everyone');
 assert.throws(()=>visitContent.parse({teacher:'',date:'2026-12-07'}),/Choose the teacher/);
 assert.throws(()=>visitContent.parse({teacher:'A',date:'2026-12-07',rubrics:{Unknown:'A'}}));
 assert.throws(()=>visitContent.parse({teacher:'A',date:'2026-12-07',steps:[{text:'a'},{text:'b'},{text:'c'},{text:'d'}]}),'at most three next steps');
 assert.deepEqual(shareProblems(content()),[]);
 assert.match(shareProblems(content({overall:''}))[0],/overall/);
 assert.throws(()=>visitRequest.parse({action:'list',from:'2026-01-01',to:'2027-12-31'}),/400 days/);
 assert.throws(()=>visitRequest.parse({action:'save',school:S,id:'abcdef12',content:content()}),/Reload/);
 assert.equal(observerOf(principal).role,'Principal');assert.equal(observerOf(consultant).role,'School Success');
 assert.equal(ownerOf(principal),'u:p1');
});

test('draft → share → edit keeps versions; Noted is per version',()=>{
 const o=observerOf(principal),at='2026-12-07T05:00:00Z';
 let v=newVisit({id:'visit001',school:S,content:content({overall:''}),observer:o,owner:'u:p1',at,share:false});
 assert.equal(v.status,'draft');
 assert.throws(()=>shareVisit(v,{at,rev:1}),/overall/);
 v=editVisit(v,{content:content(),by:'Meera Rao',at,share:false,rev:1});
 assert.equal(v.versions.length,1,'a draft is simply replaced');
 assert.throws(()=>editVisit(v,{content:content(),by:'M',at,share:false,rev:1}),/changed just now/);
 v=shareVisit(v,{at,rev:2});assert.equal(v.status,'shared');assert.equal(v.sharedAt,at);
 v=noteVisit(v,{version:1,at:'2026-12-08T04:00:00Z'});
 const same=noteVisit(v,{version:1,at:'2026-12-09T04:00:00Z'});assert.equal(same,v,'noted once');
 assert.equal(editVisit(v,{content:content(),by:'M',at,share:false,rev:v.rev}),v,'no change, no new version');
 assert.throws(()=>editVisit(v,{content:content({teacher:'Someone else'}),by:'M',at,share:false,rev:v.rev}),/same teacher/);
 v=editVisit(v,{content:content({overall:'A lively lesson. Watch pacing.'}),by:'Meera Rao',at:'2026-12-10T05:00:00Z',share:false,rev:v.rev});
 assert.equal(v.versions.length,2,'the earlier version is kept');
 const t=shownVisit(v,'2026-12',{kind:'teacher',school:S,teacher:'Asha Verma'});
 assert.equal(t.version,2);assert.equal(t.notedAt,null);assert.equal(t.notedBefore,true,'asked to read again');assert.equal(t.editedAt,'2026-12-10T05:00:00Z');
 assert.equal(t.rev,undefined);assert.equal(t.mine,undefined);assert.equal(t.owner,undefined,'the owner never leaves the server');
 assert.throws(()=>noteVisit(v,{version:1,at}),/updated/);
 assert.equal(unnotedCount([t]),1);
});

test('who sees which visit',()=>{
 const o=observerOf(principal),at='2026-12-07T05:00:00Z';
 const shared=shareVisit(newVisit({id:'shared01',school:S,content:content(),observer:o,owner:'u:p1',at,share:false}),{at,rev:1});
 const draftP=newVisit({id:'draftp01',school:S,content:content({teacher:'Rakesh'}),observer:o,owner:'u:p1',at,share:false});
 const draftC=newVisit({id:'draftc01',school:S,content:content(),observer:observerOf(consultant),owner:'u:c1',at,share:false});
 const rows=[{value:{school:S,month:'2026-12',visits:[shared,draftP,draftC]}},{value:{school:'Other School',month:'2026-12',visits:[{...shared,id:'other001',school:'Other School'}]}}];
 const ids=viewer=>visibleVisits(rows,{from:'2026-12-01',to:'2026-12-31',schools:[S],viewer}).map(v=>v.id).sort();
 assert.deepEqual(ids({kind:'team',owner:'u:c1'}),['draftc01','draftp01','shared01'],'team: everything at their schools');
 assert.deepEqual(ids({kind:'leader',owner:'u:p1'}),['draftp01','shared01'],'leader: shared and own drafts');
 assert.deepEqual(ids({kind:'leader',owner:'u:p2'}),['shared01'],'another coordinator does not see the principal’s draft');
 assert.deepEqual(ids({kind:'teacher',school:S,teacher:'Asha Verma'}),['shared01'],'teacher: own shared visits');
 assert.deepEqual(ids({kind:'teacher',school:S,teacher:'Rakesh'}),[],'colleagues never see each other’s');
 const mine=visibleVisits(rows,{from:'2026-12-01',to:'2026-12-31',schools:[S],viewer:{kind:'leader',owner:'u:p1'}}).find(v=>v.id==='shared01');
 assert.equal(mine.mine,true);assert.equal(mine.canEdit,true);
 const other=visibleVisits(rows,{from:'2026-12-01',to:'2026-12-31',schools:[S],viewer:{kind:'team',owner:'u:c1'}}).find(v=>v.id==='shared01');
 assert.equal(other.canEdit,false,'only the observer edits');
 const e=observationEntry(mine);
 assert.equal(e.kind,'observation');assert.equal(e.strengths,'Every child spoke.');assert.equal(e.improvements,'Use exit tickets.');assert.match(e.actions,/exit tickets \(by 2026-12-14\)/);assert.equal(e.grade,'Grade 2 A');
});

test('storage: save, share, move month, Noted, and only the observer edits',async()=>{
 const store=memoryStore(),viewer={kind:'leader',owner:'u:p1'},mayEdit=v=>v.owner==='u:p1';
 const {visit,month}=await createVisit(store,db,principal,{school:S,content:content(),share:false,observer:observerOf(principal),owner:'u:p1'});
 assert.equal(month,'2026-12');
 await assert.rejects(()=>changeVisit(store,db,consultant,{school:S,id:visit.id,month,rev:1,content:content(),share:false,mayEdit:v=>v.owner==='u:c1'}),/Only the person/);
 const s=await shareSavedVisit(store,db,principal,{school:S,id:visit.id,month,rev:1,mayEdit});
 assert.equal(s.visit.status,'shared');
 const moved=await changeVisit(store,db,principal,{school:S,id:visit.id,month,rev:2,content:content({date:'2026-11-28'}),share:false,mayEdit});
 assert.equal(moved.month,'2026-11');assert.equal(moved.visit.versions.length,2);
 assert.equal((await store.get(monthKey(S,'2026-12'))).value.visits.length,0,'removed from the old month');
 await assert.rejects(()=>noteSavedVisit(store,{school:S,teacher:'Rakesh',id:visit.id,month:'2026-11',version:2}),/not found/);
 const at=await noteSavedVisit(store,{school:S,teacher:'Asha Verma',id:visit.id,month:'2026-11',version:2});
 assert.ok(at);
 const list=await listVisits(store,{school:S,from:'2026-11-01',to:'2026-12-31',viewer});
 assert.equal(list.length,1);assert.equal(list[0].notedAt,at);
 const all=await listVisits(store,{schools:null,from:'2026-11-01',to:'2026-12-31',viewer:{kind:'team',owner:'u:c1'}});
 assert.equal(all.length,1,'list by month prefix across schools');
});

test('PDF: one visit and several, with file names',()=>{
 const o=observerOf(principal),at='2026-12-07T05:00:00Z';
 const v=shownVisit(shareVisit(newVisit({id:'visit001',school:S,content:content({flow:'Long text. '.repeat(260)}),observer:o,owner:'u:p1',at,share:false}),{at,rev:1}),'2026-12',{kind:'leader',owner:'u:p1'});
 const one=createVisitPdf({visits:[v]});assert.ok(one.getNumberOfPages()>=2,'long text continues on the next page');
 const many=createVisitPdf({visits:[v,{...v,id:'x',teacher:'Rakesh Verma'}],subtitle:S});assert.ok(many.getNumberOfPages()>=3);
 assert.equal(visitPdfName([v]),'Classroom observation - Asha Verma - 7 Dec 2026.pdf');
 assert.equal(visitPdfName([v,{...v,teacher:'Rakesh Verma'}],{school:S,from:'2026-12-01',to:'2026-12-31'}),'Classroom observations - Sunrise Public School - 1 Dec to 31 Dec 2026.pdf');
});
