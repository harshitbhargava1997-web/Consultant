// Teacher sign-in with mobile number + PIN. The route, PIN store (scrypt, lockout, versions), session sealing and the
// rules are real; the settings table is in memory and the school link lookup is a stub. No real data.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
function load(file,mocks){
 const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=n=>mocks[n]||normal(n.startsWith('@/')?path.join(root,n.slice(2)):n);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;
}
const S='Sunrise Public School',G='Green Valley School',SECRET='x'.repeat(48);
// success_config in memory: {key → {value, revision}}, with the query shapes configStore uses.
function table(){
 const rows=new Map();let n=0;
 const from=()=>{const f={};let op='select',row=null;const q={
  select(){return q;},eq(k,v){f[k]=v;return q;},like(k,v){f.like=v.replace('%','');return q;},limit(){return q;},
  upsert(r,o){op='insert';row=r;return q;},update(r){op='update';row=r;return q;},
  async maybeSingle(){const r=rows.get(f.key);return {data:r?{key:f.key,value:r.value,revision:r.revision}:null,error:null};},
  then(res,rej){let data;
   if(op==='insert'){if(rows.has(row.key))data=[];else{rows.set(row.key,{value:row.value,revision:row.revision});data=[{key:row.key}];}}
   else if(op==='update'){const r=rows.get(f.key);if(r&&r.revision===f.revision){rows.set(f.key,{value:row.value,revision:row.revision});data=[{key:f.key}];}else data=[];}
   else data=[...rows.entries()].filter(([k])=>!f.like||k.startsWith(f.like)).map(([key,r])=>({key,value:r.value}));
   return Promise.resolve({data,error:null}).then(res,rej);}};return q;};
 return {rows,from,set:(k,v)=>rows.set(k,{value:typeof v==='string'?v:JSON.stringify(v),revision:'r'+(++n)})};
}
function harness(){
 const t=table(),archived=new Set(),links=new Map();
 const failure=e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|409|429|503):/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});};
 const server={withRequest:(req,fn)=>fn(),checkOrigin(){},failure,
  schoolLink:async access=>{const l=links.get(access);if(!l)throw Error('403:Invalid school link');if(archived.has(l.school))throw Error('403:This school is archived');return {...l,teachers:l.teachers.filter(x=>!archived.has(l.school+'|'+x))};}};
 const route=load('app/api/school-success/teacher-mobile/route.js',{'@/lib/school-success/server':server,'@/lib/school-success/database':{service:()=>({from:t.from})},'@/lib/school-success/environment':{env:{SUPABASE_GATEWAY_TOKEN:SECRET}}});
 const call=async body=>{const res=await route.POST(new Request('http://app.test/x',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};};
 const school=(name,access,teachers,mobiles)=>{links.set(access,{school:name,scope:'school-success',teachers});t.set('schoolLinkToken:'+name,access);
  t.set('teacherContacts:'+JSON.stringify([name]),{teachers:Object.fromEntries(Object.entries(mobiles).map(([k,m])=>[k,{mobile:m}]))});};
 return {t,archived,links,call,school};
}
const A1='11111111-1111-4111-8111-111111111111',A2='22222222-2222-4222-8222-222222222222';
async function ownPin(h,school,teacher,pin){
 const pins=await import('../lib/school-success/teacher-pin.js');
 const store=pins.configStore({from:h.t.from});
 const {record}=await pins.readPin(store,school,teacher);
 await pins.setPin({store,school,teacher,pin,version:record?.version||0,by:'teacher'});
}

test('rules: matching mobiles across schools; one mobile per teacher in a school',async()=>{
 const {teachersWithMobile,mobileTakenBy}=await import('../lib/school-success/teacher-mobile.js');
 const rows=[{key:'teacherContacts:["B School"]',value:{teachers:{'Asha':{mobile:'9876543210'}}}},{key:'teacherContacts:["A School"]',value:{teachers:{'Asha V':{mobile:'9876543210'},'Ravi':{mobile:'9812345678'}}}},{key:'other',value:{}}];
 assert.deepEqual(teachersWithMobile(rows,'9876543210'),[{school:'A School',teacher:'Asha V'},{school:'B School',teacher:'Asha'}]);
 assert.deepEqual(teachersWithMobile(rows,'12345'),[]);
 assert.equal(mobileTakenBy(rows[1].value,'Meena','9812345678'),'Ravi');
 assert.equal(mobileTakenBy(rows[1].value,'Ravi','9812345678'),'','their own number');
 assert.equal(mobileTakenBy(rows[1].value,'Meena',''),'');
});

test('mobile + own PIN opens the school link session; every failure gives the same answer',async()=>{
 const h=harness();h.school(S,A1,['Asha Verma','Ravi Kumar'],{'Asha Verma':'9876543210','Ravi Kumar':'9812345678'});
 await ownPin(h,S,'Asha Verma','482915');
 const ok=await h.call({action:'login',mobile:'98765 43210',pin:'482915'});
 assert.equal(ok.status,200,JSON.stringify(ok.body));
 assert.equal(ok.body.schools.length,1);
 const [s]=ok.body.schools;assert.deepEqual([s.school,s.teacher,s.access],[S,'Asha Verma',A1]);
 // The session is the school link's own and verifies with the link's check.
 const {unseal}=await import('../lib/school-success/r2-evidence.js'),{linkHash}=await import('../lib/school-success/teacher-pin.js');
 const sealed=await unseal(s.session,SECRET);
 assert.deepEqual([sealed.kind,sealed.link,sealed.school,sealed.teacher,sealed.version],['teacher-session',linkHash(A1),S,'Asha Verma',1]);
 const wrongPin=await h.call({action:'login',mobile:'9876543210',pin:'111222'});
 const unknown=await h.call({action:'login',mobile:'9000000001',pin:'482915'});
 const startingPin=await h.call({action:'login',mobile:'9812345678',pin:'123456'}); // Ravi has no own PIN yet
 for(const r of [wrongPin,unknown,startingPin]){assert.equal(r.status,401);assert.equal(r.body.error,wrongPin.body.error);}
 assert.match(wrongPin.body.error,/Mobile number or PIN is not right/);
 assert.equal((await h.call({action:'login',mobile:'9876543210',pin:'12'})).status,400);
});

test('wrong PINs lock the teacher like the school link; archived teachers and schools are refused',async()=>{
 const h=harness();h.school(S,A1,['Asha Verma'],{'Asha Verma':'9876543210'});
 await ownPin(h,S,'Asha Verma','482915');
 for(let i=0;i<5;i++)assert.equal((await h.call({action:'login',mobile:'9876543210',pin:'111222'})).status,401);
 const locked=await h.call({action:'login',mobile:'9876543210',pin:'482915'});
 assert.equal(locked.status,401,'locked: the same answer, no hint that the number exists');
 const pinKey=(await import('../lib/school-success/teacher-pin.js')).pinKey(S,'Asha Verma');
 assert.ok(JSON.parse(h.t.rows.get(pinKey).value).lockedUntil,'the lock is the link’s own lock');
 const h2=harness();h2.school(S,A1,['Asha Verma'],{'Asha Verma':'9876543210'});await ownPin(h2,S,'Asha Verma','482915');
 h2.archived.add(S+'|Asha Verma');assert.equal((await h2.call({action:'login',mobile:'9876543210',pin:'482915'})).status,401);
 h2.archived.delete(S+'|Asha Verma');h2.archived.add(S);assert.equal((await h2.call({action:'login',mobile:'9876543210',pin:'482915'})).status,401);
 h2.archived.delete(S);assert.equal((await h2.call({action:'login',mobile:'9876543210',pin:'482915'})).status,200);
 // No school link shared yet: refused.
 h2.t.rows.delete('schoolLinkToken:'+S);assert.equal((await h2.call({action:'login',mobile:'9876543210',pin:'482915'})).status,401);
});

test('a teacher in two schools chooses the school; only schools where the PIN matches are offered',async()=>{
 const h=harness();
 h.school(S,A1,['Asha Verma'],{'Asha Verma':'9876543210'});h.school(G,A2,['Asha V.'],{'Asha V.':'9876543210'});
 await ownPin(h,S,'Asha Verma','482915');await ownPin(h,G,'Asha V.','482915');
 const both=await h.call({action:'login',mobile:'9876543210',pin:'482915'});
 assert.deepEqual(both.body.schools.map(s=>[s.school,s.teacher,s.access]),[[G,'Asha V.',A2],[S,'Asha Verma',A1]]);
 await ownPin(h,G,'Asha V.','739104');
 const one=await h.call({action:'login',mobile:'9876543210',pin:'482915'});
 assert.deepEqual(one.body.schools.map(s=>s.school),[S]);
});

test('the route logs nothing and People refuses a second teacher with the same mobile',()=>{
 const route=fs.readFileSync(path.join(root,'app/api/school-success/teacher-mobile/route.js'),'utf8');
 assert.doesNotMatch(route,/console\.|portal_audit/);
 const people=fs.readFileSync(path.join(root,'app/api/school-success/people/route.js'),'utf8');
 assert.equal((people.match(/mobileTakenBy\(/g)||[]).length,2,'checked on add and on saving a mobile');
 const signIn=fs.readFileSync(path.join(root,'app/school-success/ui/success-sign-in.jsx'),'utf8');
 assert.match(signIn,/School leaders and School Success team/);assert.match(signIn,/setWho\('teacher'\)/);assert.match(signIn,/saveTeacherSession\(c\.teacher,c\.session,c\.access\)/);
});
