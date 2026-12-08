import {failure} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {loadArchives,isArchived} from '@/lib/school-success/directory';
import {database} from '@/lib/school-success/server';
import {publicFormRequest,looksHuman,istToday,addonKey,CONSENT_TEXT,CONSENT_VERSION} from '@/lib/school-success/growth';
import {channelByToken,addEnquiry,NOT_SET_UP} from '@/lib/school-success/growth-store';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
// The public enquiry form behind a channel's QR code or link (parents never sign in). The form token only allows
// creating an enquiry for that channel's school; nothing is read back. A family already on file, or one that asked
// not to be contacted, gets the same thank-you and nothing is stored, so the form never reveals who is on file.
// Bot checks (owner decision 5 still open): a hidden field, a minimum time on the form and a small per-instance rate
// limit. These are basic; choose stronger protection before printing QR codes widely.
const CLOSED='This enquiry form is closed. Please call the school.';
const hits=new Map(),WINDOW=10*60*1000,PER_ADDRESS=5;
function limited(req,token,now=Date.now()){
 const ip=(req.headers.get('x-forwarded-for')||'').split(',')[0].trim()||'unknown',key=ip+'\0'+token;
 const recent=(hits.get(key)||[]).filter(t=>now-t<WINDOW);recent.push(now);hits.set(key,recent);
 if(hits.size>5000)for(const [k,v] of hits)if(now-v[v.length-1]>WINDOW)hits.delete(k);
 return recent.length>PER_ADDRESS;
}
async function open(token){
 if(!/^[A-Za-z0-9_-]{22,64}$/.test(token||''))return null;
 const db=service(),channel=await channelByToken(db,token).catch(e=>{if(e.message===NOT_SET_UP)return null;throw e;});
 if(!channel)return null;
 const on=(await configStore(db).get(addonKey(channel.school)))?.value?.enabled;
 if(!on||isArchived(await loadArchives(database()),channel.school))return null;
 return {db,channel};
}
export async function GET(req){
 try{
  const f=await open(new URL(req.url).searchParams.get('token'));
  if(!f)return Response.json({closed:true,message:CLOSED},{headers});
  const school=f.channel.school;
  return Response.json({school,consent:{en:CONSENT_TEXT.en(school),hi:CONSENT_TEXT.hi(school),version:CONSENT_VERSION}},{headers});
 }catch(e){return failure(e);}
}
export async function POST(req){
 try{
  const o=req.headers.get('Origin');if(o&&o!==new URL(req.url).origin)throw Error('403:Cross-origin request rejected');
  let input;try{input=publicFormRequest.parse(await req.json());}catch(e){throw Error(e?.issues?.[0]?.message||'Please check the details.');}
  if(limited(req,input.token))throw Error('429:Too many forms from here just now. Please try again later or call the school.');
  const thanks=Response.json({saved:true},{headers});
  if(!looksHuman(input))return thanks;
  const f=await open(input.token);
  if(!f)throw Error(CLOSED);
  const now=new Date().toISOString(),today=istToday();
  const seasonId=f.channel.season_id;
  await addEnquiry(f.db,{school:f.channel.school,seasonId,input:{...input,stage:'new',channelId:f.channel.id,campaignId:f.channel.campaign_id},source:'public_form',by:'public-form',today,now})
   .catch(e=>{if(/asked the school not to contact/.test(e.message))return null;throw e;});
  return thanks;
 }catch(e){return failure(e);}
}
