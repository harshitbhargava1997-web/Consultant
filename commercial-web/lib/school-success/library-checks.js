// Library letter checks, group checks and re-checks (owner decision, 30 November 2026;
// docs/school-success-library-pilot.md). One record per school, class and book. Marks: 0 Secure, 1 Developing,
// 2 Needs help; everyone starts Secure, so only the children who are not are stored. Earlier results are never lost:
// a corrected check keeps the previous marks, and a re-check adds a history line. Pure functions.
export const checksKey=(school,cls,book)=>'libraryChecks:'+JSON.stringify([school,cls,book]);
export const SK=['s','b','w'];
// A Chapter book (3 December 2026) has one mark per check, c: the item's lesson check, and its unit check.
export const CK=['c'];
const ALL=[...SK,...CK];
export const SKILL_NAMES={s:'Sound',b:'Read',w:'Write',c:'Check'};
export const SKILL_WORDS={s:'sound & action',b:'blending & reading',w:'writing',c:'the lesson'};
export const MARK_NAMES=['Secure','Developing','Needs help'];
// Which skills each check covers: the Reading lesson checks sound and reading, the Writing lesson writing
// (owner decision, 3 December 2026). Checks saved with the earlier classes stay: Learn checked the sound, Find and Read
// reading and writing.
export const LESSON_SKILLS={read:['s','b'],write:['w'],learn:['s'],find:['b','w'],lesson:CK};
const LESSON_ORDER=['learn','find','read','write','lesson'];
const EDIT_LIMIT=5,HIST_LIMIT=12;
const Z=()=>({s:0,b:0,w:0});
export const worst=x=>x?Math.max(...ALL.map(k=>x[k]||0)):0;
export const score=(x,skills=SK)=>Math.round(skills.reduce((t,k)=>t+(2-(x?.[k]||0))*50,0)/skills.length);
export function describe(x){const w=worst(x);if(!w)return 'secure';return (w===2?'needs help with ':'developing on ')+ALL.filter(k=>x[k]).map(k=>SKILL_WORDS[k]).join(', ');}

export function readChecks(value){
 const v=value&&typeof value==='object'?value:{};
 return {letters:v.letters&&typeof v.letters==='object'?v.letters:{},groups:v.groups&&typeof v.groups==='object'?v.groups:{}};
}
// Only valid marks for children of the class, on the given skills, and only when not Secure.
function cleanMarks(marks,ids,skills){
 const out={};
 if(!marks||typeof marks!=='object')return out;
 for(const [id,m] of Object.entries(marks)){
  if(!ids.has(id)||!m||typeof m!=='object')continue;
  const x={};for(const k of skills){const n=m[k];if(n===1||n===2)x[k]=n;}
  if(Object.keys(x).length)out[id]=x;
 }
 return out;
}
function cleanUnsure(unsure,ids,letters){
 const out={};
 if(!unsure||typeof unsure!=='object')return out;
 for(const [id,l] of Object.entries(unsure))if(ids.has(id)&&Array.isArray(l)){const v=[...new Set(l.filter(c=>letters.includes(c)))];if(v.length)out[id]=v;}
 return out;
}
// One change. input: {kind:'letter', letter, lesson:'read'|'write' (or the earlier 'learn'|'find'), marks} | {kind:'group', group, marks, unsure}
// | {kind:'recheck', group, marks, unsure}. ctx: {studentIds (active children of the class), groupLetters (the
// group's letters, for group checks), by, now}. Returns {record, audit}.
//   chapter: a Chapter book: items are title ids (my-family), the lesson is 'lesson', group checks have one mark.
export function applyCheck(prev,input,{studentIds,groupLetters=[],by,now,chapter=false}){
 const GS=chapter?CK:SK;
 const rec=readChecks(prev),ids=new Set(studentIds);
 if(!ids.size)throw Error('Add this class\'s children in User Management → Students first');
 const letters={...rec.letters},groups={...rec.groups};
 if(input?.kind==='letter'){
  const lo=typeof input.letter==='string'?input.letter.toLowerCase():'',lesson=input.lesson;
  if(chapter?!/^[a-z0-9][a-z0-9-]{0,79}$/.test(lo):!/^[a-z]{1,2}$/.test(lo))throw Error(chapter?'Choose a lesson':'Choose a letter');
  if(chapter?lesson!=='lesson':!LESSON_SKILLS[lesson]||lesson==='lesson')throw Error(chapter?'Choose the lesson':'Choose the Reading or Writing lesson');
  const before=letters[lo]?.[lesson];
  const next={at:now,by,marks:cleanMarks(input.marks,ids,LESSON_SKILLS[lesson]),...(before?{edits:[...(before.edits||[]),{at:before.at,by:before.by,marks:before.marks}].slice(-EDIT_LIMIT)}:{})};
  letters[lo]={...(letters[lo]||{}),[lesson]:next};
  return {record:{letters,groups},audit:before?'library-letter-check-corrected':'library-letter-check'};
 }
 const n=Number(input?.group);
 if(!Number.isInteger(n)||n<1||n>20)throw Error(chapter?'Choose a part of the book':'Choose a group');
 const g=groups[n];
 if(input.kind==='group'){
  const marks=cleanMarks(input.marks,ids,GS),unsure=cleanUnsure(input.unsure,ids,groupLetters);
  groups[n]={at:now,by,marks,unsure,hist:g?.hist||{},...(g?{edits:[...(g.edits||[]),{at:g.at,by:g.by,marks:g.marks,unsure:g.unsure}].slice(-EDIT_LIMIT)}:{})};
  return {record:{letters,groups},audit:g?'library-group-check-corrected':'library-group-check'};
 }
 if(input.kind==='recheck'){
  if(!g)throw Error('Do the group check before a re-check');
  const due=Object.keys(g.marks||{}).filter(id=>ids.has(id));
  const sent=input.marks&&typeof input.marks==='object'?Object.keys(input.marks):[];
  const kids=sent.filter(id=>due.includes(id));
  if(!kids.length)throw Error('Choose a child who is not yet Secure');
  const marks={...g.marks},unsure={...(g.unsure||{})},hist={...(g.hist||{})};
  const fresh=cleanMarks(input.marks,ids,GS),fu=cleanUnsure(input.unsure,ids,groupLetters);
  for(const id of kids){
   const before=g.marks[id];
   // A re-check only looks at what the child missed; skills already Secure stay Secure.
   const after={};for(const k of GS)if(before[k]&&fresh[id]?.[k])after[k]=fresh[id][k];
   if(Object.keys(after).length)marks[id]=after;else delete marks[id];
   if(fu[id])unsure[id]=fu[id];else delete unsure[id];
   hist[id]=[...(hist[id]||[[g.at,MARK_NAMES[worst(before)]]]),[now,'Re-check · '+MARK_NAMES[worst(after)]]].slice(-HIST_LIMIT);
  }
  groups[n]={...g,marks,unsure,hist,recheckedAt:now};
  return {record:{letters,groups},audit:'library-recheck'};
 }
 throw Error('Choose a letter check, group check or re-check');
}

// Scores, out of 100: Secure 100, Developing 50, Needs help 0, averaged over the skills checked.
// A skill checked in more than one lesson (an earlier class and the new lesson) counts the latest check.
const latest=l=>LESSON_ORDER.filter(k=>l[k]).sort((a,b)=>String(l[a].at||'').localeCompare(String(l[b].at||''))||LESSON_ORDER.indexOf(a)-LESSON_ORDER.indexOf(b));
export function letterSkills(rec,lo){const l=rec.letters[lo]||{};return ALL.filter(k=>latest(l).some(x=>LESSON_SKILLS[x].includes(k)));}
export function letterMarks(rec,lo,id){
 const l=rec.letters[lo]||{},out=Z();
 for(const x of latest(l))for(const k of LESSON_SKILLS[x])out[k]=l[x].marks?.[id]?.[k]||0;
 return out;
}
export function letterScore(rec,lo,id){const sk=letterSkills(rec,lo);return sk.length?score(letterMarks(rec,lo,id),sk):null;}
export function groupMarks(rec,n,id){const g=rec.groups[n];return g?{...Z(),...(g.marks?.[id]||{})}:null;}
// skills: a Chapter book's unit check has one mark (CK).
export function groupScore(rec,n,id,skills=SK){const x=groupMarks(rec,n,id);return x?score(x,skills):null;}
export const average=a=>{const v=a.filter(x=>x!==null&&x!==undefined);return v.length?Math.round(v.reduce((p,q)=>p+q,0)/v.length):null;};
export const band=v=>v===null?'n':v>=80?0:v>=50?1:2;
// Children not secure in a letter check of these letters (they come first in the group check).
export const flaggedLetters=(rec,letters,id)=>letters.filter(lo=>worst(letterMarks(rec,lo,id))>0);
// "Working on Group 2 · developing on writing · revisit Group 1", from the group checks.
export function levelOf(rec,id,unit='Group'){
 const gs=Object.keys(rec.groups).map(Number).sort((a,b)=>a-b);if(!gs.length)return 'Not checked yet';
 const last=gs.at(-1),x=groupMarks(rec,last,id),gaps=gs.slice(0,-1).filter(n=>worst(groupMarks(rec,n,id))>0);
 return (worst(x)?`Working on ${unit} ${last} · ${describe(x)}`:gaps.length?`Secure in ${unit} ${last}`:`Secure up to ${unit} ${last}`)+(gaps.length?` · revisit ${unit} ${gaps.join(', ')}`:'');
}
