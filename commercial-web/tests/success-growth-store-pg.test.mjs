// School Growth 360° store (lib/school-success/growth-store.js) against the proposed SQL on a throwaway local
// PostgreSQL. Runs only when GROWTH_PG_URL is set and the `pg` package can be found (for example with NODE_PATH);
// otherwise skipped. Never point GROWTH_PG_URL at Supabase, staging or production: the test drops and recreates
// the growth_* tables.
//   GROWTH_PG_URL=postgres://postgres@localhost:54329/postgres NODE_PATH=/path/to/node_modules node --test tests/success-growth-store-pg.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pg=null;try{if(process.env.GROWTH_PG_URL)pg=require('pg');}catch{}
const skip=!pg&&'set GROWTH_PG_URL and make the pg package available';
const url=process.env.GROWTH_PG_URL||'';
if(pg&&/supabase|amazonaws|pooler/i.test(url))throw Error('GROWTH_PG_URL must be a throwaway local database');

const S='Sunrise Public School',today='2026-12-08';
const family=(x={})=>({parentName:'Sunita Sharma',phone:'98765 43210',childFirstName:'Aarav',childGrade:'Nursery',...x});
const at=()=>new Date().toISOString();

test('the store on the proposed tables: enquiries, history, opt-outs, campaigns, channels, tallies',{skip},async()=>{
 const pool=new pg.Pool({connectionString:url,max:2});
 const store=await import('../lib/school-success/growth-store.js');
 const db=require('./helpers/pg-supabase.cjs').adapter(pool);
 try{
  await pool.query(`do $$ begin
   if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
   if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
   if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if; end $$;`);
  await pool.query(readFileSync(new URL('../migrations/proposed/school-growth-360-rollback.sql',import.meta.url),'utf8')).catch(()=>{});
  // Before the migration: a plain "not set up" message, never a database error.
  await assert.rejects(store.seasons(db,S),e=>e.message===store.NOT_SET_UP);
  await pool.query(readFileSync(new URL('../migrations/proposed/school-growth-360.sql',import.meta.url),'utf8'));

  const season=await store.saveSeason(db,{school:S,by:'u:1',input:{label:'2027-28',startsOn:'2026-12-01',endsOn:'2027-06-30',renewalTargetPct:90,responseTargetHours:24,targets:[{grade:'Nursery',seats:30},{grade:'LKG',seats:20}]}});
  await store.saveSeason(db,{school:S,by:'u:1',input:{id:season.id,label:'2027-28',startsOn:'2026-12-01',endsOn:'2027-06-30',renewalTargetPct:90,responseTargetHours:24,targets:[{grade:'Nursery',seats:32}]}});
  assert.deepEqual((await store.gradeTargets(db,season.id)).map(t=>[t.grade,t.seats_target]),[['Nursery',32]],'a grade no longer listed is removed');

  const a=await store.addEnquiry(db,{school:S,seasonId:season.id,input:family(),source:'staff_recorded',by:'u:1',today,now:at()});
  assert.equal(a.enquiry.stage,'new');assert.equal(a.enquiry.version,1);assert.equal(a.enquiry.next_follow_up_on,today);
  const dup=await store.addEnquiry(db,{school:S,seasonId:season.id,input:family({phone:'+91 9876543210',childFirstName:'Anaya'}),source:'staff_recorded',by:'u:1',today,now:at()});
  assert.equal(dup.duplicate.length,1,'the same phone in the season is shown before a second record');
  const sibling=await store.addEnquiry(db,{school:S,seasonId:season.id,input:family({childFirstName:'Anaya'}),source:'staff_recorded',by:'u:1',today,now:at(),allowDuplicate:true});
  assert.ok(sibling.enquiry.id,'a sibling can be added on purpose');

  const called=await store.updateEnquiry(db,{school:S,id:a.enquiry.id,version:1,change:{stage:'called',nextFollowUpOn:'2026-12-10',note:'Visit on Saturday'},by:'u:1',today,now:at()});
  assert.equal(called.version,2);assert.equal(called.next_follow_up_on,'2026-12-10');assert.ok(called.first_contacted_at);
  await assert.rejects(store.updateEnquiry(db,{school:S,id:a.enquiry.id,version:1,change:{stage:'visited'},by:'u:2',today,now:at()}),/changed by someone else/,'compare-and-set on version');
  await assert.rejects(store.updateEnquiry(db,{school:S,id:a.enquiry.id,version:2,change:{stage:'lost'},by:'u:1',today,now:at()}),/why this family was lost/);
  const lost=await store.updateEnquiry(db,{school:S,id:a.enquiry.id,version:2,change:{stage:'lost',lostReason:'Fees'},by:'u:1',today,now:at()});
  assert.equal(lost.purge_after,'2027-12-08');assert.equal(lost.lost_at_stage,'called');
  await assert.rejects(store.enquiry(db,'Other School',a.enquiry.id),/not found/,'another school cannot read it');

  const h=await store.history(db,S,a.enquiry.id);
  assert.deepEqual(h.map(e=>e.kind),['created','stage','stage']);assert.equal(h[1].note,'Visit on Saturday');
  await assert.rejects(pool.query("update growth_enquiry_events set note='x'"),/append only/,'history is never edited');

  const out=await store.optOut(db,{school:S,id:sibling.enquiry.id,by:'u:1',today,now:at()});
  assert.equal(out.stage,'lost');assert.equal(out.lost_reason,'Asked not to be contacted');
  await assert.rejects(store.addEnquiry(db,{school:S,seasonId:season.id,input:family(),source:'public_form',by:'public-form',today,now:at(),allowDuplicate:true}),/asked the school not to contact/);

  const c=await store.startCampaign(db,{school:S,seasonId:season.id,by:'u:1',input:{playbook:'door_to_door',name:'Green Park weekends',area:'Green Park',startsOn:'2026-12-01',endsOn:'2026-12-31',budgetInr:5000}});
  await store.setTeachers(db,{school:S,id:c.id,teachers:['Asha Verma','Rakesh'],by:'u:1'});
  await store.setTeachers(db,{school:S,id:c.id,teachers:['Asha Verma'],by:'u:1'});
  await store.setStep(db,{school:S,id:c.id,step:1,done:true,by:'u:1'});
  await store.setStep(db,{school:S,id:c.id,step:1,done:true,by:'u:1'});
  await assert.rejects(store.setStep(db,{school:S,id:c.id,step:20,done:true,by:'u:1'}),/not in the playbook/);
  await store.addTally(db,{campaignId:c.id,metric:'homes_visited',delta:12,by:'teacher:Asha Verma'});
  await store.addTally(db,{campaignId:c.id,metric:'homes_visited',delta:-2,by:'teacher:Asha Verma'});
  await assert.rejects(store.addTally(db,{campaignId:c.id,metric:'likes',delta:1,by:'u:1'}),/check the details/);
  const chan=await store.addChannel(db,{school:S,seasonId:season.id,by:'u:1',input:{name:'Green Park poster',kind:'qr',campaignId:c.id}});
  assert.match(chan.form_token,/^[A-Za-z0-9_-]{24}$/);
  assert.equal((await store.channelByToken(db,chan.form_token)).school,S);
  const rotated=await store.rotateChannel(db,{school:S,id:chan.id});
  assert.equal(await store.channelByToken(db,chan.form_token),null,'the old printed link stops working');
  const viaForm=await store.addEnquiry(db,{school:S,seasonId:season.id,input:family({phone:'9123456780',stage:'new',channelId:chan.id,campaignId:c.id}),source:'public_form',by:'public-form',today,now:at()});
  assert.equal(viaForm.enquiry.consent_source,'public_form');
  const teacherProspect=await store.addEnquiry(db,{school:S,seasonId:season.id,input:family({phone:'9000000001',stage:'prospect',interest:'just_looking',campaignId:c.id,invited:true}),source:'teacher_recorded',by:'teacher:Asha Verma',today,now:at()});
  assert.equal(teacherProspect.enquiry.purge_after,'2027-12-08');assert.ok(teacherProspect.enquiry.community_invited_at);

  const d=await store.campaignDetail(db,S,c.id);
  assert.deepEqual(d.teachers,['Asha Verma']);assert.equal(d.checklist.done,1);assert.equal(d.totals.homes_visited,10);
  assert.deepEqual(d.byTeacher,{'Asha Verma':{homes_visited:10}});assert.equal(d.results.enquiries,1,'the prospect is not an enquiry yet');
  await store.archiveChannel(db,{school:S,id:rotated.id,now:at()});
  assert.equal(await store.channelByToken(db,rotated.form_token),null);

  const home=await store.home(db,{school:S,today});
  assert.equal(home.season.id,season.id);assert.equal(home.campaigns[0].teachers,1);assert.equal(home.campaigns[0].totals.homes_visited,10);
  assert.deepEqual(home.calls,[viaForm.enquiry.id],'today’s calls: the open enquiry due today');
  assert.equal(home.enquiries.find(e=>e.id===sibling.enquiry.id).opted_out,true);

  // Retention: the purge removes closed enquiries past their date with their history.
  const n=(await pool.query("select growth_purge_expired('2027-12-09') n")).rows[0].n;
  assert.equal(n,3,'two lost enquiries and the expired prospect');
  assert.equal((await pool.query('select count(*)::int n from growth_enquiry_events where enquiry_id=$1',[a.enquiry.id])).rows[0].n,0);
 }finally{
  await pool.query(readFileSync(new URL('../migrations/proposed/school-growth-360-rollback.sql',import.meta.url),'utf8')).catch(()=>{});
  await pool.end();
 }
});
