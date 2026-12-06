// Review drafts by copy and paste (owner decision, 6 December 2026). Only the School Success team (Super Admin and
// consultants) sees this. "Copy for AI" copies a set of instructions and the lesson data, with names hidden, which the
// reviewer pastes into the team's own AI chat; "Fill the form" reads the reply back into the review form. The reviewer
// checks and edits everything before saving. Nothing is sent anywhere by the portal, and drafts are made only when a
// reviewer asks. Photos, videos and recordings are never included (children's privacy): a spoken reflection is only
// marked "recording only". No AI or provider name is ever shown to teachers, principals or schools.
// Pure functions: no network or database access here.
import {sentences} from './highlights.js';

export const NOTE_LIMIT=1500;
export const HIGHLIGHT_LIMIT=3;

// ---------------------------------------------------------------- instructions
const SCALE=`Rate two areas, each A, B or C:

PLANNING — Do the activities and the check for understanding match the learning outcome?
A (Strong practice): The outcome, activity and learning check align.
B (Developing): The outcome is clear. The activity or learning check needs a closer match.
C (Needs support): The plan needs a clear outcome and a way to check it.

EXECUTION — What do the classroom activity and student work show about learning? Judge this only from the teacher's written reflections; you do not see photos, videos or student work, and the reviewer will check those.
A (Strong practice): The evidence shows students practising and demonstrating the intended learning.
B (Developing): The evidence shows participation and some progress toward the outcome.
C (Needs support): The evidence points to a learning gap that needs follow-up.`;
const PARTS=`Each plan lists its parts by name, such as the learning objective (or learning outcome), materials, teacher activity, student activity, practice, and review / check learning and next steps. Each written reflection answers two questions: (1) Did students achieve the learning outcome, and what went well in your class? (2) Which students need support, what learning gaps do they have, and what will you do next to support them?`;
const NAMES=`Names are hidden: T1 is the teacher, S1 is the school, "a student" and "a colleague" stand for real people. Keep these codes as they are and do not guess names.`;
const STYLE=`- Write to the teacher as "you", in warm, professional, plain English. Mention something specific from the lesson data in every feedback.
- In the feedback and the focus, refer to a lesson by its day and topic (for example "Monday's oral test"), never by its code. Use the codes only in Lines to highlight.
- Do not mention these rules or explain how the ratings are decided.
- Each feedback is 3–4 sentences and under 1,500 characters.`;
const LINES=`Lines to highlight:
- [L<number>] <up to 3 short lines copied word for word from the teacher's own plans or reflections that support your feedback, each starting with the lesson code it comes from. Never quote the portal's labels, such as "After-class reflection: Not submitted">`;

export const WEEKLY_INSTRUCTIONS=`You are helping a school academic reviewer draft a WEEKLY REVIEW for one teacher, for one class and subject, for one week. A human reviewer will read and edit your draft before the teacher sees it.

You will receive the teacher's lesson plans for the week and their after-class reflections. Every lesson has a code in square brackets, such as [L1]. ${PARTS}

${SCALE}

Rules:
- Use only what is written in the week below. Do not invent activities, results, numbers or student details.
- Read the whole week in date order before writing. A gap reported early in the week may be fixed by a later lesson. Describe where students are at the END of the week, and never report an earlier problem as still open if a later reflection says it improved or was fixed.
- Check that each lesson's topic matches its learning outcome and activities, and that the student activity says what students do (not only what the teacher will do). A plan whose topic and outcome do not match, for example a topic about question answers with an outcome about paragraph writing, needs a closer match: say so in the Planning feedback, and Planning cannot be A.
- Planning is C if any regular period's learning objective (or outcome) only names the topic (for example "Subtraction." or "Repeat subtraction."), or if most plans leave the practice part or the review / next step part blank or missing.
- Execution cannot be A if fewer than half of the periods have a written reflection.
- A reflection marked "recording only" was spoken, and you cannot hear it: treat it as not available, and do not guess what it says.
- If reflections are missing for some periods, say so in the Execution feedback and judge only on what was written. If there are no written reflections at all, write "Not enough evidence" instead of an Execution rating.
- The focus for next week must target the most important gap that the teacher's own plans do NOT already handle. Do not simply repeat a next step the teacher already wrote. If reflections are missing, the focus must include writing a reflection after every class.
- ${NAMES}
${STYLE}
- The focus for next week is one clear, practical action, under 1,500 characters.

Reply in exactly this format and nothing else:
PLANNING: <A, B or C>
Planning feedback: <text>
EXECUTION: <A, B, C or Not enough evidence>
Execution feedback: <text>
Focus for next week: <text>
${LINES}

THE WEEK:
`;

export const PERIOD_INSTRUCTIONS=`You are helping a school academic reviewer draft a REVIEW OF ONE CLASS PERIOD for one teacher. A human reviewer will read and edit your draft before the teacher sees it.

You will receive the teacher's lesson plan for the period and their after-class reflection. The lesson has the code [L1]. ${PARTS}

${SCALE}

Rules:
- Use only what is written below. Do not invent activities, results, numbers or student details.
- Check that the topic matches the learning outcome and activities, and that the student activity says what students do (not only what the teacher will do). If the topic and outcome do not match, say so in the Planning feedback, and Planning cannot be A.
- Planning is C if the learning objective (or outcome) only names the topic (for example "Subtraction."), or if the practice part and the review / next step part are both blank or missing.
- A reflection marked "recording only" was spoken, and you cannot hear it: treat it as not available, and do not guess what it says.
- If there is no written reflection, write "Not enough evidence" instead of an Execution rating, and say in the Execution feedback that a reflection after class would help.
- ${NAMES}
${STYLE}

Reply in exactly this format and nothing else:
PLANNING: <A, B or C>
Planning feedback: <text>
EXECUTION: <A, B, C or Not enough evidence>
Execution feedback: <text>
${LINES}

THE PERIOD:
`;

// ---------------------------------------------------------------- hiding names
const LETTER='\\p{L}\\p{M}\\p{N}';
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
export function wordsRule(names,to){
 const list=[...new Set(names.map(clean).filter(n=>n.length>=2))].sort((a,b)=>b.length-a.length);
 if(!list.length)return null;
 return [new RegExp(`(?<![${LETTER}])(?:${list.map(n=>escape(n).replace(/ /g,'\\s+')).join('|')})(?![${LETTER}])`,'giu'),to];
}
export const nameParts=name=>{const n=clean(name);return n?[n,...n.split(' ').filter(w=>w.replace(/\./g,'').length>=3)]:[];};
// teacher → T1, school → S1, the school's other teachers → "a colleague", children on the school's student list →
// "a student". Phone numbers and email addresses are removed too.
export function makeMasker({teacher='',school='',colleagues=[],students=[]}={}){
 const own=nameParts(teacher),ownSet=new Set(own.map(s=>s.toLowerCase()));
 const others=colleagues.filter(c=>clean(c)&&clean(c).toLowerCase()!==clean(teacher).toLowerCase()).flatMap(nameParts).filter(p=>!ownSet.has(p.toLowerCase()));
 const taken=new Set([...ownSet,...others.map(s=>s.toLowerCase())]);
 const kids=students.map(clean).filter(s=>s&&!taken.has(s.toLowerCase()));
 const rules=[
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[email]'],
  [/\+?\d[\d\s-]{8,}\d/g,'[number]'],
  wordsRule(clean(school)?[school]:[],'S1'),
  wordsRule(own,'T1'),
  wordsRule(others,'a colleague'),
  wordsRule(kids,'a student')
 ].filter(Boolean);
 return {mask:t=>rules.reduce((s,[re,to])=>s.replace(re,to),String(t||'')),names:{T1:clean(teacher),S1:clean(school)}};
}

// ---------------------------------------------------------------- the copied text
const dayName=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'});
const dayLabel=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const oneLine=t=>String(t||'').replace(/\s*\n+\s*/g,' ').trim();
const classLine=l=>[[l.grade,l.section&&l.section!=='Not Applicable'?l.section:''].filter(Boolean).join(' '),l.subject].filter(Boolean).join(' · ');
const written=l=>(l.writtenReflections||[]).filter(r=>r.answers&&(r.answers.achievement||r.answers.nextStep));
function lessonBlock(l,code,mask){
 const type=l.periodType==='remedial'?' · REMEDIAL':l.periodType==='substitute'?' · SUBSTITUTE (not for review)':'';
 const out=[`[${code}] ${dayLabel(l.plannedDate)} · Period ${l.dayNumber||'—'}${type}`,`Topic: ${oneLine(mask(l.topic))||'—'}`];
 if(l.planChange?.edits>0)out.push('(The teacher edited this plan after first submitting it.)');
 const fields=(l.plan?.fields||[]).filter(f=>String(f.text||'').trim());
 for(const f of fields)out.push(`${f.label}: ${oneLine(mask(f.text))}`);
 if(l.plan?.notes)out.push(`Notes: ${oneLine(mask(l.plan.notes))}`);
 if(!fields.length&&!l.plan?.notes)out.push('Plan: not written');
 const refl=written(l);
 if(refl.length)for(const r of refl)out.push('After-class reflection',`(1) ${oneLine(mask(r.answers.achievement))||'(not answered)'}`,`(2) ${oneLine(mask(r.answers.nextStep))||'(not answered)'}`);
 else out.push((l.reflections||[]).length?'After-class reflection: recording only (not included)':'After-class reflection: Not submitted');
 return out.join('\n');
}
// One weekly review: the class and subject's periods in the week (substitute classes left out, as in the review).
export function weeklyCopy({lessons,from,to,mask}){
 const list=(lessons||[]).filter(l=>l.periodType!=='substitute'),refs={};
 const blocks=list.map((l,i)=>{const code='L'+(i+1);refs[code]=l;return lessonBlock(l,code,mask);});
 const head=[`School: S1`,`Teacher: T1`,`Class: ${list[0]?classLine(list[0]):'—'}`,`Week: ${dayLabel(from)} – ${dayLabel(to)} (${list.length} ${list.length===1?'period':'periods'})`];
 return {text:WEEKLY_INSTRUCTIONS+head.join('\n')+'\n\n'+blocks.join('\n\n')+'\n',refs};
}
export function periodCopy({lesson,mask}){
 const refs={L1:lesson};
 const head=[`School: S1`,`Teacher: T1`,`Class: ${classLine(lesson)}`];
 return {text:PERIOD_INSTRUCTIONS+head.join('\n')+'\n\n'+lessonBlock(lesson,'L1',mask)+'\n',refs};
}

// ---------------------------------------------------------------- reading the reply
const LABELS=[['planning','PLANNING'],['planningNote','Planning feedback'],['execution','EXECUTION'],['executionNote','Execution feedback'],['focus','Focus for next week'],['lines','Lines to highlight']];
const labelRe=label=>new RegExp(`^[ \\t>#*_-]*${label.replace(/ /g,'[ \\t]+')}[ \\t*_]*:[ \\t*_]*`,'im');
const tidy=t=>String(t||'').replace(/\*\*|__/g,'').replace(/[ \t]+\n/g,'\n').trim();
const levelOf=v=>{const t=tidy(v).replace(/^[([]/,'');if(/^not\s+enough\s+evidence/i.test(t))return 'none';const m=t.match(/^([ABC])(?![A-Za-z])/i);return m?m[1].toUpperCase():'';};
// The reply → {planning, execution, noEvidence, focus, lines, missing, unknownCodes, tooLong}. Names are put back
// (T1 → the teacher, S1 → the school) and lesson codes become "the Tuesday lesson (P2)".
export function parseReply(raw,{kind='weekly',names={},refs={}}={}){
 const text=String(raw||'').replace(/\r\n?/g,'\n');
 const found=LABELS.map(([key,label])=>{const m=labelRe(label).exec(text);return m?{key,start:m.index,body:m.index+m[0].length}:null;}).filter(Boolean).sort((a,b)=>a.start-b.start);
 const part={};
 found.forEach((f,i)=>{part[f.key]=text.slice(f.body,i+1<found.length?found[i+1].start:text.length);});
 const known=new Set(['T1','S1',...Object.keys(refs)]),unknown=new Set();
 for(const m of text.matchAll(/(?<![\p{L}\p{N}])([TSLP])(\d{1,3})(?![\p{L}\p{N}])/gu)){const code=m[1]+m[2];if(m[1]==='P')continue;if(!known.has(code))unknown.add(code);}
 const restore=t=>tidy(t)
  // "Monday's period (L1)" → "Monday's period": a code in brackets only repeats what the sentence already says.
  .replace(/[ \t]*\(\s*(L\d{1,3}(?:\s*(?:,|and|&)\s*L\d{1,3})*)\s*\)/gu,(all,list)=>list.match(/L\d{1,3}/g).every(c=>refs[c])?'':all)
  .replace(/\[?(?<![\p{L}\p{N}])(L\d{1,3})(?![\p{L}\p{N}])\]?/gu,(all,code)=>{const l=refs[code];return l?`the ${dayName(l.plannedDate)} lesson (P${l.dayNumber||'—'})`:all;})
  .replace(/(?<![\p{L}\p{N}])T1(?![\p{L}\p{N}])/gu,names.T1||'you').replace(/(?<![\p{L}\p{N}])S1(?![\p{L}\p{N}])/gu,names.S1||'the school')
  .replace(/\n{3,}/g,'\n\n');
 const tooLong=[];
 const note=(t,label)=>{const r=restore(t);if(r.length>NOTE_LIMIT){tooLong.push(label);return r.slice(0,NOTE_LIMIT).trim();}return r;};
 const pl=levelOf(part.planning),ex=levelOf(part.execution);
 const planning=pl&&pl!=='none'?{level:pl,note:note(part.planningNote,'Planning feedback')}:null;
 const execution=ex&&ex!=='none'?{level:ex,note:note(part.executionNote,'Execution feedback')}:null;
 const executionNote=ex==='none'?note(part.executionNote,'Execution feedback'):'';
 const focus=kind==='weekly'?note(part.focus,'Focus for next week'):'';
 const lines=String(part.lines||'').split('\n').map(s=>s.match(/^\s*(?:[-*•]|\d+[.)])\s*(?:\[\s*(L\d{1,3})\s*\]|(L\d{1,3})\s*[:.)-])?\s*(.+?)\s*$/u)).filter(Boolean)
  .map(m=>({ref:m[1]||m[2]||'',text:m[3].replace(/^["“'‘]+|["”'’]+$/g,'').trim()})).filter(l=>l.text&&!/^none\.?$/i.test(l.text));
 const missing=[];
 if(!pl)missing.push('Planning rating');
 if(pl&&pl!=='none'&&!planning.note)missing.push('Planning feedback');
 if(!ex)missing.push('Execution rating');
 if(execution&&!execution.note)missing.push('Execution feedback');
 if(kind==='weekly'&&!focus)missing.push('Focus for next week');
 return {planning,execution,noEvidence:ex==='none',executionNote,focus,lines,missing,unknownCodes:[...unknown].sort(),tooLong};
}

// ---------------------------------------------------------------- highlights
// Quotes are compared ignoring spaces, quote marks, dashes and capitals; the whole sentence that holds the quote is
// marked (the same sentences a reviewer can tap). The lesson data was masked when copied, so each sentence is masked
// the same way before comparing.
export const norm=s=>String(s||'').toLowerCase().replace(/[“”"'‘’`]/g,'').replace(/[‐‑–—−]/g,'-').replace(/\s+/g,' ').replace(/^[\s.,;:!?-]+|[\s.,;:!?।-]+$/g,'').trim();
function lessonParts(l){
 const out=(l.plan?.fields||[]).map(f=>({field:f.key,text:f.text}));
 if(l.plan?.notes)out.push({field:'notes',text:l.plan.notes});
 for(const r of written(l))for(const k of ['achievement','nextStep'])if(r.answers?.[k])out.push({field:'reflection.'+k,text:r.answers[k]});
 return out;
}
export function matchLines(lines,{refs={},mask=t=>t}={}){
 const marks=[],notFound=[],seen=new Set(),all=Object.values(refs);
 for(const line of (lines||[]).slice(0,HIGHLIGHT_LIMIT)){
  const pieces=String(line.text).split(/\.{3}|…/).map(norm).filter(p=>p.length>=6);
  const lessons=line.ref&&refs[line.ref]?[refs[line.ref]]:all;
  let hit=false;
  for(const l of lessons)for(const {field,text} of lessonParts(l))for(const s of sentences(text)){
   const ns=norm(mask(s));if(!ns)continue;
   if(pieces.some(q=>ns.includes(q)||(ns.length>8&&q.includes(ns)))){
    hit=true;const m={record:l.recordId,field,text:s},k=[m.record,m.field,m.text].join('|');
    if(!seen.has(k)&&s.length<=600){seen.add(k);marks.push(m);}
   }
  }
  if(!hit)notFound.push(line.text);
 }
 return {marks,notFound};
}
