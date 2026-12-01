import {createHash} from 'node:crypto';
import {withRequest,actor,failure,checkOrigin,assertSchool} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {readPins,applyPin} from '@/lib/school-success/crm-pins';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Pinned schools for the signed-in staff member (owner decision, 1 December 2026; see lib/school-success/crm-pins.js).
//   GET                         → {schools}
//   POST {school, pinned}       → {schools}   (only a school the person can already see)
async function staff(req){const a=await actor(req);if(a.role!=='admin'||a.leader||!a.email)throw Error('403:School Success staff access required');return a;}
const key=email=>'crmPins:'+createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await staff(req),saved=await configStore(service()).get(key(a.email));
 return Response.json({schools:readPins(saved?.value)},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await staff(req),{school,pinned}=await req.json();
 if(typeof school!=='string')throw Error('Choose a school');
 assertSchool(a,school);
 const store=configStore(service()),k=key(a.email);
 for(let i=0;i<3;i++){
  const saved=await store.get(k),schools=applyPin(saved?.value,school,pinned);
  if(await store.put(k,{schools,updatedAt:new Date().toISOString()},saved?saved.revision:null))return Response.json({schools},{headers});
 }
 throw Error('409:Your pins changed on another device just now. Try again.');
}catch(e){return failure(e);}});}
