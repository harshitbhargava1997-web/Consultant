// One page per school in the School CRM (owner decision, 30 November 2026): WhatsApp group link, notes and the timeline.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanInvite,applyChange,readRecord,schoolTimeline,groupMessage,schoolKey,MAX_NOTES} from '../lib/school-success/school-crm.js';
import {readSchoolCrm,changeSchoolCrm} from '../lib/school-success/school-crm-store.js';

const AT={by:'Priya Nair',at:'2026-11-30T10:00:00.000Z'},N1='11111111-1111-4111-8111-111111111111',N2='22222222-2222-4222-8222-222222222222';

test('WhatsApp group: only group invite links, cleaned', () => {
 assert.equal(cleanInvite('https://chat.whatsapp.com/AbCdEf1234567890'),'https://chat.whatsapp.com/AbCdEf1234567890');
 assert.equal(cleanInvite(' http://chat.whatsapp.com/AbCdEf1234567890?utm=x#y '),'https://chat.whatsapp.com/AbCdEf1234567890','tracking removed, https');
 assert.equal(cleanInvite('https://chat.whatsapp.com/invite/AbCdEf1234567890/'),'https://chat.whatsapp.com/AbCdEf1234567890');
 for(const bad of ['https://wa.me/919876543210','https://evil.example/chat.whatsapp.com/AbCdEf1234567890','javascript:alert(1)','https://chat.whatsapp.com.evil.example/AbCdEf1234567890','https://chat.whatsapp.com/short',''])
  assert.equal(cleanInvite(bad),null,bad);
 const {record,audit}=applyChange(null,{action:'setGroup',name:'Sunrise · Teachers & Leaders',url:'https://chat.whatsapp.com/AbCdEf1234567890?x=1'},AT);
 assert.deepEqual(record.whatsapp,{name:'Sunrise · Teachers & Leaders',url:'https://chat.whatsapp.com/AbCdEf1234567890',at:AT.at,by:AT.by});
 assert.equal(audit,'crm-whatsapp-group-saved');
 assert.throws(()=>applyChange(null,{action:'setGroup',name:'',url:'https://wa.me/91987'},AT),/chat\.whatsapp\.com/);
 assert.equal(applyChange(record,{action:'removeGroup'},AT).record.whatsapp,null);
 assert.equal(readRecord({whatsapp:{url:'https://evil.example'}}).whatsapp,null,'a stored link is checked again when read');
});

test('notes: add once, pin, archive (kept, never deleted)', () => {
 let r=applyChange(null,{action:'addNote',id:N1,text:'  Owner prefers WhatsApp after 4 pm ',pinned:true},AT).record;
 assert.deepEqual(r.notes,[{id:N1,text:'Owner prefers WhatsApp after 4 pm',pinned:true,at:AT.at,by:AT.by,archived:false}]);
 const again=applyChange(r,{action:'addNote',id:N1,text:'x'},AT);
 assert.equal(again.audit,null,'a retried save adds nothing');assert.equal(again.record.notes.length,1);
 r=applyChange(r,{action:'addNote',id:N2,text:'Visit planned for Friday'},AT).record;
 r=applyChange(r,{action:'pinNote',id:N1,pinned:false},AT).record;assert.equal(r.notes[0].pinned,false);
 const archived=applyChange(r,{action:'archiveNote',id:N2},AT);
 assert.equal(archived.record.notes.length,2);assert.equal(archived.record.notes[1].archived,true);assert.equal(archived.record.notes[1].archivedBy,'Priya Nair');
 assert.throws(()=>applyChange(r,{action:'pinNote',id:'33333333-3333-4333-8333-333333333333',pinned:true},AT),/no longer here/);
 assert.throws(()=>applyChange(r,{action:'addNote',id:'33333333-3333-4333-8333-333333333333',text:'   '},AT));
 assert.throws(()=>applyChange(r,{action:'deleteNote',id:N1},AT),'no delete');
 assert.throws(()=>applyChange(r,{action:'addNote',id:'33333333-3333-4333-8333-333333333333',text:'x',extra:1},AT));
 const full={notes:Array.from({length:MAX_NOTES},(_,i)=>({id:'n'+i,text:'t'}))};
 assert.throws(()=>applyChange(full,{action:'addNote',id:'33333333-3333-4333-8333-333333333333',text:'x'},AT),/Archive some/);
});

test('timeline: calls, tickets, notes and visits for one school; pinned notes first; filters', () => {
 const S='Sunrise',entries=[
  {kind:'call',id:'c1',school:S,date:'2026-11-24',recordType:'Connect call',archived:false},
  {kind:'call',id:'c0',school:S,date:'2026-11-01',recordType:'Connect call',archived:true},
  {kind:'call',id:'cx',school:'Other',date:'2026-11-29',recordType:'Connect call',archived:false},
  {kind:'ticket',id:'t1',school:S,date:'2026-11-27',archived:false},
  {kind:'observation',id:'v1',school:S,date:'2026-11-18'},
  {kind:'contact',id:'k1',school:S}];
 const notes=[{id:N1,text:'Pinned',pinned:true,at:'2026-11-20T08:00:00Z'},{id:N2,text:'Old',pinned:false,at:'2026-11-26T08:00:00Z',archived:true}];
 assert.deepEqual(schoolTimeline({entries,notes,school:S}).map(i=>i.type+':'+(i.row.id)),['note:'+N1,'ticket:t1','call:c1','visit:v1']);
 assert.deepEqual(schoolTimeline({entries,notes,school:S,filter:'call'}).map(i=>i.row.id),['c1']);
 assert.deepEqual(schoolTimeline({entries,notes,school:S,filter:'note'}).map(i=>i.row.id),[N1],'archived notes are hidden');
});

test('group message', () => {
 assert.equal(groupMessage({school:'Sunrise',active:8,teachers:12,consultant:'Priya'}),'Namaste everyone! This week at Sunrise, 8 of 12 teachers have planned their lessons. Teachers who have not planned yet, please plan this week\'s lessons by Friday. Thank you! — Priya');
 assert.doesNotMatch(groupMessage({school:'Sunrise',active:null,teachers:12}),/of 12/,'no numbers until Teachers active has loaded');
});

function fakeStore(){const rows=new Map();let lost=0;return {rows,loseNext(n){lost=n;},
 async get(key){const r=rows.get(key);return r?{value:structuredClone(r.value),revision:r.revision}:null;},
 async put(key,value,revision){if(lost>0){lost--;const r=rows.get(key);rows.set(key,{value:r?r.value:{whatsapp:null,notes:[]},revision:'other-'+Math.random()});return false;}
  const r=rows.get(key);if(revision===null?r:(!r||r.revision!==revision))return false;rows.set(key,{value,revision:'r'+Math.random()});return true;}};}
function fakeDb(){const audit=[];return {audit,prepare(sql){return {bind(...a){return {run:async()=>{audit.push(a);}};}};}};}

test('storage: compare-and-set with retry, audit for every change, nothing for a repeat', async () => {
 const store=fakeStore(),db=fakeDb(),a={name:'Priya Nair',email:'priya@example.test'};
 assert.deepEqual(await readSchoolCrm(store,'Sunrise'),{whatsapp:null,notes:[]});
 store.loseNext(1);
 const r=await changeSchoolCrm(store,db,a,'Sunrise',{action:'addNote',id:N1,text:'Hello'});
 assert.equal(r.notes.length,1,'saved after someone else saved first');
 assert.equal(db.audit.length,1);assert.equal(db.audit[0][1],'priya@example.test');assert.equal(db.audit[0][2],'crm-note-added');assert.equal(db.audit[0][3],schoolKey('Sunrise'));
 await changeSchoolCrm(store,db,a,'Sunrise',{action:'addNote',id:N1,text:'Hello'});
 assert.equal(db.audit.length,1,'a repeated save writes nothing');
 store.loseNext(3);
 await assert.rejects(changeSchoolCrm(store,db,a,'Sunrise',{action:'addNote',id:N2,text:'x'}),/409:/);
});

test('route and page: staff only, school checked, CRM page wired in', () => {
 const route=readFileSync(new URL('../app/api/school-success/school-crm/route.js',import.meta.url),'utf8');
 assert.match(route,/if\(a\.role!=='admin'\)throw Error\('403:/);assert.match(route,/assertConsultant\(a\)/);
 assert.equal((route.match(/assertSchool\(a,school\)/g)||[]).length,2,'GET and POST check the school');
 assert.match(route,/checkOrigin\(req\)/);
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 // 1 December 2026: the earlier "All records, templates & archive" screen is folded into the school page.
 assert.match(portal,/\{page === 'School CRM' && <SchoolCRMPage /);
 assert.doesNotMatch(portal,/CRMWorkspace|crmMode/,'no separate records screen');
 const page=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');
 assert.match(page,/rel="noopener noreferrer"/);assert.doesNotMatch(page,/dangerouslySetInnerHTML/);
});
