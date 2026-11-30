// Archived schools (owner decision, 30 November 2026): select several to restore; Super Admin can remove an archived
// school from School Success (records kept) and bring it back.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directoryChanges,isRemoved,removedSchools,isArchived,archiveKey,BULK_LIMIT} from '../lib/school-success/directory.js';

const NOW='2026-11-30T10:00:00.000Z';
const superAdmin={email:'admin@example.test',name:'Harshit',isSuperAdmin:true},consultant={email:'priya@example.test',name:'Priya',isSuperAdmin:false};
const school=(s,extra={})=>({kind:'school',school:s,teacher:'',archived:true,updatedAt:'2026-11-01T00:00:00Z',updatedBy:'x',...extra});
const archives=[school('Bal Vikas'),school('Test School'),school('Old Pilot',{removed:true}),school('Back Again',{archived:false}),
 {kind:'teacher',school:'Sunrise',teacher:'Asha',archived:true},{kind:'teacher',school:'Bal Vikas',teacher:'Ravi',archived:true}];
const run=(op,target,items,actor=superAdmin)=>directoryChanges({op,target,items,archives,actor,now:NOW});

test('restore several schools and teachers at once; unchanged ones are skipped', () => {
 const out=run('restore','school',[{school:'Bal Vikas'},{school:'Test School'},{school:'Back Again'},{school:'Bal Vikas'}],consultant);
 assert.deepEqual(out.map(c=>[c.key,c.value.archived,c.audit]),[[archiveKey('school','Bal Vikas'),false,'restore-directory'],[archiveKey('school','Test School'),false,'restore-directory']]);
 assert.equal(out[0].value.updatedBy,'priya@example.test');
 assert.deepEqual(run('restore','teacher',[{school:'Sunrise',teacher:'Asha'}]).map(c=>c.value),[{kind:'teacher',school:'Sunrise',teacher:'Asha',updatedAt:NOW,updatedBy:'admin@example.test',archived:false}]);
 assert.throws(()=>run('restore','teacher',[{school:'Bal Vikas',teacher:'Ravi'}]),/Restore Bal Vikas first/);
 assert.throws(()=>run('restore','school',[]),/Select at least one/);
 assert.throws(()=>run('restore','school',Array.from({length:BULK_LIMIT+1},(_,i)=>({school:'S'+i}))),/at most/);
});

test('remove: Super Admin only, archived schools only, nothing erased; bring back to Archived', () => {
 assert.throws(()=>run('remove','school',[{school:'Bal Vikas'}],consultant),/^Error: 403:Only Super Admin/);
 assert.throws(()=>run('remove','school',[{school:'Sunrise'}]),/Archive Sunrise before removing it/);
 assert.throws(()=>run('remove','teacher',[{school:'Sunrise',teacher:'Asha'}]),/Only schools/);
 const out=run('remove','school',[{school:'Bal Vikas'},{school:'Old Pilot'}]);
 assert.equal(out.length,1,'an already removed school is skipped');
 assert.deepEqual(out[0].value,{kind:'school',school:'Bal Vikas',teacher:'',updatedAt:NOW,updatedBy:'admin@example.test',archived:true,removed:true,removedAt:NOW,removedBy:'admin@example.test',removedByName:'Harshit'});
 assert.equal(out[0].audit,'remove-directory-school');
 // A removed school stays archived: teacher links, PINs and default reports stay closed.
 const after=[...archives.filter(a=>a.school!=='Bal Vikas'||a.kind!=='school'),out[0].value];
 assert.equal(isArchived(after,'Bal Vikas'),true);assert.equal(isRemoved(after,'Bal Vikas'),true);
 assert.deepEqual([...removedSchools(after)].sort(),['Bal Vikas','Old Pilot']);
 // It cannot be restored or archived again until Super Admin brings it back.
 assert.throws(()=>run('restore','school',[{school:'Old Pilot'}]),/has been removed/);
 assert.throws(()=>run('archive','school',[{school:'Old Pilot'}]),/has been removed/);
 assert.throws(()=>run('bringBack','school',[{school:'Old Pilot'}],consultant),/403/);
 const back=run('bringBack','school',[{school:'Old Pilot'},{school:'Test School'}]);
 assert.deepEqual(back.map(c=>[c.value.school,c.value.archived,c.value.removed,c.audit]),[['Old Pilot',true,false,'bring-back-directory-school']]);
 assert.throws(()=>run('delete','school',[{school:'Bal Vikas'}]),/Choose archive/);
});

test('server: removed schools are left out of the portal read; bulk action checks each school', () => {
 const portal=readFileSync(new URL('../app/api/school-success/portal/route.js',import.meta.url),'utf8');
 assert.match(portal,/const removed=removedSchools\(archiveRows\),kept=s=>!removed\.has\(s\);/);
 for(const re of [/\]\.filter\(r=>kept\(r\.school\|\|r\.name\)\);/,/&&kept\(r\.school\)\);\n/,/mapped\.roster\.filter\(r => kept\(r\.school\)\)/])assert.match(portal,re);
 assert.match(portal,/removed: a\.isSuperAdmin \?/,'only Super Admin gets the Removed list');
 assert.match(portal,/for \(const item of Array\.isArray\(items\) \? items : \[\]\) if \(typeof item\?\.school === 'string'\) assertSchool\(a, item\.school\.trim\(\)\);/);
 assert.match(portal,/directoryChanges\(\{ op, target, items, archives: await loadArchives\(db\), actor: a, now \}\)/);
 assert.doesNotMatch(portal,/DELETE FROM/i,'nothing is erased');
 const access=readFileSync(new URL('../app/api/school-success/access/route.js',import.meta.url),'utf8');
 assert.match(access,/schools:all\.filter\(s=>!removed\.has\(s\)\)/);
 const ui=readFileSync(new URL('../app/school-success/ui/school-directory.jsx',import.meta.url),'utf8');
 assert.match(ui,/confirm\.typed\.trim\(\) !== String\(confirm\.schools\.length\)/,'Remove needs the number typed');
 assert.match(ui,/\{isSuper && <button type="button" className="button danger"/,'Remove is shown to Super Admin only');
});
