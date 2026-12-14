import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normaliseMobile,telLink,whatsappLink,parentRequest,teacherClassSet,inClassSet,teacherClasses,classChildren,childRows,followUps,schoolSummary,authorName,TEACHER_ACTIONS} from '../lib/school-success/parent-connect.js';

test('mobile numbers: 10 digits starting 6-9, common Indian ways of writing them accepted',()=>{
 for(const v of ['9876543210','98765 43210','+91 98765-43210','919876543210','09876543210','(98765) 43210'])assert.equal(normaliseMobile(v),'9876543210',v);
 for(const v of ['5876543210','987654321','98765432100','+1 9876543210','abc','',null])assert.equal(normaliseMobile(v),null,String(v));
 assert.equal(telLink('9876543210'),'tel:+919876543210');
 assert.equal(whatsappLink('9876543210'),'https://wa.me/919876543210');
});

test('requests: kinds and outcomes must match; notes refuse phone numbers; dates checked',()=>{
 const base={action:'log',classLabel:'Grade 3 A',studentLabel:'Aarav',happenedOn:'2026-12-13'};
 assert.ok(parentRequest.safeParse({...base,kind:'call',outcome:'spoke'}).success);
 assert.ok(parentRequest.safeParse({...base,kind:'whatsapp',outcome:'message_sent',note:'Shared homework photo'}).success);
 assert.equal(parentRequest.safeParse({...base,kind:'call',outcome:'met'}).success,false,'a call cannot be "met"');
 assert.equal(parentRequest.safeParse({...base,kind:'call',outcome:'spoke',note:'call back on 98765 43210'}).success,false,'phone number in a note');
 assert.equal(parentRequest.safeParse({...base,kind:'call',outcome:'spoke',note:'x'.repeat(301)}).success,false);
 assert.equal(parentRequest.safeParse({...base,kind:'ptm',outcome:'attended'}).success,false,'PTM is not logged this way yet');
 assert.equal(parentRequest.safeParse({...base,studentLabel:'A1',kind:'call',outcome:'spoke'}).success,false);
 assert.equal(parentRequest.safeParse({...base,kind:'call',outcome:'spoke',happenedOn:'2026-02-30'}).success,false);
 assert.ok(parentRequest.safeParse({action:'add-contact',classLabel:'LKG A',studentLabel:'Riya',parentName:'Sunita',relation:'mother',mobile:'9876543210'}).success);
 assert.equal(parentRequest.safeParse({action:'add-contact',classLabel:'LKG A',studentLabel:'Riya',parentName:'Sunita',relation:'uncle',mobile:'9876543210'}).success,false);
 assert.equal(parentRequest.safeParse({action:'school',from:'2026-12-10',to:'2026-12-01'}).success,false);
 assert.equal(parentRequest.safeParse({action:'school',from:'2026-08-01',to:'2026-12-01'}).success,false,'at most 100 days');
 assert.equal(parentRequest.safeParse({action:'home',extra:1}).success,false,'unknown fields refused');
});

test('a teacher’s classes come from their lesson plans; a plan without a section covers the grade',()=>{
 const set=teacherClassSet([{Grade:'Grade 3',Section:'A'},{Grade:'Grade 3',Section:'A'},{Grade:'Nursery',Section:''},{Grade:'nonsense',Section:'Z'}]);
 assert.deepEqual([...set.labels],['Grade 3 A']);assert.deepEqual([...set.grades],['Nursery']);
 assert.ok(inClassSet('Grade 3 A',set));assert.ok(inClassSet('grade 3-a',set));assert.ok(inClassSet('Nursery B',set));
 assert.equal(inClassSet('Grade 3 B',set),false);assert.equal(inClassSet('Grade 4 A',set),false);
 const students=[{id:'1',roll:'2',name:'Riya',grade:'Nursery',section:'B'},{id:'2',roll:'1',name:'Kabir',grade:'Nursery',section:'A'},{id:'3',roll:'1',name:'Old',grade:'Nursery',section:'C',archived:true}];
 assert.deepEqual(teacherClasses(set,students),['Nursery A','Nursery B','Grade 3 A']);
 assert.deepEqual(teacherClasses(teacherClassSet([{Grade:'UKG',Section:''}]),[]),['UKG'],'no list yet: the grade itself');
 assert.deepEqual(classChildren(students,'Nursery B').map(c=>c.studentLabel),['Riya']);
});

test('children: never-contacted first, then oldest contact; parents primary first; typed children kept',()=>{
 const children=[{studentId:'a',studentLabel:'Aarav',roll:'1'},{studentId:'b',studentLabel:'Bela',roll:'2'},{studentId:'c',studentLabel:'Chirag',roll:'10'}];
 const contacts=[{id:'p1',student_id:'a',student_label:'Aarav',parent_name:'Raj',relation:'father',mobile:'9876543210',is_primary:false},{id:'p2',student_id:'a',student_label:'Aarav',parent_name:'Sunita',relation:'mother',mobile:'9876543211',is_primary:true}];
 const logs=[{student_id:'a',student_label:'Aarav',happened_on:'2026-12-10',created_at:'1',kind:'call',outcome:'spoke'},{student_id:'a',student_label:'Aarav',happened_on:'2026-12-01',created_at:'0',kind:'call',outcome:'no_answer'},
  {student_id:'b',student_label:'Bela',happened_on:'2026-12-05',created_at:'2',kind:'whatsapp',outcome:'message_sent'},{student_id:null,student_label:'Dev',happened_on:'2026-12-06',created_at:'3',kind:'meeting',outcome:'met'}];
 const rows=childRows({children,contacts,logs});
 assert.deepEqual(rows.map(r=>r.studentLabel),['Chirag','Bela','Dev','Aarav']);
 const aarav=rows.find(r=>r.studentLabel==='Aarav');
 assert.deepEqual(aarav.parents.map(p=>p.name),['Sunita','Raj']);assert.equal(aarav.last.on,'2026-12-10');assert.equal(aarav.count,2);
});

test('follow-ups and the leaders’ summary',()=>{
 const logs=[{id:'1',author:'teacher:Ritu',kind:'call',outcome:'spoke',class_label:'G',student_label:'A',follow_up_on:'2026-12-12'},{id:'2',author:'teacher:Ritu',kind:'call',outcome:'no_answer',class_label:'G',student_label:'B',follow_up_on:'2026-12-20'},
  {id:'3',author:'teacher:Ritu',kind:'whatsapp',outcome:'message_sent',class_label:'G',student_label:'A',follow_up_on:'2026-12-01',follow_up_done_at:'x'},{id:'4',author:'u:abc',kind:'meeting',outcome:'met',class_label:'G',student_label:'C'}];
 assert.deepEqual(followUps(logs,'2026-12-13').map(l=>[l.id,l.due]),[['1',true],['2',false]]);
 const s=schoolSummary(logs);
 assert.deepEqual(s[0],{teacher:'Ritu',total:3,calls:2,spoke:1,whatsapp:1,meetings:0,families:1,open:2});
 assert.equal(authorName('u:abc'),'School leader');
});

test('route: switch checked, teachers limited to their plan classes and own entries, team has no access, saves sent once',()=>{
 const src=readFileSync(new URL('../app/api/school-success/parents/route.js',import.meta.url),'utf8');
 assert.match(src,/if\(input\.action==='status'\)return ok\(\{on\}\);\s*if\(!on\)throw Error\(featureOff\('parentConnect'\)\)/);
 assert.match(src,/if\(a\.role!=='admin'\|\|!a\.leader\)throw Error\('403:/,'School Success team and consultants have no access yet');
 assert.match(src,/assertSchool\(a,school\)/);
 assert.match(src,/inClassSet\(label,set\)\)throw Error\('403:/);
 assert.match(src,/if\(own\.author!==by\)throw Error\('403:/);
 assert.deepEqual(TEACHER_ACTIONS,['home','add-contact','archive-contact','replace-contact','rename-student','log','follow-up-done','archive-log']);
 assert.doesNotMatch(src,/console\.(log|info|warn|error)/,'never logs names, numbers or notes');
 const portal=readFileSync(new URL('../app/school-success/ui/teacher-portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/attempts: body\.action === 'status' \|\| body\.action === 'home' \? 3 : 1/);
 const sw=readFileSync(new URL('../app/api/school-success/features/route.js',import.meta.url),'utf8');
 assert.match(sw,/if\(input\.enabled&&FEATURES\[input\.feature\]\.consent&&!input\.consent\)throw Error/);
});
