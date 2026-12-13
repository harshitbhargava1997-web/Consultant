// School Growth 360° playbook content (lib/school-success/growth-playbooks.js): ids, steps, messages and helpers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PLAYBOOK_IDS,METRICS,PLAYBOOKS,playbook,placeholders,fillMessage,checklist,growthButtonShown} from '../lib/school-success/growth-playbooks.js';

test('the eleven playbooks the owner confirmed and the parent routine form, in order, each complete',()=>{
 assert.equal(PLAYBOOKS.length,12);
 assert.deepEqual(PLAYBOOKS.map(p=>p.id),PLAYBOOK_IDS);
 for(const p of PLAYBOOKS){
  for(const k of ['name','summary','bestFor','when','team'])assert.ok(typeof p[k]==='string'&&p[k].trim().length>3,p.id+' '+k);
  assert.ok(p.steps.length>=5&&p.steps.length<=30,p.id+' steps');
  assert.ok(p.steps.every(st=>st.title.trim()&&st.detail.trim()),p.id+' step text');
  assert.ok(p.messages.length>=1,p.id+' messages');
  assert.ok(p.rules.length>=3,p.id+' rules');
  assert.equal(typeof p.growthButton,'boolean');
 }
});

test('counts are the proposal’s tally metrics, without repeats',()=>{
 for(const p of PLAYBOOKS){
  assert.ok(p.metrics.length>=1,p.id);
  assert.equal(new Set(p.metrics).size,p.metrics.length,p.id);
  for(const k of p.metrics)assert.ok(Object.hasOwn(METRICS,k),p.id+': '+k);
 }
});

test('every message has English and Hindi with the same placeholders, and unique ids within its playbook',()=>{
 for(const p of PLAYBOOKS){
  assert.equal(new Set(p.messages.map(m=>m.id)).size,p.messages.length,p.id);
  for(const m of p.messages){
   assert.match(m.hi,/[ऀ-ॿ]/,p.id+'/'+m.id+' Hindi is in Devanagari');
   assert.deepEqual(placeholders(m.hi).sort(),placeholders(m.en).sort(),p.id+'/'+m.id);
   assert.doesNotMatch(m.en+m.hi,/\[[^\]]*\]/,'school facts use {key}, not [brackets]');
  }
 }
});

test('no provider or AI names, and no offers that the rules forbid',()=>{
 const all=JSON.stringify(PLAYBOOKS);
 assert.doesNotMatch(all,/\b(OneLern|OpenAI|ChatGPT|Claude|Gemini)\b/i);
 for(const p of PLAYBOOKS)for(const m of p.messages)assert.doesNotMatch(m.en,/discount|guarantee|free seat|best school/i,p.id+'/'+m.id);
});

test('fillMessage fills what it is given and lists what is still missing',()=>{
 const m=playbook('door_to_door').messages.find(x=>x.id==='invite');
 const r=fillMessage(m,'en',{parent:'Asha',school:'Green Valley School',link:'  '});
 assert.match(r.text,/^Hello Asha, /);assert.match(r.text,/Green Valley School’s WhatsApp group/);
 assert.deepEqual(r.missing,['link'],'a blank value counts as missing');
 const hi=fillMessage(m,'hi',{parent:'आशा',school:'ग्रीन वैली स्कूल',link:'https://chat.example/x'});
 assert.deepEqual(hi.missing,[]);assert.match(hi.text,/^नमस्ते आशा जी/);
 assert.equal(fillMessage(m,'en',{parent:'{school}'}).text.startsWith('Hello {school},'),true,'values are not filled twice');
});

test('checklist counts only real step numbers',()=>{
 const c=checklist('referral_drive',[1,3,3,0,99,2.5]);
 assert.equal(c.total,7);assert.equal(c.done,2);
 assert.deepEqual(c.steps.filter(s=>s.done).map(s=>s.no),[1,3]);
 assert.equal(checklist('cold_calling'),null);
});

test('the Growth button shows only for field playbooks, while the campaign runs and is not archived',()=>{
 const c={playbook:'door_to_door',starts_on:'2027-01-09',ends_on:'2027-02-14',archived_at:null};
 assert.equal(growthButtonShown(c,'2027-01-08'),false);
 assert.equal(growthButtonShown(c,'2027-01-09'),true);
 assert.equal(growthButtonShown(c,'2027-02-14'),true);
 assert.equal(growthButtonShown(c,'2027-02-15'),false);
 assert.equal(growthButtonShown({...c,archived_at:'2027-01-20T00:00:00Z'},'2027-01-20'),false);
 assert.equal(growthButtonShown({...c,playbook:'online_ads'},'2027-01-20'),false);
 assert.equal(growthButtonShown({...c,playbook:'unknown'},'2027-01-20'),false);
 assert.equal(growthButtonShown(null,'2027-01-20'),false);
 assert.deepEqual(PLAYBOOKS.filter(p=>p.growthButton).map(p=>p.id),['door_to_door','open_day','public_speaking','society_stall']);
});

test('ids and counts match the storage proposal (migrations/proposed/school-growth-360.sql)',()=>{
 const sql=readFileSync(new URL('../migrations/proposed/school-growth-360.sql',import.meta.url),'utf8');
 const list=re=>[...sql.match(re)[1].matchAll(/'([a-z_]+)'/g)].map(x=>x[1]);
 const added=readFileSync(new URL('../migrations/proposed/school-growth-360-parent-routine.sql',import.meta.url),'utf8');
 assert.deepEqual([...list(/playbook text not null check \(playbook in \(([^)]*)\)/s),'parent_routine'],PLAYBOOK_IDS);
 const widened=[...added.match(/check \(playbook in \(([^)]*)\)\)/s)[1].matchAll(/'([a-z_]+)'/g)].map(x=>x[1]);
 assert.deepEqual(widened,PLAYBOOK_IDS,'the parent routine migration lists every playbook');
 assert.deepEqual(list(/metric text not null check \(metric in \(([^)]*)\)/s).sort(),Object.keys(METRICS).sort());
});
