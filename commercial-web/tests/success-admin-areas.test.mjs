import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {ADMIN_AREAS,ADMIN_CARDS,visibleAreas,visibleCards,areaOf} from '../lib/school-success/admin-areas.js';
const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
const all=ADMIN_AREAS.flatMap(a=>a.cards);

test('nothing is lost: every earlier menu item, User management tab and sidebar link has exactly one card',()=>{
 const menu=[...portal.match(/const nav = \[(.*)\];/)[1].matchAll(/\['([^']+)'/g)].map(m=>m[1]);
 assert.equal(menu.length,13,'the 13 earlier menu items');assert.ok(menu.includes('User management'),'User management is its six tabs, each a card');
 for(const m of [...menu.filter(m=>m!=='User management'),'Teacher portal','Teacher PINs'])assert.equal(all.filter(c=>c===m).length,1,m);
 for(const t of ['directory','students','pilot','consultants','leaders','video'])assert.equal(all.filter(c=>c==='um:'+t).length,1,'User management tab '+t);
 for(const l of ['/school-success/access','/school-success/migration'])assert.equal(all.filter(c=>c==='link:'+l).length,1,l);
 for(const c of all)assert.ok(ADMIN_CARDS[c]?.name&&ADMIN_CARDS[c]?.was,c+' has a name and says where it was');
 assert.match(portal,/\['directory','Schools & teachers'\],\['students','Students and parents'\],\['pilot','Library pilot'\],\['consultants','Consultants'\],\['leaders','School leaders'\],\['video','Teacher video'\]/,'the tabs are unchanged');
});

test('consultants see what they saw before; Super Admin-only items stay Super Admin only',()=>{
 const consultant=visibleAreas(false).flatMap(a=>visibleCards(a,false));
 for(const c of ['Media settings','um:leaders','um:consultants','um:pilot','um:video','link:/school-success/access','link:/school-success/migration'])assert.ok(!consultant.includes(c),c);
 for(const c of ['Overview','School CRM','um:directory','um:students','Teacher PINs','Library','Data & imports','Teacher portal'])assert.ok(consultant.includes(c),c);
 assert.ok(!visibleAreas(false).some(a=>a.key==='Settings'),'no empty Settings for consultants');
 assert.equal(visibleAreas(true).length,7);
});

test('areas: sidebar, card pages and the moved Teacher PINs',()=>{
 assert.equal(areaOf('Overview'),'Today');assert.equal(areaOf('School CRM'),'Schools');assert.equal(areaOf('User management','pilot'),'Content');
 assert.equal(areaOf('User management','video'),'Settings');assert.equal(areaOf('area:Data'),'Data');assert.equal(areaOf('Lesson documentation'),'');
 assert.match(portal,/page === 'Teacher PINs' && <TeacherPinAdmin schools=\{schools\}\/>/);
 assert.doesNotMatch(portal,/page === 'School 360°' && <TeacherPinAdmin/,'PINs moved off the top of School 360°');
 assert.match(portal,/const openCard = \(c\) => \{ if \(c\.startsWith\('um:'\)\) \{ setUserTab\(c\.slice\(3\)\); changePage\('User management'\); \}/);
 assert.match(portal,/a\.key === 'Schools' && due\.length > 0/,'the CRM due count stays on the menu');
});
