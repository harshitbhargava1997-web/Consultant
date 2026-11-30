// Connect targets storage (owner decision, 30 November 2026). Server only; db is the School Success settings store
// (database() from server.js). Settings live in School Success settings:
// connectTargets (Super Admin) and callPlan:<Monday>:<userId> (one consultant's plan for one week). Every save is
// written to the audit log.
import {SETTINGS_KEY,planKey,planPrefix,readSettings,targetSettingsSchema,checkPlan} from './connect-targets.js';

function parse(value){try{return JSON.parse(value);}catch{return null;}}
// The settings, and this week's plans the caller may see: Super Admin every plan; a consultant their own plan in
// full, and from other plans only the schools that are also theirs (so a shared school's target is the same for all).
export async function readTargets(a,week,db){
 const [saved,rows]=await Promise.all([
  db.prepare('SELECT key,value FROM portal_config WHERE key=?').bind(SETTINGS_KEY).first(),
  db.prepare("SELECT key,value FROM portal_config WHERE key LIKE '"+planPrefix(week)+"%'").all()
 ]);
 const settings=readSettings(saved?.value),own=a.allowedSchools?new Set(a.allowedSchools):null;
 const plans=rows.results.filter(r=>r.key.startsWith(planPrefix(week))).map(r=>{const v=parse(r.value);if(!v||typeof v.schools!=='object'||!v.schools)return null;
  const userId=r.key.slice(planPrefix(week).length),schools={};
  for(const [s,n] of Object.entries(v.schools))if(Number.isInteger(n)&&n>=0&&n<=10&&(!own||own.has(s)))schools[s]=n;
  return {userId:a.isSuperAdmin||userId===a.userId?userId:'',schools};}).filter(p=>p&&Object.keys(p.schools).length);
 return {settings,plans,week,...(a.isSuperAdmin?{}:{myPlan:plans.find(p=>p.userId===a.userId)?.schools||{}})};
}
const put=(db,key,value)=>db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,value);
const audit=(db,a,action,record,now)=>db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,action,record,now);

export async function saveSettings(a,input,knownSchools,db){
 if(!a.isSuperAdmin)throw Error('403:Only Super Admin sets connect targets');
 const settings=targetSettingsSchema.parse(input),known=new Set(knownSchools);
 const unknown=settings.special.find(s=>!known.has(s.school));
 if(unknown)throw Error('Choose special schools from the School Success directory ('+unknown.school+')');
 const now=new Date().toISOString();
 await db.batch([put(db,SETTINGS_KEY,JSON.stringify({...settings,updatedAt:now,updatedBy:a.userId})),audit(db,a,'connect-targets-saved',SETTINGS_KEY,now)]);
 return {ok:true,settings};
}
export async function savePlan(a,input,{today,week},db){
 if(a.isSuperAdmin||a.leader||!a.userId)throw Error('403:Call plans are for consultants');
 const saved=await db.prepare('SELECT key,value FROM portal_config WHERE key=?').bind(SETTINGS_KEY).first();
 const settings=readSettings(saved?.value),plan=checkPlan(input,{allowed:a.allowedSchools||[],settings,today,week});
 const now=new Date().toISOString(),key=planKey(week,a.userId);
 await db.batch([put(db,key,JSON.stringify({...plan,updatedAt:now})),audit(db,a,'call-plan-saved',key,now)]);
 return {ok:true,plan:plan.schools};
}
