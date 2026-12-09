// School Growth 360°, stage 1 (owner decisions, 7 and 8 December 2026): rules shared by the API routes, the store
// and the screens. Pure functions only: no database, no network. Storage: migrations/proposed/school-growth-360.sql
// (growth_* tables); playbook content: growth-playbooks.js.
//
// Who uses it (all for one school, and only while the school's Growth 360° add-on is switched on):
//   * School Success team (consultants, Super Admin) and school leaders: everything.
//   * Admissions counsellor (module grant role 'counsellor'): everything except the add-on switch.
//   * Teachers (PIN session on the school link): the Growth button, only on a running door-to-door style campaign
//     they are on; they record families who agreed and see only what they recorded.
// Parents never sign in: the public form posts through a channel's form token.
import {z} from 'zod';
import {PLAYBOOK_IDS,METRICS,playbook,growthButtonShown} from './growth-playbooks.js';
import {promoteRequests} from './growth-promote.js';

export const STAGES=['prospect','new','called','visit_booked','visited','interaction','offer','admitted','lost'];
export const STAGE_LABELS={prospect:'Prospect',new:'New',called:'Called',visit_booked:'Visit booked',visited:'Visited',
 interaction:'Interaction',offer:'Offer made',admitted:'Admitted',lost:'Lost'};
export const OPEN_STAGES=['new','called','visit_booked','visited','interaction','offer'];
export const CLOSED_STAGES=['admitted','lost'];
export const INTERESTS={keen:'Keen',maybe:'Maybe',just_looking:'Just looking'};
export const LOST_REASONS=['Fees','Distance or transport','Chose another school','Not reachable','Asked not to be contacted','Not ready this year','Other'];
export const CHANNEL_KINDS={qr:'QR code',website:'Website',walk_in:'Walk-in desk',phone:'Phone',referral:'Referral link',
 ad:'Ad platform',event:'Event',partner:'Partner play school',print:'Print',outdoor:'Outdoor',other:'Other'};
export const RETENTION_MONTHS=12;
// Stage 2: renewals and referrals (values as in the proposal's table checks).
export const RENEWAL_STATUSES=['unknown','confirmed','undecided','leaving'];
export const RENEWAL_LABELS={unknown:'Not asked yet',confirmed:'Confirmed',undecided:'Undecided',leaving:'Leaving'};
export const RENEWAL_FLAGS={fee_overdue:'Fee overdue',parent_complaint:'Parent complaint',sibling_elsewhere:'Sibling at another school',moving:'Moving',transport:'Transport',academic_concern:'Academic concern'};
export const EXIT_REASONS={fees:'Fees',moving_city:'Moving city',transport:'Transport',academic:'Academic',other_school:'Another school',other:'Other'};
export const REFERRER_KINDS={current_parent:'Current parent',alumni:'Alumni family',staff:'Staff',community:'Community',other:'Other'};
// The consent line shown on the public form and read aloud by staff and teachers. Its version is stored with each
// enquiry; change the version whenever the text changes.
export const CONSENT_VERSION='2026-12-v1';
export const CONSENT_TEXT={
 en:school=>`${school} keeps your name, phone number and your child’s first name and class only to share admission information with you. It is not shared with anyone else and is deleted 12 months after your enquiry closes. You can ask the school to stop contacting you at any time.`,
 hi:school=>`${school} आपका नाम, फ़ोन नंबर और बच्चे का पहला नाम व कक्षा सिर्फ़ आपको एडमिशन की जानकारी देने के लिए रखता है। यह किसी और को नहीं दिया जाता और आपकी पूछताछ बंद होने के 12 महीने बाद मिटा दिया जाता है। आप कभी भी स्कूल से संपर्क बंद करने को कह सकते हैं।`};

// ---------------------------------------------------------------------------------------------------------- dates
export const istToday=(now=new Date())=>now.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
export const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export function addMonths(d,n){
 const [y,m,day]=d.split('-').map(Number),t=new Date(Date.UTC(y,m-1+n,1)),last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();
 return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),Math.min(day,last))).toISOString().slice(0,10);
}
// The admission season a new season form suggests: from July, the next academic year (December 2026 → 2027-28, ending
// 30 June 2027); before July, the year starting this April.
export function suggestedSeason(today){
 const y=Number(today.slice(0,4)),m=Number(today.slice(5,7)),start=m>=7?y+1:y;
 return {label:start+'-'+String((start+1)%100).padStart(2,'0'),startsOn:today,endsOn:start+'-06-30'>today?start+'-06-30':addMonths(today,6)};
}
// The season in use on a date: the one whose dates contain it, else the most recent one that started before it.
export function currentSeason(seasons,today){
 const sorted=[...seasons].sort((a,b)=>b.starts_on.localeCompare(a.starts_on));
 return sorted.find(s=>s.starts_on<=today&&today<=s.ends_on)||sorted.find(s=>s.starts_on<=today)||sorted[0]||null;
}

// ---------------------------------------------------------------------------------------------------------- people
// Indian mobile numbers: the last 10 digits, after +91 or a leading 0. Used to find the same family twice and to
// honour opt-outs. Numbers that are not 10 digits (after removing those) are refused.
export function phoneKey(phone){
 let d=String(phone||'').replace(/\D/g,'');
 if(d.length===12&&d.startsWith('91'))d=d.slice(2);else if(d.length===11&&d.startsWith('0'))d=d.slice(1);
 return /^[6-9][0-9]{9}$/.test(d)?d:null;
}
export const teacherMember=name=>'teacher:'+String(name||'').trim();
export const userMember=id=>'u:'+id;
// Who did it, as stored in created_by / actor columns. Never an email or phone number.
export function actorKey(a){
 if(a?.role==='school-teacher')return teacherMember(a.name);
 if(a?.userId)return userMember(a.userId);
 throw Error('403:Sign in again.');
}
// Who may use Growth 360° for a school (besides the add-on being on): staff, leaders and counsellors with the school.
export function growthStaff(a){return a?.role==='admin'||a?.role==='growth'&&a.counsellor===true;}

// ---------------------------------------------------------------------------------------------------------- requests
const text=(max,min=1)=>z.string().trim().min(min).max(max);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Choose a date');
const uuid=z.string().uuid();
const school=text(1000);
const phone=z.string().trim().min(7,'Enter the 10-digit mobile number').max(20).refine(p=>phoneKey(p),'Enter a valid 10-digit mobile number');
const family={parentName:text(120),phone,childFirstName:text(60),childGrade:text(40),interest:z.enum(['keen','maybe','just_looking']).nullable().optional()};
const consent=z.literal(true,{errorMap:()=>({message:'Record a family only after they agree to the consent line.'})});
const metric=z.enum(Object.keys(METRICS));
export const growthRequest=z.discriminatedUnion('action',[
 // Staff, leaders and counsellors
 z.object({action:z.literal('me')}),
 z.object({action:z.literal('home'),school}),
 z.object({action:z.literal('season-save'),school,id:uuid.optional(),label:z.string().regex(/^\d{4}-\d{2}$/,'Season looks like 2027-28'),startsOn:date,endsOn:date,
  renewalTargetPct:z.number().min(0).max(100).nullable().optional(),responseTargetHours:z.number().int().min(1).max(168).default(24),
  targets:z.array(z.object({grade:text(40),seats:z.number().int().min(0).max(2000)})).max(30).default([])}),
 z.object({action:z.literal('enquiries'),school,stage:z.enum(STAGES).optional(),campaignId:uuid.optional()}),
 z.object({action:z.literal('enquiry-add'),school,...family,stage:z.enum(['prospect','new']).default('new'),channelId:uuid.nullable().optional(),
  campaignId:uuid.nullable().optional(),nextFollowUpOn:date.nullable().optional(),note:text(1000).optional(),consent,allowDuplicate:z.boolean().default(false)}),
 z.object({action:z.literal('enquiry-update'),school,id:uuid,version:z.number().int().min(1),stage:z.enum(STAGES).optional(),lostReason:text(80).nullable().optional(),
  nextFollowUpOn:date.nullable().optional(),interest:z.enum(['keen','maybe','just_looking']).nullable().optional(),note:text(1000).optional()}),
 z.object({action:z.literal('enquiry-log'),school,id:uuid,kind:z.enum(['call','note','message_copied']),note:text(1000).optional()}),
 z.object({action:z.literal('enquiry-history'),school,id:uuid}),
 z.object({action:z.literal('opt-out'),school,id:uuid}),
 z.object({action:z.literal('campaign-start'),school,playbook:z.enum(PLAYBOOK_IDS),name:text(120),area:z.string().trim().max(160).default(''),startsOn:date,endsOn:date,budgetInr:z.number().int().min(0).max(100000000).nullable().optional()}),
 z.object({action:z.literal('campaign-update'),school,id:uuid,version:z.number().int().min(1),name:text(120),area:z.string().trim().max(160).default(''),startsOn:date,endsOn:date,budgetInr:z.number().int().min(0).max(100000000).nullable().optional(),archived:z.boolean().default(false)}),
 z.object({action:z.literal('campaign'),school,id:uuid}),
 z.object({action:z.literal('campaign-step'),school,id:uuid,step:z.number().int().min(1).max(30),done:z.boolean()}),
 z.object({action:z.literal('campaign-team'),school,id:uuid,teachers:z.array(text(120)).max(60).default([])}),
 z.object({action:z.literal('campaign-tally'),school,id:uuid,metric,delta:z.number().int().min(-1000000).max(1000000).refine(n=>n!==0,'Enter a number'),channelId:uuid.nullable().optional()}),
 z.object({action:z.literal('channel-add'),school,name:text(80),kind:z.enum(Object.keys(CHANNEL_KINDS)),campaignId:uuid.nullable().optional()}),
 z.object({action:z.literal('channel-rotate'),school,id:uuid}),
 z.object({action:z.literal('channel-archive'),school,id:uuid}),
 // Stage 2 (8 December 2026): renewals, referrers, Google review counts, the monthly report
 z.object({action:z.literal('renewals'),school}),
 z.object({action:z.literal('renewal-add'),school,students:z.array(z.object({student:text(120),classLabel:text(40),parentName:text(120).nullable().optional()})).min(1,'Add at least one student').max(300,'Add up to 300 students at a time')}),
 z.object({action:z.literal('renewal-roster'),school}),
 z.object({action:z.literal('renewal-update'),school,id:uuid,version:z.number().int().min(1),status:z.enum(RENEWAL_STATUSES),flags:z.array(z.enum(Object.keys(RENEWAL_FLAGS))).max(6).default([]),
  meetingOn:date.nullable().optional(),exitReason:z.enum(Object.keys(EXIT_REASONS)).nullable().optional(),note:z.string().trim().max(500).nullable().optional()}),
 z.object({action:z.literal('referrals'),school}),
 z.object({action:z.literal('referral-add'),school,name:text(120),kind:z.enum(Object.keys(REFERRER_KINDS)),note:z.string().trim().max(500).optional()}),
 z.object({action:z.literal('referral-mark'),school,id:uuid,mark:z.enum(['thanked','rewarded'])}),
 z.object({action:z.literal('review-save'),school,recordedOn:date,reviewCount:z.number().int().min(0).max(100000),rating:z.number().min(1).max(5).nullable().optional()}),
 z.object({action:z.literal('report'),school,month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/,'Choose a month')}),
 // Promote kit (9 December 2026): the facts card and drafts (growth-promote.js)
 ...promoteRequests,
 // Super Admin: the per-school add-on switch (owner decision 4: a paid add-on, switched on per school)
 z.object({action:z.literal('addons')}),
 z.object({action:z.literal('addon'),school,enabled:z.boolean()}),
 // Teachers (Growth button)
 z.object({action:z.literal('teacher-home')}),
 z.object({action:z.literal('teacher-record'),campaignId:uuid,...family,invited:z.boolean().default(false),consent}),
 z.object({action:z.literal('teacher-tally'),campaignId:uuid,metric,delta:z.union([z.literal(1),z.literal(-1)])})
]);
// Renewals hold current students' names and their families' plans: the school's leaders and the School Success team
// only. The admissions counsellor (front office) does not see them unless the owner decides otherwise.
export const RENEWAL_ACTIONS=['renewals','renewal-add','renewal-roster','renewal-update'];
export const TEACHER_ACTIONS=['teacher-home','teacher-record','teacher-tally'];
export const SUPER_ADMIN_ACTIONS=['addons','addon'];

// The public enquiry form (parents). website is a hidden honeypot field people never fill; startedAt is when the
// form was opened (a person takes more than a few seconds).
export const publicFormRequest=z.object({token:z.string().regex(/^[A-Za-z0-9_-]{22,64}$/),...family,consent,website:z.string().max(0).optional().default(''),startedAt:z.number().int()});
export const FORM_MIN_MS=4000,FORM_MAX_MS=6*3600*1000;
export function looksHuman({website,startedAt},now=Date.now()){return !website&&now-startedAt>=FORM_MIN_MS&&now-startedAt<=FORM_MAX_MS;}

// ---------------------------------------------------------------------------------------------------------- enquiries
// A new enquiry or prospect row (the store adds id, version and timestamps). Satisfies the table's checks: open
// enquiries have a next follow-up date (today by default, so they appear on Today's calls), prospects get a purge date.
export function newEnquiry({school,seasonId,input,source,by,today,now}){
 const stage=input.stage||'new';
 return {school,season_id:seasonId,channel_id:input.channelId||null,campaign_id:input.campaignId||null,interest:input.interest||null,
  parent_name:input.parentName.trim(),phone:input.phone.trim(),phone_key:phoneKey(input.phone),child_first_name:input.childFirstName.trim(),child_grade:input.childGrade.trim(),
  stage,next_follow_up_on:stage==='prospect'?null:input.nextFollowUpOn||today,consent_at:now,consent_source:source,consent_version:CONSENT_VERSION,created_by:by,
  community_invited_at:input.invited?now:null,referral_id:input.referralId||null,purge_after:stage==='prospect'?addMonths(today,RETENTION_MONTHS):null};
}
// The changes to an enquiry for a stage, follow-up or interest change; throws a message the screen can show.
export function enquiryChange(current,{stage,lostReason,nextFollowUpOn,interest},{today,now}){
 const next=stage||current.stage,patch={};
 if(interest!==undefined)patch.interest=interest;
 if(next!==current.stage){
  patch.stage=next;
  if(next==='lost'){
   if(!lostReason?.trim())throw Error('Choose why this family was lost.');
   patch.lost_reason=lostReason.trim();patch.lost_at_stage=CLOSED_STAGES.includes(current.stage)?null:current.stage;
  }else{patch.lost_reason=null;patch.lost_at_stage=null;}
  if(CLOSED_STAGES.includes(next)){patch.closed_at=now;patch.purge_after=addMonths(today,RETENTION_MONTHS);patch.next_follow_up_on=null;}
  else{patch.closed_at=null;patch.purge_after=next==='prospect'?addMonths(today,RETENTION_MONTHS):null;}
  if(current.stage==='prospect'||current.stage==='new'&&next!=='prospect')patch.first_contacted_at=current.first_contacted_at||(next==='new'?null:now);
 }
 if(nextFollowUpOn!==undefined&&!CLOSED_STAGES.includes(next)&&next!=='prospect')patch.next_follow_up_on=nextFollowUpOn;
 if(OPEN_STAGES.includes(next)&&!(patch.next_follow_up_on??current.next_follow_up_on))patch.next_follow_up_on=today;
 if(next==='prospect')patch.next_follow_up_on=null;
 return patch;
}
// Today's calls: open enquiries due today or earlier, the oldest first; prospects and closed enquiries never appear.
export function todaysCalls(enquiries,today){
 return enquiries.filter(e=>OPEN_STAGES.includes(e.stage)&&e.next_follow_up_on&&e.next_follow_up_on<=today)
  .sort((a,b)=>a.next_follow_up_on.localeCompare(b.next_follow_up_on)||a.created_at.localeCompare(b.created_at));
}
// Counts for the home screen and the campaign page. Counts only: no names.
export function funnel(enquiries){
 const byStage=Object.fromEntries(STAGES.map(s=>[s,0])),byChannel={},byCampaign={},lostReasons={};
 for(const e of enquiries){
  byStage[e.stage]=(byStage[e.stage]||0)+1;
  for(const [map,key] of [[byChannel,e.channel_id||'none'],[byCampaign,e.campaign_id||'none']]){
   const row=map[key]||(map[key]={enquiries:0,visits:0,admitted:0});
   if(e.stage!=='prospect')row.enquiries++;
   if(['visited','interaction','offer','admitted'].includes(e.stage)||e.stage==='lost'&&['visited','interaction','offer'].includes(e.lost_at_stage))row.visits++;
   if(e.stage==='admitted')row.admitted++;
  }
  if(e.stage==='lost')lostReasons[e.lost_reason]=(lostReasons[e.lost_reason]||0)+1;
 }
 return {byStage,byChannel,byCampaign,lostReasons,total:enquiries.filter(e=>e.stage!=='prospect').length,prospects:byStage.prospect};
}
// Enquiries with the same phone in the season (other than this one): shown before saving a second record.
export const duplicatesOf=(enquiries,key,except)=>enquiries.filter(e=>e.phone_key===key&&e.id!==except);
// What each viewer sees of an enquiry. Teachers: only their own, without history or staff fields.
export function shownEnquiry(e,viewer){
 const base={id:e.id,parentName:e.parent_name,phone:e.phone,childFirstName:e.child_first_name,childGrade:e.child_grade,interest:e.interest,stage:e.stage,createdAt:e.created_at,invited:Boolean(e.community_invited_at)};
 if(viewer.kind==='teacher')return base;
 return {...base,version:e.version,channelId:e.channel_id,campaignId:e.campaign_id,lostReason:e.lost_reason,nextFollowUpOn:e.next_follow_up_on,
  firstContactedAt:e.first_contacted_at,source:e.consent_source,createdBy:e.created_by,closedAt:e.closed_at,purgeAfter:e.purge_after,optedOut:Boolean(e.opted_out)};
}

// ---------------------------------------------------------------------------------------------------------- campaigns
export function campaignError({playbook:id,startsOn,endsOn}){
 if(id&&!playbook(id))return 'Choose a playbook.';
 if(endsOn<startsOn)return 'The campaign ends before it starts.';
 return '';
}
// Totals per metric from append-only tally rows (+n and -n), never below zero.
export function tallyTotals(rows){
 const t={};for(const r of rows)t[r.metric]=(t[r.metric]||0)+r.delta;
 for(const k of Object.keys(t))if(t[k]<0)t[k]=0;
 return t;
}
// Campaigns where a teacher sees the Growth button today.
export function teacherCampaigns(campaigns,teams,teacher,today){
 const me=teacherMember(teacher);
 return campaigns.filter(c=>growthButtonShown(c,today)&&teams.some(t=>t.campaign_id===c.id&&t.member===me));
}
// Metrics a teacher may count on a campaign: the playbook's own counts.
export const teacherMetrics=c=>playbook(c.playbook)?.metrics||[];
export const addonKey=school=>'growthAddon:'+school;

// ---------------------------------------------------------------------------------------------------------- stage 2
// A renewal change, as stored. Leaving needs a reason; any other status clears it (the table checks the same).
export function renewalChange(input){
 if(input.status==='leaving'&&!input.exitReason)throw Error('Choose why the family is leaving.');
 return {status:input.status,manual_flags:[...new Set(input.flags||[])],meeting_on:input.meetingOn||null,
  exit_reason:input.status==='leaving'?input.exitReason:null,note:input.note?.trim()||null};
}
// Students from the School Success student list (students.js) as renewal rows: active students only, class as
// "Grade 1 A". Students already listed for the season are left out.
export function rosterRows(students,existing){
 const have=new Set(existing.map(r=>r.class_label.toLowerCase()+'\0'+r.student_label.toLowerCase())),out=[];
 for(const s of students){
  if(s.archived||!s.name?.trim()||!s.grade?.trim())continue;
  const classLabel=[s.grade,s.section].filter(Boolean).join(' ').trim().slice(0,40),student=s.name.trim().slice(0,120),k=classLabel.toLowerCase()+'\0'+student.toLowerCase();
  if(have.has(k))continue;have.add(k);out.push({student,classLabel});
 }
 return out;
}
// Counts for the Renewals screen and the report: never names.
export function renewalSummary(rows,targetPct=null){
 const byStatus=Object.fromEntries(RENEWAL_STATUSES.map(s=>[s,0])),byClass={},exits={},flags={};
 for(const r of rows){
  byStatus[r.status]++;
  const c=byClass[r.class_label]||(byClass[r.class_label]={total:0,...Object.fromEntries(RENEWAL_STATUSES.map(s=>[s,0]))});c.total++;c[r.status]++;
  if(r.status==='leaving'&&r.exit_reason)exits[r.exit_reason]=(exits[r.exit_reason]||0)+1;
  for(const f of r.manual_flags||[])flags[f]=(flags[f]||0)+1;
 }
 const total=rows.length,confirmedPct=total?Math.round(byStatus.confirmed/total*1000)/10:null;
 return {total,byStatus,byClass,exits,flags,confirmedPct,targetPct:targetPct==null?null:Number(targetPct),meetings:rows.filter(r=>r.meeting_on).length};
}
// A referrer's results: enquiries through their link, and how many joined. The agreed thank-you is given only after
// a referred child joins (playbook rule), so "rewarded" is refused before that.
export function referralResults(referral,enquiries){
 const mine=enquiries.filter(e=>e.referral_id===referral.id&&e.stage!=='prospect');
 return {enquiries:mine.length,admitted:mine.filter(e=>e.stage==='admitted').length};
}
export function referralMarkError(mark,results){
 if(mark==='thanked'&&!results.enquiries)return 'Thank a family when a friend they referred has enquired.';
 if(mark==='rewarded'&&!results.admitted)return 'The agreed thank-you is given only after a referred child joins.';
 return '';
}
// The month a date or timestamp falls in, in India time.
export const istMonth=ts=>new Date(ts).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}).slice(0,7);
