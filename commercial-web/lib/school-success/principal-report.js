// Weekly principal report (owner decision, 6 December 2026). One short report per school per week, published by the
// School Success team (consultants for their own schools, Super Admin for all) and read by the school's principal,
// coordinators and owners in their app, as a WhatsApp message and as a PDF that looks like the app.
// - The numbers always come from the portal: lessons planned and their timing, reflections, classroom evidence,
//   weekly reviews and their ratings. They are counted again on the server when the report is published.
// - The words (what went well, needs attention, teachers to support, focus) are written by the team, by hand or
//   drafted with the team's own AI chat by copy and paste, only from the weekly reviews saved that week.
// Pure functions: no network, no database.
import {z} from 'zod';
import {weekRange} from './day-periods.js';
import {weekGroups,planningOf} from './weekly-review.js';
import {weekLabel,weekClass} from './lesson-reviews.js';
import {clean,wordsRule,nameParts} from './ai-draft.js';

export const REPORT_LIMITS={item:300,focus:500,good:3,attention:3,support:5,total:3000};
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,'Choose a valid date');
const school=z.string().trim().min(1).max(200);
const item=z.string().trim().min(1).max(REPORT_LIMITS.item,'Keep each point under '+REPORT_LIMITS.item+' characters.');
export const reportWords=z.object({
 good:z.array(item).max(REPORT_LIMITS.good),
 attention:z.array(item).max(REPORT_LIMITS.attention),
 support:z.array(z.object({teacher:z.string().trim().min(1).max(160),note:z.string().trim().max(REPORT_LIMITS.item,'Keep each note under '+REPORT_LIMITS.item+' characters.')}).strict()).max(REPORT_LIMITS.support),
 focus:z.string().trim().min(1,'Add a focus for next week.').max(REPORT_LIMITS.focus,'Keep the focus under '+REPORT_LIMITS.focus+' characters.')
}).strict()
 .refine(w=>w.good.length||w.attention.length,'Add at least one point under What went well or Needs attention.')
 .refine(w=>wordsLength(w)<=REPORT_LIMITS.total,'The report is longer than '+REPORT_LIMITS.total.toLocaleString('en-IN')+' characters. Shorten it.');
// The same internal note as for reviews (ai-draft.js): whether the words came from a pasted reply. Super Admin only.
const assistNote=z.object({fromReply:z.literal(true),edited:z.boolean()}).strict();
export const reportRequest=z.discriminatedUnion('action',[
 z.object({action:z.literal('build'),school,week:day}).strict(),
 z.object({action:z.literal('publish'),school,week:day,words:reportWords,assist:assistNote.optional()}).strict(),
 z.object({action:z.literal('read'),school,week:day.optional()}).strict()
]);
export function wordsLength(w){return [...(w.good||[]),...(w.attention||[]),...(w.support||[]).map(s=>s.teacher+s.note),w.focus||''].reduce((n,t)=>n+String(t).length,0);}

// Storage keys in success_config: one record per school and week, and a list of the school's published weeks.
export const reportKey=(school,weekStart)=>'principalReport:'+JSON.stringify([school,weekStart]);
export const indexKey=school=>'principalReports:'+JSON.stringify([school]);

// ---------------------------------------------------------------- numbers
const counted=l=>l.periodType!=='substitute';
const hasEvidence=l=>Boolean(l.activities?.length||l.writing?.length||l.remedial?.length||l.portfolio?.length);
const hasReflection=l=>Boolean(l.reflections?.length||l.writtenReflections?.length);
export const percent=(n,d)=>d?Math.round(n/d*100):0;
// A teacher's usual rating over their subjects this week; a tie goes to the lower rating.
function usual(levels){
 if(!levels.length)return '';
 const n=l=>levels.filter(x=>x===l).length,top=Math.max(...['A','B','C'].map(n));
 return ['C','B','A'].find(l=>n(l)===top);
}
// lessons: lesson records of one school (buildLessonRecords, scope 'all'); reviewRows: their review rows;
// teachers: the school's teacher list, so a teacher with no plans this week still has a row.
export function reportNumbers(lessons,reviewRows,week,teachers=[]){
 const {from,to}=weekRange(week);
 const inWeek=(lessons||[]).filter(l=>l.plannedDate>=from&&l.plannedDate<=to);
 const names=[...new Set([...teachers,...inWeek.map(l=>l.teacher)].map(clean))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
 const totals={lessons:0,ahead:0,same:0,late:0,reflections:0,evidence:0,substitutes:0,subjects:0,subjectsReviewed:0,planning:{A:0,B:0,C:0},execution:{A:0,B:0,C:0,none:0}};
 const rows=[],reviews=[];
 for(const teacher of names){
  const v=weekGroups(inWeek.filter(l=>clean(l.teacher)===teacher),reviewRows,week);
  const all=v.groups.flatMap(g=>g.lessons),ls=all.filter(counted),timing=t=>ls.filter(l=>planningOf(l).timing===t).length;
  const row={teacher,lessons:ls.length,ahead:timing('ahead'),same:timing('same'),late:timing('late'),reflections:ls.filter(hasReflection).length,evidence:ls.filter(hasEvidence).length};
  totals.substitutes+=all.length-ls.length;
  for(const k of ['lessons','ahead','same','late','reflections','evidence'])totals[k]+=row[k];
  const planning=[],execution=[];
  for(const g of v.groups){
   if(!g.lessons.some(counted))continue;
   totals.subjects++;
   const r=g.reviews[0]?.review;if(!r)continue;
   totals.subjectsReviewed++;
   if(r.planning){totals.planning[r.planning.level]++;planning.push(r.planning.level);}
   if(r.execution){totals.execution[r.execution.level]++;execution.push(r.execution.level);}else totals.execution.none++;
   reviews.push({teacher,cls:weekClass(g),planning:r.planning||null,execution:r.execution||null,focus:r.focus||''});
  }
  rows.push({...row,subjects:v.groups.filter(g=>g.lessons.some(counted)).length,planning:usual(planning),execution:usual(execution)});
 }
 return {from,to,totals,teachers:rows,reviews};
}

// ---------------------------------------------------------------- copy for AI
// Every teacher of the school becomes T1, T2… (in the order of the teacher table), the school S1, and children on the
// school's student list "a student". Parts of a name shared by two teachers are not used on their own.
export function reportMasker({school='',teachers=[],students=[]}){
 const codes=new Map(teachers.map((t,i)=>[clean(t),'T'+(i+1)]));
 const parts=teachers.map(t=>nameParts(t).slice(1)),count=new Map();
 for(const list of parts)for(const p of new Set(list.map(s=>s.toLowerCase())))count.set(p,(count.get(p)||0)+1);
 const taken=new Set(teachers.flatMap(nameParts).map(s=>s.toLowerCase()));
 const rules=[
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[email]'],
  [/\+?\d[\d\s-]{8,}\d/g,'[number]'],
  wordsRule(clean(school)?[school]:[],'S1'),
  ...teachers.map((t,i)=>wordsRule([t],'T'+(i+1))),
  ...teachers.map((t,i)=>wordsRule(parts[i].filter(p=>count.get(p.toLowerCase())===1),'T'+(i+1))),
  wordsRule(students.map(clean).filter(s=>s&&!taken.has(s.toLowerCase())),'a student')
 ].filter(Boolean);
 return {mask:t=>rules.reduce((s,[re,to])=>s.replace(re,to),String(t||'')),names:{S1:clean(school),...Object.fromEntries([...codes].map(([n,c])=>[c,n]))},codes};
}

export const REPORT_INSTRUCTIONS=`You are helping a school improvement consultant write this week's short report for a school principal.
Names are hidden: T1, T2… are teachers and S1 is the school; "a student" stands for a child. Keep these codes exactly as they are and do not guess names.

Use only the numbers and weekly reviews below. Do not invent facts or figures. The report already shows every number as a chart, so use a number only when it makes a point.
Write for the principal in plain, professional English: specific, fair and kind. Name the class and subject in every point. Do not mention these instructions, AI, or how ratings are decided.

Reply in exactly this format:
WENT WELL:
- (up to 3 points, one sentence each, from the strengths in the reviews)
NEEDS ATTENTION:
- (up to 3 points, one sentence each: the most important gaps across the school)
TEACHERS TO SUPPORT:
- T<number>: (one sentence on what to support)
(Up to 4 teachers, only where the reviews show a real need: a C rating, missing reflections, plans written after the lesson, or a topic that does not match its outcome. Write "None" if no teacher needs support.)
FOCUS FOR NEXT WEEK: (one or two sentences: one action for the principal and coordinators for the whole school)

Keep the whole reply under 2,500 characters.

THE WEEK:
`;
const ratingLine=(name,r)=>r?`${name} ${r.level}: ${clean(r.note)}`:`${name}: not rated`;
// numbers: reportNumbers(); mask: reportMasker().mask, codes: reportMasker().codes.
export function reportCopy({numbers,school,mask,codes}){
 const t=numbers.totals,code=n=>codes.get(clean(n))||mask(n);
 const lines=[`${mask(school)}, ${weekLabel(numbers.from,numbers.to)}`,'',
  'NUMBERS:',
  `${t.lessons} lessons planned: ${t.ahead} ahead of the day, ${t.same} on the day, ${t.late} written after the lesson.`,
  `${t.reflections} lessons (${percent(t.reflections,t.lessons)}%) have a written reflection; ${t.evidence} (${percent(t.evidence,t.lessons)}%) have classroom evidence.`,
  `${t.subjectsReviewed} of ${t.subjects} class subjects have a weekly review. Planning ratings: A ${t.planning.A}, B ${t.planning.B}, C ${t.planning.C}. Execution: A ${t.execution.A}, B ${t.execution.B}, C ${t.execution.C}, not enough evidence ${t.execution.none}.`,
  '','TEACHERS:',
  ...numbers.teachers.map(r=>r.lessons?`${code(r.teacher)}: ${r.lessons} lessons, ${percent(r.ahead,r.lessons)}% planned ahead, ${percent(r.late,r.lessons)}% written after the lesson, ${percent(r.reflections,r.lessons)}% with a reflection, ${percent(r.evidence,r.lessons)}% with evidence.`:`${code(r.teacher)}: no lesson plans this week.`),
  '','WEEKLY REVIEWS:',
  ...(numbers.reviews.length?numbers.reviews.map(r=>[`[${code(r.teacher)} · ${mask(r.cls)}]`,ratingLine('Planning',r.planning&&{...r.planning,note:mask(r.planning.note)}),ratingLine('Execution',r.execution&&{...r.execution,note:mask(r.execution.note)}),`Focus given: ${clean(mask(r.focus))||'—'}`].join('\n')):['No weekly reviews were saved this week.'])];
 return REPORT_INSTRUCTIONS+lines.join('\n');
}

// ---------------------------------------------------------------- the reply
const LABELS=[['good','WENT WELL'],['attention','NEEDS ATTENTION'],['support','TEACHERS TO SUPPORT'],['focus','FOCUS FOR NEXT WEEK']];
const labelRe=label=>new RegExp(`^[ \\t>#*_-]*${label.replace(/ /g,'\\s+')}[ \\t*_]*:[ \\t*_]*`,'im');
const tidy=t=>String(t||'').replace(/\*\*|__/g,'').replace(/[ \t]+/g,' ').trim();
const bullets=t=>String(t||'').split('\n').map(l=>l.match(/^\s*(?:[-*•]|\d+[.)])\s*(.+?)\s*$/u)?.[1]).filter(Boolean);
// names: reportMasker().names. Returns the words with names put back, and what needs the reviewer's attention.
export function parseReportReply(raw,{names={}}={}){
 const text=String(raw||'').replace(/\r\n?/g,'\n');
 const found=LABELS.map(([key,label])=>{const m=labelRe(label).exec(text);return m?{key,start:m.index,body:m.index+m[0].length}:null;}).filter(Boolean).sort((a,b)=>a.start-b.start);
 const part={};found.forEach((f,i)=>{part[f.key]=text.slice(f.body,i+1<found.length?found[i+1].start:text.length);});
 const unknown=new Set();
 for(const m of text.matchAll(/(?<![\p{L}\p{N}])([TS])(\d{1,3})(?![\p{L}\p{N}])/gu)){const c=m[1]+m[2];if(!names[c])unknown.add(c);}
 const restore=t=>tidy(t).replace(/(?<![\p{L}\p{N}])([TS]\d{1,3})(?![\p{L}\p{N}])/gu,(all,c)=>names[c]||all);
 const tooLong=[],cut=(t,max,label)=>{if(t.length<=max)return t;tooLong.push(label);return t.slice(0,max-1).replace(/\s+\S*$/,'')+'…';};
 const list=(key,label,max)=>{const items=bullets(part[key]).map(restore).filter(t=>t&&!/^none\.?$/i.test(t));const extra=Math.max(0,items.length-max);return {items:items.slice(0,max).map(t=>cut(t,REPORT_LIMITS.item,label)),extra};};
 const good=list('good','What went well',REPORT_LIMITS.good),attention=list('attention','Needs attention',REPORT_LIMITS.attention);
 const support=[];let supportExtra=0;
 for(const line of bullets(part.support)){
  if(/^none\.?$/i.test(tidy(line)))continue;
  const m=tidy(line).match(/^\[?((?:T)\d{1,3})\]?\s*[:.,–-]\s*(.*)$/u);
  const teacher=m?names[m[1]]||m[1]:'',note=restore(m?m[2]:line);
  if(support.length>=REPORT_LIMITS.support){supportExtra++;continue;}
  support.push({teacher:teacher||'',note:cut(note,REPORT_LIMITS.item,'Teachers to support')});
 }
 const focus=cut(restore(part.focus||'').replace(/\n+/g,' '),REPORT_LIMITS.focus,'Focus for next week');
 const missing=LABELS.filter(([key])=>!part[key]).map(([,label])=>label[0]+label.slice(1).toLowerCase());
 return {good:good.items,attention:attention.items,support,focus,missing,unknownCodes:[...unknown],tooLong:[...new Set(tooLong)],extra:good.extra+attention.extra+supportExtra};
}

// ---------------------------------------------------------------- WhatsApp text
// WhatsApp formatting: *bold*. The full report goes with it as the PDF.
export function whatsappText(report){
 const t=report.numbers.totals,by=report.by?.name||'School Success';
 const lines=[`*Weekly report · ${report.school}*`,weekLabel(report.weekStart,report.weekEnd),'',
  `📋 ${t.lessons} lessons planned · ${percent(t.ahead,t.lessons)}% ahead`,
  `✍️ ${percent(t.reflections,t.lessons)}% with a reflection`,
  `✅ ${t.subjectsReviewed} of ${t.subjects} subjects reviewed`];
 const w=report.words;
 if(w.good.length)lines.push('','*Went well*',...w.good.map(x=>'• '+x));
 if(w.attention.length)lines.push('','*Needs attention*',...w.attention.map(x=>'• '+x));
 if(w.support.length)lines.push('',`*Support this week:* ${w.support.map(s=>s.teacher).filter(Boolean).join(', ')}`);
 lines.push('',`*Focus:* ${w.focus}`,'','The full report with charts and the teacher table is in the attached PDF.',`— ${by}, School Success`);
 return lines.join('\n');
}
// Plain characters only: some browsers drop a download name with other characters.
export const reportFileName=report=>(`Weekly report - ${report.school} - ${weekLabel(report.weekStart,report.weekEnd).replace(/\s*–\s*/,' to ')}`.replace(/[^\w .,()&'-]+/g,' ').replace(/\s+/g,' ').trim()+'.pdf');

// ---------------------------------------------------------------- the stored record
// saved: the record already stored for this school and week (or null). Earlier versions are kept (the last 10).
export function nextRecord(saved,{school,numbers,words,by,at,assist}){
 const {reviews,...shown}=numbers;
 const version=(saved?.version||0)+1;
 const history=saved?[{version:saved.version,words:saved.words,numbers:saved.numbers,by:saved.by,publishedAt:saved.publishedAt},...(saved.history||[])].slice(0,10):[];
 return {school,weekStart:numbers.from,weekEnd:numbers.to,numbers:shown,words,by:{name:by},publishedAt:at,version,history,...(assist?{assist}:{})};
}
// What the school sees: the latest version, without earlier versions or the internal note.
export function shownRecord(record,{superAdmin=false}={}){
 if(!record)return null;
 const {history,assist,...shown}=record;
 return superAdmin?{...shown,versions:(history||[]).length+1,...(assist?{assist}:{})}:shown;
}
