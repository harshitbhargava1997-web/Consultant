// Plan changes route: only the signed-in teacher, through her own lesson's resume token; the server decides what is allowed.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
function load(file,mocks={}){const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=name=>mocks[name]||normal(name.startsWith('@/')?path.join(root,name.slice(2)):name);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;}
const S='Sunrise Public School',T='Asha Verma',EMAIL='link-asha',LESSON='22222222-2222-4222-8222-222222222222';
const TEXT='Period number\n1\n\nWhy — learning objective\nRead A words\n\nTeacher activity — how\nShow the chart';
const istToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const shift=n=>new Date(Date.parse(istToday()+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
async function harness({actor={role:'school-teacher',school:S,name:T,email:EMAIL},grant={kind:'lesson-resume',id:LESSON,school:S,teacher:T,email:EMAIL},planned=shift(1),stage='preparation_saved',reviewed=false}={}){
 const {applyPlanChange}=await import('../lib/school-success/plan-changes.js');
 const state={stored:{},audits:[],asked:null};
 const row={id:501,submission_id:LESSON,Center:S,FullName:T,Uploaded_By:EMAIL,lesson_period_id:'per-1',planned_lesson_on:planned,lesson_stage:stage,Book:'Letter A',lesson_reflection:TEXT};
 const route=load('app/api/school-success/plan-changes/route.js',{
  '@/lib/school-success/server':{withRequest:(r,fn)=>fn(),checkOrigin(){},actor:async()=>actor,database:()=>({}),
   failure:e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|409|503)/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});}},
  '@/lib/school-success/environment':{env:{}},
  '@/lib/school-success/r2-evidence':{loadR2Config:async()=>({SUPABASE_GATEWAY_TOKEN:'k'}),unseal:async tok=>{if(tok!=='good')throw Error('403:Invalid link');return grant;}},
  '@/lib/school-success/live':{teacherLessonRows:async q=>{state.asked=q;return {rows:[row],reviewed:new Set(reviewed?['501']:[])};}},
  '@/lib/school-success/plan-change-store':{readPlanChanges:async ids=>Object.fromEntries(ids.map(String).filter(id=>state.stored[id]).map(id=>[id,state.stored[id]])),
   changePlan:async(db,by,id,input,ctx)=>{state.ctx=ctx;const {record,audit}=applyPlanChange(state.stored[id],input,{...ctx,at:'2026-12-04T05:00:00.000Z'});if(audit){state.stored[id]=record;state.audits.push({by,audit});}return record;}}});
 const call=async body=>{const res=await route.POST(new Request('https://schoolsuccess.in/api/school-success/plan-changes',{method:'POST',body:JSON.stringify({resume:'good',periodId:'per-1',...body})}));return {status:res.status,body:await res.json()};};
 return {state,call};
}

test('the teacher edits her own plan before the lesson day; reviewers will see the edit, the record is not touched',async()=>{
 const h=await harness();
 const r=await h.call({action:'edit',topic:'Letter A words',sections:{teacher:'Use flash cards'}});
 assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.permissions.canEdit,true);
 assert.deepEqual(h.state.asked,{id:LESSON,school:S,teacher:T,actorEmail:EMAIL},'the lesson is read for the token’s school, teacher and account');
 assert.equal(h.state.stored['501'].edits[0].topic,'Letter A words');assert.deepEqual(h.state.audits,[{by:EMAIL,audit:'plan-edited'}]);
 // The next edit starts from the edited text.
 await h.call({action:'edit',topic:'Letter A words',sections:{objective:'Read and write A words'}});
 assert.equal(h.state.ctx.topic,'Letter A words');assert.match(h.state.stored['501'].edits[1].reflection,/Use flash cards/);
});

test('after the lesson day editing is blocked but a note and a cancel still work; after review only a note',async()=>{
 const late=await harness({planned:shift(-1)});
 const e=await late.call({action:'edit',topic:'X',sections:{}});assert.equal(e.status,400);assert.match(e.body.error,/lesson day has passed/);
 assert.equal((await late.call({action:'note',text:'Class moved to Friday',id:'n1'})).status,200);
 const c=await late.call({action:'cancel',reason:'not-held'});assert.equal(c.status,200);assert.equal(c.body.permissions.cancelled,true);
 const done=await harness({reviewed:true});
 assert.match((await done.call({action:'cancel',reason:'twice'})).body.error,/can no longer be cancelled/);
 assert.equal((await done.call({action:'note',text:'Used the fruit chart',id:'n2'})).status,200);
 const ev=await harness({stage:'evidence_submitted'});
 assert.match((await ev.call({action:'edit',topic:'X',sections:{}})).body.error,/used for evidence/);
});

test('staff, other teachers, bad tokens and unknown periods are refused',async()=>{
 assert.equal((await (await harness({actor:{role:'admin',email:'c@x.test',allowedSchools:[S]}})).call({action:'note',text:'x'})).status,403);
 assert.equal((await (await harness({actor:{role:'school-teacher',school:S,name:'Other Teacher',email:EMAIL}})).call({action:'note',text:'x'})).status,403);
 const h=await harness();
 const bad=await h.call({resume:'bad',action:'note',text:'x'});assert.equal(bad.status,403);
 const gone=await h.call({periodId:'per-9',action:'note',text:'x'});assert.equal(gone.status,400);assert.match(gone.body.error,/no longer in the lesson/);
 assert.deepEqual(h.state.audits,[]);
});
