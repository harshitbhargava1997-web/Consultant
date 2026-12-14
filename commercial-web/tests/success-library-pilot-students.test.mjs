// Library pilot switch and Students in User Management (owner decision, 30 November 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPilot,pilotOpen,pilotSchools,applyPilotChange,PILOT_KEY} from '../lib/school-success/library-pilot.js';
import {parseClass,checkName,checkRoll,parseRosterText,previewImport,applyStudentChange,classSummary,readStudents,studentsKey} from '../lib/school-success/students.js';

const NOW='2026-11-30T10:00:00.000Z',superAdmin={email:'admin@example.test',isSuperAdmin:true},consultant={email:'c@example.test',isSuperAdmin:false};
const ctx=(o={})=>({known:['Sunrise','Green Valley'],teachersOf:['Kavita','Neha'],actor:superAdmin,now:NOW,...o});

test('pilot: Super Admin only; per school, every teacher or chosen teachers; off keeps the teacher list', () => {
 assert.equal(PILOT_KEY,'libraryPilot');
 assert.throws(()=>applyPilotChange(null,{school:'Sunrise',on:true},ctx({actor:consultant})),/^Error: 403:Only Super Admin/);
 assert.throws(()=>applyPilotChange(null,{school:'Nowhere',on:true},ctx()),/not in the School Success directory/);
 assert.throws(()=>applyPilotChange(null,{school:'Sunrise',on:true,teachers:['Ravi']},ctx()),/Ravi is not an active teacher of Sunrise/);
 assert.throws(()=>applyPilotChange(null,{school:'Sunrise',on:true,teachers:[]},ctx()),/at least one teacher/);
 assert.throws(()=>applyPilotChange(null,{school:'Sunrise',on:'yes'},ctx()),/on or off/);
 let r=applyPilotChange(null,{school:'Sunrise',on:true},ctx());
 assert.deepEqual(r.pilot.schools.Sunrise,{on:true,teachers:'all',updatedAt:NOW,updatedBy:'admin@example.test'});assert.equal(r.audit,'library-pilot-on');
 assert.equal(pilotOpen(r.pilot,'Sunrise'),true);assert.equal(pilotOpen(r.pilot,'Sunrise','Anyone'),true);assert.equal(pilotOpen(r.pilot,'Green Valley'),false);
 r=applyPilotChange(r.pilot,{school:'Sunrise',on:true,teachers:['Kavita','Kavita']},ctx());
 assert.deepEqual(r.pilot.schools.Sunrise.teachers,['Kavita']);assert.equal(r.audit,'library-pilot-teachers');
 assert.equal(pilotOpen(r.pilot,'Sunrise','Kavita'),true);assert.equal(pilotOpen(r.pilot,'Sunrise','Neha'),false);
 r=applyPilotChange(r.pilot,{school:'Sunrise',on:false,teachers:['Kavita']},ctx());
 assert.equal(r.audit,'library-pilot-off');assert.equal(pilotOpen(r.pilot,'Sunrise','Kavita'),false);assert.deepEqual(r.pilot.schools.Sunrise.teachers,['Kavita'],'teachers kept');
 assert.equal(applyPilotChange(r.pilot,{school:'Sunrise',on:false,teachers:['Kavita']},ctx()).changed,false);
 assert.deepEqual(pilotSchools(applyPilotChange(r.pilot,{school:'Green Valley',on:true},ctx()).pilot),['Green Valley']);
 assert.deepEqual(readPilot('not json'),{schools:{}});assert.deepEqual(readPilot({schools:{X:{on:'true'}}}).schools.X.on,false);
});

test('students: class, roll and first name only; numbers and phone numbers are refused', () => {
 assert.deepEqual(parseClass('lkg-a'),{grade:'LKG',section:'A'});assert.deepEqual(parseClass('Class 2 c'),{grade:'Grade 2',section:'C'});assert.deepEqual(parseClass('UKG'),{grade:'UKG',section:''});
 assert.equal(parseClass('LKG Z'),null);assert.equal(parseClass('Grade 9'),null);
 assert.deepEqual(checkName('  Riya   Mehta '),{name:'Riya',trimmed:true});assert.deepEqual(checkName('आरव'),{name:'आरव',trimmed:false});
 assert.match(checkName('Riya 9876543210').error,/numbers/);assert.match(checkName('a@b.c').error,/numbers|email/);assert.match(checkName('').error,/missing/);
 assert.match(checkRoll('12345678901').error,/up to 10/);assert.deepEqual(checkRoll(' 7 '),{roll:'7'});
});

test('students: upload is checked first; duplicates, updates and errors are shown; nothing extra is stored', () => {
 const csv='Roll No,First Name,Class,Phone\n1,Aarav,LKG A,98765\n2,"Diya Sharma",lkg a,\n2,Kabir,LKG A,\n3,Meera 99,LKG A,\n4,Ishaan,Nursery Z,\n';
 const parsed=parseRosterText(csv);assert.equal(parsed.extraColumns,true);assert.equal(parsed.rows.length,5);
 assert.match(parseRosterText('a,b\n1,2').error,/roll_no, first_name and class/);
 const p=previewImport(null,parsed.rows).rows;
 assert.deepEqual(p.map(r=>r.status),['new','new','error','error','error']);
 assert.match(p[1].note,/First name only/);assert.match(p[2].note,/twice/);assert.match(p[3].note,/numbers/);assert.match(p[4].note,/Class must look like/);
 assert.throws(()=>applyStudentChange(null,{action:'import',rows:parsed.rows},{now:NOW,newId:()=>'x'}),/Row 4: This roll number appears twice/);
 let n=0;const id=()=>'id'+(++n);
 let r=applyStudentChange(null,{action:'import',rows:parsed.rows.slice(0,2)},{now:NOW,newId:id});
 assert.deepEqual(r.summary,{added:2,updated:0});assert.equal(r.audit,'students-import');
 assert.deepEqual(r.record.students[1],{id:'id2',roll:'2',name:'Diya',grade:'LKG',section:'A',archived:false,addedAt:NOW});
 assert.ok(!JSON.stringify(r.record).includes('98765'),'other columns are not stored');
 const again=previewImport(r.record,[{line:2,roll:'1',name:'Aarav',cls:'LKG A'},{line:3,roll:'2',name:'Dia',cls:'LKG A'},{line:4,roll:'1',name:'Aarav',cls:'LKG B'}]).rows;
 assert.deepEqual(again.map(x=>x.status),['same','update','new']);
 r=applyStudentChange(r.record,{action:'import',rows:[{line:2,roll:'2',name:'Dia',cls:'LKG A'}]},{now:NOW,newId:id});
 assert.deepEqual(r.summary,{added:0,updated:1});assert.equal(r.record.students[1].name,'Dia');assert.equal(r.record.students[1].id,'id2','record kept');
 assert.throws(()=>applyStudentChange(r.record,{action:'add',roll:'1',name:'Om',cls:'LKG A'},{now:NOW,newId:id}),/already in the class/);
 r=applyStudentChange(r.record,{action:'add',roll:'3',name:'Om',cls:'LKG A'},{now:NOW,newId:id});assert.equal(r.summary.added,1);
 assert.deepEqual(classSummary(r.record),[{cls:'LKG A',grade:'LKG',section:'A',active:3,archived:0}]);
});

test('students: archive and restore, never delete; edit keeps roll numbers unique in a class', () => {
 let n=0;const id=()=>'id'+(++n);
 let r=applyStudentChange(null,{action:'import',rows:[{line:2,roll:'1',name:'Aarav',cls:'LKG A'},{line:3,roll:'2',name:'Diya',cls:'LKG A'}]},{now:NOW,newId:id});
 r=applyStudentChange(r.record,{action:'archive',ids:['id1']},{now:NOW,newId:id});
 assert.equal(r.record.students.length,2,'nothing removed');assert.equal(r.record.students[0].archived,true);assert.equal(r.record.students[0].archivedAt,NOW);
 assert.equal(applyStudentChange(r.record,{action:'archive',ids:['id1']},{now:NOW,newId:id}).audit,'','already archived');
 r=applyStudentChange(r.record,{action:'add',roll:'1',name:'Om',cls:'LKG A'},{now:NOW,newId:id});
 assert.throws(()=>applyStudentChange(r.record,{action:'restore',ids:['id1']},{now:NOW,newId:id}),/Roll 1 in LKG A is now used by another child/);
 assert.throws(()=>applyStudentChange(r.record,{action:'edit',id:'id3',roll:'2',name:'Om',cls:'LKG A'},{now:NOW,newId:id}),/Roll 2 is already used in LKG A/);
 r=applyStudentChange(r.record,{action:'edit',id:'id3',roll:'5',name:'Om',cls:'LKG B'},{now:NOW,newId:id});
 assert.deepEqual(readStudents(r.record).students.find(s=>s.id==='id3'),{id:'id3',roll:'5',name:'Om',grade:'LKG',section:'B',archived:false,addedAt:NOW});
 r=applyStudentChange(r.record,{action:'restore',ids:['id1']},{now:NOW,newId:id});assert.equal(r.record.students[0].archived,false);
 assert.throws(()=>applyStudentChange(r.record,{action:'delete',ids:['id1']},{now:NOW,newId:id}),/Choose import, add, edit, archive or restore/);
 assert.equal(studentsKey('Sunrise'),'students:["Sunrise"]');
});

test('routes: staff only, school-scoped, Super Admin for the pilot; no names in the audit log; tabs in User management', () => {
 const st=readFileSync(new URL('../app/api/school-success/students/route.js',import.meta.url),'utf8');
 assert.match(st,/assertConsultant\(a\)/);assert.equal((st.match(/assertSchool\(a,school\)/g)||[]).length,2);
 assert.match(st,/bind\(crypto\.randomUUID\(\),a\.email,action,record,now\)/,'audit records the settings key, not names');assert.match(st,/changeStudents\(/);
 assert.doesNotMatch(st,/DELETE FROM|\.delete\(/i);
 const lp=readFileSync(new URL('../app/api/school-success/library-pilot/route.js',import.meta.url),'utf8');
 assert.match(lp,/if\(!a\.isSuperAdmin\)throw Error\('403:Only Super Admin turns the Library pilot on or off'\)/);
 assert.match(lp,/Object\.entries\(pilot\.schools\)\.filter\(\(\[s\]\)=>own\.has\(s\)\)/,'consultants see their own schools only');
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/\['students','Students and parents'\],\['pilot','Library pilot'\]/);assert.match(portal,/:\[\['directory','Schools & teachers'\],\['students','Students and parents'\]\]/);assert.match(portal,/<PeopleAdmin key=\{school\}/);
 assert.match(portal,/data\.actor\.isSuperAdmin && userTab === 'pilot' \? <LibraryPilotAdmin\/>/);
});
