import {withRequest,actor,checkOrigin,failure,assertSchool,database} from '@/lib/school-success/server';
import {changeStudents} from '@/lib/school-success/people-store';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {studentsKey,readStudents,parseClass,classLabel} from '@/lib/school-success/students';
import {teacherClassRows} from '@/lib/school-success/live';
import {isOn,featureOff} from '@/lib/school-success/features';
import {actorKey} from '@/lib/school-success/growth';
import {parentRequest,TEACHER_ACTIONS,normaliseMobile,teacherClassSet,inClassSet,teacherClasses,classChildren,childRows,followUps,logView,authorName,schoolSummary,CLASS_DAYS,LOG_DAYS} from '@/lib/school-success/parent-connect';
import * as store from '@/lib/school-success/parent-connect-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const ok=v=>Response.json(v,{headers});
const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const daysAgo=(today,n)=>new Date(Date.parse(today+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
// Parent connect (lib/school-success/parent-connect.js; owner decisions 13 December 2026). Off until Super Admin
// switches "Parent connect" on for the school.
//   Teachers (school link + PIN): their own plan classes only. home, add-contact, archive-contact and replace-contact (any
//   parent of their classes), rename-student (a listed child's first name), log, follow-up-done and archive-log (their own entries).
//   School leaders (principal, coordinator, school management): school {from,to,teacher?} reads every log of their school,
//   private ones included; archive-log on any entry of their school.
//   The School Success team has no access yet (counts come with the School 360° section).
// Nothing is deleted. Names, numbers and notes are never written to logs.
async function leaderSchool(a,body){
 if(a.role!=='admin'||!a.leader)throw Error('403:Parent connect is for teachers and school leaders.');
 const school=typeof body?.school==='string'&&body.school.trim()?body.school.trim():a.allowedSchools?.length===1?a.allowedSchools[0]:'';
 if(!school)throw Error('Choose a school');assertSchool(a,school);return school;
}

export async function POST(req){
 return withRequest(req,async()=>{
  try{
   checkOrigin(req);
   const a=await actor(req);
   let body;try{body=await req.json();}catch{throw Error('Invalid request');}
   const {school:asked,...rest}=body&&typeof body==='object'?body:{};
   const input=parentRequest.parse(rest),db=service(),cfg=configStore(db),today=istToday(),now=new Date().toISOString();
   const teacher=a.role==='school-teacher';
   if(teacher&&(!a.name||!a.school))throw Error('403:Choose your name and enter your PIN first.');
   const school=teacher?a.school:await leaderSchool(a,{school:asked});
   const on=await isOn(cfg,'parentConnect',school);
   if(input.action==='status')return ok({on});
   if(!on)throw Error(featureOff('parentConnect'));
   const by=actorKey(a);

   if(!teacher){
    if(input.action==='school'){
     const [logs,open]=await Promise.all([store.schoolLogs(db,school,input.from,input.to),store.openFollowUps(db,school)]);
     const mine=r=>!input.teacher||authorName(r.author)===input.teacher;
     const shown=logs.filter(mine);
     return ok({school,from:input.from,to:input.to,summary:schoolSummary(logs),
      logs:shown.map(l=>({...logView(l),teacher:authorName(l.author)})),
      followUps:followUps(open.filter(mine),today).map(l=>({...logView(l),teacher:authorName(l.author),due:l.due}))});
    }
    if(input.action==='archive-log'){await store.log(db,school,input.id);await store.archiveLog(db,{school,id:input.id,by,now});return ok({archived:true});}
    throw Error('403:This is for teachers.');
   }
   if(!TEACHER_ACTIONS.includes(input.action))throw Error('403:This is for school leaders.');

   // The teacher's classes: from their own lesson plans in the last CLASS_DAYS days.
   const [planRows,saved]=await Promise.all([teacherClassRows({school,teacher:a.name,from:daysAgo(today,CLASS_DAYS)}),cfg.get(studentsKey(school))]);
   const set=teacherClassSet(planRows),students=readStudents(saved?.value).students;
   const mineClass=label=>{const c=parseClass(label);if(!c||!inClassSet(label,set))throw Error('403:Choose one of your classes (from your lesson plans).');return classLabel(c);};
   // A child chosen from the list must be on the list in that class; its first name is taken from the list.
   const childOf=(label,input)=>{
    if(!input.studentId)return {studentId:null,studentLabel:input.studentLabel};
    const s=classChildren(students,label).find(c=>c.studentId===input.studentId);
    if(!s)throw Error('This child is not on the class list. Refresh and try again.');
    return {studentId:s.studentId,studentLabel:s.studentLabel};
   };

   if(input.action==='home'){
    const classes=teacherClasses(set,students),label=input.classLabel?mineClass(input.classLabel):classes[0]||'';
    const [contacts,logs,mine]=await Promise.all([label?store.contacts(db,school,label):[],label?store.classLogs(db,school,label,daysAgo(today,365)):[],store.authorLogs(db,school,by,daysAgo(today,LOG_DAYS))]);
    const children=label?classChildren(students,label):[];
    return ok({today,classes,classLabel:label,listed:children.length>0,children:childRows({children,contacts,logs}),
     mine:mine.slice(0,100).map(logView),followUps:followUps(mine,today).map(l=>({...logView(l),due:l.due}))});
   }
   if(input.action==='add-contact'){
    const label=mineClass(input.classLabel),mobile=normaliseMobile(input.mobile);
    if(!mobile)throw Error('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9).');
    const row=await store.addContact(db,{school,input:{...input,classLabel:label,...childOf(label,input)},mobile,by});
    return ok({contact:{id:row.id,name:row.parent_name,relation:row.relation,mobile:row.mobile,primary:row.is_primary}});
   }
   if(input.action==='archive-contact'){
    const c=await store.contact(db,school,input.id);mineClass(c.class_label);
    await store.archiveContact(db,{school,id:input.id,by,now});return ok({archived:true});
   }
   // People (14 December 2026): a parent's details fixed (old entry archived) and a listed child's first name fixed.
   if(input.action==='replace-contact'){
    const c=await store.contact(db,school,input.id);mineClass(c.class_label);
    const mobile=normaliseMobile(input.mobile);if(!mobile)throw Error('Enter a 10-digit mobile number (it starts with 6, 7, 8 or 9).');
    const row=await store.replaceContact(db,{school,old:c,input,mobile,by,now});
    return ok({contact:{id:row.id,name:row.parent_name,relation:row.relation,mobile:row.mobile,primary:row.is_primary}});
   }
   if(input.action==='rename-student'){
    const label=mineClass(input.classLabel),s=students.find(x=>x.id===input.studentId&&!x.archived);
    if(!s||classLabel(s)!==label)throw Error('This child is not on the class list. Refresh and try again.');
    const out=await changeStudents({db,cfg,school,input:{action:'edit',id:s.id,roll:s.roll,name:input.name,cls:classLabel(s)},by:a.name+' · Teacher',now,newId:()=>crypto.randomUUID(),
     audit:(action,key,at)=>database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,key,at).run()});
    return ok({student:out.student&&{studentId:out.student.id,studentLabel:out.student.name}});
   }
   if(input.action==='log'){
    const label=mineClass(input.classLabel),child=childOf(label,input);
    if(input.happenedOn>today||input.happenedOn<daysAgo(today,30))throw Error('Choose a date in the last 30 days.');
    if(input.followUpOn&&input.followUpOn<today)throw Error('Choose a follow-up date from today onwards.');
    if(input.contactId){const c=await store.contact(db,school,input.contactId);if(c.class_label!==label||c.student_label!==child.studentLabel)throw Error('This parent belongs to another child.');}
    const row=await store.addLog(db,{school,input:{...input,classLabel:label,...child},by});
    return ok({log:logView(row)});
   }
   const own=await store.log(db,school,input.id);
   if(own.author!==by)throw Error('403:You can change only your own entries.');
   if(input.action==='follow-up-done'){await store.followUpDone(db,{school,id:input.id,now});return ok({done:true});}
   if(input.action==='archive-log'){await store.archiveLog(db,{school,id:input.id,by,now});return ok({archived:true});}
   throw Error('Invalid request');
  }catch(e){
   if(e?.name==='ZodError')return failure(Error(e.issues?.[0]?.message||'Please check the details.'));
   return failure(e);
  }
 });
}
