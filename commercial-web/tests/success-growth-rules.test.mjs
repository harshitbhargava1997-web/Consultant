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
