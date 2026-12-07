// Classroom visits route: who records, sees, edits and shares visits, and the teacher's Noted.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
function load(file,mocks={}){const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=name=>mocks[name]||normal(name.startsWith('@/')?path.join(root,name.slice(2)):name);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;}
const S='Sunrise Public School',T='Other School';
function harness(actor){
 const state={actor,config:new Map(),audit:[]};
 const store={async get(k){const v=state.config.get(k);return v?{value:JSON.parse(v.value),revision:v.revision}:null;},
  async list(prefix){return [...state.config].filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,value:JSON.parse(v.value)}));},
  async put(k,value,revision){const cur=state.config.get(k);if(revision===null?cur:!cur||cur.revision!==revision)return false;state.config.set(k,{value:JSON.stringify(value),revision:'r'+Math.random().toString(36).slice(2)});return true;}};
 const route=load('app/api/school-success/classroom-visits/route.js',{
  '@/lib/school-success/server':{withRequest:(r,fn)=>fn(),checkOrigin(){},actor:async()=>state.actor,
   database:()=>({prepare:q=>({bind:(...args)=>({run:async()=>{state.audit.push(args);}})})}),
   assertSchool:(a,s)=>{if(!s||a.allowedSchools&&!a.allowedSchools.includes(s))throw Error('403:School is outside your assignment');},
   failure:e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|404|409|503)/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});}},
  '@/lib/school-success/database':{service:()=>({})},
  '@/lib/school-success/teacher-pin':{configStore:()=>store}});
 const call=async body=>{const res=await route.POST(new Request('https://schoolsuccess.in/api/school-success/classroom-visits',{method:'POST',body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};};
 return {state,call};}
const principal={role:'admin',leader:true,email:'p@mobile.schoolsuccess.in',name:'Meera Rao',userId:'p1',allowedSchools:[S],title:'Principal'};
const coordinator={role:'admin',leader:true,email:'k@mobile.schoolsuccess.in',name:'Kavita',userId:'k1',allowedSchools:[S],title:'Coordinator'};
const consultant={role:'admin',email:'c@x.test',name:'Harshit Bhargava',userId:'c1',allowedSchools:[S]};
const elsewhere={role:'admin',email:'o@x.test',name:'Other Consultant',userId:'o1',allowedSchools:[T]};
const superAdmin={role:'admin',isSuperAdmin:true,email:'s@x.test',name:'Owner',userId:'s1',allowedSchools:null};
const asha={role:'school-teacher',name:'Asha Verma',school:S},rakesh={role:'school-teacher',name:'Rakesh Verma',school:S};
const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const content=(x={})=>({teacher:'Asha Verma',date:today,grade:'Grade 2',section:'A',subject:'English',topic:'Naming words',flow:'Rhyme, then picture talk.',highPoints:'Every child spoke.',recommendations:'Use exit tickets.',overall:'A lively lesson.',rubrics:{Pedagogy:'A'},steps:[{text:'Try exit tickets',due:''}],...x});
const range={from:today.slice(0,8)+'01',to:today};

test('the principal records a draft, shares it, and the teacher notes it; colleagues see nothing',async()=>{
 const h=harness(principal);
 const draft=await h.call({action:'save',school:S,content:content(),share:false});
 assert.equal(draft.status,200,JSON.stringify(draft.body));
 const v=draft.body.visit;assert.equal(v.status,'draft');assert.equal(v.observer.role,'Principal');assert.equal(v.mine,true);
 assert.equal(JSON.stringify(draft.body).includes('p1'),false,'the owner never leaves the server');
 assert.equal(h.state.audit.at(-1)[2],'Classroom visit draft saved');
 h.state.actor=asha;assert.deepEqual((await h.call({action:'mine'})).body.visits,[],'drafts stay hidden from the teacher');
 h.state.actor=coordinator;assert.equal((await h.call({action:'list',school:S,...range})).body.visits.length,0,'another leader does not see the draft');
 h.state.actor=consultant;assert.equal((await h.call({action:'list',school:S,...range})).body.visits.length,1,'the team sees drafts at its schools');
 h.state.actor=principal;
 const shared=await h.call({action:'share',school:S,id:v.id,month:v.month,rev:v.rev});
 assert.equal(shared.status,200,JSON.stringify(shared.body));assert.equal(shared.body.visit.status,'shared');
 assert.equal(h.state.audit.at(-1)[2],'Classroom visit shared');
 h.state.actor=coordinator;assert.equal((await h.call({action:'list',school:S,...range})).body.visits.length,1,'everyone at the school sees shared visits');
 h.state.actor=rakesh;assert.deepEqual((await h.call({action:'mine'})).body.visits,[],'a colleague never sees it');
 h.state.actor=asha;
 const mine=(await h.call({action:'mine'})).body.visits;
 assert.equal(mine.length,1);assert.equal(mine[0].rev,undefined);assert.equal(JSON.stringify(mine).includes('mobile.schoolsuccess.in'),false);
 const noted=await h.call({action:'note',id:v.id,month:v.month,version:1});
 assert.equal(noted.status,200);assert.ok(noted.body.notedAt);
 h.state.actor=rakesh;assert.equal((await h.call({action:'note',id:v.id,month:v.month,version:1})).status,404,'only the observed teacher notes it');
 h.state.actor=principal;
 const list=(await h.call({action:'list',school:S,...range})).body.visits;assert.equal(list[0].notedAt,noted.body.notedAt);
 // An edit after sharing keeps the earlier version and asks the teacher to read again.
 const edited=await h.call({action:'save',school:S,id:v.id,month:v.month,rev:list[0].rev,content:content({overall:'A lively lesson. Watch the pace.'})});
 assert.equal(edited.status,200,JSON.stringify(edited.body));assert.equal(edited.body.visit.version,2);assert.match(h.state.audit.at(-1)[2],/edited \(version 2\)/);
 h.state.actor=asha;const again=(await h.call({action:'mine'})).body.visits[0];
 assert.equal(again.notedAt,null);assert.equal(again.notedBefore,true);
 assert.equal((await h.call({action:'note',id:v.id,month:v.month,version:1})).status,409,'Noted is for the version read');
});

test('only the observer (or Super Admin) edits; schools outside the assignment are refused; teachers cannot record',async()=>{
 const h=harness(consultant);
 const made=(await h.call({action:'save',school:S,content:content(),share:true})).body.visit;
 assert.equal(made.status,'shared');assert.equal(made.observer.role,'School Success');
 h.state.actor=principal;
 const list=(await h.call({action:'list',school:S,...range})).body.visits;assert.equal(list[0].canEdit,false);
 const r=await h.call({action:'save',school:S,id:made.id,month:made.month,rev:list[0].rev,content:content({overall:'Changed'})});
 assert.equal(r.status,403);assert.match(r.body.error,/Only the person who recorded/);
 h.state.actor=superAdmin;
 const sa=(await h.call({action:'list',school:S,...range})).body.visits[0];assert.equal(sa.canEdit,true);
 h.state.actor=elsewhere;
 assert.equal((await h.call({action:'list',school:S,...range})).status,403);
 assert.equal((await h.call({action:'save',school:S,content:content(),share:false})).status,403);
 assert.equal((await h.call({action:'list',...range})).body.visits.length,0,'no school chosen: only their own schools');
 h.state.actor=asha;
 assert.equal((await h.call({action:'save',school:S,content:content(),share:true})).status,403);
 assert.equal((await h.call({action:'list',school:S,...range})).status,403);
 h.state.actor=principal;
 const bad=await h.call({action:'save',school:S,content:content({overall:''}),share:true});
 assert.equal(bad.status,400);assert.match(bad.body.error,/overall feedback/);
});
