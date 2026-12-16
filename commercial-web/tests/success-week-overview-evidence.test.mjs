// Week overview evidence marks, counts and filter (owner request, 16 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evidenceCount,weekOverview} from '../lib/school-success/weekly-review.js';

test('evidence counts classroom files and written reflections, not the plan picture', () => {
 assert.equal(evidenceCount({planFiles:[{}],activities:[{},{}],writing:[{}],remedial:[],portfolio:[{}],reflections:[{}],writtenReflections:[{}]}),6);
 assert.equal(evidenceCount({planFiles:[{}]}),0);assert.equal(evidenceCount(null),0);
});

test('every lesson in the overview carries its evidence count', () => {
 const l={recordId:'1',teacher:'T',grade:'Grade 2',section:'A',subject:'English',plannedDate:'2026-11-23',submittedAt:'2026-11-22T10:00:00Z',topic:'x',activities:[{}],writing:[],reflections:[],reviews:[]};
 const v=weekOverview([l],[],'2026-11-23');
 assert.equal(v.teachers[0].groups[0].lessons[0].evidence,1);
});

test('the grid shows the camera mark, the counts and the filter', () => {
 const ui=readFileSync(new URL('../app/school-success/ui/review-screens.jsx',import.meta.url),'utf8');
 assert.match(ui,/x\.evidence>0&&<span className="wo-ev" aria-hidden="true"><Camera size=\{11\}\/>\{x\.evidence\}<\/span>/);
 assert.match(ui,/'No evidence shared yet'/);
 assert.match(ui,/<option value="noevidence">Lessons without evidence<\/option>/);
 assert.match(ui,/const noEvidence=x=>x\.periodType!=='substitute'&&!x\.evidence;/);
 assert.match(ui,/'Lessons with evidence'/);assert.match(ui,/of \{n\} with evidence/);
});
