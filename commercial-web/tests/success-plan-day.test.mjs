// Lesson plans count on the day they are planned for (owner decision, 1 December 2026), as in Lesson reviews.
import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {mapLive} from '../lib/school-success/live-mapping.js';
import {buildProfiles,defaultReportSettings} from '../lib/school-success/reports.js';
import {buildSchoolPortfolio} from '../lib/school-success/school-portfolio.js';
import {inReportPeriod,planTiming,reportDay} from '../lib/school-success/lesson-plan-items.js';
const S='Sunrise Public School',from='2026-11-30',to='2026-12-06';
const plan=(id,teacher,planned,saved,extra={})=>({id,Center:S,Institution:S,FullName:teacher,Type:'Classroom Reflection',Grade:'Grade 2',Section:'A',Subject:'English',Book:'LP '+id,StartTime:planned+'T00:00:00',implementation_date:planned,lesson_period_id:'00000000-0000-4000-8000-'+String(id).padStart(12,'0'),submission_id:'s'+id,implementation_id:'s'+id+':1',lesson_stage:'preparation_saved',planned_lesson_on:planned,preparation_saved_at:saved,lesson_reflection:'Learning outcome\nx',...extra});
async function week(){
 const raw={records:[
  plan(1,'Asha','2026-11-30','2026-11-30T03:00:00+00:00'),         // saved on the day
  plan(2,'Asha','2026-12-02','2026-11-28T10:00:00+00:00'),         // saved last Saturday: this week
  plan(3,'Asha','2026-12-08','2026-12-01T10:00:00+00:00'),         // saved this week for next week: not this week
  plan(4,'Asha','2026-12-01','2026-12-02T10:00:00+00:00'),         // saved late
  plan(5,'Ravi','2026-12-03','2026-11-28T10:00:00+00:00',{lesson_reflection:'Period type\nRemedial class\nx'}),
 ],roster:[{name:'Asha',school:S},{name:'Ravi',school:S}]};
 const m=await mapLive(raw,'https://media.test');
 // What the portal route sends for the period: rows dated in it, and lesson plans planned in it.
 return m.entries.filter(r=>r.kind!=='submission'||r.date>=from&&r.date<=to||inReportPeriod(r,from,to));
}
test('a lesson plan belongs to its planned day; evidence keeps its own date',()=>{
 const p={kind:'submission',stage:'preparation_saved',date:'2026-11-28',plannedDate:'2026-12-02'};
 assert.equal(reportDay(p),'2026-12-02');assert.ok(inReportPeriod(p,from,to));assert.ok(!inReportPeriod(p,'2026-11-23','2026-11-29'));
 const ev={kind:'submission',stage:'evidence_submitted',feedStage:'Classroom evidence',date:'2026-11-28',plannedDate:'2026-12-02'};
 assert.equal(reportDay(ev),'2026-11-28');assert.ok(!inReportPeriod(ev,from,to));
 assert.equal(planTiming('2026-11-28','2026-12-02'),'ahead');assert.equal(planTiming('2026-12-02','2026-12-02'),'same');assert.equal(planTiming('2026-12-03','2026-12-02'),'late');assert.equal(planTiming('','2026-12-02'),'');
});
test('Teacher 360° counts plans saved before the week, not plans for next week, with when they were saved',async()=>{
 const profiles=buildProfiles(await week(),[{name:'Asha',school:S},{name:'Ravi',school:S}],from,to,structuredClone(defaultReportSettings));
 const asha=profiles.find(p=>p.name==='Asha'),ravi=profiles.find(p=>p.name==='Ravi');
 assert.equal(asha.lessonPlans,3);assert.equal(asha.evidence[0].actual,3);
 assert.deepEqual(asha.planTimes,{ahead:1,same:1,late:1});
 assert.deepEqual(asha.evidence[0].files.map(f=>f.plannedDate).sort(),['2026-11-30','2026-12-01','2026-12-02']);
 assert.equal(asha.evidence[0].files.find(f=>f.plannedDate==='2026-12-02').savedOn,'2026-11-28');
 // A remedial class's plan counts under Remedial support, by planned day too.
 assert.equal(ravi.lessonPlans,0);assert.equal(ravi.evidence[3].actual,1);
 // Next week's plan (saved this week) counts next week.
 const next=buildProfiles(await week(),[{name:'Asha',school:S}],'2026-12-07','2026-12-13',structuredClone(defaultReportSettings));
 assert.equal(next[0].lessonPlans,1);assert.equal(next[0].evidence[0].files[0].plannedDate,'2026-12-08');
});
test('School 360° counts the same lesson plans as Teacher 360°',async()=>{
 const entries=await week();
 const data={entries:[{kind:'school',school:S,name:S},...entries],roster:[{name:'Asha',school:S},{name:'Ravi',school:S}],directory:{archives:[]},calendars:{}};
 const {schools}=buildSchoolPortfolio(data,from,to);
 assert.equal(schools[0].categories.preparation,3);assert.equal(schools[0].categories.remedial,1);
});
test('the portal route keeps lesson plans planned in the period and Teacher 360° shows the new column',()=>{
 const route=fs.readFileSync(new URL('../app/api/school-success/portal/route.js',import.meta.url),'utf8');
 assert.match(route,/r\.date>=from&&r\.date<=to\|\|inReportPeriod\(r,from,to\)/);
 const ui=fs.readFileSync(new URL('../app/school-success/ui/report-workspace.jsx',import.meta.url),'utf8');
 assert.match(ui,/Time in the app · usage import/);assert.match(ui,/Lesson documentation · School Success portal/);
 assert.match(ui,/lesson documentation · by planned day/);assert.match(ui,/app time/);
});
