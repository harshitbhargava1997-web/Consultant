// Promote kit store (facts card and drafts) against the proposed SQL on a throwaway local PostgreSQL. Skipped unless
// GROWTH_PG_URL is set and `pg` can be found; run with the other Growth pg tests using --test-concurrency=1. Never
// point GROWTH_PG_URL at Supabase, staging or production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pg=null;try{if(process.env.GROWTH_PG_URL)pg=require('pg');}catch{}
const skip=!pg&&'set GROWTH_PG_URL and make the pg package available';
const url=process.env.GROWTH_PG_URL||'';
if(pg&&/supabase|amazonaws|pooler/i.test(url))throw Error('GROWTH_PG_URL must be a throwaway local database');
const S='Sunrise Public School',T='Other School';
const sql=f=>readFileSync(new URL('../migrations/proposed/'+f,import.meta.url),'utf8');

test('promote store: facts card compare-and-set, drafts per school, archive, not-set-up message',{skip},async()=>{
 const pool=new pg.Pool({connectionString:url,max:2});
 const store=await import('../lib/school-success/growth-store.js');
 const {readFacts}=await import('../lib/school-success/growth-promote.js');
 const db=require('./helpers/pg-supabase.cjs').adapter(pool);
 try{
  await pool.query(`do $$ begin
   if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
   if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
   if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if; end $$;`);
  await pool.query(sql('school-growth-360-promote-rollback.sql')).catch(()=>{});
  await pool.query(sql('school-growth-360-rollback.sql')).catch(()=>{});
  await pool.query(sql('school-growth-360.sql'));
  await assert.rejects(store.schoolFacts(db,S),e=>e.message===store.NOT_SET_UP,'before the proposal runs');
  await pool.query(sql('school-growth-360-promote.sql'));

  assert.equal(await store.schoolFacts(db,S),null);
  const card=readFacts({board:'CBSE'},S);
  const v1=await store.saveFacts(db,{school:S,facts:card,version:0,by:'u:1'});
  assert.equal(v1.version,1);assert.equal(v1.facts.board,'CBSE');
  await assert.rejects(store.saveFacts(db,{school:S,facts:card,version:0,by:'u:2'}),/409/,'a second first save');
  const v2=await store.saveFacts(db,{school:S,facts:{...card,board:'ICSE'},version:1,by:'u:1'});
  assert.equal(v2.version,2);
  await assert.rejects(store.saveFacts(db,{school:S,facts:card,version:1,by:'u:2'}),/409/,'a stale save');
  assert.equal((await store.schoolFacts(db,S)).facts.board,'ICSE');
  assert.equal(await store.schoolFacts(db,T),null,'another school has its own card');

  const d=await store.saveDraft(db,{school:S,by:'u:1',input:{kind:'poster',language:'both',title:'Poster',body:'Admissions open'}});
  assert.equal(d.version,1);
  const d2=await store.saveDraft(db,{school:S,by:'u:2',input:{id:d.id,version:1,kind:'poster',language:'both',title:'Poster v2',body:'Admissions open now'}});
  assert.equal(d2.version,2);assert.equal(d2.title,'Poster v2');
  await assert.rejects(store.saveDraft(db,{school:S,by:'u:2',input:{id:d.id,version:1,kind:'poster',language:'both',title:'x',body:'y'}}),/409/);
  await assert.rejects(store.saveDraft(db,{school:T,by:'u:2',input:{id:d.id,version:2,kind:'poster',language:'both',title:'x',body:'y'}}),/409/,'another school cannot edit it');
  await assert.rejects(store.saveDraft(db,{school:S,by:'u:1',input:{kind:'Poster!',language:'en',title:'x',body:'y'}}),/check the details/,'kind check');
  assert.equal((await store.promoDrafts(db,S)).length,1);assert.equal((await store.promoDrafts(db,T)).length,0);
  await assert.rejects(store.archiveDraft(db,{school:T,id:d.id}),/404/);
  await store.archiveDraft(db,{school:S,id:d.id});
  assert.equal((await store.promoDrafts(db,S)).length,0);
  assert.equal((await pool.query('select count(*)::int n from growth_promo_drafts')).rows[0].n,1,'archived, not deleted');
  await assert.rejects(store.archiveDraft(db,{school:S,id:d.id}),/404/,'twice');

  // Server only: no grants to anon or authenticated.
  const g=await pool.query(`select grantee from information_schema.role_table_grants where table_name in ('growth_school_facts','growth_promo_drafts') and grantee in ('anon','authenticated')`);
  assert.equal(g.rowCount,0);
 }finally{
  await pool.query(sql('school-growth-360-promote-rollback.sql')).catch(()=>{});
  await pool.query(sql('school-growth-360-rollback.sql')).catch(()=>{});
  await pool.end();
 }
});
