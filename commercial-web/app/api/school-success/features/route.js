import {z} from 'zod';
import {withRequest,actor,checkOrigin,failure,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {moduleSchools} from '@/lib/school-success/module-schools';
import {FEATURES,FEATURE_IDS,FEATURE_PREFIX,featureKey,featureTable,flagsOf} from '@/lib/school-success/features';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Per-school feature switches (lib/school-success/features.js). Super Admin only: list every school's switches, or
// switch one feature on or off for one school. Every change is written to the audit log.
const request=z.discriminatedUnion('action',[
 z.object({action:z.literal('list')}).strict(),
 z.object({action:z.literal('set'),school:z.string().trim().min(1).max(200),feature:z.enum(FEATURE_IDS),enabled:z.boolean(),consent:z.literal(true).optional()}).strict()
]);
const audit=(a,action,record)=>database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email||a.name||'super-admin',action,record,new Date().toISOString()).run();

export async function POST(req){
 return withRequest(req,async()=>{
  try{
   checkOrigin(req);
   const a=await actor(req);
   if(!a.isSuperAdmin)throw Error('403:Only Super Admin can switch features on or off.');
   let body;try{body=await req.json();}catch{throw Error('Invalid request');}
   const input=request.parse(body),cfg=configStore(service());
   if(input.action==='list'){
    const [schools,rows]=await Promise.all([moduleSchools(),cfg.list(FEATURE_PREFIX)]);
    const table=featureTable(rows);
    return Response.json({features:FEATURE_IDS.map(id=>({id,label:FEATURES[id].label,help:FEATURES[id].help,consent:FEATURES[id].consent||null})),
     schools:schools.map(school=>({school,on:flagsOf(table,school)}))},{headers});
   }
   if(!(await moduleSchools()).includes(input.school))throw Error('Choose a school from the School Success directory');
   if(input.enabled&&FEATURES[input.feature].consent&&!input.consent)throw Error('Confirm that the school has parents’ consent before switching '+FEATURES[input.feature].label+' on.');
   const key=featureKey(input.feature,input.school),now=new Date().toISOString();
   for(let i=0;i<5;i++){
    const cur=await cfg.get(key);
    if(await cfg.put(key,{enabled:input.enabled,at:now,by:a.userId||'super-admin',...(input.enabled&&input.consent?{consent:true}:{})},cur?cur.revision:null)){
     await audit(a,FEATURES[input.feature].label+(input.enabled?' switched on':' switched off'),key);
     return Response.json({school:input.school,feature:input.feature,enabled:input.enabled},{headers});
    }
   }
   throw Error('503:Settings are busy just now. Try again.');
  }catch(e){return failure(e);}
 });
}
