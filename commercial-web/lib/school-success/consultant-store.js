// Saving a consultant's own schools (owner decision, 30 November 2026). The grant lives in the School Success
// settings (moduleAccess:<user>) next to the schools Super Admin allocated; every addition is written to the
// audit log. Server only.
import {service,checked} from './database';
import {database} from './server';
import {moduleGrantSchema} from './module-access';
import {moduleSchools} from './module-schools';
import {withAddedSchools} from './consultant-schools';

export async function directorySchools(){return new Set(await moduleSchools());}
// a: the signed-in consultant (actor). Adds `schools` (via 'added' or 'import') to their grant and to a.allowedSchools
// for the rest of this request. Returns the schools that were added.
export async function addConsultantSchools(a,schools,via){
 if(a.isSuperAdmin||a.leader||!a.userId)return [];
 const key='moduleAccess:'+a.userId,row=await checked(service().from('success_config').select('value').eq('key',key).maybeSingle());
 if(!row)throw Error('403:Ask Super Admin to assign your School Success module access');
 const now=new Date().toISOString(),saved=moduleGrantSchema.parse(JSON.parse(row.value));
 if(!saved.canAddSchools)throw Error('403:Ask Super Admin to add this school for you.');
 const {grant,fresh}=withAddedSchools(saved,schools,via,now);
 if(!fresh.length)return [];
 const db=database(),value=JSON.stringify({...moduleGrantSchema.parse(grant),updatedAt:now,updatedBy:a.userId});
 await db.batch([
  db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,value),
  ...fresh.map(f=>db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,via==='import'?'consultant-school-imported':'consultant-school-added',key+'|'+f.school,now))
 ]);
 for(const f of fresh){if(!a.allowedSchools.includes(f.school))a.allowedSchools.push(f.school);a.addedSchools=[...(a.addedSchools||[]),f];}
 return fresh.map(f=>f.school);
}
