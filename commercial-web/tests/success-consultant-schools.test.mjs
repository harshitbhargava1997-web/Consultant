// Consultant user management (owner decision, 30 November 2026): consultants work on the schools Super Admin
// allocated plus the schools they add or import; a school already in School Success is only allocated by Super Admin.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {moduleGrantSchema,grantSchools} from '../lib/school-success/module-access.js';
import {classifyImportRows,importRowSchool,withAddedSchools} from '../lib/school-success/consultant-schools.js';

const U='11111111-1111-4111-8111-111111111111';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('grants: existing grants keep working; consultants can add schools by default; leaders never', () => {
 const old=moduleGrantSchema.parse({userId:U,enabled:true,schools:['Sunrise'],role:'consultant'});
 assert.equal(old.canAddSchools,true);assert.deepEqual(old.added,[]);
 const leader=moduleGrantSchema.parse({userId:U,enabled:true,schools:['Sunrise'],role:'leader',title:'Principal',canAddSchools:true,added:[{school:'X',via:'added'}]});
 assert.equal(leader.canAddSchools,false);assert.deepEqual(leader.added,[],'leaders have no own schools');
 assert.equal(moduleGrantSchema.safeParse({userId:U,enabled:true,schools:[],role:'consultant'}).success,true,'a new consultant may start with no schools and add their own');
 assert.equal(moduleGrantSchema.safeParse({userId:U,enabled:true,schools:[],role:'consultant',canAddSchools:false}).success,false);
 const g=moduleGrantSchema.parse({userId:U,enabled:true,schools:['A','B'],role:'consultant',added:[{school:'B',via:'added'},{school:'C',via:'import',at:'2026-11-30'},{school:'C',via:'added'}]});
 assert.deepEqual(g.added.map(a=>a.school),['C'],'no duplicates; an allocated school is not also "added"');
 assert.deepEqual(grantSchools(g),['A','B','C']);
 assert.equal(moduleGrantSchema.safeParse({userId:U,enabled:true,schools:['A'],added:[{school:'D',via:'claimed'}]}).success,false);
});

test('import: own schools import; new schools join; schools of others are not imported', () => {
 const rows=[
  {Center:'Sunrise',FullName:'Asha',_source_file:'a.xlsx',_excel_row:2},
  {'School Name':'Navkiran Academy',Teacher:'Ravi',_source_file:'a.xlsx',_excel_row:3},
  {Centre:'DPS Ajmer',FullName:'Neha',_source_file:'a.xlsx',_excel_row:4},
  {FullName:'No school',_source_file:'a.xlsx',_excel_row:5}];
 assert.equal(importRowSchool(rows[1]),'Navkiran Academy','school column aliases are understood');
 const r=classifyImportRows(rows,{allowed:['Sunrise'],known:['Sunrise','DPS Ajmer'],canAddSchools:true});
 assert.deepEqual(r.keep.map(x=>x._excel_row),[2,3,5],'rows without a school go on to the usual validation');
 assert.deepEqual(r.newSchools,['Navkiran Academy']);
 assert.equal(r.rejected.length,1);assert.equal(r.rejected[0].row,4);assert.equal(r.rejected[0].file,'a.xlsx');
 assert.match(r.rejected[0].reason,/already in School Success.*Ask Super Admin/);
 const off=classifyImportRows(rows,{allowed:['Sunrise'],known:['Sunrise','DPS Ajmer'],canAddSchools:false});
 assert.deepEqual(off.newSchools,[]);assert.deepEqual(off.rejected.map(x=>x.row),[3,4]);
 assert.match(off.rejected[0].reason,/not one of your schools/);
 // A school already in the directory but allocated to no one also waits for Super Admin.
 const unowned=classifyImportRows([{Center:'Orphan School',FullName:'T'}],{allowed:[],known:['Orphan School'],canAddSchools:true});
 assert.equal(unowned.keep.length,0);assert.equal(unowned.rejected.length,1);
});

test('adding schools to a grant: only new names, with how and when', () => {
 const grant={schools:['A'],added:[{school:'B',via:'added',at:'x'}]};
 const {grant:next,fresh}=withAddedSchools(grant,['A','B',' C ','C',''],'import','2026-11-30T10:00:00Z');
 assert.deepEqual(fresh,[{school:'C',via:'import',at:'2026-11-30T10:00:00Z'}]);
 assert.deepEqual(next.added.map(a=>a.school),['B','C']);assert.deepEqual(next.schools,['A']);
});

test('server: sign-in, add school, import and Super Admin save follow the rules', () => {
 const server=src('lib/school-success/server.js');
 assert.match(server,/allowedSchools:isSuperAdmin\?null:grantSchools\(grant\)/,'a consultant\'s schools = allocated + their own');
 const portal=src('app/api/school-success/portal/route.js');
 assert.doesNotMatch(portal,/Only Super Admin may add schools/);
 assert.match(portal,/if \(!a\.canAddSchools\) throw Error\('403:/);
 assert.match(portal,/\(await directorySchools\(\)\)\.has\(name\)\) throw Error\('403:/,'an existing school cannot be claimed');
 assert.match(portal,/if \(b\.id\) assertSchool\(a, name\)/,'consultants edit only their own schools');
 assert.match(portal,/classifyImportRows\(rows, \{ allowed: a\.allowedSchools/);
 assert.match(portal,/if \(b\.preview\)[^\n]*a\.allowedSchools\.push\(s\)[^\n]*\n\s*else await addConsultantSchools\(a, newSchools, 'import'\)/,'preview never saves; only the import adds schools');
 const access=src('app/api/school-success/access/route.js');
 assert.match(access,/keepAdded=\(before\?\.added\|\|\[\]\)\.filter/,'Super Admin can remove a consultant\'s own schools but never adds to that list');
 assert.match(access,/consultant-school-removed/);
 const store=src('lib/school-success/consultant-store.js');
 assert.match(store,/if\(a\.isSuperAdmin\|\|a\.leader\|\|!a\.userId\)return \[\]/);
 assert.match(store,/consultant-school-imported/);assert.match(store,/consultant-school-added/);
 const live=src('lib/school-success/live.js');
 assert.match(live,/const source = importRowSchool\(row\);/);
 assert.match(live,/if \(body\.rows && body\.action !== 'importUsage'\)/);
});

test('consultant logins: Super Admin only; School Success sign-in only; first sign-in sets their own password', () => {
 const access=src('app/api/school-success/access/route.js');
 const post=access.slice(access.indexOf('export async function POST'));
 assert.ok(post.indexOf("if(!a.isSuperAdmin)throw Error('403:Super Admin access required')")<post.indexOf("body?.action==='createLogin'"),'only Super Admin reaches create or reset');
 const create=access.slice(access.indexOf('async function createConsultantLogin'),access.indexOf('async function resetConsultantPassword'));
 assert.match(create,/app_metadata:\{must_change_password:true\}/);
 assert.match(create,/validPassword\(body\.password\)/);
 assert.doesNotMatch(create,/literacy_/,'no Vision literacy school membership or role is created');
 assert.match(create,/role:'consultant'/);
 assert.match(create,/catch\(e\)\{await service\(\)\.auth\.admin\.deleteUser\(userId\)/,'a login without access is removed again');
 assert.match(create,/create-consultant-login/);
 assert.doesNotMatch(create,/password[^']*\)\s*;?\s*console|log\(/,'passwords are never logged');
 const reset=access.slice(access.indexOf('async function resetConsultantPassword'),access.indexOf('export async function GET'));
 assert.match(reset,/grant\.role!=='consultant'/,'only consultants');
 assert.match(reset,/literacy_platform_admins/,'never a platform Super Admin');
 assert.match(reset,/must_change_password:true/);
 assert.match(reset,/reset-consultant-password/);
 const signIn=src('app/school-success/ui/success-sign-in.jsx');
 assert.match(signIn,/must_change_password\)\{[^}]*setStep\('change'\)/,'the existing sign-in asks for a new password first');
});
