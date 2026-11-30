// School CRM page storage (owner decision, 30 November 2026). Server only. store: configStore(service()) from
// teacher-pin.js (compare-and-set on success_config); db: database() for the audit log.
import {schoolKey,readRecord,applyChange} from './school-crm.js';

export async function readSchoolCrm(store,school){const saved=await store.get(schoolKey(school));return readRecord(saved?.value);}
// Applies one change; when someone else saved first, reads again and re-applies (up to three tries).
export async function changeSchoolCrm(store,db,a,school,input){
 for(let i=0;i<3;i++){
  const saved=await store.get(schoolKey(school)),at=new Date().toISOString();
  const {record,audit}=applyChange(saved?.value,input,{by:a.name||'School Success',at});
  if(!audit)return readRecord(record);
  if(!await store.put(schoolKey(school),record,saved?saved.revision:null))continue;
  await db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,audit,schoolKey(school),at).run();
  return readRecord(record);
 }
 throw Error('409:Someone else saved this school just now. Try again.');
}
