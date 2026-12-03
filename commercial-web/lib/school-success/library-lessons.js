// Library lessons (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4). Each letter of a
// Reading Book has two classes, "Learn E e + Big E" and "Find and Read E e + Small e". Each class is a ready lesson
// plan in the portal's six plan fields (the keys of reflectionPrompts in teacher-flow.js), with timed steps and the
// letter check at the end. Teachers teach it step by step, add it to their plan for one day and period, or plan the
// rest of a group (one class per school day, Monday–Saturday, skipping day-status holidays and exams).
// Pure functions: no database or browser access here. The lesson text is drawn from the book's letter data, so the
// pilot books need no new content and no schema change.
import {reflectionPrompts} from './teacher-flow.js';
import {parsePlanText} from './plan-text.js';
import {NO_PLAN} from './day-status.js';
import {nextSchoolDay,isSunday,addDays} from './planning-guide.js';
import {EXTRA} from './period-number.js';

export const LESSONS=['learn','find'];
export const LIBRARY_SUBJECT='Phonics / Literacy';
export const PLAN_KEYS=reflectionPrompts.map(([k])=>k);
// The plan form allows 650 characters per field (planning-guide.js).
const FIELD_MAX=650;
const clip=s=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>FIELD_MAX?s.slice(0,FIELD_MAX-1).trimEnd()+'…':s;};
const list=(a,n=4)=>(a||[]).slice(0,n).join(', ');

// Teach this lesson: the timed steps of one class (moved here from library-checks-ui.jsx, unchanged).
export function teachSteps(book,l,lesson){
 const all=book.letters,i=all.findIndex(x=>x.lo===l.lo),prev=all.slice(Math.max(0,i-8),i);
 const rev={t:'Revision',m:3,what:prev.length?`Flash the sounds already learnt (${prev.map(x=>x.lo).join(', ')}). Children say each sound and do its action.`:'First letter of the book: greet the class and show the puppet instead.',scr:'rev',prev};
 if(lesson==='learn')return [rev,
  {t:'Story with puppets',m:7,what:`Tell the ${l.letter} story${l.puppet?' with the '+l.puppet+' puppet':''}. Children copy the action; the puppet "forgets" /${l.lo}/ and children remind it.`,story:l.story,scr:'story'},
  {t:'Song & action',m:5,what:`Sing the ${l.letter} rhyme together with the action: ${l.action}.`,rhyme:l.rhyme,scr:'rhyme'},
  {t:'Physical activity',m:7,what:l.activity||`Do the action and say /${l.lo}/ round the class.`,scr:'act'},
  {t:'Worksheet · identify',m:8,what:`Reading Book p.${l.page}: point to ${l.letter} and ${l.lo}, say each picture word.`,scr:'page:learn'},
  {t:'Writing',m:8,what:`Writing Book: write big ${l.letter} in the air, trace it with a finger, then on the four lines.`,scr:'page:big'},
  {t:'Check',m:2,what:l.checkLearn||`Each child does the action and says /${l.lo}/.`,scr:'check',check:true}];
 const w=l.blends.at(-1);
 return [rev,
  {t:'Oral blending',m:5,what:`Say the sounds, children say the word: /${w.split('').join('/-/')}/ → "${w}".`,scr:'blend'},
  {t:'Song & action recap',m:3,what:`Sing the ${l.letter} rhyme once more with the action.`,rhyme:l.rhyme,scr:'rhyme'},
  {t:'Game',m:6,what:l.game||`Find-it race: tap every ${l.letter} and ${l.lo}.`,scr:'act'},
  {t:'Worksheet · find and read',m:10,what:`Reading Book p.${l.page+1}: circle every ${l.letter} and ${l.lo}, then read the blends with the action.`,scr:'page:find'},
  {t:'Writing',m:8,what:`Writing Book: small ${l.lo}, starting at the right line.`,scr:'page:small'},
  {t:'Check',m:3,what:l.checkFind||`Each child reads "${w}".`,scr:'check',check:true}];
}

export const lessonTitle=(l,lesson)=>lesson==='learn'?`Learn ${l.letter} ${l.lo} + Big ${l.letter}`:`Find and Read ${l.letter} ${l.lo} + Small ${l.lo}`;
// "Lesson number and topic" in the saved plan.
export const lessonTopic=(l,lesson)=>`LP ${l.letter} · ${lessonTitle(l,lesson)}`;
export const checkLabel=lesson=>lesson==='learn'?'Sound':'Read, Write';
// Resources shown inside the plan and the Teach steps (not on the card).
export function lessonResources(l,lesson){
 if(lesson==='learn')return [l.story?.length&&'Story',l.rhyme?.length&&'Rhyme',l.videos?.action&&'Action video',l.videos?.rhyme&&'Rhyme video','Flashcards',l.puppet&&'Puppet'].filter(Boolean);
 return [l.videos?.action&&'Action video','Blend cards',l.game&&'Game'].filter(Boolean);
}
// The six plan fields for one class, from the letter's data.
export function lessonPlan(book,l,lesson){
 const w=l.blends?.at(-1)||'';
 if(lesson==='learn')return {
  objective:clip(`Children say the sound /${l.lo}/, do its action (${l.action}), and name pictures that start with /${l.lo}/.`),
  materials:clip(`Reading Book p.${l.page}${l.puppet?', '+l.puppet+' puppet':''}, flashcards (${list(l.words)})${l.videos?.rhyme?', rhyme video':''}, Writing Book (big ${l.letter}), crayons.`),
  teacher:clip(`Tell the ${l.letter} story${l.puppet?' with the puppet':''}. Show the action (${l.action}) and say /${l.lo}/. Point to each picture word and stretch the first sound.`),
  student:clip(`Children do the action and say /${l.lo}/. They say each picture word after the teacher and sing the rhyme with actions.`),
  practice:clip(`${l.activity?l.activity+'. ':''}Write big ${l.letter} in the air, trace it with a finger, then in the Writing Book.`),
  review:clip(`Letter check (Sound): ${l.checkLearn||`each child does the action and says /${l.lo}/`}. Mark only the children who are not secure. Next class: Find and Read ${l.letter} ${l.lo}.`)};
 return {
  objective:clip(`Children find ${l.letter} and ${l.lo} among other letters and read simple blends with /${l.lo}/ (${list(l.blends)}).`),
  materials:clip(`Reading Book p.${l.page+1}, letter cards, blend cards (${list(l.blends)}), Writing Book (small ${l.lo}).`),
  teacher:clip(`Model finding ${l.letter} and ${l.lo} in the grid. Blend the sounds slowly: /${w.split('').join('/-/')}/ → "${w}".`),
  student:clip(`Children circle every ${l.letter} and ${l.lo} and read the blends with a partner, doing the action.`),
  practice:clip(`${l.game?l.game+'. ':''}Write small ${l.lo} on the four lines, starting at the right line.`),
  review:clip(`Letter check (Read, Write): ${l.checkFind||`each child reads "${w}"`} and writes small ${l.lo}. Mark only the children who are not secure. After the last letter of the group: Group check.`)};
}
// The group check as the last class of a group plan.
export function groupCheckPlan(group){
 const letters=group.letters.map(l=>l.letter+' '+l.lo).join(', ');
 return {
  objective:clip(`Check that each child is secure in the sounds, actions, reading and writing of Group ${group.n}: ${letters}.`),
  materials:clip(`Reading Book and Writing Book (Group ${group.n} pages), letter cards and blend cards for ${letters}.`),
  teacher:clip(`Call each child in turn. Children not secure in a letter check come first. For every letter: action and sound, read one blend, write the letter.`),
  student:clip(`While the teacher checks, children revise the Group ${group.n} letters with flashcards and the rhymes.`),
  practice:clip(`Children write the Group ${group.n} letters on the four lines and read the blends to a partner.`),
  review:clip(`Record the Group ${group.n} check child by child in the Library. Re-check only the children not yet secure.`)};
}
export const groupCheckTopic=group=>`LP Group ${group.n} · Group ${group.n} check`;

// One card per class: the data the Activities tab, Teach and Add to plan need.
export function lessonCard(book,l,lesson){
 const steps=teachSteps(book,l,lesson);
 return {key:l.lo+':'+lesson,letter:l.lo,lesson,title:lessonTitle(l,lesson),topic:lessonTopic(l,lesson),minutes:steps.reduce((t,s)=>t+s.m,0),steps,check:checkLabel(lesson),resources:lessonResources(l,lesson),plan:lessonPlan(book,l,lesson)};
}
export const lessonsOf=(book,l)=>LESSONS.map(k=>lessonCard(book,l,k));

// Class "LKG A" → grade and section of the saved plan. The class comes from the Library's class picker.
export function classParts(book,cls){
 const grade=book.grade,rest=String(cls||'').startsWith(grade)?String(cls).slice(grade.length).trim():'';
 return {grade,section:/^[A-H]$/.test(rest)?rest:'Not Applicable'};
}

// Continue (owner decision, 3 December 2026): today's Library lesson if today's plan came from this book; otherwise the
// next class after the last one with a letter check, in book order. Returns {letter, lesson, today} or null.
//   links: [{submissionId, book, letter, lesson}] · todayIds: submission ids of the teacher's plans for today
export function nextLesson(book,checks,{links=[],todayIds=[]}={}){
 const today=links.find(k=>k.book===book.id&&todayIds.includes(k.submissionId)&&LESSONS.includes(k.lesson)&&book.letters.some(l=>l.lo===k.letter));
 if(today)return {letter:today.letter,lesson:today.lesson,today:true};
 const order=book.letters.flatMap(l=>LESSONS.map(lesson=>({letter:l.lo,lesson})));
 let last=-1;order.forEach((x,i)=>{if(checks?.letters?.[x.letter]?.[x.lesson])last=i;});
 const next=order[last+1];
 return next?{...next,today:false}:null;
}

// Plan whole group (owner decision, 3 December 2026): from the chosen letter to the end of its group, then the group
// check, one class per school day (Monday–Saturday) from `start`, skipping the teacher's no-plan days (absent, exam,
// holiday, vacation). A day where the chosen period is already planned is flagged; the teacher can change any date.
//   statuses: resolved day statuses [{date, status}] · taken(date) → Set of period numbers already planned
export function groupSchedule(book,group,fromLetter,{start,period,statuses=[],taken=()=>new Set(),limit=20}){
 const byDate=new Map(statuses.map(s=>[s.date,s]));
 const from=Math.max(0,group.letters.findIndex(l=>l.lo===fromLetter));
 const classes=[...group.letters.slice(from).flatMap(l=>LESSONS.map(lesson=>({kind:'lesson',letter:l.lo,lesson,title:lessonTitle(l,lesson)}))),{kind:'check',title:`Group ${group.n} check`}].slice(0,limit);
 const rows=[];let d=start;while(isSunday(d))d=addDays(d,1);
 for(const c of classes){
  for(let guard=0;guard<120;guard++){const s=byDate.get(d);if(!s||!NO_PLAN.has(s.status))break;rows.push({skipped:true,date:d,status:s});d=nextSchoolDay(d);}
  rows.push({...c,date:d,clash:period<EXTRA&&taken(d).has(period)});
  d=nextSchoolDay(d);
 }
 return rows;
}

// Library-plan links (append-only success_entries rows, docs/school-success-library-v2.md §4).
export const LINK_KIND='library-plan-link';
export const linkId=submissionId=>LINK_KIND+'-'+submissionId;
const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
// Whether a saved plan's six fields differ from the Library lesson it was filled from ("From Library · edited").
export function planEdited(planText,plan){
 const got=Object.fromEntries(parsePlanText(planText).map(s=>[s.key,s.text]));
 return PLAN_KEYS.some(k=>norm(got[k])!==norm(plan[k]));
}
// One stored link row → {submissionId, book, version, letter, lesson, title, edited, at} or null.
export function parseLink(row){
 let p;try{p=JSON.parse(row.payload);}catch{return null;}
 if(!p||typeof p.teacher!=='string'||typeof p.book!=='string'||!(LESSONS.includes(p.lesson)||p.lesson==='group-check'))return null;
 const submissionId=String(row.id||'').slice(LINK_KIND.length+1);
 if(!/^[0-9a-f-]{36}$/i.test(submissionId))return null;
 return {submissionId,teacher:p.teacher,book:p.book,version:Number(p.version)||0,letter:String(p.letter||''),group:Number(p.group)||0,lesson:p.lesson,title:String(p.title||'').slice(0,200),edited:!!p.edited,at:row.updated||''};
}
export const linkLabel=k=>k?(k.edited?'From Library · edited':'From Library'):'';

// Teacher 360° and School 360° (owner decision, 3 December 2026): lesson plans saved from the Library show
// "📚 From Library" or "📚 From Library · edited", a line inside the opened lesson, and a "From Library" figure.
// A tag is shown only when a link row exists for that exact plan (same school, teacher and submission id), so plans
// teachers write themselves never show it.
export const linkKey=(school,teacher,submissionId)=>JSON.stringify([school,teacher,submissionId]);
export function linkIndex(links,school){
 const map=new Map();
 for(const k of links||[])if(k&&k.teacher&&k.submissionId)map.set(linkKey(school,k.teacher,k.submissionId),k);
 return map;
}
export const libraryLinkOf=(lesson,index)=>index?.get(linkKey(lesson.school,lesson.teacher,lesson.submissionId))||null;
export function libraryLine(k){
 if(!k)return '';
 const book=[k.bookTitle||'Library book',k.version?`(v${k.version})`:''].filter(Boolean).join(' ');
 return [book,k.group?`Group ${k.group}`:'',k.title].filter(Boolean).join(' · ')+(k.edited?'. The teacher changed the plan before saving.':'. Saved as in the book.');
}
export function librarySummary(lessons,index){
 let count=0,edited=0;
 for(const l of lessons){const k=libraryLinkOf(l,index);if(k){count++;if(k.edited)edited++;}}
 return {count,edited};
}
