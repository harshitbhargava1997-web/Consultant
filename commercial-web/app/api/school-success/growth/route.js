import {withRequest,actor,checkOrigin,failure,assertSchool,database,schoolTeachers} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {moduleSchools} from '@/lib/school-success/module-schools';
import {growthRequest,growthStaff,actorKey,istToday,shownEnquiry,campaignError,teacherCampaigns,teacherMetrics,addonKey,TEACHER_ACTIONS,SUPER_ADMIN_ACTIONS,RENEWAL_ACTIONS,suggestedSeason,currentSeason,CONSENT_TEXT,CONSENT_VERSION,rosterRows,renewalSummary,referralResults,referralMarkError} from '@/lib/school-success/growth';
import {monthlyReport,monthBounds} from '@/lib/school-success/growth-report';
import {studentsKey,readStudents} from '@/lib/school-success/students';
import * as store from '@/lib/school-success/growth-store';
import {growthButtonShown} from '@/lib/school-success/growth-playbooks';
import {PROMOTE_ACTIONS,FACTS_EDITORS_ONLY,readFacts} from '@/lib/school-success/growth-promote';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const ok=data=>Response.json(data,{headers});
// School Growth 360°, stage 1 (lib/school-success/growth.js). One POST route, one action per request:
//   Staff, school leaders and admissions counsellors of the school: home, season-save, enquiries, enquiry-add,
//     enquiry-update, enquiry-log, enquiry-history, opt-out, campaign-start, campaign-update, campaign, campaign-step,
//     campaign-team, campaign-tally, channel-add, channel-rotate, channel-archive.
//   Stage 2: renewals, renewal-add, renewal-roster, renewal-update (not counsellors), referrals, referral-add,
//     referral-mark, review-save, report.
//   Promote kit (9 December 2026): promote, facts-save (not counsellors), draft-save, draft-archive.
//   Super Admin: addons (every school's switch), addon (switch one school on or off). Off unless switched on.
//   Teachers with a PIN session: teacher-home, teacher-record, teacher-tally (the Growth button).
// Every action except home and the Super Admin ones needs the school's add-on on. Counsellors reach this route only
// (server.js actor()). Names and phone numbers are never written to logs or the audit table (ids only).
const audit=(a,action,record)=>database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email||a.name||'teacher',action,record,new Date().toISOString()).run();
async function addon(school){return Boolean((await configStore(service()).get(addonKey(school)))?.value?.enabled);}
const OFF='403:School Growth 360° is not switched on for this school. Ask School Success to switch it on.';

async function season(db,school,today){
 const s=currentSeason(await store.seasons(db,school),today);
 if(!s)throw Error('Set up the admission season first (Growth 360° → Season and targets).');
 return s;
}
async function handle(req){
 try{
  checkOrigin(req);
  const a=await actor(req);
  let body;try{body=await req.json();}catch{throw Error('Invalid request');}
  const input=growthRequest.parse(body),db=service(),today=istToday(),now=new Date().toISOString();

  if(SUPER_ADMIN_ACTIONS.includes(input.action)){
   if(!a.isSuperAdmin)throw Error('403:Only Super Admin can switch School Growth 360° on or off.');
   const cfg=configStore(db);
   if(input.action==='addons'){
    const [schools,saved]=await Promise.all([moduleSchools(),cfg.list('growthAddon:')]);
    const on=new Map(saved.map(r=>[r.key.slice('growthAddon:'.length),r.value]));
    return ok({schools:schools.map(school=>({school,enabled:Boolean(on.get(school)?.enabled),at:on.get(school)?.at||null}))});
   }
   if(!(await moduleSchools()).includes(input.school))throw Error('Choose a school from the School Success directory');
   const key=addonKey(input.school);
   for(let i=0;i<5;i++){
    const cur=await cfg.get(key);
    if(await cfg.put(key,{enabled:input.enabled,at:now,by:a.userId||'super-admin'},cur?cur.revision:null)){await audit(a,input.enabled?'Growth 360° switched on':'Growth 360° switched off',key);return ok({school:input.school,enabled:input.enabled});}
   }
   throw Error('503:Settings are busy just now. Try again.');
  }

  if(TEACHER_ACTIONS.includes(input.action)){
   if(a.role!=='school-teacher'||!a.name||!a.school)throw Error('403:Choose your name and enter your PIN first.');
   const school=a.school,by=actorKey(a);
   if(!(await addon(school)))return ok({campaigns:[]});
   const s=currentSeason(await store.seasons(db,school),today);
   if(!s)return ok({campaigns:[]});
   const camps=await store.campaigns(db,school,s.id),mine=teacherCampaigns(camps,await store.teams(db,camps.map(c=>c.id)),a.name,today);
   if(input.action==='teacher-home'){
    const all=await store.enquiries(db,school,s.id),rows=await store.tallies(db,mine.map(c=>c.id));
    return ok({consent:{en:CONSENT_TEXT.en(school),hi:CONSENT_TEXT.hi(school),version:CONSENT_VERSION},campaigns:mine.map(c=>{
     const own=rows.filter(r=>r.campaign_id===c.id&&r.actor===by),totals={};for(const r of own)totals[r.metric]=Math.max(0,(totals[r.metric]||0)+r.delta);
     return {id:c.id,name:c.name,area:c.area,playbook:c.playbook,startsOn:c.starts_on,endsOn:c.ends_on,metrics:teacherMetrics(c),totals,
      families:all.filter(e=>e.campaign_id===c.id&&e.created_by===by).map(e=>shownEnquiry(e,{kind:'teacher'}))};})});
   }
   const c=mine.find(x=>x.id===input.campaignId);
   if(!c||!growthButtonShown(c,today))throw Error('403:This campaign is not running for you today.');
   if(input.action==='teacher-tally'){
    if(!teacherMetrics(c).includes(input.metric))throw Error('This count is not part of the campaign.');
    await store.addTally(db,{campaignId:c.id,metric:input.metric,delta:input.delta,by});
    return ok({saved:true});
   }
   // teacher-record: a family met in the field who agreed. Keen and Maybe families go to Today's calls (new);
   // Just looking stays a prospect. A number already in the season is not added twice: the counsellor has it.
   const r=await store.addEnquiry(db,{school,seasonId:s.id,input:{...input,stage:input.interest==='just_looking'?'prospect':'new',campaignId:c.id},source:'teacher_recorded',by,today,now});
   if(r.duplicate)return ok({duplicate:true,message:'This family is already with the school. The counsellor will follow up.'});
   if(input.invited)await store.addTally(db,{campaignId:c.id,metric:'community_invites',delta:1,by});
   return ok({family:shownEnquiry(r.enquiry,{kind:'teacher'})});
  }

  if(!growthStaff(a))throw Error('403:School Growth 360° is for the school’s team.');
  // The counsellor's app opens with this: their name and schools (no other School Success data).
  if(input.action==='me')return ok({me:{name:a.name,counsellor:Boolean(a.counsellor),schools:a.allowedSchools||[]}});
  assertSchool(a,input.school);
  const school=input.school,by=actorKey(a),on=await addon(school);
  if(input.action==='home'){
   if(!on)return ok({addon:false,isSuperAdmin:Boolean(a.isSuperAdmin)});
   const h=await store.home(db,{school,today});
   const viewer={kind:'staff'};
   const teachers=await schoolTeachers(school).catch(()=>[]);
   return ok({addon:true,today,suggested:suggestedSeason(today),consent:{en:CONSENT_TEXT.en(school),hi:CONSENT_TEXT.hi(school),version:CONSENT_VERSION},
    season:h.season,seasons:h.seasons,targets:h.targets||[],teachers,
    enquiries:(h.enquiries||[]).map(e=>shownEnquiry(e,viewer)),calls:h.calls||[],funnel:h.funnel||null,
    campaigns:(h.campaigns||[]).map(c=>({id:c.id,playbook:c.playbook,name:c.name,area:c.area,startsOn:c.starts_on,endsOn:c.ends_on,budgetInr:c.budget_inr,version:c.version,archived:Boolean(c.archived_at),teachers:c.teachers,totals:c.totals})),
    channels:(h.channels||[]).map(shownChannel),me:{counsellor:Boolean(a.counsellor),name:a.name,isSuperAdmin:Boolean(a.isSuperAdmin)}});
  }
  if(!on)throw Error(OFF);
  if(RENEWAL_ACTIONS.includes(input.action)&&a.counsellor)throw Error('403:Renewals are for the school’s leaders and the School Success team.');
  if(PROMOTE_ACTIONS.includes(input.action)){
   if(FACTS_EDITORS_ONLY.includes(input.action)&&a.counsellor)throw Error('403:The school’s leaders and the School Success team change the facts card.');
   const canEdit=!a.counsellor;
   if(input.action==='promote'){
    // Before the Promote tables exist (proposal awaiting approval), prompts still work from an unsaved card.
    try{
     const [card,drafts]=await Promise.all([store.schoolFacts(db,school),store.promoDrafts(db,school)]);
     return ok({storage:true,canEdit,facts:readFacts(card?.facts,school),version:card?.version||0,updatedAt:card?.updated_at||null,drafts});
    }catch(e){if(e.message===store.NOT_SET_UP)return ok({storage:false,canEdit,facts:readFacts(null,school),version:0,updatedAt:null,drafts:[]});throw e;}
   }
   if(input.action==='facts-save'){const r=await store.saveFacts(db,{school,facts:input.facts,version:input.version,by});await audit(a,'Growth 360° facts card saved',school);return ok({facts:readFacts(r.facts,school),version:r.version,updatedAt:r.updated_at});}
   if(input.action==='draft-save'){if(input.id&&!input.version)throw Error('Refresh and try again.');if(input.campaignId)await store.campaign(db,school,input.campaignId);return ok({draft:await store.saveDraft(db,{school,input,by})});}
   await store.archiveDraft(db,{school,id:input.id});await audit(a,'Growth 360° promote draft archived',input.id);return ok({saved:true});
  }
  if(input.action==='season-save'){
   if(input.endsOn<=input.startsOn)throw Error('The season ends before it starts.');
   const saved=await store.saveSeason(db,{school,input,by});await audit(a,'Growth 360° season saved',saved.id);return ok({season:saved});
  }
  const s=await season(db,school,today);
  switch(input.action){
   case 'enquiries':{const all=await store.enquiries(db,school,s.id);return ok({enquiries:all.filter(e=>(!input.stage||e.stage===input.stage)&&(!input.campaignId||e.campaign_id===input.campaignId)).map(e=>shownEnquiry(e,{kind:'staff'}))});}
   case 'enquiry-add':{
    if(input.campaignId)await store.campaign(db,school,input.campaignId);
    const r=await store.addEnquiry(db,{school,seasonId:s.id,input,source:'staff_recorded',by,today,now,allowDuplicate:input.allowDuplicate});
    if(r.duplicate)return ok({duplicate:r.duplicate});
    return ok({enquiry:shownEnquiry(r.enquiry,{kind:'staff'})});
   }
   case 'enquiry-update':return ok({enquiry:shownEnquiry(await store.updateEnquiry(db,{school,id:input.id,version:input.version,change:input,by,today,now}),{kind:'staff'})});
   case 'enquiry-log':{
    if(input.kind==='message_copied'){const e=await store.enquiry(db,school,input.id);if(await store.optedOut(db,school,e.phone_key))throw Error('409:This family asked not to be contacted.');}
    await store.logEnquiry(db,{school,id:input.id,kind:input.kind,note:input.note,by});return ok({saved:true});
   }
   case 'enquiry-history':return ok({history:await store.history(db,school,input.id)});
   case 'opt-out':{const e=await store.optOut(db,{school,id:input.id,by,today,now});await audit(a,'Growth 360° contact opt-out recorded',input.id);return ok({enquiry:shownEnquiry({...e,opted_out:true},{kind:'staff'})});}
   case 'campaign-start':{
    const problem=campaignError(input);if(problem)throw Error(problem);
    const c=await store.startCampaign(db,{school,seasonId:s.id,input,by});await audit(a,'Growth 360° campaign started',c.id);return ok({id:c.id});
   }
   case 'campaign-update':{const problem=campaignError(input);if(problem)throw Error(problem);await store.updateCampaign(db,{school,input,now});return ok({saved:true});}
   case 'campaign':{const d=await store.campaignDetail(db,school,input.id);return ok({...d,channels:d.channels.map(shownChannel)});}
   case 'campaign-step':await store.setStep(db,{school,id:input.id,step:input.step,done:input.done,by});return ok({saved:true});
   case 'campaign-team':{
    const known=new Set(await schoolTeachers(school)),unknown=input.teachers.filter(t=>!known.has(t));
    if(unknown.length)throw Error('Not a teacher of this school: '+unknown.join(', '));
    await store.setTeachers(db,{school,id:input.id,teachers:input.teachers,by});return ok({saved:true});
   }
   case 'campaign-tally':{
    await store.campaign(db,school,input.id);
    if(input.channelId&&!(await store.channels(db,school,s.id)).some(c=>c.id===input.channelId))throw Error('Choose a channel of this school.');
    await store.addTally(db,{campaignId:input.id,metric:input.metric,delta:input.delta,channelId:input.channelId||null,by});return ok({saved:true});
   }
   case 'channel-add':{if(input.campaignId)await store.campaign(db,school,input.campaignId);return ok({channel:shownChannel(await store.addChannel(db,{school,seasonId:s.id,input,by}))});}
   case 'channel-rotate':{const c=await store.rotateChannel(db,{school,id:input.id});await audit(a,'Growth 360° form link replaced',input.id);return ok({channel:shownChannel(c)});}
   case 'channel-archive':await store.archiveChannel(db,{school,id:input.id,now});return ok({saved:true});
   // ---- stage 2
   case 'renewals':{
    const rows=await store.renewals(db,school,s.id);
    return ok({renewals:rows.map(shownRenewal),summary:renewalSummary(rows,s.renewal_target_pct),targetPct:s.renewal_target_pct==null?null:Number(s.renewal_target_pct)});
   }
   case 'renewal-add':{const r=await store.addRenewals(db,{school,seasonId:s.id,rows:input.students,by});if(r.added)await audit(a,'Growth 360° renewals added',s.id);return ok(r);}
   case 'renewal-roster':{
    const list=readStudents((await configStore(db).get(studentsKey(school)))?.value).students;
    if(!list.some(x=>!x.archived))throw Error('This school has no students in the School Success student list yet. Add them here instead.');
    const rows=rosterRows(list,await store.renewals(db,school,s.id));
    const r=rows.length?await store.addRenewals(db,{school,seasonId:s.id,rows,by}):{added:0,skipped:0};
    if(r.added)await audit(a,'Growth 360° renewals added from the student list',s.id);
    return ok(r);
   }
   case 'renewal-update':return ok({renewal:shownRenewal(await store.updateRenewal(db,{school,input,by,now}))});
   case 'referrals':{
    const [list,enq,chans]=await Promise.all([store.referrals(db,school,s.id),store.enquiries(db,school,s.id),store.channels(db,school,s.id)]);
    const ch=new Map(chans.map(c=>[c.id,c]));
    return ok({referrals:list.map(r=>({id:r.id,name:r.referrer_name,kind:r.referrer_kind,note:r.note,createdAt:r.created_at,thankedAt:r.thanked_at,rewardedAt:r.rewarded_at,
     ...referralResults(r,enq),channel:r.channel_id&&ch.get(r.channel_id)?shownChannel(ch.get(r.channel_id)):null}))});
   }
   case 'referral-add':{const r=await store.addReferral(db,{school,seasonId:s.id,input,by});await audit(a,'Growth 360° referring family added',r.referral.id);return ok({id:r.referral.id,channel:shownChannel(r.channel)});}
   case 'referral-mark':{
    const r=await store.referral(db,school,input.id),problem=referralMarkError(input.mark,referralResults(r,await store.enquiries(db,school,s.id)));
    if(problem)throw Error(problem);
    await store.markReferral(db,{school,id:input.id,mark:input.mark,now});await audit(a,input.mark==='thanked'?'Growth 360° referral thanked':'Growth 360° referral thank-you given',input.id);return ok({saved:true});
   }
   case 'review-save':{
    if(input.recordedOn>today)throw Error('Choose today or an earlier date.');
    await store.saveReview(db,{school,input,by});return ok({saved:true});
   }
   case 'report':{
    const {from,to}=monthBounds(input.month);
    if(from>today)throw Error('Choose this month or an earlier one.');
    const rs=currentSeason(await store.seasons(db,school),to>today?today:to);
    const [targets,enq,camps,chans,ren,refs,reviews,events]=await Promise.all([store.gradeTargets(db,rs.id),store.enquiries(db,school,rs.id),store.campaigns(db,school,rs.id),
     store.channels(db,school,rs.id),a.counsellor?Promise.resolve([]):store.renewals(db,school,rs.id),store.referrals(db,school,rs.id),store.reviewSnapshots(db,school),store.stageEvents(db,school,from,to)]);
    const tallies=await store.tallies(db,camps.map(c=>c.id));
    const report=monthlyReport({school,month:input.month,season:rs,targets,enquiries:enq,events,campaigns:camps,tallies,channels:chans,renewals:ren,referrals:refs,reviews});
    if(a.counsellor)report.renewals=null;
    return ok({report,reviews:reviews.slice(0,12),expired:a.isSuperAdmin?await store.expiredCount(db,school,today):null});
   }
  }
  throw Error('Invalid request');
 }catch(e){
  if(e?.name==='ZodError')return failure(Error(e.issues?.[0]?.message||'Please check the details.'));
  return failure(e);
 }
}
function shownRenewal(r){return {id:r.id,student:r.student_label,classLabel:r.class_label,parentName:r.parent_name,status:r.status,flags:r.manual_flags||[],meetingOn:r.meeting_on,exitReason:r.exit_reason,note:r.note,version:r.version,updatedAt:r.updated_at};}
// Staff see a channel's form path (to print as a QR code); the token is the form's capability.
function shownChannel(c){return {id:c.id,name:c.name,kind:c.kind,campaignId:c.campaign_id,active:c.active&&!c.archived_at,archived:Boolean(c.archived_at),formPath:c.form_token?'/school-success/enquire/'+c.form_token:null};}
export async function POST(req){return withRequest(req,()=>handle(req));}
