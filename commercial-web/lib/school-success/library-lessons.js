// Library lessons (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4). Each letter of a
// Reading Book has two reference lessons (owner decision, 3 December 2026): "Reading E e" (about 35 minutes: a 2–3
// minute "form the letter" step instead of writing, so more time goes to blending) and "Writing E e" (about 18
// minutes, after reading, in the children's copies). Each is a ready plan in the portal's six plan fields (the keys of
// reflectionPrompts in teacher-flow.js) with six timed steps and the letter check at the end.
// The lesson is a reference: the teacher decides how many days to spend on it (1 to 3), picks the date and period of
// each day, and the steps are shared out across the days (the teacher can move a step; the check is always on the
// last day). Each day is saved as an ordinary lesson plan. Plan whole group does the same for a whole group, with
// separate days per letter and periods for reading and writing.
// Earlier plans, links and checks made with the first two classes ("Learn E e + Big E", "Find and Read E e + Small e",
// keys learn/find) stay valid: their titles, plans and checks are kept below unchanged.
// Pure functions: no database or browser access here. The lesson text is drawn from the book's letter data, so the
// pilot books need no new content and no schema change.
import {reflectionPrompts} from './teacher-flow.js';
import {parsePlanText} from './plan-text.js';
import {NO_PLAN} from './day-status.js';
import {nextSchoolDay,isSunday,addDays} from './planning-guide.js';
import {EXTRA} from './period-number.js';
import {readLayout,pagesFor,filled} from './library-layout.js';

export const LESSONS=['read','write'];
export const OLD_LESSONS=['learn','find'];
// A Chapter book (owner decision, 3 December 2026) has one lesson per item, drawn from its own pages and blocks,
// with the item's objective and check from the book; its group check is the unit check ("Chapter 1 check").
export const CHAPTER_LESSON='lesson';
export const ALL_LESSONS=[...LESSONS,...OLD_LESSONS,CHAPTER_LESSON];
export const isChapter=book=>book?.kind==='chapter';
export const lessonsFor=book=>isChapter(book)?[CHAPTER_LESSON]:LESSONS;
export const unitOf=book=>isChapter(book)?readLayout(book.layout,'chapter'):{unit:'Group',item:'Letter'};
export const MAX_DAYS=3;
export const LIBRARY_SUBJECT='Phonics / Literacy';
export const PLAN_KEYS=reflectionPrompts.map(([k])=>k);
// The plan form allows 650 characters per field (planning-guide.js).
const FIELD_MAX=650;
const clip=s=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>FIELD_MAX?s.slice(0,FIELD_MAX-1).trimEnd()+'…':s;};
const list=(a,n=4)=>(a||[]).slice(0,n).join(', ');
const sounds=w=>'/'+String(w||'').split('').join('/-/')+'/';
const dot=s=>{s=String(s||'').trim();return !s||/[.!?…]["”]?$/.test(s)?s:s+'.';};

// A Chapter book item: its pages that have something in them, each with only its filled blocks.
// Super Admin only blocks (phoneme master, 4 December 2026) and pages made only of them are never part of a lesson.
const adminPage=p=>p.blocks.length>0&&p.blocks.every(b=>b.admin);
function chapterPages(book,l){const lay=readLayout(book.layout,'chapter');return {lay,pages:pagesFor(lay,l).filter(p=>!adminPage(p)).map(p=>({...p,blocks:p.blocks.filter(b=>!b.admin&&filled(l.extra?.[b.id]))}))};}
const short=(s,n=70)=>{s=String(s||'');return s.length>n?s.slice(0,n-1).trimEnd()+'…':s;};
function blockLine(b,v){
 const name=b.label.toLowerCase();
 if(b.kind==='words')return `say the ${name} (${list(v,6)})`;
 if(b.kind==='lines')return `read the ${name} together ("${short(v[0],50)}"${v.length>1?' …':''})`;
 if(b.kind==='picture')return `talk about the ${name}`;
 if(b.kind==='video')return `watch the ${name}`;
 if(b.kind==='script')return `follow the ${name} (${v.length} lines)`;
 if(b.kind==='note')return `${b.label}: ${short(v,160).replace(/[.!?]+$/,'')}`;
 return `${b.label}: "${short(v)}"`;
}
const mates=(book,l)=>book.letters.filter(x=>x.group===l.group);
const nextInUnit=(book,l)=>{const m=mates(book,l);return m[m.findIndex(x=>x.lo===l.lo)+1]||null;};
const chapterCheck=l=>dot(l.check||`Each child answers one question about ${l.title}`);
function chapterSteps(book,l){
 const {lay,pages}=chapterPages(book,l),m=mates(book,l),i=m.findIndex(x=>x.lo===l.lo),prev=m.slice(Math.max(0,i-3),i);
 return [
  {t:'Revision',m:3,what:prev.length?`Recall ${prev.map(x=>x.title).join(', ')}: children say one thing they remember.`:`First ${lay.item.toLowerCase()} of ${lay.unit} ${l.group}: ask children what they already know about ${l.title}.`,scr:'rev',prev},
  ...pages.map(p=>({t:p.title,m:Math.min(10,Math.max(4,2+2*p.blocks.length)),what:p.blocks.length?`Show the "${p.title}" page: ${p.blocks.map(b=>blockLine(b,l.extra[b.id])).join('; ')}.`:`Show the "${p.title}" page and talk about it.`,scr:'page:'+p.id})),
  {t:'Check',m:4,what:chapterCheck(l)+' Mark only children not yet secure.',scr:'check',check:true}];
}
function chapterPlan(book,l){
 const {lay,pages}=chapterPages(book,l),bs=pages.flatMap(p=>p.blocks),of=k=>bs.filter(b=>b.kind===k),v=b=>l.extra[b.id],names=k=>of(k).map(b=>b.label.toLowerCase()).join(' and ');
 const titles=pages.map(p=>p.title).join(', ')||l.title,next=nextInUnit(book,l),it=lay.item.toLowerCase();
 const doing=[of('words').length&&'say and point to the '+names('words'),of('lines').length&&'read the '+names('lines')+' with the teacher',of('picture').length&&'talk about the pictures',of('video').length&&'watch and talk about the video'].filter(Boolean);
 return {
  objective:clip(l.objective||`Children explore ${l.title} (${lay.unit} ${l.group}) and show what they learnt in the lesson check.`),
  materials:clip(`${book.title}: ${titles}${of('words').length?', word cards ('+of('words').map(b=>list(v(b),8)).join('; ')+')':''}${of('video').length?', video':''}.`),
  teacher:clip(`Go through the pages in order: ${titles}. ${of('note').map(b=>dot(v(b))).join(' ')}`),
  student:clip(doing.length?`Children ${doing.join(', ')}.`:`Children take part in ${l.title}.`),
  practice:clip([...of('words').map(b=>`${b.label}: ${list(v(b),12)}.`),...of('lines').map(b=>`${b.label}: ${v(b).join(' ')}`)].join(' ')||`Children talk about ${l.title} with a partner.`),
  review:clip(`Lesson check: ${chapterCheck(l)} Mark only the children who are not secure. ${next?`Next: ${next.title}.`:`After the last ${it} of ${lay.unit} ${l.group}: ${lay.unit} ${l.group} check.`}`)};
}

// Teach this lesson: the timed steps of one lesson.
export function teachSteps(book,l,lesson){
 if(isChapter(book))return chapterSteps(book,l);
 const all=book.letters,i=all.findIndex(x=>x.lo===l.lo),prev=all.slice(Math.max(0,i-8),i),w=l.blends?.at(-1)||l.lo;
 if(lesson==='read'){
  const last=prev.at(-1),two=(last?.blends||[]).slice(0,2);
  return [
   {t:'Revision',m:4,what:prev.length?`Flash the sounds already learnt (${prev.map(x=>x.lo).join(', ')}). Children say each sound and do its action${two.length?`, then read ${two.join(' and ')}`:''}.`:'First letter of the book: greet the class and show the puppet instead.',scr:'rev',prev},
   {t:'Story & song',m:8,what:`Tell the ${l.letter} story${l.puppet?' with the '+l.puppet+' puppet':''}; the puppet "forgets" /${l.lo}/ and children remind it. Sing the rhyme with the action: ${l.action}.`,story:l.story,rhyme:l.rhyme,scr:'story'},
   {t:'Picture words',m:6,what:`Reading Book p.${l.page}: point to ${l.letter} and ${l.lo}; say each picture word (${list(l.words)}), stretching the /${l.lo}/.`,scr:'page:learn'},
   {t:'Form the letter',m:3,what:`Write ${l.letter} and ${l.lo} in the air, then trace them on the table with a finger, saying /${l.lo}/ each time. No pencil.`,scr:'form'},
   {t:'Blend and read',m:10,what:`Oral blending first (${sounds(w)} → "${w}"), then Reading Book p.${l.page+1}: circle every ${l.letter} and ${l.lo}, and read ${list(l.blends,8)} with a partner.`,scr:'page:find'},
   {t:'Check',m:4,what:readCheck(l)+' Mark only children not yet secure.',scr:'check',check:true}];
 }
 if(lesson==='write')return [
  {t:'Warm-up',m:2,what:'Finger rhyme and shoulder rolls; show the pencil grip (pinch and hold).',scr:'form'},
  {t:'Air writing',m:2,what:`Children write big ${l.letter} and small ${l.lo} in the air with the formation talk, saying /${l.lo}/ (whole arm: gross motor).`,scr:'form'},
  {t:'Tactile tracing',m:3,what:`Children trace big ${l.letter} and small ${l.lo} with one finger on sandpaper letters or in a sand, salt or rice tray, saying /${l.lo}/ each time. This builds the finger control the pencil needs (fine motor).`,scr:'page:big'},
  {t:'Model',m:2,what:`Write ${l.letter} and ${l.lo} on four lines on the board. The writing pages show the model.`,scr:'page:big'},
  {t:`Big ${l.letter} in copies`,m:4,what:`A row of big ${l.letter} on the four lines, starting at the top line. Check each child's grip and starting point.`,scr:'page:big'},
  {t:`Small ${l.lo} in copies`,m:4,what:`A row of small ${l.lo}, starting at the right line.`,scr:'page:small'},
  {t:'Check',m:2,what:`Each child writes ${l.letter} ${l.lo} once. Mark only children not yet secure.`,scr:'check',check:true}];
 // Earlier classes (learn / find), kept unchanged for plans saved with them.
 const rev={t:'Revision',m:3,what:prev.length?`Flash the sounds already learnt (${prev.map(x=>x.lo).join(', ')}). Children say each sound and do its action.`:'First letter of the book: greet the class and show the puppet instead.',scr:'rev',prev};
 if(lesson==='learn')return [rev,
  {t:'Story with puppets',m:7,what:`Tell the ${l.letter} story${l.puppet?' with the '+l.puppet+' puppet':''}. Children copy the action; the puppet "forgets" /${l.lo}/ and children remind it.`,story:l.story,scr:'story'},
  {t:'Song & action',m:5,what:`Sing the ${l.letter} rhyme together with the action: ${l.action}.`,rhyme:l.rhyme,scr:'rhyme'},
  {t:'Physical activity',m:7,what:l.activity||`Do the action and say /${l.lo}/ round the class.`,scr:'act'},
  {t:'Worksheet · identify',m:8,what:`Reading Book p.${l.page}: point to ${l.letter} and ${l.lo}, say each picture word.`,scr:'page:learn'},
  {t:'Writing',m:8,what:`Writing Book: write big ${l.letter} in the air, trace it with a finger, then on the four lines.`,scr:'page:big'},
  {t:'Check',m:2,what:l.checkLearn||`Each child does the action and says /${l.lo}/.`,scr:'check',check:true}];
 return [rev,
  {t:'Oral blending',m:5,what:`Say the sounds, children say the word: ${sounds(w)} → "${w}".`,scr:'blend'},
  {t:'Song & action recap',m:3,what:`Sing the ${l.letter} rhyme once more with the action.`,rhyme:l.rhyme,scr:'rhyme'},
  {t:'Game',m:6,what:l.game||`Find-it race: tap every ${l.letter} and ${l.lo}.`,scr:'act'},
  {t:'Worksheet · find and read',m:10,what:`Reading Book p.${l.page+1}: circle every ${l.letter} and ${l.lo}, then read the blends with the action.`,scr:'page:find'},
  {t:'Writing',m:8,what:`Writing Book: small ${l.lo}, starting at the right line.`,scr:'page:small'},
  {t:'Check',m:3,what:l.checkFind||`Each child reads "${w}".`,scr:'check',check:true}];
}
// The Reading check: the book's two check cells when present, otherwise action, sound and one word.
function readCheck(l){
 const w=l.blends?.at(-1)||'';
 if(l.checkLearn||l.checkFind)return [dot(l.checkLearn||`Each child does the action and says /${l.lo}/`),dot(l.checkFind||`Each child reads "${w}"`)].join(' ');
 return `Each child does the action and says /${l.lo}/, and reads one word (${w}).`;
}

const TITLES={lesson:l=>l.title,read:l=>`Reading ${l.letter} ${l.lo}`,write:l=>`Writing ${l.letter} ${l.lo}`,learn:l=>`Learn ${l.letter} ${l.lo} + Big ${l.letter}`,find:l=>`Find and Read ${l.letter} ${l.lo} + Small ${l.lo}`};
// "Reading E e", or "Reading E e · day 1 of 2" for one day of a lesson spread over several days.
export const lessonTitle=(l,lesson,day=1,days=1)=>(TITLES[lesson]||TITLES.read)(l)+(days>1?` · day ${day} of ${days}`:'');
// "Lesson number and topic" in the saved plan.
export const lessonTopic=(l,lesson,day=1,days=1)=>lesson===CHAPTER_LESSON?`LP · ${lessonTitle(l,lesson,day,days)}`:`LP ${l.letter} · ${lessonTitle(l,lesson,day,days)}`;
export const checkLabel=lesson=>({read:'Sound, Read',write:'Write',learn:'Sound',find:'Read, Write',lesson:'Lesson check'})[lesson]||'';
// Resources shown inside the plan and the Teach steps (not on the card).
export function lessonResources(l,lesson,book){
 if(lesson===CHAPTER_LESSON){const bs=chapterPages(book,l).pages.flatMap(p=>p.blocks),has=k=>bs.some(b=>b.kind===k);return ['Book pages',has('picture')&&'Pictures',has('video')&&'Video',has('words')&&'Word cards'].filter(Boolean);}
 if(lesson==='read')return [l.story?.length&&'Story',l.rhyme?.length&&'Rhyme',l.videos?.action&&'Action video',l.videos?.rhyme&&'Rhyme video','Flashcards','Blend cards',l.puppet&&'Puppet'].filter(Boolean);
 if(lesson==='write')return ['Writing pages','Sandpaper letters or sand tray','Copies with four lines','Board'];
 if(lesson==='learn')return [l.story?.length&&'Story',l.rhyme?.length&&'Rhyme',l.videos?.action&&'Action video',l.videos?.rhyme&&'Rhyme video','Flashcards',l.puppet&&'Puppet'].filter(Boolean);
 return [l.videos?.action&&'Action video','Blend cards',l.game&&'Game'].filter(Boolean);
}
// The six plan fields for one lesson, from the letter's data.
export function lessonPlan(book,l,lesson){
 if(isChapter(book))return chapterPlan(book,l);
 const w=l.blends?.at(-1)||'';
 if(lesson==='read')return {
  objective:clip(`Children say /${l.lo}/ with its action (${l.action}), recognise ${l.letter} and ${l.lo}, and blend and read simple words with /${l.lo}/ (${list(l.blends)}).`),
  materials:clip(`Reading Book p.${l.page}–${l.page+1}${l.puppet?', '+l.puppet+' puppet':''}, flashcards (${list(l.words)}), blend cards (${list(l.blends)})${l.videos?.rhyme?', rhyme video':''}.`),
  teacher:clip(`Tell the ${l.letter} story${l.puppet?' with the puppet':''} and sing the rhyme with the action. Model stretching /${l.lo}/ in the picture words and blending slowly: ${sounds(w)} → "${w}".`),
  student:clip(`Children do the action and say /${l.lo}/, say the picture words, form ${l.letter} and ${l.lo} in the air and on the table, circle every ${l.letter} and ${l.lo}, and read the blends with a partner.`),
  practice:clip(`Blend and read ${list(l.blends,8)}.${l.activity?' '+dot(l.activity):''}${l.game?' '+dot(l.game):''}`),
  review:clip(`Letter check (Sound, Read): ${readCheck(l)} Mark only the children who are not secure. Next: Writing ${l.letter} ${l.lo}.`)};
 if(lesson==='write')return {
  objective:clip(`Children form big ${l.letter} and small ${l.lo} correctly on four lines with a good pencil grip.`),
  materials:clip(`Writing pages (big ${l.letter} and small ${l.lo}) as the model, sandpaper letters or a sand, salt or rice tray, copies with four lines, pencils, board.`),
  teacher:clip(`Show the pencil grip. Model big ${l.letter} and small ${l.lo} in the air and on four lines on the board, saying /${l.lo}/. Walk round and check grip and starting point.`),
  student:clip(`Children write ${l.letter} and ${l.lo} in the air, trace them with a finger on sandpaper or in a tray, then write a row of big ${l.letter} and a row of small ${l.lo} in their copies.`),
  practice:clip(`Rows of big ${l.letter} and small ${l.lo} in copies.`),
  review:clip(`Writing check (Write): each child writes ${l.letter} ${l.lo} once. Mark only the children who are not secure. Continue on another day if needed.`)};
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
  teacher:clip(`Model finding ${l.letter} and ${l.lo} in the grid. Blend the sounds slowly: ${sounds(w)} → "${w}".`),
  student:clip(`Children circle every ${l.letter} and ${l.lo} and read the blends with a partner, doing the action.`),
  practice:clip(`${l.game?l.game+'. ':''}Write small ${l.lo} on the four lines, starting at the right line.`),
  review:clip(`Letter check (Read, Write): ${l.checkFind||`each child reads "${w}"`} and writes small ${l.lo}. Mark only the children who are not secure. After the last letter of the group: Group check.`)};
}

// Days: share a lesson's steps out across 1–3 days by minutes, in order, every day with at least one step and the
// check always on the last day. Returns the day (1-based) of each step.
export function splitSteps(steps,days){
 const n=steps.length,d=Math.max(1,Math.min(MAX_DAYS,Number(days)||1,n));
 if(d===1)return steps.map(()=>1);
 const total=steps.reduce((t,s)=>t+s.m,0),target=total/d;let cum=0;
 let out=steps.map(s=>{const k=Math.min(d,Math.floor((cum+s.m/2)/target)+1);cum+=s.m;return k;});
 out[n-1]=d;
 for(let i=1;i<n;i++)if(out[i]<out[i-1])out[i]=out[i-1];
 if(new Set(out).size<d)out=steps.map((_,i)=>Math.min(d,Math.floor(i*d/n)+1));
 return out;
}
// Whether a day assignment is usable: one entry per step, days 1..n, every day used, the check on the last day.
export function validSplit(assign,steps,days){
 if(!Array.isArray(assign)||assign.length!==steps.length||!Number.isInteger(days)||days<1||days>MAX_DAYS)return false;
 if(assign.some(k=>!Number.isInteger(k)||k<1||k>days))return false;
 if(new Set(assign).size!==days)return false;
 return steps.every((s,i)=>!s.check||assign[i]===days);
}
// The six plan fields for one day of a lesson. A one-day lesson is the reference plan itself; on day d of n the
// teacher field starts with that day's steps and the review says what comes next.
//   stepIdx: the step indices (0-based) taught on this day
export function dayPlan(book,l,lesson,{day=1,days=1,stepIdx}={}){
 const plan=lessonPlan(book,l,lesson);
 if(days<=1)return plan;
 const steps=teachSteps(book,l,lesson),mine=(stepIdx||[]).map(i=>steps[i]).filter(Boolean);
 const rest=steps.filter((_,i)=>!(stepIdx||[]).includes(i));
 const line=s=>`${s.t} (${s.m} min)`;
 return {...plan,
  teacher:clip(`Day ${day} of ${days}: ${mine.map(line).join(', ')}. ${plan.teacher}`),
  review:day<days?clip(`Next day: ${rest.filter(s=>!s.check).map(s=>s.t).join(', ')||'the next steps'}${rest.some(s=>s.check)?', then the '+(lesson==='write'?'writing':lesson===CHAPTER_LESSON?'lesson':'letter')+' check':''}. ${lesson==='write'?'Continue the rows in copies.':lesson===CHAPTER_LESSON?'Recall the last day first.':'Revise the sound and action first.'}`):plan.review};
}

// The group check as the last class of a group plan.
export function groupCheckPlan(group,book){
 if(isChapter(book)){
  const {unit,item}=unitOf(book),U=`${unit} ${group.n}`,items=group.letters.map(l=>l.title).join(', ');
  return {
   objective:clip(`Check that each child is secure in ${U}: ${items}.`),
   materials:clip(`${book.title} (${U} pages), word cards and pictures from ${U}.`),
   teacher:clip(`Call each child in turn. Children not secure in a lesson check come first. For each ${item.toLowerCase()}, use its lesson check.`),
   student:clip(`While the teacher checks, children revise ${U} with the word cards and the pages.`),
   practice:clip(`Children talk about ${items} with a partner.`),
   review:clip(`Record the ${U} check child by child in the Library. Re-check only the children not yet secure.`)};
 }
 const letters=group.letters.map(l=>l.letter+' '+l.lo).join(', ');
 return {
  objective:clip(`Check that each child is secure in the sounds, actions, reading and writing of Group ${group.n}: ${letters}.`),
  materials:clip(`Reading Book and Writing Book (Group ${group.n} pages), letter cards and blend cards for ${letters}.`),
  teacher:clip(`Call each child in turn. Children not secure in a letter check come first. For every letter: action and sound, read one blend, write the letter.`),
  student:clip(`While the teacher checks, children revise the Group ${group.n} letters with flashcards and the rhymes.`),
  practice:clip(`Children write the Group ${group.n} letters on the four lines and read the blends to a partner.`),
  review:clip(`Record the Group ${group.n} check child by child in the Library. Re-check only the children not yet secure.`)};
}
export const groupCheckTopic=(group,book)=>{const U=unitOf(book).unit+' '+group.n;return `LP ${U} · ${U} check`;};

// One card per lesson: the data the Activities tab, Teach and Add to plan need.
export function lessonCard(book,l,lesson){
 const steps=teachSteps(book,l,lesson);
 return {key:l.lo+':'+lesson,letter:l.lo,lesson,title:lessonTitle(l,lesson),topic:lessonTopic(l,lesson),minutes:steps.reduce((t,s)=>t+s.m,0),steps,check:checkLabel(lesson),resources:lessonResources(l,lesson,book),plan:lessonPlan(book,l,lesson)};
}
export const lessonsOf=(book,l)=>lessonsFor(book).map(k=>lessonCard(book,l,k));

// Class "LKG A" → grade and section of the saved plan. The class comes from the Library's class picker.
export function classParts(book,cls){
 const grade=book.grade,rest=String(cls||'').startsWith(grade)?String(cls).slice(grade.length).trim():'';
 return {grade,section:/^[A-H]$/.test(rest)?rest:'Not Applicable'};
}

// Whether a lesson has its letter check: Reading counts an earlier Learn check, Writing an earlier Find and Read check.
const SAME={read:'learn',write:'find'};
export const lessonChecked=(checks,lo,lesson)=>Boolean(checks?.letters?.[lo]?.[lesson]||checks?.letters?.[lo]?.[SAME[lesson]]);

// Continue (owner decisions, 3 December 2026): today's Library plan if one came from this book (that day's steps);
// otherwise the next lesson after the last one with a letter check, in book order (Reading, then Writing, of each
// letter). When days of that lesson were already planned and taught before today, Continue opens the next day.
//   links: [{submissionId, book, letter, lesson, day, days, steps}] · todayIds: ids of the teacher's plans for today
//   dates: Map submissionId → planned date (earlier days count as taught) · today: 'YYYY-MM-DD'
// Returns {letter, lesson, day, days, steps, today} (steps: step indices, or null for the whole lesson) or null.
export function nextLesson(book,checks,{links=[],todayIds=[],dates=new Map(),today=''}={}){
 const mine=links.filter(k=>k.book===book.id&&ALL_LESSONS.includes(k.lesson)&&book.letters.some(l=>l.lo===k.letter));
 const now=mine.filter(k=>todayIds.includes(k.submissionId)).sort((a,b)=>(a.day||1)-(b.day||1))[0];
 if(now)return {letter:now.letter,lesson:now.lesson,day:now.day||1,days:now.days||1,steps:now.steps?.length?now.steps:null,today:true};
 const order=book.letters.flatMap(l=>lessonsFor(book).map(lesson=>({letter:l.lo,lesson})));
 let last=-1;order.forEach((x,i)=>{if(lessonChecked(checks,x.letter,x.lesson))last=i;});
 const next=order[last+1];
 if(!next)return null;
 const planned=mine.filter(k=>k.letter===next.letter&&k.lesson===next.lesson&&(k.days||1)>1);
 const taught=planned.filter(k=>{const d=dates.get(k.submissionId);return d&&today&&d<today;}).reduce((m,k)=>Math.max(m,k.day||1),0);
 if(taught){
  const days=planned.find(k=>(k.day||1)===taught)?.days||1,day=Math.min(days,taught+1),k=planned.find(x=>(x.day||1)===day);
  return {...next,day,days,steps:k?.steps?.length?k.steps:null,today:false};
 }
 return {...next,day:1,days:1,steps:null,today:false};
}

// Plan whole group (owner decisions, 3 December 2026): from the chosen letter to the end of its group, then the group
// check. Reading and Writing are planned in their own periods: each letter's Reading takes `readDays` school days and
// moves ahead; each letter's Writing takes `writeDays` and starts on the day that letter's Reading starts, or when the
// Writing before it is finished. School days are Monday–Saturday from `start`, skipping the teacher's no-plan days
// (absent, exam, holiday, vacation). The group check is the next school day after both are done, in the Reading
// period. A day where the chosen period is already planned is flagged; the teacher can change any date.
//   statuses: resolved day statuses [{date, status}] · taken(date) → Set of period numbers already planned
export function groupSchedule(book,group,fromLetter,{start,readDays=1,writeDays=2,readPeriod=0,writePeriod=0,statuses=[],taken=()=>new Set(),limit=60}){
 const byDate=new Map(statuses.map(s=>[s.date,s]));
 // A Chapter book has one lesson per item, in the first ('read') period; no writing track.
 const C=isChapter(book),L1=C?CHAPTER_LESSON:'read',rd=Math.max(1,Math.min(MAX_DAYS,readDays|0)),wd=C?0:Math.max(0,Math.min(MAX_DAYS,writeDays|0));
 const from=Math.max(0,group.letters.findIndex(l=>l.lo===fromLetter)),letters=group.letters.slice(from);
 // School days (index → date) and the no-plan days skipped on the way.
 const days=[],skipped=[];let d=start;while(isSunday(d))d=addDays(d,1);
 const dayAt=i=>{for(let guard=0;days.length<=i&&guard<400;guard++){const s=byDate.get(d);if(s&&NO_PLAN.has(s.status))skipped.push({skipped:true,date:d,status:s});else days.push(d);d=nextSchoolDay(d);}return days[i];};
 const rows=[],clash=(date,p)=>Boolean(p)&&p<EXTRA&&taken(date).has(p);
 let r=0,w=0;
 for(const l of letters){
  const steps=teachSteps(book,l,L1),split=splitSteps(steps,rd),readStart=r;
  for(let k=1;k<=rd;k++){const date=dayAt(r++);rows.push({kind:'lesson',track:'read',letter:l.lo,lesson:L1,day:k,days:rd,steps:split.map((x,i)=>x===k?i:-1).filter(i=>i>=0),title:lessonTitle(l,L1,k,rd),date,period:readPeriod,clash:clash(date,readPeriod)});}
  if(wd){
   const ws=teachSteps(book,l,'write'),wsplit=splitSteps(ws,wd);w=Math.max(w,readStart);
   for(let k=1;k<=wd;k++){const date=dayAt(w++);rows.push({kind:'lesson',track:'write',letter:l.lo,lesson:'write',day:k,days:wd,steps:wsplit.map((x,i)=>x===k?i:-1).filter(i=>i>=0),title:lessonTitle(l,'write',k,wd),date,period:writePeriod,clash:clash(date,writePeriod)});}
  }
 }
 const cd=dayAt(Math.max(r,w));
 rows.push({kind:'check',track:'read',title:`${unitOf(book).unit} ${group.n} check`,date:cd,period:readPeriod,clash:clash(cd,readPeriod)});
 const last=rows.at(-1).date,ord=x=>x.track==='read'?0:1;
 const out=[...rows.slice(0,limit),...skipped.filter(s=>s.date<last)];
 return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.skipped?-1:b.skipped?1:ord(a)-ord(b)));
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
 if(!p||typeof p.teacher!=='string'||typeof p.book!=='string'||!(ALL_LESSONS.includes(p.lesson)||p.lesson==='group-check'))return null;
 const submissionId=String(row.id||'').slice(LINK_KIND.length+1);
 if(!/^[0-9a-f-]{36}$/i.test(submissionId))return null;
 return {submissionId,teacher:p.teacher,book:p.book,version:Number(p.version)||0,letter:String(p.letter||''),group:Number(p.group)||0,lesson:p.lesson,...dayFields(p),...(typeof p.unit==='string'&&p.unit.trim()?{unit:p.unit.trim().slice(0,24)}:{}),title:String(p.title||'').slice(0,200),edited:!!p.edited,at:row.updated||''};
}
// Day d of n of a lesson spread over several days, and its step indices; a one-day plan is day 1 of 1.
function dayFields(p){
 const days=Number.isInteger(p.days)&&p.days>=1&&p.days<=MAX_DAYS?p.days:1,day=Number.isInteger(p.day)&&p.day>=1&&p.day<=days?p.day:1;
 const steps=Array.isArray(p.steps)?p.steps.filter(i=>Number.isInteger(i)&&i>=0&&i<20).slice(0,20):[];
 return {day,days,steps};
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
 return [book,k.group?`${k.unit||'Group'} ${k.group}`:'',k.title].filter(Boolean).join(' · ')+(k.edited?'. The teacher changed the plan before saving.':'. Saved as in the book.');
}
export function librarySummary(lessons,index){
 let count=0,edited=0;
 for(const l of lessons){const k=libraryLinkOf(l,index);if(k){count++;if(k.edited)edited++;}}
 return {count,edited};
}
