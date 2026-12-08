// School Growth 360° stage 2 store (renewals, referrals, review counts, report reads) against the proposed SQL on a
// throwaway local PostgreSQL. Skipped unless GROWTH_PG_URL is set and `pg` can be found (see
// success-growth-store-pg.test.mjs); run the two files with --test-concurrency=1, as they share the database. Never point GROWTH_PG_URL at Supabase, staging or production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pg=null;try{if(process.env.GROWTH_PG_URL)pg=require('pg');}catch{}
const skip=!pg&&'set GROWTH_PG_URL and make the pg package available';
const url=process.env.GROWTH_PG_URL||'';
if(pg&&/supabase|amazonaws|pooler/i.test(url))throw Error('GROWTH_PG_URL must be a throwaway local database');

const S='Sunrise Public School',today='2026-12-08',at=()=>new Date().toISOString();
const family=(x={})=>({parentName:'Sunita Sharma',phone:'98765 43210',childFirstName:'Aarav',childGrade:'Nursery',...x});

test('stage 2 store: renewals, referrals with their own link, review counts, the monthly report',{skip},async()=>{
 const pool=new pg.Pool({connectionString:url,max:2});
 const store=await import('../lib/school-success/growth-store.js');
 const {monthlyReport}=await import('../lib/school-success/growth-report.js');
 const db=require('./helpers/pg-supabase.cjs').adapter(pool);
 try{
  await pool.query(`do $$ begin
   if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
   if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
   if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if; end $$;`);
  await pool.query(readFileSync(new URL('../migrations/proposed/school-growth-360-rollback.sql',import.meta.url),'utf8')).catch(()=>{});
  await pool.query(readFileSync(new URL('../migrations/proposed/school-growth-360.sql',import.meta.url),'utf8'));
  const season=await store.saveSeason(db,{school:S,by:'u:1',input:{label:'2027-28',startsOn:'2026-12-01',endsOn:'2027-06-30',renewalTargetPct:90,responseTargetHours:24,targets:[{grade:'Nursery',seats:2}]}});

  // Renewals
  const add=await store.addRenewals(db,{school:S,seasonId:season.id,by:'u:1',rows:[{student:'Diya Verma',classLabel:'Grade 1 A'},{student:'Kabir Singh',classLabel:'Grade 1 A',parentName:'Neha Singh'},{student:'diya verma',classLabel:'grade 1 a'}]});
  assert.deepEqual(add,{added:2,skipped:1},'the same student in the same class is added once');
  assert.deepEqual(await store.addRenewals(db,{school:S,seasonId:season.id,by:'u:1',rows:[{student:'Diya Verma',classLabel:'Grade 1 A'}]}),{added:0,skipped:1});
  const [diya,kabir]=await store.renewals(db,S,season.id);
  assert.equal(diya.status,'unknown');
  await assert.rejects(store.updateRenewal(db,{school:S,by:'u:1',now:at(),input:{id:diya.id,version:1,status:'leaving',flags:[]}}),/why the family is leaving/);
  const left=await store.updateRenewal(db,{school:S,by:'u:1',now:at(),input:{id:diya.id,version:1,status:'leaving',exitReason:'transport',flags:['transport','transport'],meetingOn:'2026-12-05'}});
  assert.equal(left.version,2);assert.deepEqual(left.manual_flags,['transport']);assert.equal(left.exit_reason,'transport');
  await assert.rejects(store.updateRenewal(db,{school:S,by:'u:2',now:at(),input:{id:diya.id,version:1,status:'confirmed'}}),/changed by someone else/);
  const back=await store.updateRenewal(db,{school:S,by:'u:1',now:at(),input:{id:diya.id,version:2,status:'confirmed',exitReason:'transport'}});
  assert.equal(back.exit_reason,null,'a reason is kept only while leaving');
  await assert.rejects(store.updateRenewal(db,{school:'Other School',by:'u:1',now:at(),input:{id:kabir.id,version:1,status:'confirmed'}}),/changed by someone else/,'another school cannot change it');

  // Referrals: a personal link; an enquiry through it carries the referral
  const ref=await store.addReferral(db,{school:S,seasonId:season.id,by:'u:1',input:{name:'Neha Singh',kind:'current_parent'}});
  assert.equal(ref.channel.kind,'referral');assert.match(ref.channel.form_token,/^[A-Za-z0-9_-]{24}$/);
  const viaLink=await store.addEnquiry(db,{school:S,seasonId:season.id,input:{...family(),stage:'new',channelId:ref.channel.id},source:'public_form',by:'public-form',today,now:at()});
  assert.equal(viaLink.enquiry.referral_id,ref.referral.id);
  const other=await store.addEnquiry(db,{school:S,seasonId:season.id,input:family({phone:'9123456780',childGrade:'LKG'}),source:'staff_recorded',by:'u:1',today,now:at()});
  assert.equal(other.enquiry.referral_id,null);
  const thanked=await store.markReferral(db,{school:S,id:ref.referral.id,mark:'thanked',now:'2026-12-08T10:00:00.000Z'});
  const again=await store.markReferral(db,{school:S,id:ref.referral.id,mark:'thanked',now:'2026-12-09T10:00:00.000Z'});
  assert.equal(again.thanked_at,thanked.thanked_at,'the first thank-you date is kept');
  const called=await store.updateEnquiry(db,{school:S,id:viaLink.enquiry.id,version:1,change:{stage:'visited'},by:'u:1',today,now:at()});
  await store.updateEnquiry(db,{school:S,id:viaLink.enquiry.id,version:called.version,change:{stage:'admitted'},by:'u:1',today,now:at()});

  // Google review counts: one per school and date, saved again on the same date
  await store.saveReview(db,{school:S,by:'u:1',input:{recordedOn:'2026-11-28',reviewCount:40,rating:4.4}});
  await store.saveReview(db,{school:S,by:'u:1',input:{recordedOn:'2026-12-06',reviewCount:44,rating:4.5}});
  await store.saveReview(db,{school:S,by:'u:1',input:{recordedOn:'2026-12-06',reviewCount:45,rating:4.5}});
  await assert.rejects(store.saveReview(db,{school:S,by:'u:1',input:{recordedOn:'2026-12-07',reviewCount:45,rating:6}}),/check the details/);
  const reviews=await store.reviewSnapshots(db,S);
  assert.deepEqual(reviews.map(r=>[r.recorded_on,r.review_count]),[['2026-12-06',45],['2026-11-28',40]]);

  // The report from real rows
  const month='2026-12',[enq,camps,chans,ren,refs,events,targets]=await Promise.all([store.enquiries(db,S,season.id),store.campaigns(db,S,season.id),store.channels(db,S,season.id),store.renewals(db,S,season.id),store.referrals(db,S,season.id),store.stageEvents(db,S,'2026-12-01','2026-12-31'),store.gradeTargets(db,season.id)]);
  const r=monthlyReport({school:S,month,season,targets,enquiries:enq,events,campaigns:camps,tallies:[],channels:chans,renewals:ren,referrals:refs,reviews});
  assert.equal(r.enquiries.month,2);assert.equal(r.enquiries.visits,1);assert.equal(r.enquiries.admitted,1);
  assert.deepEqual(r.enquiries.sources,{'Referral links':1,'Recorded by the school':1});
  assert.deepEqual(r.seats,[{grade:'Nursery',target:2,admitted:1,open:1}]);
  assert.equal(r.renewals.byStatus.confirmed,1);assert.equal(r.renewals.total,2);assert.equal(r.renewals.targetPct,90);
  assert.equal(r.referral.enquiriesMonth,1);assert.equal(r.referral.admittedSeason,1);
  assert.deepEqual([r.review.count,r.review.added,r.review.since],[45,5,'2026-11-28']);
  assert.equal(await store.expiredCount(db,S,'2028-01-01'),1,'the admitted enquiry is past its delete date by then');
  assert.equal(await store.expiredCount(db,S,today),0);
  assert.ok(!JSON.stringify(r).includes('Sunita')&&!JSON.stringify(r).includes('Diya')&&!JSON.stringify(r).includes('Neha'),'the report holds no names');
 }finally{
  await pool.query(readFileSync(new URL('../migrations/proposed/school-growth-360-rollback.sql',import.meta.url),'utf8')).catch(()=>{});
  await pool.end();
 }
});
