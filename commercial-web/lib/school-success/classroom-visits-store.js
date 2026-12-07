// Storage for classroom visits (classroom-visits.js). Server only. store: configStore(service()) from teacher-pin.js
// (compare-and-set on success_config); db: database() for the audit log. One setting per month and school,
// {school, month, visits:[…]}; every change re-reads the month and retries, so two observers saving different
// visits at the same time both succeed. No database change.
import {monthKey,monthPrefix,monthsBetween,LIMITS,newVisit,editVisit,shareVisit,noteVisit,latest,visibleVisits} from './classroom-visits.js';

const audit=(db,a,action,record,at)=>db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email||a.name||'teacher',action,record,at).run();
const empty=(school,month)=>({school,month,visits:[]});
export async function readMonth(store,school,month){const saved=await store.get(monthKey(school,month));return saved?{value:saved.value,revision:saved.revision}:{value:empty(school,month),revision:null};}
// Applies change(value) to the month and saves it; change returns the new value (or the same one for no change).
export async function updateMonth(store,school,month,change){
 for(let i=0;i<5;i++){
  const {value,revision}=await readMonth(store,school,month),next=change(value);
  if(next===value)return value;
  if(next.visits.length>LIMITS.perMonth)throw Error('This school has too many visits saved for one month.');
  if(await store.put(monthKey(school,month),next,revision))return next;
 }
 throw Error('503:Visits are busy just now. Try again.');
}
const notFound='404:This visit was not found. It may have been moved to another month: refresh and try again.';
function replace(value,id,fn){const i=value.visits.findIndex(v=>v.id===id);if(i<0)throw Error(notFound);const next=fn(value.visits[i]);if(next===value.visits[i])return value;const visits=[...value.visits];visits[i]=next;return {...value,visits};}

// Visits in the dates. One school: one read per month; several schools: one read per month for every school.
export async function listVisits(store,{school,schools,from,to,viewer}){
 const months=monthsBetween(from,to);
 const rows=school?await Promise.all(months.map(m=>readMonth(store,school,m))):(await Promise.all(months.map(m=>store.list(monthPrefix(m))))).flat();
 return visibleVisits(rows,{from,to,schools:school?[school]:schools,viewer});
}
export async function findVisit(store,school,month,id){const {value}=await readMonth(store,school,month);return value.visits.find(v=>v.id===id)||null;}

export async function createVisit(store,db,a,{school,content,share,observer,owner}){
 const at=new Date().toISOString(),id=crypto.randomUUID().replace(/-/g,'').slice(0,20),month=content.date.slice(0,7);
 const visit=newVisit({id,school,content,observer,owner,at,share});
 await updateMonth(store,school,month,value=>({...value,visits:[...value.visits,visit]}));
 await audit(db,a,share?'Classroom visit shared':'Classroom visit draft saved',monthKey(school,month)+'#'+id,at);
 return {visit,month};
}
// An edit can change the visit's date to another month: the visit is added to the new month, then removed from the
// old one (a failure in between leaves two copies of the same visit; lists show it once).
export async function changeVisit(store,db,a,{school,id,month,rev,content,share,mayEdit}){
 const at=new Date().toISOString(),target=content.date.slice(0,7);
 const current=await findVisit(store,school,month,id);
 if(!current)throw Error(notFound);
 if(!mayEdit(current))throw Error('403:Only the person who recorded this visit can change it.');
 const next=editVisit(current,{content,by:a.name||'Observer',at,share,rev});
 if(target===month)await updateMonth(store,school,month,value=>replace(value,id,v=>{if(v.rev!==rev)throw Error('409:This visit was changed just now. It has been loaded again: check it and make your change again.');return next;}));
 else{
  await updateMonth(store,school,target,value=>({...value,visits:[...value.visits.filter(v=>v.id!==id),next]}));
  await updateMonth(store,school,month,value=>value.visits.some(v=>v.id===id)?{...value,visits:value.visits.filter(v=>v.id!==id)}:value);
 }
 if(next!==current)await audit(db,a,current.status==='shared'?'Classroom visit edited (version '+latest(next).n+')':next.status==='shared'?'Classroom visit shared':'Classroom visit draft saved',monthKey(school,target)+'#'+id,at);
 return {visit:next,month:target};
}
export async function shareSavedVisit(store,db,a,{school,id,month,rev,mayEdit}){
 const at=new Date().toISOString();let shared;
 await updateMonth(store,school,month,value=>replace(value,id,v=>{if(!mayEdit(v))throw Error('403:Only the person who recorded this visit can share it.');shared=shareVisit(v,{at,rev});return shared;}));
 await audit(db,a,'Classroom visit shared',monthKey(school,month)+'#'+id,at);
 return {visit:shared,month};
}
// The teacher's "Noted": only on their own shared visit.
export async function noteSavedVisit(store,{school,teacher,id,month,version}){
 const at=new Date().toISOString();let noted;
 await updateMonth(store,school,month,value=>replace(value,id,v=>{if(v.teacher!==teacher||v.school!==school)throw Error(notFound);noted=noteVisit(v,{version,at});return noted;}));
 return noted.noted.find(x=>x.n===version).at;
}
