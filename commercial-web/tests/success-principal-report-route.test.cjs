// Weekly principal report route: who may prepare, publish and read it; numbers are counted on the server.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
function load(file,mocks={}){const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=name=>mocks[name]||normal(name.startsWith('@/')?path.join(root,name.slice(2)):name);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;}
const S='Sunrise Public School';
const rec=(id,date,teacher,subject)=>({id,Type:'Classroom Reflection',Center:S,FullName:teacher,Grade:'Grade 2',Section:'A',Subject:subject,Book:'T'+id,submission_id:'s'+id,lesson_period_id:'p'+id,planned_lesson_on:date,preparation_saved_at:date+'T03:00:00',lesson_stage:'preparation_saved',lesson_reflection:''});
function harness(actor){
 const state={actor,config:new Map(),audit:[],asked:null};
 const store={async get(k){const v=state.config.get(k);return v?{value:JSON.parse(v.value),revision:v.revision}:null;},
  async put(k,value,revision){const cur=state.config.get(k);if(revision===null?cur:!cur||cur.revision!==revision)return false;state.config.set(k,{value:JSON.stringify(value),revision:String(Math.random())});return true;}};
 const route=load('app/api/school-success/principal-report/route.js',{
  '@/lib/school-success/server':{withRequest:(r,fn)=>fn(),checkOrigin(){},actor:async()=>state.actor,schoolTeachers:async()=>['Asha Verma','Meena Joshi'],
   database:()=>({prepare:q=>({bind:(...args)=>({run:async()=>{state.audit.push(args);}})})}),
   assertSchool:(a,s)=>{if(!s||a.allowedSchools&&!a.allowedSchools.includes(s))throw Error('403:School is outside your assignment');},
   failure:e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|409)/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});}},
  '@/lib/school-success/database':{service:()=>({})},
  '@/lib/school-success/teacher-pin':{configStore:()=>store},
  '@/lib/school-success/plan-change-store':{loadPlanChanges:async records=>({records:records||[],cancelled:[]})},
  '@/lib/school-success/live':{publicBase:()=>'https://media.test',
   weekLessonRows:async q=>{state.asked=q;return {records:[rec(101,'2026-11-30','Asha Verma','English'),rec(102,'2026-12-01','Asha Verma','English'),rec(103,'2026-12-02','Asha Verma','Hindi')],reviews:[],notes:[]};}}});
 const call=async body=>{const res=await route.POST(new Request('https://schoolsuccess.in/api/school-success/principal-report',{method:'POST',body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};};
 return {state,call};}
const consultant={role:'admin',email:'c@x.test',name:'Harshit Bhargava',allowedSchools:[S]},superAdmin={role:'admin',email:'s@x.test',name:'Super',isSuperAdmin:true};
const principal={role:'admin',leader:true,email:'p@mobile.schoolsuccess.in',allowedSchools:[S],title:'Principal'};
const words={good:['Grade 2 A English plans end with a check.'],attention:[],support:[{teacher:'Asha Verma',note:'Write reflections.'}],focus:'Reflections after every class.'};

test('the team builds the week from the server’s own read, Monday to Sunday, with every teacher of the school',async()=>{
 const h=harness(consultant),r=await h.call({action:'build',school:S,week:'2026-12-03'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 assert.deepEqual(h.state.asked,{school:S,from:'2026-11-30',to:'2026-12-06'});
 assert.equal(r.body.numbers.totals.lessons,3);assert.deepEqual(r.body.numbers.teachers.map(t=>t.teacher+':'+t.lessons),['Asha Verma:3','Meena Joshi:0']);
 assert.equal(r.body.report,null);
});

test('publish stores the server’s numbers with the team’s words and an audit row; republishing keeps the earlier version',async()=>{
 const h=harness(consultant);
 const first=await h.call({action:'publish',school:S,week:'2026-12-01',words,assist:{fromReply:true,edited:true}});
 assert.equal(first.status,200,JSON.stringify(first.body));
 assert.equal(first.body.report.numbers.totals.lessons,3);assert.equal(first.body.report.by.name,'Harshit Bhargava');
 assert.equal(first.body.report.assist,undefined,'a consultant does not see the internal note');
 assert.equal(h.state.audit.length,1);assert.equal(h.state.audit[0][2],'Principal report published');
 await h.call({action:'publish',school:S,week:'2026-12-01',words:{...words,focus:'Second.'}});
 assert.equal(h.state.audit[1][2],'Principal report republished');
 const stored=[...h.state.config.values()].map(v=>JSON.parse(v.value)).find(v=>v.version);
 assert.equal(stored.version,2);assert.equal(stored.history[0].words.focus,'Reflections after every class.');
 assert.equal(JSON.stringify(stored).includes('c@x.test'),false,'the sign-in address is only in the audit log');
});

test('the principal reads the latest report with no earlier versions; Super Admin also sees the internal note',async()=>{
 const h=harness(consultant);
 await h.call({action:'publish',school:S,week:'2026-12-01',words,assist:{fromReply:true,edited:false}});
 h.state.actor=principal;
 const r=await h.call({action:'read',school:S});
 assert.equal(r.status,200);assert.deepEqual(r.body.weeks,['2026-11-30']);
 assert.equal(r.body.report.words.focus,words.focus);
 for(const k of ['history','assist','versions'])assert.equal(r.body.report[k],undefined,k);
 assert.equal((await h.call({action:'read',school:S,week:'2026-12-10'})).body.report,null);
 h.state.actor=superAdmin;
 const sa=await h.call({action:'read',school:S,week:'2026-12-05'});
 assert.deepEqual(sa.body.report.assist,{fromReply:true,edited:false});assert.equal(sa.body.report.versions,1);
});

test('principals cannot build or publish; other schools, teachers and changed numbers are refused',async()=>{
 const p=harness(principal);
 assert.equal((await p.call({action:'build',school:S,week:'2026-12-01'})).status,403);
 assert.equal((await p.call({action:'publish',school:S,week:'2026-12-01',words})).status,403);
 assert.equal((await harness({...consultant,allowedSchools:['Other School']}).call({action:'read',school:S})).status,403);
 assert.equal((await harness({role:'school-teacher',allowedSchools:[S]}).call({action:'read',school:S})).status,403);
 assert.equal((await harness(consultant).call({action:'publish',school:S,week:'2026-12-01',words,numbers:{totals:{lessons:999}}})).status,400);
 assert.equal((await harness(consultant).call({action:'publish',school:S,week:'2026-12-01',words:{...words,good:[],attention:[]}})).status,400);
});
