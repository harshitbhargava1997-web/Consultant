// Storage for School Growth 360° (growth.js). Server only: db is service() (the service role), used by API routes after
// the actor, the school assignment and the add-on switch are checked. Tables: migrations/proposed/school-growth-360.sql.
// Until that migration is applied, every call fails with a plain "not set up yet" message instead of a database error.
// Never logs names, phone numbers or tokens.
import {randomBytes} from 'node:crypto';
import {newEnquiry,enquiryChange,tallyTotals,funnel,todaysCalls,duplicatesOf,phoneKey,currentSeason,STAGE_LABELS,renewalChange} from './growth.js';
import {checklist} from './growth-playbooks.js';

export const NOT_SET_UP='503:School Growth 360° storage is not set up yet. Ask School Success to finish the set-up.';
// PostgREST reports a missing table as PGRST205 (or 42P01 from Postgres).
function fail(error){
 if(error?.code==='PGRST205'||error?.code==='42P01'||/relation .* does not exist|Could not find the table/i.test(error?.message||''))throw Error(NOT_SET_UP);
 if(error?.code==='23505')throw Error('409:This already exists. Refresh and try again.');
 if(error?.code==='23514'&&/growth_campaigns_playbook_check/.test(error.message||''))throw Error('This playbook needs a small database update before it can be used. Ask the School Success team.');
 if(error?.code==='23514')throw Error('Please check the details: '+(error.message.match(/constraint "([^"]+)"/)?.[1]||'a rule was not met')+'.');
 throw Error('503:Growth 360° could not be saved just now. Try again.');
}
async function run(query){const {data,error}=await query;if(error)fail(error);return data;}
export const formToken=()=>randomBytes(18).toString('base64url');   // 24 characters, unguessable

// ------------------------------------------------------------------------------------------------ seasons
export const seasons=(db,school)=>run(db.from('growth_seasons').select('*').eq('school',school).order('starts_on',{ascending:false}));
export const gradeTargets=(db,seasonId)=>run(db.from('growth_grade_targets').select('grade,seats_target,seats_available').eq('season_id',seasonId).order('grade'));
export async function saveSeason(db,{school,input,by}){
 const row={school,label:input.label,starts_on:input.startsOn,ends_on:input.endsOn,renewal_target_pct:input.renewalTargetPct??null,response_target_hours:input.responseTargetHours,updated_at:new Date().toISOString()};
 const saved=input.id
  ?(await run(db.from('growth_seasons').update(row).eq('id',input.id).eq('school',school).select('*')))[0]
  :(await run(db.from('growth_seasons').insert({...row,created_by:by}).select('*')))[0];
 if(!saved)throw Error('404:This season was not found.');
 // Grades no longer listed are removed; the rest are saved again.
 const keep=new Set(input.targets.map(t=>t.grade)),old=await gradeTargets(db,saved.id),gone=old.map(t=>t.grade).filter(g=>!keep.has(g));
 if(gone.length)await run(db.from('growth_grade_targets').delete().eq('season_id',saved.id).in('grade',gone));
 if(input.targets.length)await run(db.from('growth_grade_targets').upsert(input.targets.map(t=>({season_id:saved.id,grade:t.grade,seats_target:t.seats,updated_by:by,updated_at:new Date().toISOString()})),{onConflict:'season_id,grade'}));
 return saved;
}

// ------------------------------------------------------------------------------------------------ enquiries
const OPEN_COLUMNS='*';
export const enquiries=(db,school,seasonId)=>run(db.from('growth_enquiries').select(OPEN_COLUMNS).eq('school',school).eq('season_id',seasonId).order('created_at',{ascending:false}).limit(5000));
export async function enquiry(db,school,id){const r=await run(db.from('growth_enquiries').select('*').eq('id',id).eq('school',school).maybeSingle());if(!r)throw Error('404:This enquiry was not found. It may have been removed.');return r;}
export const optouts=(db,school)=>run(db.from('growth_contact_optouts').select('phone_key').eq('school',school));
export const optedOut=async(db,school,key)=>Boolean(await run(db.from('growth_contact_optouts').select('phone_key').eq('school',school).eq('phone_key',key).maybeSingle()));
const event=(db,row)=>run(db.from('growth_enquiry_events').insert(row));
// A new enquiry with its "created" history row. A family that asked not to be contacted is not added again.
export async function addEnquiry(db,{school,seasonId,input,source,by,today,now,allowDuplicate=false,existing=null}){
 const key=phoneKey(input.phone);
 if(await optedOut(db,school,key))throw Error('409:This family asked the school not to contact them. They cannot be added again.');
 if(!allowDuplicate){
  const same=existing?duplicatesOf(existing,key):await run(db.from('growth_enquiries').select('id,stage,child_first_name,child_grade,created_at').eq('school',school).eq('season_id',seasonId).eq('phone_key',key));
  if(same.length)return {duplicate:same.map(e=>({id:e.id,stage:e.stage,stageLabel:STAGE_LABELS[e.stage],child:e.child_first_name,grade:e.child_grade,createdAt:e.created_at}))};
 }
 // An enquiry through a family's personal referral link carries that referral.
 if(input.channelId&&!input.referralId){const r=await run(db.from('growth_referrals').select('id').eq('school',school).eq('channel_id',input.channelId).maybeSingle());if(r)input={...input,referralId:r.id};}
 const [saved]=await run(db.from('growth_enquiries').insert(newEnquiry({school,seasonId,input,source,by,today,now})).select('*'));
 await event(db,{enquiry_id:saved.id,school,kind:'created',to_stage:saved.stage,note:input.note||null,actor:by});
 return {enquiry:saved};
}
// Compare-and-set on version: a change made meanwhile by someone else is refused, never overwritten.
export async function updateEnquiry(db,{school,id,version,change,by,today,now}){
 const current=await enquiry(db,school,id);
 if(current.version!==version)throw Error('409:This enquiry was changed by someone else just now. It has been loaded again: check it and make your change again.');
 const patch=enquiryChange(current,change,{today,now});
 if(!Object.keys(patch).length&&!change.note)return current;
 const rows=await run(db.from('growth_enquiries').update({...patch,version:version+1,updated_at:now}).eq('id',id).eq('school',school).eq('version',version).select('*'));
 if(!rows.length)throw Error('409:This enquiry was changed by someone else just now. It has been loaded again: check it and make your change again.');
 const saved=rows[0];
 if(patch.stage)await event(db,{enquiry_id:id,school,kind:'stage',from_stage:current.stage,to_stage:patch.stage,note:patch.lost_reason||change.note||null,actor:by});
 else if(change.note)await event(db,{enquiry_id:id,school,kind:'note',note:change.note,actor:by});
 if(patch.next_follow_up_on&&patch.next_follow_up_on!==current.next_follow_up_on&&!patch.stage)await event(db,{enquiry_id:id,school,kind:'follow_up',note:'Next follow-up '+patch.next_follow_up_on,actor:by});
 return saved;
}
export async function logEnquiry(db,{school,id,kind,note,by}){await enquiry(db,school,id);await event(db,{enquiry_id:id,school,kind,note:note||null,actor:by});}
export const history=(db,school,id)=>run(db.from('growth_enquiry_events').select('kind,from_stage,to_stage,note,actor,created_at').eq('enquiry_id',id).eq('school',school).order('created_at').order('id'));
// The family asked not to be contacted: their number is listed for the school (no message is offered for it again)
// and an open enquiry is closed as lost with that reason.
export async function optOut(db,{school,id,by,today,now}){
 const e=await enquiry(db,school,id);
 await run(db.from('growth_contact_optouts').upsert({school,phone_key:e.phone_key,recorded_by:by},{onConflict:'school,phone_key',ignoreDuplicates:true}));
 if(e.stage!=='lost'&&e.stage!=='admitted')return updateEnquiry(db,{school,id,version:e.version,change:{stage:'lost',lostReason:'Asked not to be contacted'},by,today,now});
 await event(db,{enquiry_id:id,school,kind:'note',note:'Asked not to be contacted',actor:by});
 return e;
}

// ------------------------------------------------------------------------------------------------ campaigns
export const campaigns=(db,school,seasonId)=>run(db.from('growth_campaigns').select('*').eq('school',school).eq('season_id',seasonId).order('starts_on',{ascending:false}));
export async function campaign(db,school,id){const r=await run(db.from('growth_campaigns').select('*').eq('id',id).eq('school',school).maybeSingle());if(!r)throw Error('404:This campaign was not found.');return r;}
export const teams=(db,ids)=>ids.length?run(db.from('growth_campaign_team').select('campaign_id,member').in('campaign_id',ids)):Promise.resolve([]);
export async function startCampaign(db,{school,seasonId,input,by}){
 const [saved]=await run(db.from('growth_campaigns').insert({school,season_id:seasonId,playbook:input.playbook,name:input.name,area:input.area,starts_on:input.startsOn,ends_on:input.endsOn,budget_inr:input.budgetInr??null,created_by:by}).select('*'));
 return saved;
}
export async function updateCampaign(db,{school,input,now}){
 const rows=await run(db.from('growth_campaigns').update({name:input.name,area:input.area,starts_on:input.startsOn,ends_on:input.endsOn,budget_inr:input.budgetInr??null,archived_at:input.archived?now:null,version:input.version+1,updated_at:now}).eq('id',input.id).eq('school',school).eq('version',input.version).select('*'));
 if(!rows.length)throw Error('409:This campaign was changed by someone else just now. Refresh and try again.');
 return rows[0];
}
export async function setStep(db,{school,id,step,done,by}){
 const c=await campaign(db,school,id);
 if(step>(checklist(c.playbook)?.total||0))throw Error('This step is not in the playbook.');
 if(done)await run(db.from('growth_campaign_steps').upsert({campaign_id:id,step_no:step,done_by:by},{onConflict:'campaign_id,step_no',ignoreDuplicates:true}));
 else await run(db.from('growth_campaign_steps').delete().eq('campaign_id',id).eq('step_no',step));
}
// The teachers on a campaign (staff with accounts are not listed in stage 1). Teachers no longer at the school are
// refused by the route before this runs.
export async function setTeachers(db,{school,id,teachers,by}){
 await campaign(db,school,id);
 const want=new Set(teachers.map(t=>'teacher:'+t)),now=(await run(db.from('growth_campaign_team').select('member').eq('campaign_id',id))).map(r=>r.member);
 const gone=now.filter(m=>m.startsWith('teacher:')&&!want.has(m)),added=[...want].filter(m=>!now.includes(m));
 if(gone.length)await run(db.from('growth_campaign_team').delete().eq('campaign_id',id).in('member',gone));
 if(added.length)await run(db.from('growth_campaign_team').insert(added.map(member=>({campaign_id:id,member,added_by:by}))));
}
export const addTally=(db,{campaignId,metric,delta,channelId=null,by})=>run(db.from('growth_campaign_tallies').insert({campaign_id:campaignId,metric,delta,channel_id:channelId,actor:by}));
export const tallies=(db,ids)=>ids.length?run(db.from('growth_campaign_tallies').select('campaign_id,metric,delta,actor,channel_id,recorded_at').in('campaign_id',ids)):Promise.resolve([]);
export async function campaignDetail(db,school,id){
 const c=await campaign(db,school,id);
 const [steps,team,rows,chans,enq]=await Promise.all([
  run(db.from('growth_campaign_steps').select('step_no,done_by,done_at').eq('campaign_id',id)),
  teams(db,[id]),tallies(db,[id]),
  run(db.from('growth_channels').select('*').eq('school',school).eq('campaign_id',id).order('created_at')),
  run(db.from('growth_enquiries').select('stage,channel_id,campaign_id,lost_reason,lost_at_stage').eq('school',school).eq('campaign_id',id))]);
 const byTeacher={};
 for(const r of rows)if(r.actor.startsWith('teacher:')){const t=byTeacher[r.actor.slice(8)]||(byTeacher[r.actor.slice(8)]={});t[r.metric]=(t[r.metric]||0)+r.delta;}
 return {campaign:c,checklist:checklist(c.playbook,steps.map(s=>s.step_no)),teachers:team.filter(t=>t.member.startsWith('teacher:')).map(t=>t.member.slice(8)).sort(),
  totals:tallyTotals(rows),byTeacher,channels:chans,results:funnel(enq).byCampaign[id]||{enquiries:0,visits:0,admitted:0}};
}

// ------------------------------------------------------------------------------------------------ channels
export const channels=(db,school,seasonId)=>run(db.from('growth_channels').select('*').eq('school',school).eq('season_id',seasonId).order('created_at'));
export async function addChannel(db,{school,seasonId,input,by}){
 const [saved]=await run(db.from('growth_channels').insert({school,season_id:seasonId,campaign_id:input.campaignId||null,name:input.name,kind:input.kind,form_token:formToken(),created_by:by}).select('*'));
 return saved;
}
// A new form token retires every printed QR for this channel (the old link stops working).
export async function rotateChannel(db,{school,id}){
 const rows=await run(db.from('growth_channels').update({form_token:formToken()}).eq('id',id).eq('school',school).is('archived_at',null).select('*'));
 if(!rows.length)throw Error('404:This channel was not found or is archived.');
 return rows[0];
}
export async function archiveChannel(db,{school,id,now}){
 const rows=await run(db.from('growth_channels').update({archived_at:now,active:false,form_token:null}).eq('id',id).eq('school',school).select('*'));
 if(!rows.length)throw Error('404:This channel was not found.');
 return rows[0];
}
// Public form: the channel for a token, only while it is active and not archived.
export async function channelByToken(db,token){
 return run(db.from('growth_channels').select('id,school,season_id,campaign_id,name,kind,active,archived_at').eq('form_token',token).eq('active',true).is('archived_at',null).maybeSingle());
}

// ------------------------------------------------------------------------------------------------ the home screen
export async function home(db,{school,today}){
 const all=await seasons(db,school);
 const season=currentSeason(all,today);
 if(!season)return {seasons:[],season:null};
 const [targets,enq,camps,chans,opt]=await Promise.all([gradeTargets(db,season.id),enquiries(db,school,season.id),campaigns(db,school,season.id),channels(db,school,season.id),optouts(db,school)]);
 const ids=camps.map(c=>c.id),[team,rows]=await Promise.all([teams(db,ids),tallies(db,ids)]);
 const out=new Set(opt.map(o=>o.phone_key));
 return {seasons:all,season,targets,enquiries:enq.map(e=>({...e,opted_out:out.has(e.phone_key)})),campaigns:camps.map(c=>({...c,teachers:team.filter(t=>t.campaign_id===c.id&&t.member.startsWith('teacher:')).length,totals:tallyTotals(rows.filter(r=>r.campaign_id===c.id))})),
  channels:chans,calls:todaysCalls(enq,today).map(e=>e.id),funnel:funnel(enq)};
}

// ------------------------------------------------------------------------------------------------ stage 2: renewals
export const renewals=(db,school,seasonId)=>run(db.from('growth_renewals').select('*').eq('school',school).eq('season_id',seasonId).order('class_label').order('student_label').limit(5000));
// New students for the season; a student already listed in the same class is skipped (the table is unique on it).
export async function addRenewals(db,{school,seasonId,rows,by}){
 const have=await renewals(db,school,seasonId),key=(c,n)=>c.trim().toLowerCase()+'\0'+n.trim().toLowerCase(),seen=new Set(have.map(r=>key(r.class_label,r.student_label)));
 const fresh=[];for(const r of rows){const k=key(r.classLabel,r.student);if(seen.has(k))continue;seen.add(k);fresh.push({school,season_id:seasonId,student_label:r.student.trim(),class_label:r.classLabel.trim(),parent_name:r.parentName?.trim()||null,updated_by:by});}
 if(fresh.length)await run(db.from('growth_renewals').insert(fresh));
 return {added:fresh.length,skipped:rows.length-fresh.length};
}
// Compare-and-set on version, as for enquiries.
export async function updateRenewal(db,{school,input,by,now}){
 const rows=await run(db.from('growth_renewals').update({...renewalChange(input),version:input.version+1,updated_by:by,updated_at:now}).eq('id',input.id).eq('school',school).eq('version',input.version).select('*'));
 if(!rows.length)throw Error('409:This student was changed by someone else just now. It has been loaded again: check it and make your change again.');
 return rows[0];
}

// ------------------------------------------------------------------------------------------------ stage 2: referrals
export const referrals=(db,school,seasonId)=>run(db.from('growth_referrals').select('*').eq('school',school).eq('season_id',seasonId).order('created_at'));
// A referring family with their own form link (a channel of kind 'referral').
export async function addReferral(db,{school,seasonId,input,by}){
 const [channel]=await run(db.from('growth_channels').insert({school,season_id:seasonId,name:('Referral · '+input.name.trim()).slice(0,80),kind:'referral',form_token:formToken(),created_by:by}).select('*'));
 const [saved]=await run(db.from('growth_referrals').insert({school,season_id:seasonId,referrer_name:input.name.trim(),referrer_kind:input.kind,channel_id:channel.id,note:input.note||null,created_by:by}).select('*'));
 return {referral:saved,channel};
}
export async function referral(db,school,id){const r=await run(db.from('growth_referrals').select('*').eq('id',id).eq('school',school).maybeSingle());if(!r)throw Error('404:This referring family was not found.');return r;}
export async function markReferral(db,{school,id,mark,now}){
 const col=mark==='thanked'?'thanked_at':'rewarded_at';
 const rows=await run(db.from('growth_referrals').update({[col]:now}).eq('id',id).eq('school',school).is(col,null).select('*'));
 return rows[0]||referral(db,school,id);
}

// ------------------------------------------------------------------------------------------------ stage 2: reviews
export const reviewSnapshots=(db,school)=>run(db.from('growth_review_snapshots').select('recorded_on,review_count,rating').eq('school',school).order('recorded_on',{ascending:false}).limit(120));
export const saveReview=(db,{school,input,by})=>run(db.from('growth_review_snapshots').upsert({school,recorded_on:input.recordedOn,review_count:input.reviewCount,rating:input.rating??null,recorded_by:by,recorded_at:new Date().toISOString()},{onConflict:'school,recorded_on'}));

// ------------------------------------------------------------------------------------------------ stage 2: report
// Stage changes in a date range (for visits in the month). Ids and stages only.
export const stageEvents=(db,school,from,to)=>run(db.from('growth_enquiry_events').select('enquiry_id,kind,to_stage,created_at').eq('school',school).eq('kind','stage').gte('created_at',from+'T00:00:00+05:30').lte('created_at',to+'T23:59:59.999+05:30').limit(20000));
// Records past their delete date (retention). Counted for Super Admin only; removing them is a separate, manual step.
export async function expiredCount(db,school,today){
 const {count,error}=await db.from('growth_enquiries').select('id',{count:'exact',head:true}).eq('school',school).lt('purge_after',today);
 if(error)fail(error);
 return count||0;
}

// ------------------------------------------------------------------------------------------------ promote kit
// Tables: migrations/proposed/school-growth-360-promote.sql (proposal; not applied until the owner approves).
export const schoolFacts=(db,school)=>run(db.from('growth_school_facts').select('facts,version,updated_at').eq('school',school).maybeSingle());
// Compare-and-set: version 0 means "no card yet". A change made meanwhile by someone else is refused, never overwritten.
export async function saveFacts(db,{school,facts,version,by}){
 const now=new Date().toISOString();
 if(version===0){
  const [r]=await run(db.from('growth_school_facts').insert({school,facts,version:1,updated_by:by,updated_at:now}).select('facts,version,updated_at'));
  return r;
 }
 const [r]=await run(db.from('growth_school_facts').update({facts,version:version+1,updated_by:by,updated_at:now}).eq('school',school).eq('version',version).select('facts,version,updated_at'));
 if(!r)throw Error('409:Someone else saved the facts card just now. It has been loaded again: check it and save again.');
 return r;
}
const DRAFT_COLUMNS='id,campaign_id,kind,language,title,body,version,created_at,updated_at';
export const promoDrafts=(db,school)=>run(db.from('growth_promo_drafts').select(DRAFT_COLUMNS).eq('school',school).is('archived_at',null).order('created_at',{ascending:false}).limit(200));
export async function saveDraft(db,{school,input,by}){
 const now=new Date().toISOString(),row={kind:input.kind,language:input.language,title:input.title,body:input.body,campaign_id:input.campaignId||null,updated_by:by,updated_at:now};
 if(!input.id){const [r]=await run(db.from('growth_promo_drafts').insert({...row,school,created_by:by}).select(DRAFT_COLUMNS));return r;}
 const [r]=await run(db.from('growth_promo_drafts').update({...row,version:input.version+1}).eq('id',input.id).eq('school',school).eq('version',input.version).is('archived_at',null).select(DRAFT_COLUMNS));
 if(!r)throw Error('409:This draft was changed or archived by someone else just now. Refresh and try again.');
 return r;
}
export async function archiveDraft(db,{school,id}){
 const [r]=await run(db.from('growth_promo_drafts').update({archived_at:new Date().toISOString()}).eq('id',id).eq('school',school).is('archived_at',null).select('id'));
 if(!r)throw Error('404:This draft was not found. It may have been archived already.');
}
