// Teachers on a school link whose saved name is no longer on the school's list, and manual teachers sharing an email
// (owner report, 4 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {assertMemberEmailFree,activeTeacherNames} from '../lib/school-success/module-access.js';
import {staleTeacher} from '../lib/school-success/teacher-session.js';

const S='Sunrise Public School',saved={email:'teacher@school.test',name:'Jayshree Rao',school:S,role:'teacher'};

test('a new teacher cannot take an email that belongs to another teacher',()=>{
 assert.throws(()=>assertMemberEmailFree(saved,{name:'Meena Das',school:S},{role:'admin'}),e=>/already belongs to Jayshree Rao \(Sunrise Public School\)/.test(e.message)&&e.message.startsWith('409:'));
 assert.throws(()=>assertMemberEmailFree(saved,{name:'Jayshree Rao',school:'Other School'},{role:'admin'}),/already belongs/);
 // Super Admin also cannot reuse it when adding a new teacher (not editing this one).
 assert.throws(()=>assertMemberEmailFree(saved,{name:'Meena Das',school:S},{role:'admin',isSuperAdmin:true}),/already belongs/);
});

test('a new email, the same teacher saved again, and Super Admin editing this teacher are allowed',()=>{
 assert.doesNotThrow(()=>assertMemberEmailFree(null,{name:'Meena Das',school:S},{role:'admin'}));
 assert.doesNotThrow(()=>assertMemberEmailFree(saved,{name:' Jayshree Rao ',school:S},{role:'admin'}));
 assert.doesNotThrow(()=>assertMemberEmailFree(saved,{name:'Jayshree R. Rao',school:S,originalEmail:'Teacher@School.test'},{role:'admin',isSuperAdmin:true}));
 assert.throws(()=>assertMemberEmailFree(saved,{name:'Jayshree R. Rao',school:S,originalEmail:'teacher@school.test'},{role:'admin'}),/already belongs/,'only Super Admin edits teachers');
});

test('manually added and imported teachers are both on the school link list',()=>{
 assert.deepEqual(activeTeacherNames([{school:S,name:'Asha Verma'}],[saved,{...saved,role:'leader',name:'Principal'}],S,[]),['Asha Verma','Jayshree Rao']);
});

test('only the "not on this school’s list" answer counts as a stale saved teacher',()=>{
 assert.equal(staleTeacher({status:403,message:'Choose a teacher from this school'}),true);
 assert.equal(staleTeacher({status:403,message:'This school is archived'}),false);
 assert.equal(staleTeacher({status:403,message:'Invalid school link'}),false);
 assert.equal(staleTeacher({status:400,message:'Choose a teacher from this school'}),false);
 assert.equal(staleTeacher(null),false);
});
