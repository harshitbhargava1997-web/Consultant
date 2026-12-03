// Connect targets (owner decision, 30 November 2026): Super Admin sets the minimum and special schools; consultants
// plan more calls for their schools, never fewer; a school's weekly target is the higher of the two.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSettings,minimumFor,plannedFor,targetFor,targetFunction,checkPlan,planSummary,targetSettingsSchema,DEFAULT_MINIMUM} from '../lib/school-success/connect-targets.js';
import {readTargets,saveSettings,savePlan} from '../lib/school-success/connect-store.js';
import {weeklyConnects} from '../lib/school-success/crm.js';
import {schoolHealth,dayCounts} from '../lib/school-success/my-day.js';

const TODAY='2026-12-02',WEEK='2026-11-30';
const settings={minimum:1,special:[{school:'DPS Ajmer',minimum:3,until:'2026-12-31'},{school:'Vidya Bharti',minimum:0,until:''},{school:'Old Special',minimum:5,until:'2026-11-15'}]};

test('settings: defaults, validation, special schools and end dates', () => {
 assert.deepEqual(readSettings(null),{minimum:DEFAULT_MINIMUM,tries:3,special:[]},'no settings yet: two per school, as before');
 assert.deepEqual(readSettings('{bad'),{minimum:2,tries:3,special:[]});
 assert.deepEqual(readSettings(JSON.stringify({...settings,updatedAt:'x',updatedBy:'y'})),{...settings,tries:3});
 assert.equal(targetSettingsSchema.safeParse({minimum:11,special:[]}).success,false);
 assert.equal(targetSettingsSchema.safeParse({minimum:1.5,special:[]}).success,false);
 assert.equal(targetSettingsSchema.safeParse({minimum:1,special:[{school:'A',minimum:2,until:''},{school:'A',minimum:3,until:''}]}).success,false,'a school listed twice');
 assert.equal(targetSettingsSchema.safeParse({minimum:1,special:[{school:'A',minimum:2,until:'2026-02-30'}]}).success,false);
 assert.equal(minimumFor('Sunrise',settings,TODAY),1);
 assert.equal(minimumFor('DPS Ajmer',settings,TODAY),3);
 assert.equal(minimumFor('DPS Ajmer',settings,'2026-12-31'),3,'the end date is included');
 assert.equal(minimumFor('DPS Ajmer',settings,'2027-01-01'),1,'after the end date the minimum for all applies');
 assert.equal(minimumFor('Vidya Bharti',settings,TODAY),0);
 assert.equal(minimumFor('Old Special',settings,TODAY),1,'an ended special school');
});

test('targets: the higher of the minimum and the largest plan', () => {
 const plans=[{userId:'u1',schools:{Sunrise:3,'DPS Ajmer':2}},{userId:'u2',schools:{Sunrise:2}}];
 assert.equal(plannedFor('Sunrise',plans),3);assert.equal(plannedFor('Green Valley',plans),0);
 assert.equal(targetFor('Sunrise',settings,plans,TODAY),3);
 assert.equal(targetFor('DPS Ajmer',settings,plans,TODAY),3,'a plan below the minimum never lowers it');
 assert.equal(targetFor('Green Valley',settings,plans,TODAY),1);
 assert.deepEqual(planSummary(['Sunrise','DPS Ajmer','Green Valley'],settings,plans[0],TODAY),{minimum:5,planned:7});
 // Weekly counts, the to-connect list and health follow the target.
 const call=(school,date)=>({kind:'call',id:school+date,school,date,outcome:'Connected',status:'Successfully Resolved',recordType:'Connect call',archived:false});
 const rows=[call('Sunrise','2026-12-01'),call('Vidya Bharti','2026-11-02')],t=targetFunction(settings,plans,TODAY);
 assert.deepEqual(weeklyConnects(rows,['Sunrise','Vidya Bharti'],TODAY,t).map(w=>[w.school,w.completed,w.target,w.remaining]),[['Sunrise',1,3,2],['Vidya Bharti',0,0,0]]);
 assert.deepEqual(weeklyConnects(rows,['Sunrise'],TODAY).map(w=>w.target),[2],'without targets: two, as before');
 const h=schoolHealth({rows,schools:['Sunrise','Vidya Bharti'],today:TODAY,targetOf:t});
 assert.equal(h.find(x=>x.school==='Vidya Bharti').health,'green','no minimum and nothing planned: not red for an old call');
 assert.equal(h.find(x=>x.school==='Sunrise').health,'amber');
 assert.deepEqual([dayCounts(rows,['Sunrise','Vidya Bharti'],TODAY,t).connected,dayCounts(rows,['Sunrise','Vidya Bharti'],TODAY,t).target],[1,3]);
});

test('a consultant plan: this week, their schools, never below the minimum', () => {
 const ctx={allowed:['Sunrise','DPS Ajmer'],settings,today:TODAY,week:WEEK};
 assert.deepEqual(checkPlan({week:WEEK,schools:{Sunrise:3,'DPS Ajmer':3}},ctx),{week:WEEK,schools:{Sunrise:3}},'only schools planned above the minimum are stored');
 assert.throws(()=>checkPlan({week:WEEK,schools:{'DPS Ajmer':2}},ctx),/DPS Ajmer needs at least 3 connected calls/);
 assert.throws(()=>checkPlan({week:WEEK,schools:{'Green Valley':4}},ctx),/^Error: 403:Green Valley is not one of your schools/);
 assert.throws(()=>checkPlan({week:'2026-12-07',schools:{Sunrise:2}},ctx),/this week only/);
 assert.throws(()=>checkPlan({week:WEEK,schools:{Sunrise:11}},ctx));
 assert.throws(()=>checkPlan({week:WEEK,schools:{Sunrise:2},extra:1},ctx));
});

function fakeDb(config={}){
 const writes=[];
 return {writes,config,
  prepare(sql){let args=[];return {bind(...v){args=v;return this;},
   async all(){const like=sql.match(/key LIKE '([^']+)%'/);const rows=Object.entries(config).filter(([k])=>like?k.startsWith(like[1]):k===args[0]).map(([key,value])=>({key,value}));return {results:rows};},
   async first(){return (await this.all()).results[0]||null;},sql,get args(){return args;}};},
  async batch(statements){for(const s of statements){writes.push([s.sql.split('(')[0].trim(),...s.args]);if(s.sql.startsWith('INSERT INTO portal_config'))config[s.args[0]]=s.args[1];}return [];}
 };
}
const consultant={role:'admin',email:'priya@example.test',userId:'u1',isSuperAdmin:false,leader:false,allowedSchools:['Sunrise','DPS Ajmer']};
const superAdmin={role:'admin',email:'admin@example.test',userId:'sa',isSuperAdmin:true,allowedSchools:null};

test('storage: Super Admin saves targets; consultants save their own plan; plans are shown only for their schools', async () => {
 const db=fakeDb();
 await assert.rejects(saveSettings(consultant,settings,['DPS Ajmer'],db),/403:Only Super Admin/);
 await assert.rejects(saveSettings(superAdmin,{minimum:1,special:[{school:'Unknown',minimum:2,until:''}]},['DPS Ajmer'],db),/School Success directory/);
 await saveSettings(superAdmin,{minimum:1,special:[{school:'DPS Ajmer',minimum:3,until:'2026-12-31'}]},['DPS Ajmer'],db);
 assert.deepEqual(JSON.parse(db.config.connectTargets).special,[{school:'DPS Ajmer',minimum:3,until:'2026-12-31'}]);
 assert.equal(db.writes.at(-1)[3],'connect-targets-saved');
 await assert.rejects(savePlan(superAdmin,{week:WEEK,schools:{}},{today:TODAY,week:WEEK},db),/403:Call plans are for consultants/);
 await assert.rejects(savePlan({...consultant,leader:true},{week:WEEK,schools:{}},{today:TODAY,week:WEEK},db),/403/);
 await savePlan(consultant,{week:WEEK,schools:{Sunrise:3,'DPS Ajmer':3}},{today:TODAY,week:WEEK},db);
 assert.deepEqual(JSON.parse(db.config['callPlan:'+WEEK+':u1']).schools,{Sunrise:3});
 assert.equal(db.writes.at(-1)[3],'call-plan-saved');
 // Another consultant shares Sunrise and also has Green Valley.
 db.config['callPlan:'+WEEK+':u2']=JSON.stringify({week:WEEK,schools:{Sunrise:4,'Green Valley':5}});
 db.config['callPlan:2026-11-23:u1']=JSON.stringify({week:'2026-11-23',schools:{Sunrise:9}});
 const mine=await readTargets(consultant,WEEK,db);
 assert.equal(mine.settings.minimum,1);
 assert.deepEqual(mine.myPlan,{Sunrise:3});
 assert.deepEqual(mine.plans.map(p=>[p.userId,p.schools]),[['u1',{Sunrise:3}],['',{Sunrise:4}]],'other plans: their shared schools only, without who');
 const all=await readTargets(superAdmin,WEEK,db);
 assert.deepEqual(all.plans.map(p=>p.userId),['u1','u2']);assert.equal('myPlan' in all,false);
});

test('routes: who can save, and targets reach My day and the CRM', () => {
 const route=readFileSync(new URL('../app/api/school-success/connect-targets/route.js',import.meta.url),'utf8');
 assert.match(route,/checkOrigin\(req\)/);assert.match(route,/assertConsultant\(a\)/);
 assert.match(route,/week:schoolWeek\(today\)\.from/,'the week comes from the server, not the browser');
 const myDay=readFileSync(new URL('../app/api/school-success/my-day/route.js',import.meta.url),'utf8');
 assert.match(myDay,/readTargets\(a,week\.from,database\(\)\)/);
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/<SchoolCRMPage [^>]*targetOf=\{targetOf\}/);
 const crm=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');
 assert.match(crm,/\{c\.target\?c\.connected\+' \/ '\+c\.target:c\.connected\}/,'no "/ 0" when there is no minimum');
});
