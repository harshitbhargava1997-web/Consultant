// People (owner decisions, 14 December 2026; step 6a of the leader-app design). Server only. Saves a change to a
// school's student list (students.js, one record per school in success_config) with a compare-and-set retry, writes the
// audit line (action and settings key only: never a name or a number) and moves a renamed child's active parents along.
import {studentsKey,readStudents,applyStudentChange,classSummary,classLabel} from './students.js';
import {followStudent} from './parent-connect-store.js';

// cfg: configStore(db). audit(action, record, now): writes one audit line. by: "Name · role" shown as Last changed.
export async function changeStudents({db,cfg,school,input,by,audit,newId,now=new Date().toISOString()}){
 const key=studentsKey(school);
 for(let i=0;i<3;i++){
  const saved=await cfg.get(key);
  const out=applyStudentChange(saved?.value,input,{now,newId,by});
  if(out.audit){
   if(!await cfg.put(key,out.record,saved?saved.revision:null))continue;
   await audit(out.audit,key,now);
   if(out.student)await followStudent(db,{school,studentId:out.student.id,classLabel:classLabel(out.student),studentLabel:out.student.name,now}).catch(()=>{});
  }
  return {...readStudents(out.record),classes:classSummary(out.record),summary:out.summary,student:out.student||null};
 }
 throw Error('409:Someone else changed this school’s students just now. Try again.');
}
