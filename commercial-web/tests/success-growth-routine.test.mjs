// Parent routine form (lib/school-success/growth-routine.js): versions, week 3–4 slots, escaping and safety wording.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ROUTINE_VERSIONS,VERSIONS,ACTIVITY_BANK,bankFor,slotActivity,routineFormHtml} from '../lib/school-success/growth-routine.js';
import {playbook} from '../lib/school-success/growth-playbooks.js';

const pages=h=>(h.match(/<section class="page">/g)||[]).length;

test('two pages per age group, in a fixed order',()=>{
 assert.equal(pages(routineFormHtml({school:'Sunrise Public School'})),4);
 const one=routineFormHtml({school:'Sunrise Public School',versions:['primary']});
 assert.equal(pages(one),2);assert.match(one,/Grade 1 – 5/);assert.doesNotMatch(one,/Nursery – KG/);
 assert.throws(()=>routineFormHtml({school:'X',versions:[]}),/age group/);
 assert.throws(()=>routineFormHtml({school:'  '}),/school’s name/);
});

test('page 1: holistic development, eight areas, example row, most/least, guide, one question',()=>{
 const h=routineFormHtml({school:'Sunrise Public School',versions:['nursery']});
 for(const t of ['सर्वांगीण विकास','Physical','Social &amp; emotional','Communication','Learning habits','Classwork &amp; homework','Other activities','Sleep &amp; rest','At school',
  'Example: walked to school','Most time today','Least time today','A healthy day for this age','Useful time','Think about the day'])assert.ok(h.includes(t),t);
 assert.equal((h.match(/class="q1"/g)||[]).length,1,'one reflection question');
 assert.doesNotMatch(h,/For each hour, write/,'the instruction line was removed (owner)');
 assert.doesNotMatch(h,/Screens<\/span>/,'"Screens" replaced by "Useful time" in the guide');
});

test('page 2: weeks 1–2 fixed, sunday optional, teacher note, one share box, no phone line',()=>{
 const h=routineFormHtml({school:'Sunrise Public School',versions:['primary']});
 for(const t of ['Parent involvement','Learn together','One small habit','Same bedtime, dark room','Morning daylight (optional)','Never look at the sun','* Sunday is optional.',"Teacher&#39;s note","Teacher's note",'Share with the class group'])
  if(t!=="Teacher&#39;s note")assert.ok(h.includes(t),t);
 assert.equal((h.match(/class="sharebox"/g)||[]).length,1);
 assert.doesNotMatch(h,/Call the school office|melatonin|cortisol/i);
 assert.equal((h.match(/Activities from the class teacher/g)||[]).length,2,'weeks 3 and 4 blank by default');
});

test('week 3–4 slots: bank ids for the right age, typed lines trimmed, unknown ids ignored',()=>{
 assert.equal(slotActivity('teach_me','primary').en,'Teach me what you learnt');
 assert.equal(slotActivity('teach_me','nursery'),null,'a primary activity is not printed on the nursery sheet');
 assert.equal(slotActivity('nope','primary'),null);
 assert.equal(slotActivity('', 'primary'),null);
 assert.deepEqual(slotActivity({custom:'  Visit   the library  '},'primary'),{custom:'Visit the library'});
 assert.equal(slotActivity({custom:'x'.repeat(200)},'primary').custom.length,90);
 const h=routineFormHtml({school:'Sunrise Public School',versions:['primary'],weeks:{primary:{3:['teach_me',{custom:'<b>Library</b> & "park"'}]}}});
 assert.match(h,/Teach me what you learnt/);
 assert.match(h,/&lt;b&gt;Library&lt;\/b&gt; &amp; &quot;park&quot;/,'typed text is escaped');
 assert.equal((h.match(/Activities for this week/g)||[]).length,1);
 for(const v of ROUTINE_VERSIONS)assert.ok(bankFor(v).length>=8,v);
 assert.equal(new Set(ACTIVITY_BANK.map(x=>x.id)).size,ACTIVITY_BANK.length);
 for(const x of ACTIVITY_BANK)assert.match(x.hi+x.lineHi,/[ऀ-ॿ]/,x.id);
});

test('school name, colour and QR are escaped or checked',()=>{
 const h=routineFormHtml({school:'<script>x</script> School',colour:'red;}body{display:none',qrSvg:'<svg onload="x()"></svg>'});
 assert.doesNotMatch(h,/<script>x/);assert.match(h,/--main:#2b6d55/,'a bad colour falls back');
 assert.doesNotMatch(h,/onload/,'a QR with handlers is dropped');
 const ok=routineFormHtml({school:'Green Valley',colour:'#8a2433',qrSvg:'<svg viewBox="0 0 1 1"><path d="M0 0h1"/></svg>'});
 assert.match(ok,/--main:#8a2433/);assert.match(ok,/class="qr has"/);assert.match(ok,/Friends looking for a school/);
 assert.match(ok,/>GV</,'initials stand in for a logo');
});

test('guide figures stay as approved, and the playbook counts sheets, not children',()=>{
 assert.deepEqual(VERSIONS.nursery.guide.map(g=>g[2]),['10–13 hours (with nap)','About 3 hours, through the day','20–30 minutes of reading and talk','Drawing, music, small jobs at home']);
 assert.deepEqual(VERSIONS.primary.guide.map(g=>g[2]),['9–12 hours','At least 60 minutes','30 minutes to 1 hour','Reading, hobbies, helping at home']);
 const p=playbook('parent_routine');
 assert.deepEqual(p.metrics,['copies','forms']);assert.equal(p.growthButton,false);
 assert.ok(p.rules.some(r=>/Nothing about a child is entered/.test(r)));
});
