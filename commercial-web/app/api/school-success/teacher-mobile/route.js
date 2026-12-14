import {withRequest,checkOrigin,failure,schoolLink} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {env} from '@/lib/school-success/environment';
import {seal} from '@/lib/school-success/r2-evidence';
import {configStore,checkPin,verifyPin,linkHash,SESSION_MS,CHANGE_TICKET_MS} from '@/lib/school-success/teacher-pin';
import {normaliseMobile} from '@/lib/school-success/parent-connect';
import {teachersWithMobile,MOBILE_SIGNIN_FAILED} from '@/lib/school-success/teacher-mobile';
export const runtime='nodejs';
const noStore={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Teacher sign-in with mobile number + PIN on schoolsuccess.in (rules: lib/school-success/teacher-mobile.js).
//   POST {action:'login', mobile, pin} → {schools:[{school, teacher, access, session} | {school, teacher, access, mustChange, changeTicket}]}
// First sign-in (owner decision, 14 December 2026, while the project is in development): mobile + the school's starting
// PIN gives a change ticket, and the teacher creates their own PIN through the school link's own 'create' step
// (/api/school-success/teacher-pin). SMS one-time codes will replace the starting PIN later.
// Each entry is the school link's own sign-in (the same session the link issues after a PIN), so the teacher's phone
// opens their school link already signed in. Every failure gives the same answer, so a number cannot be tested.
// Nothing is logged: no mobile number, name or PIN.
const DUMMY={salt:'00'.repeat(16),hash:'00'.repeat(32)};
async function linkToken(db,school){
 const {data,error}=await db.from('success_config').select('value').eq('key','schoolLinkToken:'+school).maybeSingle();
 if(error)throw Error('503:Sign-in is unavailable just now. Try again.');
 return typeof data?.value==='string'?data.value:'';
}
async function handlePOST(req){
 try{
  checkOrigin(req);
  const secret=env.SUPABASE_GATEWAY_TOKEN;if(!secret)throw Error('503:Teacher sign-in is not configured');
  let body;try{body=await req.json();}catch{throw Error('Invalid request');}
  if(body?.action!=='login')throw Error('Unsupported request');
  const pin=String(body.pin||''),mobile=normaliseMobile(String(body.mobile||''));
  if(!/^\d{6}$/.test(pin))throw Error('Enter your 6-digit PIN.');
  const db=service(),store=configStore(db);
  const matches=mobile?teachersWithMobile(await store.list('teacherContacts:'),mobile):[];
  if(!matches.length){await verifyPin(pin,DUMMY);throw Error(MOBILE_SIGNIN_FAILED);}
  const schools=[];let tried=0;
  for(const {school,teacher} of matches){
   try{
    const access=await linkToken(db,school);if(!access)continue;
    const link=await schoolLink(access);                       // refuses an archived school
    if(link.school!==school||!link.teachers.includes(teacher))continue; // archived or renamed teacher
    tried++;
    const result=await checkPin({store,school,teacher,pin});    // counts wrong tries and locks, like the link
    if(result.mustChange){schools.push({school,teacher,access,mustChange:true,changeTicket:await seal({kind:'pin-change',link:linkHash(access),school,teacher,version:result.version,exp:Date.now()+CHANGE_TICKET_MS},secret)});continue;}
    schools.push({school,teacher,access,session:await seal({kind:'teacher-session',link:linkHash(access),school,teacher,version:result.version,exp:Date.now()+SESSION_MS},secret)});
   }catch(e){if(/^503:/.test(String(e?.message)))throw e;}
  }
  if(!schools.length){if(!tried)await verifyPin(pin,DUMMY);throw Error(MOBILE_SIGNIN_FAILED);}
  return Response.json({schools},{headers:noStore});
 }catch(e){return failure(e);}
}
export async function POST(req){return withRequest(req,()=>handlePOST(req));}
