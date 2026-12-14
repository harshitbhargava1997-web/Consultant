import {withRequest,actor,checkOrigin,failure,assertSchool,database,schoolTeachers} from '@/lib/school-success/server';
import {loadArchives,directoryChanges,isArchived} from '@/lib/school-success/directory';
import {readPin,pinStatus,resetPin} from '@/lib/school-success/teacher-pin';
import {assertMemberEmailFree} from '@/lib/school-success/module-access';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {studentsKey,readStudents,classSummary,classLabel} from '@/lib/school-success/students';
import {isOn} from '@/lib/school-success/features';
import {normaliseMobile} from '@/lib/school-success/parent-connect';
import {peopleRequest,STUDENT_ACTIONS,changedByLabel,parentsFromRows,teacherContactsKey,checkTeacherName,assertNewTeacher,applyTeacherMobile,teacherRows,noEmailAddress} from '@/lib/school-success/people';
import {changeStudents} from '@/lib/school-success/people-store';
import {actorKey} from '@/lib/school-success/growth';
import * as store from '@/lib/school-success/parent-connect-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const ok=v=>Response.json(v,{headers});
// People (owner decisions, 14 December 2026; lib/school-success/people.js). School leaders (principal, coordinator,
// school management) for their own school; consultants (their assigned schools) and Super Admin through User management.
//   POST {school, action:'list'}                                   → {students, classes, parentConnect, contacts}
//   POST {school, action:'student-add'|'student-edit', id?, roll, name, cls}
//   POST {school, action:'student-archive'|'student-restore', ids}
//   POST {school, action:'import', rows:[{line,roll,name,cls,parentName?,mobile?,relation?}]}
//   POST {school, action:'parent-save', id?, studentId, parentName, relation, mobile, primary}  (Parent connect on)
//   POST {school, action:'parent-archive', id}                                                   (Parent connect on)
//   POST {school, action:'teachers'}                                → {teachers:[{name,archived,added,email,mobile,masked,pin,…}]}
//   POST {school, action:'teacher-add', name, email?, mobile?}      (a new name only; the school link shows them at once)
//   POST {school, action:'teacher-mobile', teacher, mobile}         ('' removes it)
//   POST {school, action:'teacher-archive'|'teacher-restore', teachers:[…]}
//   POST {school, action:'teacher-pin-reset', teacher}              (back to the school's default PIN; signs them out)
// The audit log gets the action and the settings key only: never a name or a number.
function schoolOf(a,asked){
 // School leaders, consultants and Super Admin (owner decision, 14 December 2026); each for their assigned schools only.
 if(a.role!=='admin')throw Error('403:People is for school leaders and School Success staff.');
 const school=typeof asked==='string'&&asked.trim()?asked.trim():a.allowedSchools?.length===1?a.allowedSchools[0]:'';
 if(!school||school.length>1000)throw Error('Choose a school');assertSchool(a,school);return school;
}
const audit=a=>(action,record,now)=>database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,record,now).run();

export async function POST(req){
 return withRequest(req,async()=>{
  try{
   checkOrigin(req);
   const a=await actor(req);
   let body;try{body=await req.json();}catch{throw Error('Invalid request');}
   const {school:asked,...rest}=body&&typeof body==='object'?body:{};
   const school=schoolOf(a,asked);
   const parsed=peopleRequest.safeParse(rest);
   if(!parsed.success)throw Error(parsed.error.issues[0]?.message||'Invalid request');
   const input=parsed.data,db=service(),cfg=configStore(db),now=new Date().toISOString();
   const on=await isOn(cfg,'parentConnect',school),by=changedByLabel(a),log=audit(a);
   const contactsOf=async()=>on?(await store.schoolContacts(db,school)).map(({added_by,...c})=>c):[];

   if(input.action==='list'){
    const saved=await cfg.get(studentsKey(school)),record=readStudents(saved?.value);
    return ok({...record,classes:classSummary(record),parentConnect:on,contacts:await contactsOf()});
   }
   if(STUDENT_ACTIONS[input.action]){
    const {action,...fields}=input;
    const change={action:STUDENT_ACTIONS[action],...fields};
    if(action==='import')change.rows=fields.rows.map(r=>({line:r.line,roll:r.roll,name:r.name,cls:r.cls}));
    const out=await changeStudents({db,cfg,school,input:change,by,now,newId:()=>crypto.randomUUID(),audit:log});
    let parents=null;
    if(action==='import'&&fields.rows.some(r=>r.mobile)){
     if(!on)parents={added:0,skipped:[],off:true};
     else{
      const plan=parentsFromRows(fields.rows,out.students,await store.schoolContacts(db,school));
      let added=0;const skipped=[...plan.skipped];
      for(const p of plan.add){
       try{await store.addContact(db,{school,input:p,mobile:p.mobile,by:actorKey(a)});added++;}
       catch{skipped.push({line:0,note:'A parent could not be saved'});}
      }
      if(added)await log('parents-import',studentsKey(school),now);
      parents={added,skipped:skipped.slice(0,50)};
     }
    }
    return ok({students:out.students,classes:out.classes,summary:out.summary,parents,contacts:await contactsOf()});
   }

   if(input.action.startsWith('teacher'))return ok(await teachers({a,school,input,db,cfg,by,now}));
   // Parents: only with Parent connect on (the switch records the consent).
   if(!on)throw Error('409:Parents’ numbers are kept only after Parent connect is switched on for this school. Ask School Success.');
   if(input.action==='parent-archive'){
    await store.contact(db,school,input.id);
    await store.archiveContact(db,{school,id:input.id,by:actorKey(a),now});
    await log('parent-archive','parents:'+input.id,now);
    return ok({contacts:await contactsOf()});
   }
   if(input.action==='parent-save'){
    const mobile=normaliseMobile(input.mobile);if(!mobile)throw Error('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9).');
    let row;
    if(input.id){
     const old=await store.contact(db,school,input.id);
     if(old.student_id!==input.studentId)throw Error('This parent belongs to another child. Refresh and try again.');
     row=await store.replaceContact(db,{school,old,input,mobile,by:actorKey(a),now});
    }else{
     const saved=await cfg.get(studentsKey(school)),s=readStudents(saved?.value).students.find(x=>x.id===input.studentId&&!x.archived);
     if(!s)throw Error('This child is not on the list. Refresh and try again.');
     row=await store.addContact(db,{school,input:{classLabel:classLabel(s),studentId:s.id,studentLabel:s.name,parentName:input.parentName,relation:input.relation,primary:input.primary},mobile,by:actorKey(a)});
    }
    await log(input.id?'parent-replace':'parent-add','parents:'+row.id,now);
    return ok({contacts:await contactsOf()});
   }
   throw Error('Invalid request');
  }catch(e){return failure(e);}
 });
}

// Teachers (step 6b). Teacher names are written only to their own stores (success_members, the archive flags, the
// mobile record, the PIN record); the audit line holds the action and a per-school key.
async function teacherList(db,cfg,school,archives){
 const [names,members,contacts]=await Promise.all([schoolTeachers(school,[]),
  db.from('success_members').select('email,name,school,role').eq('school',school).then(({data,error})=>{if(error)throw Error('503:Could not load teachers just now.');return data||[];}),
  cfg.get(teacherContactsKey(school))]);
 const pins={};
 const base=teacherRows({names,members,archives,school,contacts:contacts?.value});
 await Promise.all(base.map(async t=>{const {record}=await readPin(cfg,school,t.name);pins[t.name]=pinStatus(record);}));
 return teacherRows({names,members,archives,school,contacts:contacts?.value,pins});
}
async function saveMobile(cfg,school,change){
 const key=teacherContactsKey(school);
 for(let i=0;i<3;i++){const saved=await cfg.get(key);if(await cfg.put(key,applyTeacherMobile(saved?.value,change),saved?saved.revision:null))return;}
 throw Error('409:Someone else changed this just now. Try again.');
}
async function teachers({a,school,input,db,cfg,by,now}){
 const compat=database(),archives=await loadArchives(compat),record='teachers:'+JSON.stringify([school]);
 const log=action=>compat.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,record,now).run();
 const list=()=>teacherList(db,cfg,school,archives);
 if(input.action==='teachers')return {teachers:await list()};
 const current=await list(),find=n=>current.find(t=>t.name===n);
 if(input.action==='teacher-add'){
  if(isArchived(archives,school))throw Error('403:This school is archived. Ask School Success to restore it first.');
  const name=checkTeacherName(input.name);if(name.error)throw Error(name.error);
  assertNewTeacher(name.name,current);
  const typed=String(input.email||'').toLowerCase().trim();
  if(typed&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed))throw Error('Check the email address, or leave it empty.');
  const mobile=input.mobile?normaliseMobile(input.mobile):'';
  if(input.mobile&&String(input.mobile).trim()&&!mobile)throw Error('Enter a 10-digit mobile number, or leave it empty.');
  const email=typed||noEmailAddress(crypto.randomUUID());
  if(typed)assertMemberEmailFree(await compat.prepare('SELECT * FROM portal_members WHERE email=?').bind(email).first(),{name:name.name,school},a);
  await compat.prepare("INSERT INTO portal_members(email,role,school,name) VALUES(?,'teacher',?,?) ON CONFLICT(email) DO UPDATE SET school=excluded.school,name=excluded.name").bind(email,school,name.name).run();
  if(mobile)await saveMobile(cfg,school,{teacher:name.name,mobile,by,now});
  await log('teacher-add');
  return {teachers:await list()};
 }
 if(input.action==='teacher-mobile'){
  if(!find(input.teacher))throw Error('404:This teacher is not in the school. Refresh and try again.');
  const mobile=String(input.mobile||'').trim()?normaliseMobile(input.mobile):'';
  if(String(input.mobile||'').trim()&&!mobile)throw Error('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9).');
  await saveMobile(cfg,school,{teacher:input.teacher,mobile,by,now});
  await log('teacher-mobile');
  return {teachers:await list()};
 }
 if(input.action==='teacher-archive'||input.action==='teacher-restore'){
  if(input.teachers.some(t=>!find(t)))throw Error('404:A teacher was not found. Refresh and try again.');
  const changes=directoryChanges({op:input.action==='teacher-archive'?'archive':'restore',target:'teacher',items:input.teachers.map(teacher=>({school,teacher})),archives,actor:a,now});
  if(changes.length)await compat.batch(changes.map(c=>compat.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(c.key,JSON.stringify(c.value))));
  if(changes.length)await log(input.action);
  return {teachers:await teacherList(db,cfg,school,await loadArchives(compat)),changed:changes.length};
 }
 if(input.action==='teacher-pin-reset'){
  const t=find(input.teacher);if(!t||t.archived)throw Error('404:Choose an active teacher of this school.');
  await resetPin({store:cfg,school,teacher:t.name,by:a.email});
  await log('teacher-pin-reset');
  return {teachers:await list()};
 }
 throw Error('Invalid request');
}
