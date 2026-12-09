// School Growth 360° route and the counsellor fence: who may do what, the per-school add-on switch, the teacher's
// Growth button, and the public form. The store is replaced by a small in-memory fake (the real store is tested on
// PostgreSQL in success-growth-store-pg.test.mjs).
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
function load(file,mocks={}){const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=name=>mocks[name]||normal(name.startsWith('@/')?path.join(root,name.slice(2)):name);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;}
const growth=require(path.join(root,'lib/school-success/growth.js'));
const S='Sunrise Public School',T='Other School',today=growth.istToday();
const SEASON={id:'season-1',school:S,starts_on:'2020-01-01',ends_on:'2099-12-31'};
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');

function harness(actor,extra={}){
 const state={actor,config:new Map(),audit:[],enquiries:[],campaigns:[],team:[],tallies:[],seasons:[SEASON]};
 const cfg={async get(k){const v=state.config.get(k);return v?{value:v.value,revision:v.revision}:null;},
  async list(p){return [...state.config].filter(([k])=>k.startsWith(p)).map(([key,v])=>({key,value:v.value}));},
  async put(k,value,revision){const cur=state.config.get(k);if(revision===null?cur:!cur||cur.revision!==revision)return false;state.config.set(k,{value,revision:Math.random()});return true;}};
 let n=0;
 const store={
  NOT_SET_UP:'503:not set up',seasons:async()=>state.seasons,
  home:async({school})=>({season:SEASON,seasons:state.seasons,targets:[],enquiries:state.enquiries.filter(e=>e.school===school),campaigns:state.campaigns,channels:[],calls:[],funnel:growth.funnel(state.enquiries)}),
  campaigns:async(db,school)=>state.campaigns.filter(c=>c.school===school),
  campaign:async(db,school,id)=>{const c=state.campaigns.find(c=>c.id===id&&c.school===school);if(!c)throw Error('404:This campaign was not found.');return c;},
  teams:async()=>state.team,tallies:async()=>state.tallies,enquiries:async(db,school)=>state.enquiries.filter(e=>e.school===school),
  async addEnquiry(db,{school,seasonId,input,source,by,today,now}){
   const row={...growth.newEnquiry({school,seasonId,input,source,by,today,now}),id:uuid(++n),version:1,created_at:now};
   if(state.enquiries.some(e=>e.phone_key===row.phone_key))return {duplicate:[{id:'x'}]};
   state.enquiries.push(row);return {enquiry:row};},
  addTally:async(db,row)=>{state.tallies.push({...row,campaign_id:row.campaignId,actor:row.by});},
  startCampaign:async(db,{school,input})=>{const c={id:uuid(100+ ++n),school,playbook:input.playbook,starts_on:input.startsOn,ends_on:input.endsOn};state.campaigns.push(c);return c;},
  setTeachers:async(db,{id,teachers})=>{state.team=state.team.filter(t=>t.campaign_id!==id).concat(teachers.map(t=>({campaign_id:id,member:'teacher:'+t})));}
 };
 const route=load('app/api/school-success/growth/route.js',{
  '@/lib/school-success/server':{withRequest:(r,fn)=>fn(),checkOrigin(){},actor:async()=>state.actor,schoolTeachers:async()=>['Asha Verma','Rakesh Verma'],
   database:()=>({prepare:()=>({bind:(...args)=>({run:async()=>{state.audit.push(args);}})})}),
   assertSchool:(a,s)=>{if(!s||a.allowedSchools&&!a.allowedSchools.includes(s))throw Error('403:School is outside your assignment');},
   failure:e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|404|409|503)/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});}},
  '@/lib/school-success/database':{service:()=>({})},
  '@/lib/school-success/teacher-pin':{configStore:()=>cfg},
  '@/lib/school-success/module-schools':{moduleSchools:async()=>[S,T]},
  '@/lib/school-success/growth-store':{...store,...extra},
  '@/lib/school-success/students':{studentsKey:s=>'students:'+s,readStudents:()=>({students:[]})}});
 const call=async body=>{const res=await route.POST(new Request('https://schoolsuccess.in/api/school-success/growth',{method:'POST',body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};};
 return {state,call};
}
const harnessWith=extra=>harness(superAdmin,extra);
const superAdmin={role:'admin',isSuperAdmin:true,email:'s@x.test',name:'Owner',userId:'s1',allowedSchools:null};
const consultant={role:'admin',email:'c@x.test',name:'Consultant',userId:'c1',allowedSchools:[S]};
const principal={role:'admin',leader:true,email:'p@x.test',name:'Principal',userId:'p1',allowedSchools:[S]};
const counsellor={role:'growth',counsellor:true,email:'n@x.test',name:'Neha',userId:'n1',allowedSchools:[S]};
const elsewhere={role:'growth',counsellor:true,email:'o@x.test',name:'Other',userId:'o1',allowedSchools:[T]};
const asha={role:'school-teacher',name:'Asha Verma',school:S},rakesh={role:'school-teacher',name:'Rakesh Verma',school:S};
const family={parentName:'Sunita Sharma',phone:'9876543210',childFirstName:'Aarav',childGrade:'Nursery'};

test('the add-on is off by default; only Super Admin switches it, per school',async()=>{
 const h=harness(principal);
 assert.deepEqual((await h.call({action:'home',school:S})).body,{addon:false,isSuperAdmin:false});
 assert.equal((await h.call({action:'enquiry-add',school:S,...family,consent:true})).status,403,'nothing works while it is off');
 assert.equal((await h.call({action:'addon',school:S,enabled:true})).status,403,'a principal cannot switch it on');
 h.state.actor=counsellor;assert.equal((await h.call({action:'addon',school:S,enabled:true})).status,403);
 h.state.actor=superAdmin;
 const on=await h.call({action:'addon',school:S,enabled:true});assert.equal(on.status,200);assert.equal(h.state.audit.at(-1)[2],'Growth 360° switched on');
 assert.equal((await h.call({action:'addon',school:'Made Up School',enabled:true})).status,400);
 const list=(await h.call({action:'addons'})).body.schools;assert.deepEqual(list.map(s=>[s.school,s.enabled]),[[S,true],[T,false]]);
 h.state.actor=principal;assert.equal((await h.call({action:'home',school:S})).body.addon,true);
 h.state.actor=elsewhere;assert.equal((await h.call({action:'home',school:S})).status,403,'a counsellor of another school');
});

test('counsellors and principals record enquiries; teachers and other schools cannot use staff actions',async()=>{
 const h=harness(superAdmin);await h.call({action:'addon',school:S,enabled:true});
 h.state.actor=counsellor;
 const r=await h.call({action:'enquiry-add',school:S,...family,consent:true});
 assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.enquiry.source,'staff_recorded');assert.equal(r.body.enquiry.createdBy,'u:n1');
 assert.equal(JSON.stringify(h.state.enquiries).includes('n@x.test'),false,'no email is stored');
 assert.ok((await h.call({action:'enquiry-add',school:S,...family,consent:true})).body.duplicate,'the same family twice is flagged');
 assert.equal((await h.call({action:'enquiry-add',school:S,...family})).status,400,'consent first');
 h.state.actor=asha;assert.equal((await h.call({action:'enquiry-add',school:S,...family,consent:true})).status,403);
 h.state.actor=elsewhere;assert.equal((await h.call({action:'enquiry-add',school:S,...family,consent:true})).status,403);
 h.state.actor={...counsellor,counsellor:false};assert.equal((await h.call({action:'home',school:S})).status,403,'role growth without the counsellor flag is refused');
});

test('the Growth button: only teachers on a running door-to-door campaign, only their own families',async()=>{
 const h=harness(superAdmin);await h.call({action:'addon',school:S,enabled:true});
 h.state.actor=principal;
 const start=await h.call({action:'campaign-start',school:S,playbook:'door_to_door',name:'Green Park',startsOn:today,endsOn:today});
 assert.equal(start.status,200,JSON.stringify(start.body));
 assert.equal((await h.call({action:'campaign-team',school:S,id:start.body.id,teachers:['Asha Verma','Someone Else']})).status,400,'only the school’s teachers');
 assert.equal((await h.call({action:'campaign-team',school:S,id:start.body.id,teachers:['Asha Verma']})).status,200);
 h.state.enquiries.push({id:'other',school:S,campaign_id:start.body.id,created_by:'u:p1',parent_name:'Principal’s family',phone_key:'9111111111',stage:'new'});
 h.state.actor=rakesh;assert.deepEqual((await h.call({action:'teacher-home'})).body.campaigns,[],'not on the team: no button');
 assert.equal((await h.call({action:'teacher-record',campaignId:start.body.id,...family,consent:true})).status,403);
 h.state.actor=asha;
 const home=(await h.call({action:'teacher-home'})).body;
 assert.equal(home.campaigns.length,1);assert.deepEqual(home.campaigns[0].families,[]);assert.match(home.consent.en,/12 months/);
 const rec=await h.call({action:'teacher-record',campaignId:start.body.id,...family,interest:'just_looking',invited:true,consent:true});
 assert.equal(rec.status,200,JSON.stringify(rec.body));assert.equal(rec.body.family.stage,'prospect');
 assert.equal(h.state.enquiries.at(-1).created_by,'teacher:Asha Verma');assert.equal(h.state.enquiries.at(-1).consent_source,'teacher_recorded');
 assert.equal(h.state.tallies.at(-1).metric,'community_invites');
 assert.equal((await h.call({action:'teacher-tally',campaignId:start.body.id,metric:'homes_visited',delta:1})).status,200);
 assert.equal((await h.call({action:'teacher-tally',campaignId:start.body.id,metric:'spend_inr',delta:1})).status,400,'only the playbook’s counts');
 const mine=(await h.call({action:'teacher-home'})).body.campaigns[0];
 assert.deepEqual(mine.families.map(f=>f.childFirstName),['Aarav'],'only her own family, never the principal’s');
 assert.equal(mine.families[0].version,undefined);assert.equal(mine.totals.homes_visited,1);
 assert.ok((await h.call({action:'teacher-record',campaignId:start.body.id,...family,consent:true})).body.duplicate);
 // The switch off hides the button at once.
 h.state.actor=superAdmin;await h.call({action:'addon',school:S,enabled:false});
 h.state.actor=asha;assert.deepEqual((await h.call({action:'teacher-home'})).body.campaigns,[]);
});

test('server fence: a counsellor reaches only the Growth routes; existing staff checks also refuse them',async()=>{
 const grant=JSON.stringify({userId:'11111111-1111-4111-8111-111111111111',enabled:true,schools:[S],role:'counsellor',title:'Admissions counsellor'});
 const chain=result=>{const q={select:()=>q,eq:()=>q,like:()=>q,maybeSingle:()=>Promise.resolve(result)};return q;};
 const server=load('lib/school-success/server.js',{
  './database':{service:()=>({auth:{getUser:async()=>({data:{user:{id:'11111111-1111-4111-8111-111111111111',email:'n@x.test',email_confirmed_at:'x',app_metadata:{},user_metadata:{full_name:'Neha'}}},error:null})},
   from:t=>chain(t==='literacy_platform_admins'?{data:null,error:null}:{data:{value:grant},error:null})}),
   checked:async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data;},localDatabase:()=>({})},
  './directory':{loadArchives:async()=>[],isArchived:()=>false},'./teacher-flow':{schoolLinkIdentity:()=>({})},'./r2-evidence':{unseal:async()=>({})},
  './environment':{env:{}},'./teacher-pin':{configStore:()=>({}),readPin:async()=>({}),linkHash:x=>x}});
 const req=p=>new Request('https://schoolsuccess.in'+p,{headers:{Authorization:'Bearer t'}});
 for(const p of ['/api/school-success/portal','/api/school-success/classroom-visits','/api/school-success/school-crm','/api/school-success/growthx','/api/school-success/migration'])
  await assert.rejects(server.withRequest(req(p),()=>server.actor()),/School Growth 360° only/,p);
 const a=await server.withRequest(req('/api/school-success/growth'),()=>server.actor());
 assert.equal(a.role,'growth');assert.equal(a.counsellor,true);assert.equal(a.leader,false);assert.equal(a.isSuperAdmin,false);assert.deepEqual(a.allowedSchools,[S]);assert.equal(a.canAddSchools,false);
 assert.ok(await server.withRequest(req('/api/school-success/growth/form'),()=>server.actor()));
});

test('stage 2: renewals are for leaders and the team, never the counsellor; referral thank-yous follow the rules',async()=>{
 const ren=[{id:uuid(500),school:S,season_id:SEASON.id,student_label:'Diya Verma',class_label:'Grade 1 A',parent_name:null,status:'unknown',manual_flags:[],meeting_on:null,exit_reason:null,note:null,version:1,updated_at:'2026-12-01T00:00:00Z'}];
 const refs=[{id:uuid(600),school:S,season_id:SEASON.id,referrer_name:'Neha Singh',referrer_kind:'current_parent',channel_id:null,thanked_at:null,rewarded_at:null}];
 let h2;
 const extra={renewals:async()=>h2.state.renewals,referrals:async()=>h2.state.referrals,channels:async()=>[],gradeTargets:async()=>[],reviewSnapshots:async()=>h2.state.reviews,stageEvents:async()=>[],expiredCount:async()=>3,
  referral:async(db,school,id)=>{const r=h2.state.referrals.find(x=>x.id===id&&x.school===school);if(!r)throw Error('404:not found');return r;},
  markReferral:async(db,{id,mark})=>{h2.state.marked.push([id,mark]);},
  saveReview:async(db,{input})=>{h2.state.reviews.push({recorded_on:input.recordedOn,review_count:input.reviewCount,rating:input.rating});},
  updateRenewal:async(db,{input})=>({...ren[0],...growth.renewalChange(input),version:input.version+1}),
  addRenewals:async(db,{rows})=>({added:rows.length,skipped:0})};
 h2=harnessWith(extra);
 await h2.call({action:'addon',school:S,enabled:true});
 h2.state.renewals=ren;h2.state.referrals=refs;h2.state.marked=[];h2.state.reviews=[];

 h2.state.actor=principal;
 const list=await h2.call({action:'renewals',school:S});
 assert.equal(list.status,200,JSON.stringify(list.body));assert.equal(list.body.renewals[0].student,'Diya Verma');assert.equal(list.body.summary.byStatus.unknown,1);
 assert.equal((await h2.call({action:'renewal-update',school:S,id:ren[0].id,version:1,status:'leaving'})).status,400,'leaving needs a reason');
 const up=await h2.call({action:'renewal-update',school:S,id:ren[0].id,version:1,status:'leaving',exitReason:'fees'});
 assert.equal(up.status,200);assert.equal(up.body.renewal.exitReason,'fees');
 h2.state.actor=counsellor;
 for(const body of [{action:'renewals',school:S},{action:'renewal-add',school:S,students:[{student:'A',classLabel:'B'}]},{action:'renewal-roster',school:S},{action:'renewal-update',school:S,id:ren[0].id,version:1,status:'confirmed'}])
  assert.equal((await h2.call(body)).status,403,body.action+' is refused for the counsellor');
 const rep=await h2.call({action:'report',school:S,month:today.slice(0,7)});
 assert.equal(rep.status,200,JSON.stringify(rep.body));assert.equal(rep.body.report.renewals,null,'the counsellor’s report has no renewals');assert.equal(rep.body.expired,null,'only Super Admin sees the delete-date count');
 h2.state.actor=superAdmin;assert.equal((await h2.call({action:'report',school:S,month:today.slice(0,7)})).body.expired,3);
 assert.equal((await h2.call({action:'report',school:S,month:'2099-01'})).status,400,'no future month');

 // Thank-yous: thanked after a friend enquires, rewarded only after the friend's child joins.
 h2.state.actor=principal;
 assert.match((await h2.call({action:'referral-mark',school:S,id:refs[0].id,mark:'thanked'})).body.error,/friend they referred has enquired/);
 h2.state.enquiries.push({...growth.newEnquiry({school:S,seasonId:SEASON.id,input:{...family,referralId:refs[0].id},source:'public_form',by:'public-form',today,now:new Date().toISOString()}),id:uuid(700),version:1,created_at:new Date().toISOString()});
 assert.equal((await h2.call({action:'referral-mark',school:S,id:refs[0].id,mark:'thanked'})).status,200);
 assert.match((await h2.call({action:'referral-mark',school:S,id:refs[0].id,mark:'rewarded'})).body.error,/only after a referred child joins/);
 h2.state.enquiries.at(-1).stage='admitted';
 assert.equal((await h2.call({action:'referral-mark',school:S,id:refs[0].id,mark:'rewarded'})).status,200);
 assert.deepEqual(h2.state.marked.map(m=>m[1]),['thanked','rewarded']);
 assert.equal((await h2.call({action:'referral-mark',school:T,id:refs[0].id,mark:'thanked'})).status,403,'another school');

 // Review counts: no future dates; a rating above 5 is refused.
 assert.equal((await h2.call({action:'review-save',school:S,recordedOn:'2099-01-01',reviewCount:5})).status,400);
 assert.equal((await h2.call({action:'review-save',school:S,recordedOn:today,reviewCount:5,rating:6})).status,400);
 assert.equal((await h2.call({action:'review-save',school:S,recordedOn:today,reviewCount:5,rating:4.6})).status,200);
 // Audit rows hold ids only.
 assert.equal(JSON.stringify(h2.state.audit).includes('Neha Singh'),false);
});

test('promote kit: everyone on the school team copies prompts; only leaders and the team change the facts card',async()=>{
 const card={facts:null,version:0},drafts=[];let h;
 const extra={
  schoolFacts:async()=>card.facts?{facts:card.facts,version:card.version,updated_at:'2026-12-09T00:00:00Z'}:null,
  saveFacts:async(db,{facts,version})=>{if(version!==card.version)throw Error('409:Someone else saved the facts card just now.');card.facts=facts;card.version++;return {facts,version:card.version,updated_at:'2026-12-09T00:00:00Z'};},
  promoDrafts:async()=>drafts,
  saveDraft:async(db,{input})=>{const d={id:uuid(900+drafts.length),kind:input.kind,title:input.title,body:input.body,version:1};drafts.push(d);return d;},
  archiveDraft:async()=>{}};
 h=harnessWith(extra);
 h.state.actor=principal;assert.equal((await h.call({action:'promote',school:S})).status,403,'off until the add-on is on');
 h.state.actor=superAdmin;await h.call({action:'addon',school:S,enabled:true});

 h.state.actor=principal;
 const first=await h.call({action:'promote',school:S});
 assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(first.body.storage,true);assert.equal(first.body.canEdit,true);
 assert.equal(first.body.facts.name,S);assert.equal(first.body.version,0);
 const saved=await h.call({action:'facts-save',school:S,version:0,facts:{...first.body.facts,board:'CBSE'}});
 assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal(saved.body.version,1);assert.equal(h.state.audit.at(-1)[2],'Growth 360° facts card saved');
 assert.equal((await h.call({action:'facts-save',school:S,version:0,facts:first.body.facts})).status,409,'a stale card is refused');

 h.state.actor=counsellor;
 const c=await h.call({action:'promote',school:S});
 assert.equal(c.body.canEdit,false);assert.equal(c.body.facts.board,'CBSE');
 assert.equal((await h.call({action:'facts-save',school:S,version:1,facts:c.body.facts})).status,403,'the counsellor does not change the card');
 const d=await h.call({action:'draft-save',school:S,kind:'poster',language:'en',title:'Poster',body:'Admissions open'});
 assert.equal(d.status,200,JSON.stringify(d.body));
 assert.equal((await h.call({action:'draft-save',school:S,kind:'poster',language:'en',title:'Poster',body:'x',campaignId:uuid(1)})).status,404,'a campaign of no school');
 assert.equal((await h.call({action:'draft-archive',school:S,id:d.body.draft.id})).status,200);
 h.state.actor=elsewhere;assert.equal((await h.call({action:'promote',school:S})).status,403,'another school');
 h.state.actor=asha;assert.equal((await h.call({action:'promote',school:S})).status,403,'teachers do not see it');

 // Before the tables exist, prompts still work from an unsaved card.
 const h3=harnessWith({schoolFacts:async()=>{throw Error('503:not set up');},promoDrafts:async()=>[]});
 await h3.call({action:'addon',school:S,enabled:true});
 const ns=await h3.call({action:'promote',school:S});
 assert.equal(ns.status,200);assert.equal(ns.body.storage,false);assert.equal(ns.body.facts.name,S);
});
