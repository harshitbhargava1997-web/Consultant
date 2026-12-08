// School Growth 360° rules (lib/school-success/growth.js) and the counsellor role (module-access.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {phoneKey,newEnquiry,enquiryChange,todaysCalls,funnel,shownEnquiry,growthRequest,publicFormRequest,looksHuman,suggestedSeason,currentSeason,addMonths,teacherCampaigns,tallyTotals,growthStaff,actorKey,CONSENT_VERSION} from '../lib/school-success/growth.js';
import {moduleGrantSchema,readModuleGrant} from '../lib/school-success/module-access.js';

const today='2026-12-08',now='2026-12-08T05:00:00.000Z';
const family={parentName:'Sunita Sharma',phone:'+91 98765 43210',childFirstName:'Aarav',childGrade:'Nursery'};

test('phone numbers: the last 10 digits of an Indian mobile, anything else refused',()=>{
 assert.equal(phoneKey('+91 98765 43210'),'9876543210');
 assert.equal(phoneKey('09876543210'),'9876543210');
 assert.equal(phoneKey('98765-43210'),'9876543210');
 assert.equal(phoneKey('12345'),null);
 assert.equal(phoneKey('1234567890'),null,'Indian mobiles start with 6 to 9');
});

test('a new enquiry is due today; a prospect is not called and expires after 12 months',()=>{
 const e=newEnquiry({school:'S',seasonId:'x',input:{...family},source:'staff_recorded',by:'u:1',today,now});
 assert.equal(e.stage,'new');assert.equal(e.next_follow_up_on,today);assert.equal(e.phone_key,'9876543210');
 assert.equal(e.consent_version,CONSENT_VERSION);assert.equal(e.consent_at,now);assert.equal(e.purge_after,null);
 const p=newEnquiry({school:'S',seasonId:'x',input:{...family,stage:'prospect',interest:'just_looking'},source:'teacher_recorded',by:'teacher:Asha',today,now});
 assert.equal(p.next_follow_up_on,null);assert.equal(p.purge_after,'2027-12-08');
});

test('stage changes: lost needs a reason, closing sets the purge date, reopening clears it',()=>{
 const e={stage:'called',next_follow_up_on:'2026-12-08',first_contacted_at:now};
 assert.throws(()=>enquiryChange(e,{stage:'lost'},{today,now}),/why this family was lost/);
 const lost=enquiryChange(e,{stage:'lost',lostReason:'Fees'},{today,now});
 assert.deepEqual([lost.lost_reason,lost.lost_at_stage,lost.closed_at,lost.purge_after,lost.next_follow_up_on],['Fees','called',now,'2027-12-08',null]);
 const admitted=enquiryChange(e,{stage:'admitted'},{today,now});
 assert.equal(admitted.lost_reason,null);assert.equal(admitted.purge_after,'2027-12-08');
 const reopened=enquiryChange({stage:'lost',lost_reason:'Fees',next_follow_up_on:null},{stage:'called'},{today,now});
 assert.deepEqual([reopened.closed_at,reopened.purge_after,reopened.lost_reason,reopened.next_follow_up_on],[null,null,null,today]);
 assert.deepEqual(enquiryChange(e,{nextFollowUpOn:'2026-12-10'},{today,now}),{next_follow_up_on:'2026-12-10'});
 const moved=enquiryChange({stage:'prospect',next_follow_up_on:null},{stage:'new'},{today,now});
 assert.equal(moved.next_follow_up_on,today);assert.equal(moved.purge_after,null);
});

test('today’s calls: open enquiries due by today, oldest first; prospects and closed ones never',()=>{
 const rows=[{id:'a',stage:'new',next_follow_up_on:'2026-12-08',created_at:'2'},{id:'b',stage:'called',next_follow_up_on:'2026-12-01',created_at:'1'},
  {id:'c',stage:'visit_booked',next_follow_up_on:'2026-12-09',created_at:'3'},{id:'d',stage:'prospect',next_follow_up_on:null,created_at:'4'},{id:'e',stage:'admitted',next_follow_up_on:'2026-12-01',created_at:'5'}];
 assert.deepEqual(todaysCalls(rows,today).map(r=>r.id),['b','a']);
});

test('counts by stage, channel and campaign never include names',()=>{
 const f=funnel([{stage:'new',channel_id:'q',campaign_id:'c'},{stage:'admitted',channel_id:'q',campaign_id:'c'},{stage:'lost',lost_reason:'Fees',lost_at_stage:'visited',channel_id:null,campaign_id:'c'},{stage:'prospect',channel_id:null,campaign_id:null}]);
 assert.equal(f.total,3);assert.equal(f.prospects,1);assert.deepEqual(f.byChannel.q,{enquiries:2,visits:1,admitted:1});
 assert.deepEqual(f.byCampaign.c,{enquiries:3,visits:2,admitted:1});assert.deepEqual(f.lostReasons,{Fees:1});
 assert.equal(JSON.stringify(f).includes('Sunita'),false);
});

test('teachers see only family fields of their own records; staff see the follow-up details',()=>{
 const row={id:'1',parent_name:'Sunita',phone:'9876543210',child_first_name:'Aarav',child_grade:'Nursery',stage:'new',version:3,created_by:'teacher:Asha',next_follow_up_on:today,assigned_to:'u:9',created_at:now};
 const t=shownEnquiry(row,{kind:'teacher'});
 assert.equal(t.version,undefined);assert.equal(t.createdBy,undefined);assert.equal(t.nextFollowUpOn,undefined);
 assert.equal(shownEnquiry(row,{kind:'staff'}).version,3);
});

test('requests: consent is required, phone numbers are checked, unknown actions refused',()=>{
 const school='S';
 assert.throws(()=>growthRequest.parse({action:'enquiry-add',school,...family}),/consent line/);
 assert.throws(()=>growthRequest.parse({action:'enquiry-add',school,...family,phone:'12',consent:true}),/10-digit/);
 assert.equal(growthRequest.parse({action:'enquiry-add',school,...family,consent:true}).stage,'new');
 assert.throws(()=>growthRequest.parse({action:'drop-tables',school}));
 assert.throws(()=>growthRequest.parse({action:'teacher-tally',campaignId:'00000000-0000-4000-8000-000000000000',metric:'homes_visited',delta:5}),'teachers count one at a time');
 assert.throws(()=>growthRequest.parse({action:'campaign-start',school,playbook:'cold_spam',name:'x',startsOn:today,endsOn:today}));
});

test('public form: a hidden field or a too-quick form is treated as a bot',()=>{
 const token='A'.repeat(24),t=Date.now();
 const ok=publicFormRequest.parse({token,...family,consent:true,startedAt:t-10000});
 assert.equal(looksHuman(ok,t),true);
 assert.equal(looksHuman({...ok,startedAt:t-1000},t),false);
 assert.throws(()=>publicFormRequest.parse({token,...family,consent:true,website:'http://spam',startedAt:t}));
 assert.throws(()=>publicFormRequest.parse({token:'short',...family,consent:true,startedAt:t}));
});

test('seasons: December suggests 2027-28 ending 30 June; the season in use contains today',()=>{
 assert.deepEqual(suggestedSeason('2026-12-08'),{label:'2027-28',startsOn:'2026-12-08',endsOn:'2027-06-30'});
 assert.equal(suggestedSeason('2027-03-01').label,'2027-28');
 assert.equal(addMonths('2027-01-31',1),'2027-02-28');
 const s=[{id:'a',starts_on:'2025-09-01',ends_on:'2026-06-30'},{id:'b',starts_on:'2026-09-01',ends_on:'2027-06-30'}];
 assert.equal(currentSeason(s,today).id,'b');assert.equal(currentSeason(s,'2026-08-01').id,'a');assert.equal(currentSeason([],today),null);
});

test('the Growth button: running door-to-door campaigns the teacher is on',()=>{
 const camps=[{id:'1',playbook:'door_to_door',starts_on:'2026-12-01',ends_on:'2026-12-31'},{id:'2',playbook:'google_reviews',starts_on:'2026-12-01',ends_on:'2026-12-31'},
  {id:'3',playbook:'door_to_door',starts_on:'2027-01-01',ends_on:'2027-01-31'},{id:'4',playbook:'door_to_door',starts_on:'2026-12-01',ends_on:'2026-12-31'}];
 const team=['1','2','3'].map(id=>({campaign_id:id,member:'teacher:Asha Verma'}));
 assert.deepEqual(teacherCampaigns(camps,team,'Asha Verma',today).map(c=>c.id),['1']);
 assert.deepEqual(teacherCampaigns(camps,team,'Rakesh',today),[]);
 assert.deepEqual(tallyTotals([{metric:'homes_visited',delta:3},{metric:'homes_visited',delta:-5}]),{homes_visited:0});
});

test('who uses Growth 360°: staff and counsellors; the actor key is never an email',()=>{
 assert.equal(growthStaff({role:'admin'}),true);assert.equal(growthStaff({role:'growth',counsellor:true}),true);
 assert.equal(growthStaff({role:'school-teacher'}),false);assert.equal(growthStaff({role:'growth'}),false);
 assert.equal(actorKey({role:'admin',userId:'abc',email:'x@y'}),'u:abc');assert.equal(actorKey({role:'school-teacher',name:'Asha'}),'teacher:Asha');
});

test('the counsellor grant: its own role and title, no school adding',()=>{
 const userId='11111111-1111-4111-8111-111111111111';
 const g=moduleGrantSchema.parse({userId,enabled:true,schools:['S'],role:'counsellor',title:'Admissions counsellor',canAddSchools:true,added:[{school:'T',via:'added'}]});
 assert.equal(g.canAddSchools,false);assert.deepEqual(g.added,[]);
 assert.throws(()=>moduleGrantSchema.parse({userId,enabled:true,schools:['S'],role:'counsellor'}),'a counsellor carries the title');
 assert.throws(()=>moduleGrantSchema.parse({userId,enabled:true,schools:['S'],role:'leader',title:'Admissions counsellor'}),'the title never makes a leader');
 assert.equal(readModuleGrant(JSON.stringify({userId,enabled:true,schools:['S'],role:'leader',title:'Principal'}),userId).role,'leader','existing leader grants unchanged');
 assert.equal(readModuleGrant(JSON.stringify({userId,enabled:true,schools:['S']}),userId).role,'consultant','existing consultant grants unchanged');
});

// ---------------------------------------------------------------------------------------------- stage 2
test('stage 2 rules: renewal changes, the student list, renewal counts, referral thank-yous',async()=>{
 const g=await import('../lib/school-success/growth.js');
 assert.throws(()=>g.renewalChange({status:'leaving'}),/why the family is leaving/);
 assert.deepEqual(g.renewalChange({status:'confirmed',exitReason:'fees',flags:['moving','moving'],note:'  '}),{status:'confirmed',manual_flags:['moving'],meeting_on:null,exit_reason:null,note:null});
 const list=[{name:'Diya Verma',grade:'Grade 1',section:'A'},{name:'Old Boy',grade:'Grade 1',section:'A',archived:true},{name:'Kabir',grade:'UKG',section:''},{name:'Diya Verma',grade:'Grade 1',section:'A'},{name:'No Class',grade:''}];
 assert.deepEqual(g.rosterRows(list,[{class_label:'UKG',student_label:'kabir'}]),[{student:'Diya Verma',classLabel:'Grade 1 A'}],'active, with a class, not already listed, once');
 const rows=[{class_label:'1A',status:'confirmed',manual_flags:[]},{class_label:'1A',status:'leaving',exit_reason:'fees',manual_flags:['fee_overdue'],meeting_on:'2026-12-01'},{class_label:'1B',status:'undecided',manual_flags:['fee_overdue']},{class_label:'1B',status:'confirmed',manual_flags:[]}];
 const s=g.renewalSummary(rows,'90.00');
 assert.deepEqual([s.total,s.byStatus.confirmed,s.confirmedPct,s.targetPct,s.meetings],[4,2,50,90,1]);
 assert.deepEqual(s.exits,{fees:1});assert.deepEqual(s.flags,{fee_overdue:2});assert.deepEqual(s.byClass['1B'],{total:2,unknown:0,confirmed:1,undecided:1,leaving:0});
 assert.equal(g.renewalSummary([]).confirmedPct,null,'no students: no percentage, not 0%');
 const ref={id:'r1'},enq=[{referral_id:'r1',stage:'new'},{referral_id:'r1',stage:'admitted'},{referral_id:'r1',stage:'prospect'},{referral_id:'r2',stage:'admitted'}];
 assert.deepEqual(g.referralResults(ref,enq),{enquiries:2,admitted:1});
 assert.match(g.referralMarkError('thanked',{enquiries:0,admitted:0}),/has enquired/);
 assert.match(g.referralMarkError('rewarded',{enquiries:1,admitted:0}),/only after a referred child joins/);
 assert.equal(g.referralMarkError('rewarded',{enquiries:1,admitted:1}),'');
 assert.equal(g.istMonth('2026-11-30T19:00:00Z'),'2026-12','India time decides the month');
 assert.ok(g.growthRequest.safeParse({action:'report',school:'X',month:'2026-12'}).success);
 assert.equal(g.growthRequest.safeParse({action:'report',school:'X',month:'2026-13'}).success,false);
 assert.equal(g.growthRequest.safeParse({action:'renewal-add',school:'X',students:Array(301).fill({student:'A',classLabel:'B'})}).success,false,'up to 300 at a time');
});

test('the monthly report: counts only, from what was recorded, never guessed',async()=>{
 const {monthlyReport,reportText,monthBounds}=await import('../lib/school-success/growth-report.js');
 assert.deepEqual(monthBounds('2027-02'),{from:'2027-02-01',to:'2027-02-28'});
 const season={label:'2027-28',starts_on:'2026-12-01',ends_on:'2027-06-30',response_target_hours:24,renewal_target_pct:90};
 const e=(id,x)=>({id,stage:'new',created_at:'2026-12-03T05:00:00Z',consent_source:'staff_recorded',channel_id:null,campaign_id:null,referral_id:null,parent_name:'Secret Parent',child_first_name:'Secret',child_grade:'Nursery',...x});
 const enquiries=[
  e('a',{stage:'admitted',closed_at:'2026-12-10T05:00:00Z',first_contacted_at:'2026-12-03T09:00:00Z',channel_id:'ch1',campaign_id:'c1'}),
  e('b',{stage:'lost',lost_reason:'Fees',closed_at:'2026-12-12T05:00:00Z',first_contacted_at:'2026-12-05T05:00:00Z',campaign_id:'c1'}),
  e('c',{consent_source:'teacher_recorded'}),
  e('d',{stage:'prospect'}),
  e('old',{created_at:'2026-11-20T05:00:00Z',stage:'admitted',closed_at:'2026-11-25T05:00:00Z'})];
 const r=monthlyReport({school:'Sunrise',month:'2026-12',season,targets:[{grade:'nursery',seats_target:3}],enquiries,
  events:[{enquiry_id:'a',kind:'stage',to_stage:'visited',created_at:'2026-12-06T05:00:00Z'},{enquiry_id:'a',kind:'stage',to_stage:'visited',created_at:'2026-12-07T05:00:00Z'},{enquiry_id:'x',kind:'stage',to_stage:'visited',created_at:'2026-11-07T05:00:00Z'}],
  campaigns:[{id:'c1',name:'Green Park doors',playbook:'door_to_door',starts_on:'2026-12-01',ends_on:'2026-12-31'},{id:'c0',name:'Old',playbook:'door_to_door',starts_on:'2026-10-01',ends_on:'2026-10-31'}],
  tallies:[{campaign_id:'c1',metric:'spend_inr',delta:6000,recorded_at:'2026-12-02T05:00:00Z'},{campaign_id:'c1',metric:'homes_visited',delta:40,recorded_at:'2026-12-02T05:00:00Z'},{campaign_id:'c1',metric:'spend_inr',delta:9999,recorded_at:'2026-11-02T05:00:00Z'}],
  channels:[{id:'ch1',name:'Gate banner',kind:'outdoor'}],renewals:[],referrals:[],reviews:[]});
 assert.deepEqual([r.enquiries.month,r.enquiries.season,r.enquiries.visits,r.enquiries.admitted,r.enquiries.admittedSeason,r.enquiries.lost],[3,4,1,1,2,1]);
 assert.deepEqual(r.enquiries.sources,{'Gate banner (Outdoor)':1,'Recorded by the school':1,'Recorded by teachers':1});
 assert.deepEqual(r.enquiries.lostReasons,{Fees:1});
 assert.deepEqual([r.response.contacted,r.response.withinTarget,r.response.medianHours,r.response.notYet],[2,1,26,1]);
 assert.deepEqual(r.spend,{month:6000,costPerEnquiry:2000,costPerAdmission:6000},'only this month’s spend');
 assert.equal(r.campaigns.length,1,'only campaigns running in the month');
 assert.deepEqual([r.campaigns[0].enquiries,r.campaigns[0].spend,r.campaigns[0].costPerEnquiry,r.campaigns[0].counts.homes_visited],[2,6000,3000,40]);
 assert.deepEqual(r.seats,[{grade:'nursery',target:3,admitted:2,open:1}],'class names match ignoring case');
 assert.equal(r.review,null);assert.equal(r.renewals.confirmedPct,null);
 const text=reportText(r);
 assert.match(text,/Enquiries: 3 this month \(4 this season\)/);assert.match(text,/Spend: ₹6,000/);
 for(const s of [JSON.stringify(r),text])assert.equal(s.includes('Secret'),false,'no names');
 const empty=monthlyReport({school:'Sunrise',month:'2026-12',season});
 assert.deepEqual([empty.enquiries.month,empty.spend.costPerEnquiry,empty.response.medianHours],[0,null,null],'nothing recorded: dashes, not zeros for rates');
});
