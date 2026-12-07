// Academic planner route: who may edit which school, compare-and-set saves, publish, and the teacher's calendar.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
function load(file,mocks={}){const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=name=>mocks[name]||normal(name.startsWith('@/')?path.join(root,name.slice(2)):name);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;}
const S='Sunrise Public School',T='Other School';
const session={start:'2026-04-01',end:'2027-03-31'};
function harness(actor){
 const state={actor,config:new Map(),audit:[]};
 const store={async get(k){const v=state.config.get(k);return v?{value:JSON.parse(v.value),revision:v.revision}:null;},
  async list(prefix){return [...state.config].filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,value:JSON.parse(v.value)}));},
  async put(k,value,revision){const cur=state.config.get(k);if(revision===null?cur:!cur||cur.revision!==revision)return false;state.config.set(k,{value:JSON.stringify(value),revision:'r'+Math.random().toString(36).slice(2)});return true;}};
 const route=load('app/api/school-success/academic-planner/route.js',{
  '@/lib/school-success/server':{withRequest:(r,fn)=>fn(),checkOrigin(){},actor:async()=>state.actor,
   database:()=>({prepare:q=>({bind:(...args)=>({run:async()=>{state.audit.push(args);}})})}),
   assertSchool:(a,s)=>{if(!s||a.allowedSchools&&!a.allowedSchools.includes(s))throw Error('403:School is outside your assignment');},
   failure:e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|404|409)/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});}},
  '@/lib/school-success/database':{service:()=>({})},
  '@/lib/school-success/teacher-pin':{configStore:()=>store}});
 const call=async body=>{const res=await route.POST(new Request('https://schoolsuccess.in/api/school-success/academic-planner',{method:'POST',body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};};
 return {state,call};}
const principal={role:'admin',leader:true,email:'p@mobile.schoolsuccess.in',name:'',allowedSchools:[S],title:'Principal'};
const consultant={role:'admin',email:'c@x.test',name:'Harshit Bhargava',allowedSchools:[S]};
const teacher={role:'school-teacher',name:'Asha Verma',school:S};
const exam={id:'e1',kind:'exam',type:'Periodic test',name:'Periodic Test 1',from:'2026-07-20',to:'2026-07-25',tentative:true,scope:'all',grades:[],note:''};

test('the principal starts a session with suggestions, saves with the revision and publishes; teachers then see it',async()=>{
 const h=harness(principal);
 assert.deepEqual((await h.call({action:'read',school:S})).body,{sessions:[],planner:null,revision:null});
 const made=await h.call({action:'create',school:S,session,suggestions:true});
 assert.equal(made.status,200,JSON.stringify(made.body));
 assert.ok(made.body.planner.draft.items.length>15);assert.equal(made.body.planner.draft.by.name,'Principal');
 assert.deepEqual(made.body.sessions,[session]);assert.equal(typeof made.body.revision,'string');
 assert.equal(h.state.audit[0][2],'Academic planner started');
 const items=[...made.body.planner.draft.items,exam];
 const saved=await h.call({action:'save',school:S,start:session.start,revision:made.body.revision,session,items});
 assert.equal(saved.status,200,JSON.stringify(saved.body));assert.ok(saved.body.planner.pending.includes('Not published yet'));
 h.state.actor=teacher;
 assert.equal((await h.call({action:'calendar'})).body.planner,null,'nothing is shown before publishing');
 h.state.actor=principal;
 const pub=await h.call({action:'publish',school:S,start:session.start,revision:saved.body.revision});
 assert.equal(pub.status,200,JSON.stringify(pub.body));assert.equal(pub.body.planner.published.version,1);
 assert.equal(h.state.audit.at(-1)[2],'Academic planner published');
 h.state.actor=teacher;
 const cal=await h.call({action:'calendar'});
 assert.equal(cal.status,200);assert.ok(cal.body.planner.published.items.some(i=>i.name==='Periodic Test 1'));
 assert.equal(cal.body.planner.draft,undefined);assert.equal(cal.body.revision,undefined);
 assert.equal(JSON.stringify(cal.body).includes('mobile.schoolsuccess.in'),false,'no sign-in address reaches teachers');
});

test('a stale revision is refused and nothing is overwritten; a session cannot be started twice',async()=>{
 const h=harness(consultant);
 const made=await h.call({action:'create',school:S,session,suggestions:false});
 const first=await h.call({action:'save',school:S,start:session.start,revision:made.body.revision,session,items:[exam]});
 assert.equal(first.status,200);assert.equal(first.body.planner.draft.by.name,'Harshit Bhargava');
 const late=await h.call({action:'save',school:S,start:session.start,revision:made.body.revision,session,items:[]});
 assert.equal(late.status,409);assert.match(late.body.error,/Someone else changed this planner/);
 assert.equal((await h.call({action:'read',school:S})).body.planner.draft.items.length,1);
 assert.equal((await h.call({action:'create',school:S,session,suggestions:false})).status,409);
 const again=await h.call({action:'publish',school:S,start:session.start,revision:first.body.revision});
 assert.equal(again.status,200);
 const twice=await h.call({action:'publish',school:S,start:session.start,revision:again.body.revision});
 assert.equal(twice.status,400);assert.match(twice.body.error,/Nothing has changed/);
});

test('editors are limited to their schools; teachers cannot edit and staff cannot use the teacher calendar',async()=>{
 const h=harness(principal);
 assert.equal((await h.call({action:'create',school:T,session,suggestions:false})).status,403);
 assert.equal((await h.call({action:'read',school:T})).status,403);
 h.state.actor=teacher;
 assert.equal((await h.call({action:'read',school:S})).status,403);
 assert.equal((await h.call({action:'create',school:S,session,suggestions:false})).status,403);
 h.state.actor=consultant;
 assert.equal((await h.call({action:'calendar'})).status,403);
 h.state.actor={role:'school-teacher',school:S};
 assert.equal((await h.call({action:'calendar'})).status,403,'a teacher must choose their name and PIN first');
});

test('bad entries get a plain message',async()=>{
 const h=harness(principal),made=await h.call({action:'create',school:S,session,suggestions:false});
 const r=await h.call({action:'save',school:S,start:session.start,revision:made.body.revision,session,items:[{...exam,kind:'holiday',type:'Festival'}]});
 assert.equal(r.status,400);assert.equal(r.body.error,'Only exams can be tentative.');
});

test('publishing writes the school summary; the overview shows only the caller’s schools, and teachers cannot read it',async()=>{
 const h=harness(consultant),made=await h.call({action:'create',school:S,session,suggestions:false});
 const hol={id:'h1',kind:'holiday',type:'Festival',name:'Diwali break',from:'2026-11-09',to:'2026-11-11',tentative:false,scope:'all',grades:[],note:''};
 const saved=await h.call({action:'save',school:S,start:session.start,revision:made.body.revision,session,items:[exam,hol]});
 assert.equal((await h.call({action:'overview'})).body.schools.length,0,'nothing until published');
 await h.call({action:'publish',school:S,start:session.start,revision:saved.body.revision});
 const summary=[...h.state.config].find(([k])=>k.startsWith('academicPlannerSummary:'));
 assert.deepEqual(JSON.parse(summary[1].value).sessions[session.start].holidays,['2026-11-09','2026-11-10','2026-11-11']);
 const o=await h.call({action:'overview'});
 assert.equal(o.status,200);assert.equal(o.body.schools[0].school,S);assert.equal(o.body.schools[0].version,1);assert.equal(o.body.schools[0].holidays,3);
 h.state.config.set('academicPlannerSummary:'+JSON.stringify([T]),{value:JSON.stringify({school:T,sessions:{}}),revision:'x'});
 assert.deepEqual((await h.call({action:'overview'})).body.schools.map(r=>r.school),[S],'another school’s planner stays hidden');
 h.state.actor={role:'admin',email:'s@x.test',name:'Super',isSuperAdmin:true};
 assert.deepEqual((await h.call({action:'overview'})).body.schools.map(r=>r.school),[T,S].sort(),'Super Admin sees every school');
 h.state.actor=teacher;assert.equal((await h.call({action:'overview'})).status,403);
});
