import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FEATURE_IDS,featureKey,featureTable,flagsOf,isOn,schoolFeatures,featureOff} from '../lib/school-success/features.js';

const store=rows=>({get:async k=>{const r=rows.find(x=>x.key===k);return r?{value:r.value,revision:'r'}:null;},list:async p=>rows.filter(r=>r.key.startsWith(p))});

test('every feature is off unless switched on for that school',async()=>{
 assert.deepEqual(FEATURE_IDS,['scorecard','parentConnect']);
 const rows=[{key:featureKey('scorecard','Sunrise: Main'),value:{enabled:true,at:'2026-12-13T10:00:00Z',by:'u'}},
  {key:featureKey('scorecard','Hill View'),value:{enabled:false}},{key:'feature:unknown:Sunrise: Main',value:{enabled:true}},{key:'growthAddon:Sunrise: Main',value:{enabled:true}}];
 const table=featureTable(rows);
 assert.deepEqual(flagsOf(table,'Sunrise: Main'),{scorecard:true,parentConnect:false},'school names may contain a colon');
 assert.deepEqual(flagsOf(table,'Hill View'),{scorecard:false,parentConnect:false});
 assert.deepEqual(flagsOf(table,'Never set'),{scorecard:false,parentConnect:false});
 assert.equal(await isOn(store(rows),'scorecard','Sunrise: Main'),true);
 assert.equal(await isOn(store(rows),'scorecard','Never set'),false);
 assert.deepEqual(await schoolFeatures(store(rows),['Sunrise: Main','Never set']),{'Sunrise: Main':{scorecard:true,parentConnect:false},'Never set':{scorecard:false,parentConnect:false}});
 assert.deepEqual(await schoolFeatures({list:async()=>{throw Error('down');}},['A']),{A:{scorecard:false,parentConnect:false}},'a failed read leaves features off');
 assert.match(featureOff('scorecard'),/^403:Teacher scorecard is not switched on/);
});

test('switch route is Super Admin only and audited; scorecard route checks the switch',()=>{
 const sw=readFileSync(new URL('../app/api/school-success/features/route.js',import.meta.url),'utf8');
 assert.match(sw,/if\(!a\.isSuperAdmin\)throw Error\('403:/);
 assert.match(sw,/await audit\(a,/);
 assert.match(sw,/moduleSchools\(\)\)\.includes\(input\.school\)/);
 const sc=readFileSync(new URL('../app/api/school-success/scorecard/route.js',import.meta.url),'utf8');
 assert.match(sc,/assertSchool\(a,input\.school\);if\(!await isOn\(configStore\(service\(\)\),'scorecard',input\.school\)\)throw Error\(featureOff\('scorecard'\)\)/);
 assert.match(sc,/map\(school=>\(\{school,off:true\}\)\)/);
 const portal=readFileSync(new URL('../app/api/school-success/portal/route.js',import.meta.url),'utf8');
 assert.match(portal,/featureTask = a\.leader \? schoolFeatures\(/,'only school leaders get their switches');
});
