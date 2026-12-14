// People › Principals and coordinators (step 6c). The People and School leaders routes, the rules, grant schema and
// phone normalisation are real; the sign-in service and settings store are in memory. No real accounts are created.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {transformSync}=require('next/dist/build/swc'),root=path.resolve(__dirname,'..');
const S='Sunrise Public School',G='Green Valley School';
function load(file,mocks){
 const filename=path.join(root,file),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const normal=mod.require.bind(mod);mod.require=n=>mocks[n]||normal(n.startsWith('@/')?path.join(root,n.slice(2)):n);
 mod._compile(transformSync(fs.readFileSync(filename,'utf8'),{filename,jsc:{parser:{syntax:'ecmascript'}},module:{type:'commonjs'}}).code,filename);return mod.exports;
}
const ids={super:'00000000-0000-4000-8000-000000000001'};
function harness(){
 const users=new Map(),config=new Map(),audit=[],state={actor:{role:'admin',isSuperAdmin:true,email:'super@example.test',userId:ids.super,allowedSchools:null}};
 let n=0;const uid=()=>'aaaaaaaa-bbbb-4ccc-8ddd-'+String(++n).padStart(12,'0');
 const auth={admin:{
  listUsers:async()=>({data:{users:[...users.values()]},error:null}),
  getUserById:async id=>({data:{user:users.get(id)||null},error:null}),
  createUser:async u=>{const user={id:uid(),phone:u.phone.replace('+',''),email:u.email,user_metadata:u.user_metadata,app_metadata:u.app_metadata,password:u.password};users.set(user.id,user);return {data:{user},error:null};},
  updateUserById:async(id,patch)=>{const u=users.get(id);Object.assign(u,{app_metadata:patch.app_metadata||u.app_metadata,user_metadata:patch.user_metadata||u.user_metadata,...(patch.password?{password:patch.password}:{}),...(patch.email?{email:patch.email}:{})});return {data:{user:u},error:null};},
  deleteUser:async id=>{users.delete(id);return {error:null};}}};
 const from=table=>{const f={};const q={select(){return q;},eq(k,v){f[k]=v;return q;},like(k,v){f.like=v.replace('%','');return q;},
  async maybeSingle(){if(table==='success_config'&&config.has(f.key))return {data:{key:f.key,value:config.get(f.key)},error:null};return {data:null,error:null};},
  then(res,rej){const rows=table==='success_config'?[...config.entries()].filter(([k])=>!f.like||k.startsWith(f.like)).map(([key,value])=>({key,value})):[];return Promise.resolve({data:rows,error:null}).then(res,rej);}};return q;};
 const db={batch:async stmts=>{for(const s of stmts)s.run();},prepare:sql=>({bind:(...args)=>({run:()=>{if(sql.includes('portal_config'))config.set(args[0],args[1]);else audit.push({actor:args[1],action:args[2],record:args[3]});}})})};
 const failure=e=>{const m=String(e.message||e),status=Number(m.match(/^(401|403|404|409|429|503):/)?.[1]||400);return Response.json({error:m.replace(/^\d+:/,'')},{status});};
 const assertSchool=(a,s)=>{if(!s||a.allowedSchools&&!a.allowedSchools.includes(s))throw Error('403:School is outside your assignment');};
 const server={withRequest:(req,fn)=>fn(),actor:async()=>state.actor,database:()=>db,checkOrigin(){},failure,assertSchool,schoolTeachers:async()=>[]};
 const database={service:()=>({auth,from}),checked:async q=>(await q).data};
 const people=load('app/api/school-success/people/route.js',{'@/lib/school-success/server':server,'@/lib/school-success/database':database,
  '@/lib/school-success/directory':{loadArchives:async()=>[],directoryChanges:()=>[],isArchived:()=>false},
  '@/lib/school-success/teacher-pin':{readPin:async()=>({}),pinStatus:()=>'default',resetPin:async()=>{},configStore:()=>({get:async()=>null,put:async()=>true})},
  '@/lib/school-success/features':{isOn:async()=>false},'@/lib/school-success/people-store':{changeStudents:async()=>({})},
  '@/lib/school-success/growth':{actorKey:()=>'k'},'@/lib/school-success/parent-connect-store':{}});
 const admin=load('app/api/school-success/school-leaders/route.js',{'@/lib/school-success/server':server,'@/lib/school-success/database':database,'@/lib/school-success/module-schools':{moduleSchools:async()=>[S,G]}});
 const post=route=>async body=>{const res=await route.POST(new Request('http://app.test/x',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));return {status:res.status,body:await res.json()};};
 const grant=id=>JSON.parse(config.get('moduleAccess:'+id)||'null');
 const as=(userId,title,schools=[S])=>{state.actor={role:'admin',leader:true,title,userId,email:'x@example.test',isSuperAdmin:false,allowedSchools:schools};};
 return {users,config,audit,state,people:post(people),admin:post(admin),grant,as,byName:name=>[...users.values()].find(u=>u.user_metadata.full_name===name)};
}
let mobile=9800000000;
const nextMobile=()=>String(++mobile);
async function seed(h,list){
 // Super Admin adds the first leaders (as today), then the school takes over.
 const out={};
 for(const [name,title,schools=[S]] of list){
  const r=await h.admin({action:'add',school:schools[0],name,title,mobile:nextMobile(),password:'123456'});
  assert.equal(r.status,200,JSON.stringify(r.body));
  const u=h.byName(name);out[name]=u.id;
  for(const s of schools.slice(1))h.config.set('moduleAccess:'+u.id,JSON.stringify({...h.grant(u.id),schools:[...h.grant(u.id).schools,s]}));
 }
 return out;
}

test('rules: School management manages every role; a principal all but School management; others nobody',async()=>{
 const {managedTitles,checkLeaderChange,leaderRows}=await import('../lib/school-success/leaders.js');
 assert.deepEqual(managedTitles({leader:true,title:'School management'}),['School management','Principal','Coordinator','Admissions counsellor']);
 assert.deepEqual(managedTitles({leader:true,title:'Principal'}),['Principal','Coordinator','Admissions counsellor']);
 assert.deepEqual(managedTitles({leader:true,title:'Coordinator'}),[]);
 assert.deepEqual(managedTitles({role:'admin',leader:false}),[],'consultants see the list only');
 assert.equal(managedTitles({isSuperAdmin:true}).length,4);
 const L=[{userId:'p',title:'Principal',schools:[S]},{userId:'c',title:'Coordinator',schools:[S]},{userId:'m',title:'School management',schools:[S]}];
 const p={leader:true,title:'Principal',userId:'p'};
 assert.throws(()=>checkLeaderChange(p,{action:'leader-remove',userId:'m'},L),/cannot remove this person/);
 assert.throws(()=>checkLeaderChange(p,{action:'leader-remove',userId:'p'},L),/cannot remove yourself/);
 assert.throws(()=>checkLeaderChange(p,{action:'leader-edit',userId:'p',title:'Coordinator'},L),/own role/);
 assert.doesNotThrow(()=>checkLeaderChange(p,{action:'leader-edit',userId:'p',name:'New Name'},L));
 assert.throws(()=>checkLeaderChange(p,{action:'leader-edit',userId:'c',title:'School management'},L),/Only School management can make/);
 assert.throws(()=>checkLeaderChange({leader:true,title:'Coordinator',userId:'c'},{action:'leader-add',title:'Coordinator'},L),/403/);
 const rows=leaderRows(p,L.map(l=>({...l,name:l.userId,managed:true})));
 assert.deepEqual(rows.map(r=>[r.title,r.self,r.canEdit,r.canRemove,r.canReset]),[['School management',false,false,false,false],['Principal',true,true,false,false],['Coordinator',false,true,true,true]]);
 assert.equal('schools' in rows[0],false,'other schools are not sent to the screen');
});

test('a principal adds a coordinator and an admissions counsellor: new mobile sign-ins with a starting password',async()=>{
 const h=harness(),id=await seed(h,[['Meera Rao','Principal']]);
 h.as(id['Meera Rao'],'Principal');
 const r=await h.people({school:S,action:'leader-add',name:'Asha Verma',title:'Coordinator',mobile:'98765 11111',password:'123456'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 const u=h.byName('Asha Verma');
 assert.deepEqual([u.phone,u.app_metadata.must_change_password,u.app_metadata.school_success_leader],['919876511111',true,true]);
 assert.deepEqual([h.grant(u.id).role,h.grant(u.id).title,h.grant(u.id).schools],['leader','Coordinator',[S]]);
 assert.equal((await h.people({school:S,action:'leader-add',name:'Neha Gupta',title:'Admissions counsellor',mobile:'98765 22222',password:'123456'})).status,200);
 assert.equal(h.grant(h.byName('Neha Gupta').id).role,'counsellor');
 const list=r.body.leaders.map(l=>[l.name,l.title,l.masked,l.status,l.self]);
 assert.deepEqual(list,[['Meera Rao','Principal',list[0][2],'Waiting for first sign-in',true],['Asha Verma','Coordinator','98••••••11','Waiting for first sign-in',false]]);
 assert.equal(JSON.stringify(r.body).includes('9876511111'),false,'the full mobile is not sent to the screen');
 // Same number again; School management by a principal; a coordinator adding anyone.
 assert.equal((await h.people({school:S,action:'leader-add',name:'Asha Two',title:'Coordinator',mobile:'98765 11111',password:'123456'})).status,409);
 assert.equal((await h.people({school:S,action:'leader-add',name:'Rakesh Jain',title:'School management',mobile:'98765 33333',password:'123456'})).status,403);
 h.as(u.id,'Coordinator');
 assert.equal((await h.people({school:S,action:'leader-add',name:'Ravi Kumar',title:'Coordinator',mobile:'98765 44444',password:'123456'})).status,403);
 assert.equal((await h.people({school:S,action:'leader-add',name:'Ravi Kumar',title:'Coordinator',mobile:'98765 44444',password:'123'})).status,400);
});

test('School management manages every role; nobody removes themselves; the last principal or management stays',async()=>{
 const h=harness(),id=await seed(h,[['Rakesh Jain','School management'],['Meera Rao','Principal'],['Asha Verma','Coordinator']]);
 h.as(id['Rakesh Jain'],'School management');
 assert.equal((await h.people({school:S,action:'leader-remove',userId:id['Rakesh Jain']})).status,403,'not themselves');
 const r=await h.people({school:S,action:'leader-edit',userId:id['Meera Rao'],title:'School management'});
 assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(h.grant(id['Meera Rao']).title,'School management');
 assert.equal((await h.people({school:S,action:'leader-remove',userId:id['Meera Rao']})).status,200);
 assert.equal(h.grant(id['Meera Rao']).enabled,false);assert.equal(h.users.has(id['Meera Rao']),true,'the sign-in is kept');
 // Now Rakesh is the only top sign-in; a principal cannot remove management, and Rakesh cannot demote himself.
 assert.equal((await h.people({school:S,action:'leader-edit',userId:id['Rakesh Jain'],title:'Coordinator'})).status,403);
 const p=await h.people({school:S,action:'leader-add',name:'Sunil Das',title:'Principal',mobile:'98765 55555',password:'123456'});
 assert.equal(p.status,200);
 const sunil=h.byName('Sunil Das').id;
 h.as(sunil,'Principal');
 assert.equal((await h.people({school:S,action:'leader-remove',userId:id['Rakesh Jain']})).status,403);
 // A second principal removes the first: allowed while one stays.
 assert.equal((await h.people({school:S,action:'leader-add',name:'Kavita Joshi',title:'Principal',mobile:'98765 66666',password:'123456'})).status,200);
 assert.equal((await h.people({school:S,action:'leader-remove',userId:h.byName('Kavita Joshi').id})).status,200);
 // The last one: with management gone, the last principal cannot be removed or demoted.
 h.config.set('moduleAccess:'+id['Rakesh Jain'],JSON.stringify({...h.grant(id['Rakesh Jain']),title:'Coordinator'}));
 h.as(id['Rakesh Jain'],'School management');
 const last=await h.people({school:S,action:'leader-remove',userId:sunil});
 assert.equal(last.status,409);assert.match(last.body.error,/at least one Principal or School management/);
 assert.equal((await h.people({school:S,action:'leader-edit',userId:sunil,title:'Coordinator'})).status,409);
});

test('names, password resets and leaders shared with another school',async()=>{
 const h=harness(),id=await seed(h,[['Meera Rao','Principal'],['Asha Verma','Coordinator'],['Ravi Kumar','Coordinator',[S,G]]]);
 h.as(id['Asha Verma'],'Coordinator');
 assert.equal((await h.people({school:S,action:'leader-edit',userId:id['Asha Verma'],name:'Asha Verma Singh'})).status,200,'own name');
 assert.equal(h.users.get(id['Asha Verma']).user_metadata.full_name,'Asha Verma Singh');
 assert.equal((await h.people({school:S,action:'leader-edit',userId:id['Meera Rao'],name:'X Y'})).status,403);
 assert.equal((await h.people({school:S,action:'leader-reset',userId:id['Meera Rao'],password:'123456'})).status,403);
 h.as(id['Meera Rao'],'Principal');
 const u=h.users.get(id['Asha Verma']);u.app_metadata.must_change_password=false;u.password='own-secret';
 assert.equal((await h.people({school:S,action:'leader-reset',userId:u.id,password:'123456'})).status,200);
 assert.deepEqual([u.password,u.app_metadata.must_change_password],['123456',true]);
 assert.equal((await h.people({school:S,action:'leader-reset',userId:id['Meera Rao'],password:'123456'})).status,403,'not their own');
 // Ravi is a coordinator at two schools: his name and password are changed by School Success; removing him here only.
 assert.equal((await h.people({school:S,action:'leader-reset',userId:id['Ravi Kumar'],password:'123456'})).status,403);
 assert.equal((await h.people({school:S,action:'leader-edit',userId:id['Ravi Kumar'],name:'Ravi K'})).status,403);
 assert.equal((await h.people({school:S,action:'leader-remove',userId:id['Ravi Kumar']})).status,200);
 assert.deepEqual(h.grant(id['Ravi Kumar']).schools,[G]);
});

test('removed sign-ins are listed for Super Admin, who restores them; audit holds no names or numbers',async()=>{
 const h=harness(),id=await seed(h,[['Meera Rao','Principal'],['Asha Verma','Coordinator']]);
 h.as(id['Meera Rao'],'Principal');
 assert.equal((await h.people({school:S,action:'leader-remove',userId:id['Asha Verma']})).status,200);
 // Adding the same number again is refused: the school asks School Success to restore.
 const again=await h.people({school:S,action:'leader-add',name:'Asha Verma',title:'Coordinator',mobile:h.users.get(id['Asha Verma']).phone.slice(2),password:'123456'});
 assert.equal(again.status,409);assert.match(again.body.error,/restore/);
 assert.equal((await h.admin({action:'restore',school:S,userId:id['Asha Verma']})).status,403,'only Super Admin restores');
 h.state.actor={role:'admin',isSuperAdmin:true,email:'super@example.test',userId:ids.super,allowedSchools:null};
 const list=await h.admin({action:'list',school:S});
 assert.deepEqual(list.body.removed.map(r=>[r.name,r.title]),[['Asha Verma','Coordinator']]);
 assert.equal((await h.admin({action:'restore',school:S,userId:id['Asha Verma']})).status,200);
 assert.deepEqual([h.grant(id['Asha Verma']).enabled,h.grant(id['Asha Verma']).schools,h.grant(id['Asha Verma']).title],[true,[S],'Coordinator']);
 assert.deepEqual((await h.admin({action:'list',school:S})).body.removed,[]);
 // Super Admin's own Remove is restorable too.
 assert.equal((await h.admin({action:'remove',school:S,userId:id['Asha Verma']})).status,200);
 assert.equal((await h.admin({action:'list',school:S})).body.removed.length,1);
 const text=JSON.stringify(h.audit);
 for(const bad of ['Meera','Asha','98','91'])assert.equal(text.includes(bad),false,'audit has no '+bad);
 assert.ok(h.audit.every(x=>/^moduleAccess:[0-9a-f-]{36}$/.test(x.record)));
});

test('consultants see the list but cannot change leaders; a leader of another school is refused',async()=>{
 const h=harness(),id=await seed(h,[['Meera Rao','Principal']]);
 h.state.actor={role:'admin',leader:false,isSuperAdmin:false,email:'c@example.test',userId:'00000000-0000-4000-8000-0000000000c1',allowedSchools:[S]};
 assert.equal((await h.people({school:S,action:'leaders'})).status,200);
 assert.equal((await h.people({school:S,action:'leader-add',name:'Asha Verma',title:'Coordinator',mobile:'98765 77777',password:'123456'})).status,403);
 h.as(id['Meera Rao'],'Principal',[G]);
 assert.equal((await h.people({school:S,action:'leaders'})).status,403);
 h.state.actor={role:'school-teacher',allowedSchools:[S]};
 assert.equal((await h.people({school:S,action:'leaders'})).status,403);
});
