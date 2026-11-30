// One filter bar on every page (owner decision, 30 November 2026): Consultant (Super Admin), School and Period, with
// This week as the default and custom ranges of up to 100 days.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {presetRange,presetOf,rangeProblem,periodLabel,rangeText,inPeriod,daysIn,PRESETS,MAX_DAYS,DEFAULT_PERIOD} from '../lib/school-success/periods.js';
import {scopeData} from '../lib/school-success/scope.js';

const TODAY='2026-11-30'; // a Monday

test('presets: weeks run Monday to Sunday; months are whole months; last 3 months stays under 100 days', () => {
 assert.equal(DEFAULT_PERIOD,'thisWeek');
 assert.deepEqual(presetRange('thisWeek',TODAY),{from:'2026-11-30',to:'2026-12-06'});
 assert.deepEqual(presetRange('thisWeek','2026-12-06'),{from:'2026-11-30',to:'2026-12-06'},'Sunday is in the same week');
 assert.deepEqual(presetRange('lastWeek',TODAY),{from:'2026-11-23',to:'2026-11-29'});
 assert.deepEqual(presetRange('thisMonth',TODAY),{from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual(presetRange('lastMonth','2026-01-15'),{from:'2025-12-01',to:'2025-12-31'},'across a year');
 assert.deepEqual(presetRange('lastMonth','2026-03-31'),{from:'2026-02-01',to:'2026-02-28'});
 assert.deepEqual(presetRange('last3Months',TODAY),{from:'2026-09-01',to:'2026-11-30'});
 for(const d of ['2026-01-31','2026-03-31','2026-05-31','2026-08-31','2026-12-31']){const r=presetRange('last3Months',d);assert.ok(daysIn(r.from,r.to)<=MAX_DAYS,d+' '+daysIn(r.from,r.to));}
 for(const [k] of PRESETS){const r=presetRange(k,TODAY);assert.equal(presetOf(r.from,r.to,TODAY),k);}
 assert.equal(presetOf('2026-11-03','2026-11-20',TODAY),'custom');
});

test('custom ranges and labels', () => {
 assert.equal(rangeProblem('2026-09-01','2026-12-09'),'','exactly 100 days');
 assert.match(rangeProblem('2026-09-01','2026-12-10'),/at most 100 days/);
 assert.match(rangeProblem('2026-11-20','2026-11-10'),/on or before/);
 assert.match(rangeProblem('','2026-11-10'),/both dates/);
 assert.match(rangeProblem('2026-02-30','2026-03-02'),/both dates/);
 assert.equal(periodLabel('2026-11-30','2026-12-06',TODAY),'This week · 30 Nov – 6 Dec');
 assert.equal(periodLabel('2026-11-03','2026-11-20',TODAY),'Custom · 3 Nov – 20 Nov');
 assert.equal(rangeText('2025-12-15','2026-01-10',TODAY),'15 Dec 2025 – 10 Jan 2026');
 assert.equal(inPeriod('2026-11-18','2026-11-01','2026-11-30'),true);
 assert.equal(inPeriod('2026-11-18T10:00:00Z','2026-11-18','2026-11-18'),true,'timestamps count by their date');
 assert.equal(inPeriod('2026-10-31','2026-11-01','2026-11-30'),false);assert.equal(inPeriod('','2026-11-01','2026-11-30'),false);
});

test('consultant scope narrows every list in one place', () => {
 const data={actor:{},period:{from:'a',to:'b'},
  entries:[{kind:'school',name:'A'},{kind:'call',school:'A'},{kind:'call',school:'B'}],archivedEntries:[{school:'B'},{school:'A'}],
  members:[{school:'A',name:'x'},{school:'B',name:'y'}],roster:[{school:'B',name:'z'}],archivedRoster:[],
  directory:{schools:['A','B'],teachers:[{school:'A',name:'x'},{school:'B',name:'y'}],members:[{school:'B'}],archives:[{school:'B'}],removed:[]}};
 assert.equal(scopeData(data,null),data,'no consultant chosen: unchanged');
 const s=scopeData(data,new Set(['A']));
 assert.deepEqual(s.entries.map(r=>r.school||r.name),['A','A']);assert.deepEqual(s.archivedEntries,[{school:'A'}]);
 assert.deepEqual(s.members,[{school:'A',name:'x'}]);assert.deepEqual(s.roster,[]);
 assert.deepEqual(s.directory.schools,['A']);assert.deepEqual(s.directory.teachers,[{school:'A',name:'x'}]);assert.deepEqual(s.directory.archives,[]);
 assert.equal(s.actor,data.actor);assert.equal(s.period,data.period);
});

test('portal: This week by default, one bar, data scoped, period on visits, CRM and reviews; principals unchanged', () => {
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/useState\(\(\) => presetRange\('thisWeek', today\(\)\)\.from\)/);
 assert.match(portal,/\{isAdmin && <FilterBar /);assert.doesNotMatch(portal,/Dates changed\. Refresh data/);
 assert.match(portal,/const scopeSet = data\?\.actor\?\.isSuperAdmin && consultant \?/,'only Super Admin narrows by consultant');
 for(const c of ['SchoolCRMPage','CRMWorkspace initialRecord={crmRecord}','SchoolDirectory','SchoolPortfolio periodInBar','ReportWorkspace periodInBar','LessonReviewWorkspace periodInBar key={school}','ReviewScreens key={school + from + to}'])
  assert.match(portal,new RegExp('<'+c.replace(/[{}+]/g,m=>'\\'+m)+' [^>]*data=\\{shown\\}'),c);
 assert.match(portal,/<MyDay data=\{data\} schools=\{allSchools\} school=\{school\} who=\{consultant\} setWho=\{chooseConsultant\}/);
 assert.match(portal,/visits\.filter\(r => inPeriod\(r\.date, from, to\)\)\.filter\(search\)/);
 assert.match(portal,/if \(data\.actor\.leader && page !== 'Lesson documentation'\)\n?\s*return <main className="teacher-app-shell leader-shell"><LeaderApp data=\{data\}/,'principals keep their own dashboard');
 const crm=readFileSync(new URL('../app/school-success/ui/school-crm-page.jsx',import.meta.url),'utf8');
 assert.match(crm,/const inRange=i=>allHistory\|\|!from\|\|i\.pinned\|\|inPeriod\(i\.date,from,to\);/);
 const leader=readFileSync(new URL('../app/school-success/ui/leader-app.jsx',import.meta.url),'utf8');
 assert.doesNotMatch(leader,/FilterBar|periodInBar/);
});

test('360° pages open on This month until a period is picked in the bar', async () => {
 const {pageDefaultPeriod}=await import('../lib/school-success/periods.js');
 assert.deepEqual(['Overview','School CRM','School 360°','Teacher 360°','Lesson reviews','Classroom visits'].map(pageDefaultPeriod),['thisWeek','thisWeek','thisMonth','thisMonth','thisWeek','thisWeek']);
 const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/if \(!periodTouched\) \{ const r = presetRange\(pageDefaultPeriod\(p\), today\(\)\); if \(r\.from !== from \|\| r\.to !== to\) choosePeriod\(r, false\); \}/);
 assert.match(portal,/function choosePeriod\(range, picked = true\) \{ if \(picked\) setPeriodTouched\(true\);/,'a period picked in the bar stays on every page');
 assert.match(portal,/onPeriod=\{choosePeriod\}/);
});
