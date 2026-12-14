import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {peopleRequest,parentsFromRows,readRelation,maskMobile,changedByLabel,peopleRows,STUDENT_ACTIONS} from '../lib/school-success/people.js';
import {parseRosterText,applyStudentChange,readStudents} from '../lib/school-success/students.js';
import {parentRequest} from '../lib/school-success/parent-connect.js';
import {changeStudents} from '../lib/school-success/people-store.js';

const NOW='2026-12-14T05:00:00.000Z';
let n=0;const newId=()=>'s'+(++n);
const base=()=>applyStudentChange(null,{action:'import',rows:[{line:2,roll:'1',name:'Aarav',cls:'LKG A'},{line:3,roll:'2',name:'Diya',cls:'LKG A'}]},{now:NOW,newId}).record;

test('register: optional parent columns are read; a plain Phone column stays extra',()=>{
 const p=parseRosterText('roll_no,first_name,class,parent_name,relation,mobile\n1,Aarav,LKG A,Sunita,Mother,98765 43210\n');
 assert.equal(p.parentColumns,true);assert.equal(p.extraColumns,false);
 assert.deepEqual(p.rows[0],{line:2,roll:'1',name:'Aarav',cls:'LKG A',parentName:'Sunita',mobile:'98765 43210',relation:'Mother'});
 const q=parseRosterText('roll_no,first_name,class,phone\n1,Aarav,LKG A,9876543210\n');
 assert.equal(q.parentColumns,false);assert.equal(q.extraColumns,true);assert.equal('mobile' in q.rows[0],false);
});

test('changes are stamped with who made them; the audit is the action only',()=>{
 const rec=base();const s=readStudents(rec).students[0];
 const out=applyStudentChange(rec,{action:'edit',id:s.id,roll:'1',name:'Aaravv',cls:'LKG A'},{now:NOW,newId,by:'Asha · Principal'});
 assert.equal(out.audit,'students-edit');assert.equal(out.student.changedBy,'Asha · Principal');assert.equal(out.student.changedAt,NOW);
 assert.equal(readStudents(out.record).students[0].changedBy,'Asha · Principal');
 const same=applyStudentChange(rec,{action:'edit',id:s.id,roll:'1',name:'Aarav',cls:'LKG A'},{now:NOW,newId,by:'X'});
 assert.equal(same.audit,'');assert.equal(same.student.changedBy,undefined);
 const arch=applyStudentChange(rec,{action:'archive',ids:[s.id]},{now:NOW,newId,by:'Asha · Principal'});
 assert.equal(readStudents(arch.record).students[0].archived,true);assert.equal(readStudents(arch.record).students[0].changedBy,'Asha · Principal');
});

test('requests: strict shapes, parents need a valid name and relation',()=>{
 assert.equal(peopleRequest.safeParse({action:'list'}).success,true);
 assert.equal(peopleRequest.safeParse({action:'list',extra:1}).success,false);
 assert.equal(peopleRequest.safeParse({action:'parent-save',studentId:'s1',parentName:'Sunita',relation:'mother',mobile:'9876543210'}).success,true);
 assert.equal(peopleRequest.safeParse({action:'parent-save',studentId:'s1',parentName:'98765',relation:'mother',mobile:'9876543210'}).success,false);
 assert.equal(peopleRequest.safeParse({action:'parent-save',studentId:'s1',parentName:'Sunita',relation:'aunt',mobile:'9876543210'}).success,false);
 assert.equal(peopleRequest.safeParse({action:'student-archive',ids:[]}).success,false);
 assert.deepEqual(Object.values(STUDENT_ACTIONS),['add','edit','archive','restore','import']);
 assert.equal(parentRequest.safeParse({action:'rename-student',classLabel:'LKG A',studentId:'s1',name:'Riya'}).success,true);
 assert.equal(parentRequest.safeParse({action:'rename-student',classLabel:'LKG A',studentId:'s1',name:'Riya9'}).success,false);
 assert.equal(parentRequest.safeParse({action:'replace-contact',id:'7b7c6f43-3a55-4a8a-9d6b-0a6b2b5a1c11',parentName:'Sunita',relation:'mother',mobile:'9876543210'}).success,true);
});

test('labels: masked numbers, relations, who changed it',()=>{
 assert.equal(maskMobile('9876543210'),'98••••••10');assert.equal(maskMobile('123'),'');
 assert.equal(readRelation('Mother'),'mother');assert.equal(readRelation('papa'),'father');assert.equal(readRelation('Guardian'),'guardian');assert.equal(readRelation('Uncle'),'other');assert.equal(readRelation(''),'other');
 assert.equal(changedByLabel({role:'admin',leader:true,name:'Asha Verma',title:'Principal'}),'Asha Verma · Principal');
 assert.equal(changedByLabel({role:'admin',isSuperAdmin:true,name:'x'}),'School Success team');
 assert.equal(changedByLabel({role:'admin',name:'Neha'}),'Neha · Consultant');
 assert.equal(changedByLabel({role:'school-teacher',name:'Ravi'}),'Ravi · Teacher');
});

test('register parents: valid numbers for saved children, no duplicates, first becomes main contact',()=>{
 const students=readStudents(base()).students,[a,d]=students;
 const rows=[{line:2,roll:'1',cls:'LKG A',parentName:'Sunita',relation:'Mother',mobile:'+91 98765 43210'},
  {line:3,roll:'1',cls:'LKG A',parentName:'Ramesh',relation:'Father',mobile:'9812345678'},
  {line:4,roll:'2',cls:'LKG A',parentName:'Meena',relation:'',mobile:'12345'},
  {line:5,roll:'9',cls:'LKG A',parentName:'Nobody',relation:'',mobile:'9812345679'},
  {line:6,roll:'2',cls:'LKG A',parentName:'Raju',relation:'father',mobile:'9000000001'},
  {line:7,roll:'2',cls:'LKG A',parentName:'',relation:'',mobile:''}];
 const contacts=[{student_id:d.id,mobile:'9000000001',is_primary:true}];
 const {add,skipped}=parentsFromRows(rows,students,contacts);
 assert.deepEqual(add.map(p=>[p.studentId,p.mobile,p.relation,p.primary]),[[a.id,'9876543210','mother',true],[a.id,'9812345678','father',false]]);
 assert.deepEqual(skipped.map(s=>s.line),[4,5]);
 assert.equal(add[0].classLabel,'LKG A');assert.equal(add[0].studentLabel,'Aarav');
});

test('People rows: one class in roll order with parents, main contact first, numbers masked',()=>{
 const students=readStudents(base()).students;
 const rows=peopleRows(students,[{id:'c1',student_id:students[0].id,parent_name:'Ramesh',relation:'father',mobile:'9812345678',is_primary:false},{id:'c2',student_id:students[0].id,parent_name:'Sunita',relation:'mother',mobile:'9876543210',is_primary:true}],'LKG A');
 assert.deepEqual(rows.map(r=>r.name),['Aarav','Diya']);
 assert.deepEqual(rows[0].parents.map(p=>[p.name,p.masked]),[['Sunita','98••••••10'],['Ramesh','98••••••78']]);
 assert.equal(rows[1].parents.length,0);
});

test('changeStudents: compare-and-set retry, audit of action and key only, parents follow a renamed child',async()=>{
 let saved={value:base(),revision:1},fail=1;const audits=[],updates=[];
 const cfg={get:async()=>saved,put:async(key,value,rev)=>{if(fail-->0)return false;saved={value,revision:rev+1};return true;}};
 const q={update(v){updates.push(v);return q;},eq(){return q;},is(){return Promise.resolve({data:null,error:null});}};
 const db={from:()=>q};
 const id=readStudents(saved.value).students[0].id;
 const out=await changeStudents({db,cfg,school:'Sunrise',input:{action:'edit',id,roll:'1',name:'Aaru',cls:'LKG B'},by:'Asha · Principal',audit:async(...a)=>audits.push(a),newId,now:NOW});
 assert.equal(out.students[0].name,'Aaru');
 assert.deepEqual(audits,[['students-edit','students:["Sunrise"]',NOW]]);
 assert.deepEqual(updates,[{class_label:'LKG B',student_label:'Aaru',updated_at:NOW}]);
 const cfg2={get:async()=>saved,put:async()=>false};
 await assert.rejects(changeStudents({db,cfg:cfg2,school:'Sunrise',input:{action:'edit',id,roll:'1',name:'Aarav',cls:'LKG B'},by:'x',audit:async()=>{},newId,now:NOW}),/409/);
});

test('routes: People is for leaders and Super Admin, parents need the switch, audits hold no names',()=>{
 const src=readFileSync(new URL('../app/api/school-success/people/route.js',import.meta.url),'utf8');
 assert.match(src,/if\(a\.role!=='admin'\)throw Error\('403:People is for school leaders and School Success staff\.'\)/);
 assert.match(src,/assertSchool\(a,school\)/);assert.match(src,/checkOrigin\(req\)/);
 assert.match(src,/if\(!on\)throw Error\('409:Parents’ numbers are kept only after Parent connect/);
 for(const m of src.matchAll(/log\(([^)]*)\)/g))assert.match(m[1],/^'[a-z-]+'(,|$)|^input\.action$|^input\.id\?/,'audit actions are fixed words: '+m[1]);
 const parents=readFileSync(new URL('../app/api/school-success/parents/route.js',import.meta.url),'utf8');
 assert.match(parents,/input\.action==='rename-student'[\s\S]*mineClass\(input\.classLabel\)/);
 assert.match(parents,/input\.action==='replace-contact'[\s\S]*mineClass\(c\.class_label\)/);
 const app=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 assert.match(app,/<People school=\{school\} only="students"\/>/);assert.match(app,/<People school=\{school\} only="teachers"\/>/);assert.match(app,/only="leaders" viewer=/);
});

import {checkTeacherName,assertNewTeacher,applyTeacherMobile,teacherRows,noEmailAddress,isNoEmail,teacherContactsKey} from '../lib/school-success/people.js';
test('teachers: names, no duplicates (archived ones too), internal no-email address',()=>{
 assert.deepEqual(checkTeacherName('  Asha   Verma '),{name:'Asha Verma'});
 assert.ok(checkTeacherName('A').error);assert.ok(checkTeacherName('Asha 98765').error);assert.ok(checkTeacherName('a@b.c').error);
 assert.deepEqual(checkTeacherName('अनीता शर्मा'),{name:'अनीता शर्मा'});
 assert.throws(()=>assertNewTeacher('asha verma',[{name:'Asha Verma',archived:false}]),/409:Asha Verma is already a teacher/);
 assert.throws(()=>assertNewTeacher('Ravi Kumar',[{name:'Ravi  Kumar',archived:true}]),/Restore them instead/);
 assert.doesNotThrow(()=>assertNewTeacher('Meena',[{name:'Asha Verma'}]));
 const e=noEmailAddress('7B7C6F43-3A55');assert.equal(e,'teacher-7b7c6f43-3a55@school-portal.invalid');assert.equal(isNoEmail(e),true);assert.equal(isNoEmail('a@school.in'),false);
 assert.equal(teacherContactsKey('Sunrise'),'teacherContacts:["Sunrise"]');
 assert.equal(peopleRequest.safeParse({action:'teacher-add',name:'Asha'}).success,true);
 assert.equal(peopleRequest.safeParse({action:'teacher-rename',teacher:'Asha',name:'Asha V'}).success,false,'renaming is not a People action');
});

test('teachers: mobiles per school record, rows with archive, PIN and masked mobile',()=>{
 let rec=applyTeacherMobile(null,{teacher:'Asha Verma',mobile:'9876543210',by:'Meera · Principal',now:'T1'});
 rec=applyTeacherMobile(rec,{teacher:'Ravi',mobile:'9812345678',by:'x',now:'T2'});
 rec=applyTeacherMobile(rec,{teacher:'Ravi',mobile:'',by:'x',now:'T3'});
 assert.deepEqual(Object.keys(rec.teachers),['Asha Verma']);
 const rows=teacherRows({school:'S',names:['Asha Verma','Usage Only'],members:[{school:'S',role:'teacher',name:'Asha Verma',email:'teacher-1@school-portal.invalid'},{school:'S',role:'teacher',name:'Neel',email:'neel@school.in'},{school:'T',role:'teacher',name:'Other',email:'o@x.in'}],
  archives:[{kind:'teacher',school:'S',teacher:'Neel',archived:true},{kind:'teacher',school:'S',teacher:'Usage Only',archived:false}],contacts:rec,pins:{'Asha Verma':'active'}});
 assert.deepEqual(rows.map(r=>[r.name,r.archived,r.added,r.email,r.masked,r.pin]),[['Asha Verma',false,true,'','98••••••10','active'],['Neel',true,true,'neel@school.in','','default'],['Usage Only',false,false,'','','default']]);
});

test('teacher route: same access as People, names stay out of the audit, rename not offered',()=>{
 const src=readFileSync(new URL('../app/api/school-success/people/route.js',import.meta.url),'utf8');
 assert.match(src,/record='teachers:'\+JSON\.stringify\(\[school\]\)/);
 assert.match(src,/\.bind\(crypto\.randomUUID\(\),a\.email,action,record,now\)/);
 assert.match(src,/assertNewTeacher\(name\.name,current\)/);assert.match(src,/directoryChanges\(\{op:/);assert.match(src,/resetPin\(\{store:cfg,school,teacher:t\.name,by:a\.email\}\)/);
 assert.doesNotMatch(src,/teacher-rename|DELETE FROM|\.delete\(/);
 const ui=readFileSync(new URL('../app/school-success/ui/people.jsx',import.meta.url),'utf8');
 assert.match(ui,/To fix the spelling of a name, ask School Success/);
});
