import {withRequest,actor,checkOrigin,failure,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {studentsKey,readStudents,classSummary,classLabel} from '@/lib/school-success/students';
import {isOn} from '@/lib/school-success/features';
import {normaliseMobile} from '@/lib/school-success/parent-connect';
import {peopleRequest,STUDENT_ACTIONS,changedByLabel,parentsFromRows} from '@/lib/school-success/people';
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
