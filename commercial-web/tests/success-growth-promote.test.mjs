// School Growth 360° Promote kit (lib/school-success/growth-promote.js): the facts card, the prompts and the requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {KINDS,KIND_IDS,factsSchema,readFacts,emptyFacts,promptFor,missingFacts,openPlaceholders,draftTitle,RULES,promoteRequests} from '../lib/school-success/growth-promote.js';
import {growthRequest} from '../lib/school-success/growth.js';

const S='Sunrise Public School';
const card={...emptyFacts(S),board:'CBSE',classes:'Nursery to Grade 8',address:'12 Park Road',area:'Green Park',city:'Jaipur',admissionsPhone:'0141 400 0000',
 highlights:['Phonics from Nursery','Small classes'],proofPoints:['Green School award 2025 (State Education Department)'],tone:'warm',language:'both'};
const campaign={name:'January open day',playbook:'open_day',area:'Green Park',startsOn:'2027-01-05',endsOn:'2027-01-25'};

test('every kind has a label, a group, an ask and known facts it needs',()=>{
 assert.equal(new Set(KIND_IDS).size,KINDS.length);
 assert.ok(KINDS.length>=17);
 for(const k of KINDS){
  assert.match(k.id,/^[a-z0-9_]{2,40}$/,k.id);assert.ok(k.label&&k.group&&k.ask.length>80,k.id);
  for(const f of k.need)assert.ok(f in factsSchema.shape,k.id+' needs unknown fact '+f);
 }
 for(const id of ['brochure','flyer','poster','hoarding','admissions_open','open_day_invite','social','whatsapp','google_ads','meta_ads','review_request','video_30','video_60','storyboard','voice_over','image_prompts','video_prompts'])assert.ok(KIND_IDS.includes(id),id);
});

test('a prompt carries the facts, the campaign, the classes, the rules and the language',()=>{
 const t=promptFor('flyer',{facts:card,campaign,season:{label:'2027-28'},grades:['Nursery','LKG']});
 assert.match(t,/TASK: Pamphlet/);
 assert.match(t,/School name: Sunrise Public School/);
 assert.match(t,/Admissions phone: 0141 400 0000/);
 assert.match(t,/  - Phonics from Nursery/);
 assert.match(t,/Green School award 2025/);
 assert.match(t,/Campaign: January open day \(Open day \/ demo class\)/);
 assert.match(t,/5 January 2027 to 25 January 2027/);
 assert.match(t,/Classes with admissions open this season: Nursery, LKG/);
 assert.ok(t.includes(RULES));
 assert.match(t,/first in English, then in Hindi/);
 assert.match(t,/TO FILL IN/);
 // One copy can ask for one language only.
 assert.match(promptFor('flyer',{facts:card,lang:'hi'}),/Write in Hindi \(Devanagari/);
 assert.doesNotMatch(promptFor('flyer',{facts:card,lang:'en'}),/Devanagari/);
});

test('empty facts are left out, never filled with made-up values',()=>{
 const t=promptFor('poster',{facts:emptyFacts(S)});
 assert.match(t,/School name: Sunrise Public School/);
 assert.doesNotMatch(t,/Admissions phone:/);
 assert.doesNotMatch(t,/THIS CAMPAIGN/);
 assert.match(t,/write a placeholder in square brackets/);
 assert.match(t,/Never invent numbers, results, ranks/);
 assert.match(t,/\[fees: shared at the admissions desk\]/);
 assert.deepEqual(missingFacts('poster',emptyFacts(S)),['Admissions phone','Address']);
 assert.deepEqual(missingFacts('poster',card),[]);
 assert.ok(missingFacts('brochure',emptyFacts(S)).includes('What makes the school different'));
});

test('a prompt never carries family or student data: only the facts card fields',()=>{
 const sneaky={...card,parentName:'Sunita Sharma',phone:'9876543210',childFirstName:'Aarav'};
 const t=promptFor('whatsapp',{facts:sneaky,campaign:{...campaign,families:[{parentName:'Ravi Kumar'}]}});
 for(const x of ['Sunita','9876543210','Aarav','Ravi'])assert.ok(!t.includes(x),x);
 assert.equal(factsSchema.safeParse(sneaky).success,false);   // the card refuses unknown fields
 assert.equal(readFacts(sneaky,S).parentName,undefined);      // and drops them from older saved cards
});

test('the extra note is trimmed and capped',()=>{
 const t=promptFor('social',{facts:card,note:'  Sports day on 14 Feb. '+'x'.repeat(2000)});
 assert.match(t,/EXTRA NOTE FROM THE SCHOOL\nSports day on 14 Feb\./);
 assert.ok(t.split('EXTRA NOTE FROM THE SCHOOL\n')[1].split('\n')[0].length<=600);
 assert.throws(()=>promptFor('nope',{facts:card}),/Choose what to make/);
});

test('readFacts keeps saved values, fills defaults and survives a broken card',()=>{
 const r=readFacts({board:'ICSE',highlights:['A']},S);
 assert.equal(r.name,S);assert.equal(r.board,'ICSE');assert.equal(r.tone,'warm');assert.equal(r.language,'both');assert.deepEqual(r.facilities,[]);
 assert.equal(readFacts({tone:'shouty'},S).tone,'warm');
 assert.equal(readFacts(null,S).name,S);
});

test('placeholders still open in a pasted reply; picture and QR marks do not count',()=>{
 assert.deepEqual(openPlaceholders('Call [admissions phone] on [date]. [PHOTO: children reading] [QR: enquiry form] [date]'),['[admissions phone]','[date]']);
 assert.deepEqual(openPlaceholders(''),[]);
 assert.equal(draftTitle('poster',campaign),'Poster (A3) · January open day');
 assert.equal(draftTitle('poster',null),'Poster (A3)');
});

test('requests: the four actions parse through the Growth request schema with limits',()=>{
 assert.equal(promoteRequests.length,4);
 assert.equal(growthRequest.parse({action:'promote',school:S}).action,'promote');
 const saved=growthRequest.parse({action:'facts-save',school:S,version:0,facts:card});
 assert.equal(saved.facts.board,'CBSE');
 assert.throws(()=>growthRequest.parse({action:'facts-save',school:S,version:0,facts:{...card,highlights:Array(9).fill('x')}}));
 assert.throws(()=>growthRequest.parse({action:'facts-save',school:S,version:0,facts:{...card,established:'19'}}),/Year looks like/);
 const d=growthRequest.parse({action:'draft-save',school:S,kind:'poster',language:'both',title:'Poster',body:'  Admissions open  '});
 assert.equal(d.body,'Admissions open');
 assert.throws(()=>growthRequest.parse({action:'draft-save',school:S,kind:'tiktok',language:'en',title:'x',body:'y'}));
 assert.throws(()=>growthRequest.parse({action:'draft-save',school:S,kind:'poster',language:'en',title:'x',body:'y'.repeat(20001)}),/20,000/);
 assert.throws(()=>growthRequest.parse({action:'draft-archive',school:S,id:'nope'}));
});
