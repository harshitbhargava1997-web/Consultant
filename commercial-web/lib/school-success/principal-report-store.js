// Storage for weekly principal reports (principal-report.js). Server only. store: configStore(service()) from
// teacher-pin.js (compare-and-set on success_config); db: database() for the audit log.
import {reportKey,indexKey,nextRecord} from './principal-report.js';

export async function readReport(store,school,weekStart){const saved=await store.get(reportKey(school,weekStart));return saved?.value||null;}
// The school's published weeks, newest first.
export async function reportWeeks(store,school){const saved=await store.get(indexKey(school));return Array.isArray(saved?.value?.weeks)?saved.value.weeks:[];}
// Publishes (or republishes) one school's report for one week. Earlier versions stay in the record's history.
export async function publishReport(store,db,a,{school,numbers,words,by,assist}){
 const key=reportKey(school,numbers.from);
 for(let i=0;i<3;i++){
  const saved=await store.get(key),at=new Date().toISOString();
  const record=nextRecord(saved?.value||null,{school,numbers,words,by,at,assist});
  if(!await store.put(key,record,saved?saved.revision:null))continue;
  await db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,record.version>1?'Principal report republished':'Principal report published',key,at).run();
  for(let j=0;j<3;j++){
   const index=await store.get(indexKey(school)),weeks=Array.isArray(index?.value?.weeks)?index.value.weeks:[];
   if(weeks.includes(numbers.from))break;
   if(await store.put(indexKey(school),{weeks:[...weeks,numbers.from].sort().reverse().slice(0,200)},index?index.revision:null))break;
  }
  return record;
 }
 throw Error('409:Someone else published this report just now. Open it again and check before publishing.');
}
