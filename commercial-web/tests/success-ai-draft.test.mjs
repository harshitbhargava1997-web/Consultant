// Review drafts by copy and paste (owner decision, 6 December 2026): names hidden in the copied text, the reply read
// back into the form, and the quoted lines found and highlighted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMasker,weeklyCopy,periodCopy,parseReply,matchLines,norm,WEEKLY_INSTRUCTIONS,PERIOD_INSTRUCTIONS} from '../lib/school-success/ai-draft.js';

const lesson=(id,date,n,o={})=>({recordId:String(id),plannedDate:date,dayNumber:n,grade:'Grade 2',section:'B',subject:'Mathematics',topic:o.topic||'Subtraction with borrowing',periodType:o.type||'regular',
 plan:{fields:[{key:'objective',label:'Why — learning objective',text:o.objective||'Students subtract 2-digit numbers with borrowing.'},{key:'practice',label:'Practice & apply',text:o.practice||''}],notes:''},
 writtenReflections:o.refl?[{url:'u'+id,answers:o.refl}]:[],reflections:o.audio?[{url:'a'+id,label:'Recording'}]:[],activities:[],writing:[]});
const masker=makeMasker({teacher:'Rakesh Verma',school:'Sunrise Public School',colleagues:['Rakesh Verma','Meera Joshi'],students:['Riya','Aman','Rakesh']});

test('names are hidden: teacher T1, school S1, colleagues and students, phone numbers and emails',()=>{
 const {mask}=masker;
 assert.equal(mask('Rakesh Verma at Sunrise Public School asked Meera for help.'),'T1 at S1 asked a colleague for help.');
 assert.equal(mask('Riya and aman finished; Verma sir checked. Riya\'s work was neat.'),'a student and a student finished; T1 sir checked. a student\'s work was neat.');
 assert.equal(mask('Call 98765 43210 or mail x.y@school.in'),'Call [number] or mail [email]');
 // Whole words only.
 assert.equal(mask('Amanat and Riyaz'),'Amanat and Riyaz');
 assert.deepEqual(masker.names,{T1:'Rakesh Verma',S1:'Sunrise Public School'});
});

test('the weekly copy has the instructions, coded lessons, no names, and marks missing or spoken reflections',()=>{
 const lessons=[lesson(11,'2026-11-23',3,{refl:{achievement:'Riya did all sums.',nextStep:'Aman needs help.'}}),lesson(12,'2026-11-25',3,{audio:true}),lesson(13,'2026-11-27',3),lesson(14,'2026-11-27',6,{type:'substitute'})];
 const {text,refs}=weeklyCopy({lessons,from:'2026-11-23',to:'2026-11-29',mask:masker.mask});
 assert.ok(text.startsWith(WEEKLY_INSTRUCTIONS));
 assert.deepEqual(Object.keys(refs),['L1','L2','L3']);
 assert.match(text,/\[L1\] Monday, 23 Nov 2026 · Period 3|\[L1\] Monday 23 Nov 2026 · Period 3/);
 assert.match(text,/\(1\) a student did all sums\.\n\(2\) a student needs help\./);
 assert.match(text,/\[L2\][^]*After-class reflection: recording only \(not included\)/);
 assert.match(text,/\[L3\][^]*After-class reflection: Not submitted/);
 assert.match(text,/3 periods/);
 assert.doesNotMatch(text,/Riya|Aman|Rakesh|Sunrise|SUBSTITUTE/);
 assert.doesNotMatch(text,/https?:|u11|a12/);
 const one=periodCopy({lesson:lessons[0],mask:masker.mask});
 assert.ok(one.text.startsWith(PERIOD_INSTRUCTIONS));
 assert.deepEqual(Object.keys(one.refs),['L1']);
});

const refs={L1:lesson(11,'2026-11-23',3,{refl:{achievement:'Many students subtract the smaller digit from the bigger digit. Riya got all sums right.',nextStep:'I will repeat the topic.'}}),L2:lesson(12,'2026-11-25',3,{objective:'Repeat subtraction.'})};
const reply=`**PLANNING:** C
Planning feedback: Your objective in L2 only names the topic. T1, try writing what students will be able to do.
EXECUTION: B
Execution feedback: You noticed a clear misconception.

You wrote one reflection.
Focus for next week: Use base-ten blocks before written sums.
Lines to highlight:
- [L2] "Repeat subtraction."
- [L1] students subtract the smaller digit from the bigger digit
- [L1] a student got all sums right
- [L1] This line is not in the plan at all`;

test('the reply fills the form: ratings, notes, focus, names and lesson codes put back',()=>{
 const r=parseReply(reply,{kind:'weekly',names:masker.names,refs});
 assert.deepEqual(r.planning,{level:'C',note:'Your objective in the Wednesday lesson (P3) only names the topic. Rakesh Verma, try writing what students will be able to do.'});
 assert.deepEqual(r.execution,{level:'B',note:'You noticed a clear misconception.\n\nYou wrote one reflection.'});
 assert.equal(r.focus,'Use base-ten blocks before written sums.');
 assert.equal(r.lines.length,4);
 assert.deepEqual(r.lines[0],{ref:'L2',text:'Repeat subtraction.'});
 assert.deepEqual(r.missing,[]);
 assert.deepEqual(r.unknownCodes,[]);
});

test('"Not enough evidence" leaves Execution unrated; missing parts and unknown codes are reported',()=>{
 const r=parseReply('PLANNING: B\nPlanning feedback: Clear outcome.\nEXECUTION: Not enough evidence\nExecution feedback: No reflections were written.\nLines to highlight:\n- None',{kind:'weekly',refs});
 assert.equal(r.execution,null);
 assert.equal(r.noEvidence,true);
 assert.equal(r.executionNote,'No reflections were written.');
 assert.deepEqual(r.missing,['Focus for next week']);
 assert.deepEqual(r.lines,[]);
 const odd=parseReply('PLANNING: A\nPlanning feedback: Good, as T2 said in L7.\nEXECUTION: (B)\nExecution feedback: ok',{kind:'period',refs:{L1:refs.L1}});
 assert.deepEqual(odd.unknownCodes,['L7','T2']);
 assert.equal(odd.execution.level,'B');
 assert.deepEqual(parseReply('Sorry, I cannot help.',{kind:'period'}).missing,['Planning rating','Execution rating']);
 const long=parseReply('PLANNING: A\nPlanning feedback: '+'x'.repeat(1600)+'\nEXECUTION: A\nExecution feedback: fine',{kind:'period'});
 assert.equal(long.planning.note.length,1500);
 assert.deepEqual(long.tooLong,['Planning feedback']);
});

test('quoted lines mark the whole sentence that holds them; lines not found are listed',()=>{
 const r=parseReply(reply,{kind:'weekly',names:masker.names,refs});
 const {marks,notFound}=matchLines(r.lines,{refs,mask:masker.mask});
 assert.deepEqual(marks,[
  {record:'12',field:'objective',text:'Repeat subtraction.'},
  {record:'11',field:'reflection.achievement',text:'Many students subtract the smaller digit from the bigger digit.'},
  {record:'11',field:'reflection.achievement',text:'Riya got all sums right.'}
 ]);
 // Only the first three lines are used (the fourth is ignored); the third quotes a hidden student's name as "a student"
 // and is found through the masked text.
 assert.deepEqual(notFound,[]);
 const again=matchLines([{ref:'L1',text:'a student got all sums right'},{ref:'',text:'Not in the plans'}],{refs,mask:masker.mask});
 assert.deepEqual(again.marks,[{record:'11',field:'reflection.achievement',text:'Riya got all sums right.'}]);
 assert.deepEqual(again.notFound,['Not in the plans']);
 assert.equal(norm('  “Repeat — subtraction.”  '),'repeat - subtraction');
});

test('codes in brackets are dropped from the feedback; the instructions keep codes out of the feedback',()=>{
 const r=parseReply(`PLANNING: B
Planning feedback: The one to tighten is Monday's period (L1), where the outcome is hard to observe. Both revision lessons (L1, L2) use the board. See also (L9). In L2 you used matching.
EXECUTION: Not enough evidence
Execution feedback: None.
Focus for next week: Write a reflection after every class.
Lines to highlight:

* [L1] Students name 10 classroom objects`,{kind:'weekly',refs});
 assert.equal(r.planning.note,"The one to tighten is Monday's period, where the outcome is hard to observe. Both revision lessons use the board. See also (L9). In the Wednesday lesson (P3) you used matching.");
 assert.deepEqual(r.unknownCodes,['L9']);
 assert.deepEqual(r.lines,[{ref:'L1',text:'Students name 10 classroom objects'}]);
 for(const t of [WEEKLY_INSTRUCTIONS,PERIOD_INSTRUCTIONS]){
  assert.match(t,/never by its code/);assert.match(t,/Do not mention these rules/);
  assert.match(t,/topic matches .*learning outcome/);assert.match(t,/Never quote the portal's labels/);
 }
});
