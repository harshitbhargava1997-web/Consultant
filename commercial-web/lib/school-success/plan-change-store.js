// Storage for teachers' plan edits, cancellations and notes (see plan-changes.js). Server only.
import {service} from './database.js';
import {configStore} from './teacher-pin.js';
import {planChangeKey,applyPlanChange,applyToRecord} from './plan-changes.js';

// {recordId: stored change} for the given lesson record ids (200 per query).
export async function readPlanChanges(ids){
 const keys=[...new Set((ids||[]).map(String).filter(id=>/^\d{1,19}$/.test(id)))].map(planChangeKey),out={};
 if(!keys.length)return out;
 const db=service();
 for(let i=0;i<keys.length;i+=200){
  const {data,error}=await db.from('success_config').select('key,value').in('key',keys.slice(i,i+200));
  if(error)throw Error('503:Plan changes could not be read. Try again.');
  for(const row of data||[]){try{out[row.key.slice('planChange:'.length)]=JSON.parse(row.value);}catch{}}
 }
 return out;
}
// Lesson records as currently shown: edits applied, cancelled plans left out (listed in `cancelled`).
export function withPlanChanges(records,changes){
 const kept=[],cancelled=[];
 for(const r of records||[]){const c=changes[String(r.id)];const next=applyToRecord(r,c);if(next)kept.push(next);else cancelled.push({...r,plan_change:{cancelled:c.cancelled}});}
 return {records:kept,cancelled};
}
export async function loadPlanChanges(records){
 const changes=await readPlanChanges((records||[]).map(r=>r.id));
 return withPlanChanges(records,changes);
}
// Saves one change with compare-and-set (three tries) and an audit row that holds the key only.
export async function changePlan(db,actorEmail,recordId,input,ctx){
 const store=configStore(service()),key=planChangeKey(recordId);
 for(let i=0;i<3;i++){
  const saved=await store.get(key),at=new Date().toISOString();
  const {record,audit}=applyPlanChange(saved?.value,input,{...ctx,at});
  if(!audit)return record;
  if(!await store.put(key,record,saved?saved.revision:null))continue;
  await db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),actorEmail,audit,key,at).run();
  return record;
 }
 throw Error('409:This plan changed just now. Try again.');
}
